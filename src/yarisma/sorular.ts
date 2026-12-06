// KADEME Kapışması: rastgele "tedarikçi teklifi" soruları ve doğru cevapları.
// Sorular yönetici tarafında üretilir; doğru cevap sunucuda gizli tutulur ve tur bitince açıklanır.
import { analyze } from '../engine/engine';
import { fmt, fmtMoney, fmtPrice } from '../engine/format';
import { targetCost, targetPrice } from '../engine/negotiation';
import { reorderPoint } from '../engine/reorder';
import { UNITS, type Unit } from '../engine/types';
import { newTierId, validateDraft, type AnalysisDraft } from '../engine/validate';

export type SoruTipi = 'q' | 'k' | 'r' | 'fiyat';

/** Yarışmacılara gösterilen kısım */
export interface Soru {
  tur: number;
  tip: SoruTipi;
  baslik: string;
  metin: string[];
  teklif: { aralik: string; fiyat: string }[];
  soru: string;
  /** Cevabın birimi (ör. "koli", "TL/yıl") */
  birim: string;
  ipucu: string;
  /** Oyun ekranının ihtiyaç duyduğu bilgiler: birim ve ürün kendiliğinden dolar, yalnız gereken kutular gösterilir */
  ortam?: SoruOrtami;
}

export interface SoruOrtami {
  urun: string;
  unit: Exclude<Unit, 'ozel'>;
  currency: 'TRY';
  /** Soruda ilave parti maliyeti (A2) var mı */
  a2: boolean;
  /** Soruda teslim süresi ve çalışma günü var mı (yeniden sipariş noktası sorusu) */
  teslim: boolean;
  /** Pazarlık sorusunda fiyatı sorulan kademe */
  kademe?: number;
  /** Pazarlık sorusunda yıllık toplam maliyette hedeflenen düşüş (yüzde) */
  hedefYuzde?: number;
}

/** Sunucuda gizli tutulan kısım; tur bitince herkese açıklanır */
export interface Cevap {
  deger: number;
  tolerans: number;
  gosterim: string;
  aciklama: string;
}

export interface UretilenSoru {
  soru: Soru;
  cevap: Cevap;
  draft: AnalysisDraft;
}

type Rnd = () => number;

interface Urun {
  ad: string;
  unit: Exclude<Unit, 'ozel'>;
  D: [number, number, number];
  c1: [number, number];
}

const URUNLER: Urun[] = [
  { ad: 'Sevkiyat Kolisi', unit: 'koli', D: [6000, 30000, 500], c1: [30, 60] },
  { ad: 'Rulman 6204', unit: 'adet', D: [4000, 24000, 500], c1: [40, 90] },
  { ad: 'Montaj Vidası', unit: 'kutu', D: [2400, 12000, 240], c1: [80, 160] },
  { ad: 'Etiket Rulosu', unit: 'rulo', D: [3000, 15000, 300], c1: [25, 55] },
  { ad: 'Akrilik Boya', unit: 'litre', D: [12000, 48000, 1200], c1: [12, 25] },
  { ad: 'Granül Plastik', unit: 'kg', D: [24000, 96000, 1200], c1: [18, 40] },
];

const FIRMALAR = ['Anadolu Ambalaj', 'Ege Makine', 'Marmara Boya', 'Toros Plastik', 'Kuzey Lojistik', 'Yıldız Elektrik', 'Bozkır Gıda', 'Çınar Mobilya'];

const between = (rnd: Rnd, lo: number, hi: number, step = 1) => lo + Math.floor(rnd() * (Math.floor((hi - lo) / step) + 1)) * step;
const pick = <T>(rnd: Rnd, list: T[]): T => list[Math.floor(rnd() * list.length)];

/** Okunaklı sınır: büyüklüğüne göre 50, 100, 250, 500 veya 1000'in katı */
function nice(x: number): number {
  const step = x < 500 ? 50 : x < 2000 ? 100 : x < 5000 ? 250 : x < 20000 ? 500 : 1000;
  return Math.max(step, Math.round(x / step) * step);
}

const tr = (n: number) => fmt(n, 0, 0);

/** Tur sırasına göre soru tipi: ilk tur her zaman Q*; sonra R, pazarlık, K(Q*) dönüşümlü */
export function turTipi(tur: number): SoruTipi {
  const dizi: SoruTipi[] = ['q', 'r', 'fiyat', 'k'];
  return dizi[(tur - 1) % dizi.length];
}

export const TIP_ADI: Record<SoruTipi, string> = {
  q: 'Sipariş miktarı',
  k: 'Yıllık toplam maliyet',
  r: 'Yeniden sipariş noktası',
  fiyat: 'Pazarlık',
};

function teklifUret(rnd: Rnd, urun: Urun, D: number, A: number, i: number) {
  const c1 = between(rnd, urun.c1[0], urun.c1[1]);
  const k = rnd() < 0.5 ? 2 : 3;
  const q0 = Math.sqrt((2 * D * A) / ((i / 100) * c1));
  const prices = [c1];
  for (let j = 1; j < k; j++) {
    const prev = prices[j - 1];
    const cut = between(rnd, 3, 8) / 100;
    prices.push(Math.max(0.5, Math.round(prev * (1 - cut) * 100) / 100));
  }
  const bounds: number[] = [];
  let b = nice(q0 * (0.35 + rnd() * 0.6));
  for (let j = 0; j < k - 1; j++) {
    bounds.push(b);
    b = nice(b * (2 + rnd() * 2));
    if (b <= bounds[bounds.length - 1]) b = bounds[bounds.length - 1] * 2;
  }
  return prices.map((price, j) => ({ upper: j < k - 1 ? bounds[j] : null, price }));
}

/** Bir tur için soru üretir. `rnd` testlerde tohumlu üreteçle değiştirilir. */
export function soruUret(tur: number, tip: SoruTipi = turTipi(tur), rnd: Rnd = Math.random): UretilenSoru {
  for (let deneme = 0; deneme < 40; deneme++) {
    const s = dene(tur, tip, rnd);
    if (s) return s;
  }
  // Pazarlık sorusu uygun teklif bulamazsa (çok nadir) sipariş miktarı sorusuna dönülür
  const s = dene(tur, 'q', rnd);
  if (!s) throw new Error('Soru üretilemedi');
  return s;
}

function dene(tur: number, tip: SoruTipi, rnd: Rnd): UretilenSoru | null {
  const urun = pick(rnd, URUNLER);
  const unitDef = UNITS.find((u) => u.id === urun.unit)!;
  const birim = unitDef.label;
  const firma = pick(rnd, FIRMALAR);
  const aylik = rnd() < 0.4;
  const D = aylik ? 12 * between(rnd, urun.D[0] / 12, urun.D[1] / 12, urun.D[2] / 12) : between(rnd, urun.D[0], urun.D[1], urun.D[2]);
  const A1 = between(rnd, 150, 600, 25);
  const A2 = rnd() < 0.5 ? 0 : between(rnd, 20, 120, 10);
  const i = between(rnd, 12, 30);
  const enb = rnd() < 0.25;
  const tiers = teklifUret(rnd, urun, D, A1 + A2, i);

  const draft: AnalysisDraft = {
    productName: urun.ad,
    productCode: `YRS-${tur}`,
    unit: urun.unit,
    customUnitLabel: '',
    currency: 'TRY',
    D: tr(D),
    A1: tr(A1),
    A2: tr(A2),
    i: tr(i),
    stockBasis: enb ? 'enb' : 'ortalama',
    L: '',
    G: '365',
    legacyH: '',
    tiers: tiers.map((t) => ({ id: newTierId(), upper: t.upper === null ? '' : tr(t.upper), unlimited: t.upper === null, price: fmt(t.price, 0, 2) })),
  };
  let v = validateDraft(draft);
  if (!v.ok || !v.input) return null;
  let a = analyze(v.input);
  const best = a.result.best;
  // Öneri hep ilk kademede kalırsa soru sıkıcı olur
  if (a.result.bestTier.j === 1 && rnd() < 0.7) return null;

  const metin: string[] = [
    `${firma}, ${urun.ad} için tedarikçisinden kademeli (artımlı) indirimli bir teklif aldı. ${
      aylik ? `Aylık ihtiyaç ${tr(D / 12)} ${birim}.` : `Yıllık ihtiyaç ${tr(D)} ${birim}.`
    }`,
    `Her sipariş için ${tr(A1)} TL sipariş verme maliyeti${A2 > 0 ? ` ve her teslimatta ${tr(A2)} TL ilave parti (kalite kontrol) maliyeti` : ''} oluşuyor. Yıllık stok bulundurma maliyeti oranı %${tr(i)}; işletme stok maliyetini ${
      enb ? 'en büyük stok (I_enb)' : 'ortalama stok (Ī)'
    } üzerinden hesaplıyor.`,
  ];
  let lower = 0;
  const teklif = tiers.map((t) => {
    const aralik = t.upper === null ? `${tr(lower)} ${birim} üzeri` : `${tr(lower)} – ${tr(t.upper)} ${birim}`;
    if (t.upper !== null) lower = t.upper;
    return { aralik, fiyat: `${fmtPrice(t.price)} TL/${birim}` };
  });
  const miktar = (q: number) => (unitDef.integer ? tr(q) : fmt(q, 0, 3));
  const ozet = `Q* = ${miktar(best.Q)} ${birim} (${a.result.bestTier.j}. kademe aralığında), K(Q*) = ${fmtMoney(best.cost.total)} TL/yıl`;

  let soruMetni: string;
  let cevapBirim: string;
  let ipucu: string;
  let cevap: Cevap;
  let hedefYuzde: number | undefined;

  if (tip === 'q') {
    soruMetni = `Her siparişte kaç ${birim} alınmalı? (önerilen sipariş miktarı Q*)`;
    cevapBirim = birim;
    ipucu = 'Verileri ve kademeleri girip HESAPLA’ya basın.';
    cevap = { deger: best.Q, tolerans: unitDef.integer ? 0.5 : Math.max(0.5, best.Q * 0.0005), gosterim: `${miktar(best.Q)} ${birim}`, aciklama: ozet };
  } else if (tip === 'k') {
    soruMetni = 'Önerilen miktarla çalışılırsa yıllık toplam maliyet kaç TL olur? (K(Q*))';
    cevapBirim = 'TL/yıl';
    ipucu = 'Hesapladıktan sonra Sonuç ekranındaki yıllık toplam maliyete bakın.';
    cevap = { deger: best.cost.total, tolerans: Math.max(1, best.cost.total * 0.0001), gosterim: `${fmtMoney(best.cost.total)} TL/yıl`, aciklama: ozet };
  } else if (tip === 'r') {
    const G = pick(rnd, [250, 300, 365, 365]);
    const T = (G * best.Q) / D;
    const L = Math.max(2, Math.min(45, Math.floor(T * (0.2 + rnd() * 0.6))));
    if (T < 4) return null;
    draft.L = tr(L);
    draft.G = tr(G);
    v = validateDraft(draft);
    if (!v.ok || !v.input) return null;
    a = analyze(v.input);
    const rp = reorderPoint(a.params, a.result.best.Q);
    if (!rp || rp.inTransit > 0) return null;
    metin.push(`Tedarikçinin teslim süresi ${tr(L)} gün; işletme yılda ${tr(G)} gün çalışıyor.`);
    soruMetni = `Stok kaç ${birim} düzeyine inince yeni sipariş verilmeli? (yeniden sipariş noktası R)`;
    cevapBirim = birim;
    ipucu = 'Teslim süresini ve yıllık çalışma gününü girmeyi unutmayın.';
    cevap = {
      deger: rp.R,
      tolerans: unitDef.integer ? 0.5 : Math.max(0.5, rp.R * 0.001),
      gosterim: `${miktar(rp.R)} ${birim}`,
      aciklama: `R = D·L/G = ${tr(D)} × ${tr(L)} / ${tr(G)}${unitDef.integer && rp.rounded ? ' (yukarı yuvarlanır)' : ''}; ${ozet}`,
    };
  } else {
    const pct = pick(rnd, [1, 2, 3]);
    hedefYuzde = pct;
    const Kt = targetCost(best.cost.total, 'yuzde', pct);
    if (Kt === null) return null;
    const j = a.result.bestTier.j;
    const t = targetPrice(a.params, j, Kt);
    if (t.price === null || t.price >= t.current - 0.01) return null;
    soruMetni = `Yıllık toplam maliyeti en az %${pct} düşürmek için ${j}. kademenin birim fiyatı en fazla kaç TL olmalı? (diğer fiyatlar ve sınırlar aynı kalıyor)`;
    cevapBirim = `TL/${birim}`;
    ipucu = 'Verileri ve kademeleri girip HESAPLA’ya basın; Sonuç ekranı sorudaki hedefe göre fiyatı verir.';
    cevap = {
      deger: t.price,
      tolerans: 0.006,
      gosterim: `${fmtPrice(t.price)} TL/${birim}`,
      aciklama: `Mevcut fiyat ${fmtPrice(t.current)} TL; hedef K(Q*) ≤ ${fmtMoney(Kt)} TL/yıl. Mevcut durum: ${ozet}`,
    };
  }

  return {
    draft,
    cevap,
    soru: {
      tur,
      tip,
      baslik: `${TIP_ADI[tip]}: ${urun.ad}`,
      metin,
      teklif,
      soru: soruMetni,
      birim: cevapBirim,
      ipucu,
      ortam: { urun: urun.ad, unit: urun.unit, currency: 'TRY', a2: A2 > 0, teslim: tip === 'r', kademe: tip === 'fiyat' ? a.result.bestTier.j : undefined, hedefYuzde },
    },
  };
}

/** Cevap kontrolü (sunucudaki kuralın aynısı; yalnız ekranda önizleme için) */
export const dogruMu = (c: Pick<Cevap, 'deger' | 'tolerans'>, x: number) => Math.abs(x - c.deger) <= c.tolerans;

/** Testler için tohumlu rastgele sayı üreteci */
export function tohumlu(seed: number): Rnd {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
