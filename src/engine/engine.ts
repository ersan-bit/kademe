// KADEME hesap motoru — kademeli (artımlı) fiyat indirimi altında parti büyüklüğü.
//
//   A     = A₁ + A₂,   N₀ = 0,   V(N₀) = 0
//   V(Q)  = V(Nⱼ₋₁) + cⱼ·(Q − Nⱼ₋₁)
//   c̄(Q)  = V(Q)/Q,   h(Q) = i·c̄(Q) = i·V(Q)/Q
//
//   Ortalama stok (Ī = Q/2):     K(Q) = [A + V(Q)]·D/Q + i·V(Q)/2
//                                Qⱼ⁰ = √{2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁] / (i·cⱼ)}
//   En büyük stok (I_enb = Q):   K(Q) = [A + V(Q)]·D/Q + i·V(Q)
//                                Qⱼ⁰ = √{D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁] / (i·cⱼ)}
//
// Kod içinde F = V(Nⱼ₋₁) − cⱼNⱼ₋₁ yalnız yardımcı değişkendir; arayüzde açık yazılır.
//
// Çözüm yöntemi (artımlı indirim): her kademenin Qⱼ⁰ değeri hesaplanır; yalnız kendi
// aralığına düşen (Nⱼ₋₁ < Qⱼ⁰ ≤ Nⱼ) değerler geçerli çözümdür. Aralık dışındakiler elenir;
// indirim sınırları ayrıca aday yapılmaz. Sayılabilir birimlerde geçerli Qⱼ⁰ aşağı ve yukarı
// tam sayıya yuvarlanır; ondalıklı birimlerde olduğu gibi kullanılır. Adaylar aynı K(Q)
// fonksiyonuyla karşılaştırılır ve en düşük maliyetli olan Q* seçilir.

import {
  CONTINUOUS_DECIMALS,
  type Candidate,
  type CandidateSource,
  type CostBreakdown,
  type ModelInput,
  type OptimizationResult,
  type Params,
  type ReferenceComparison,
  type StockBasis,
  type Tier,
  type TierAnalysis,
} from './types';
import { t } from '../i18n';

const EPS = 1e-9;

/** Kayan nokta gürültüsünü temizler. */
export function snap(value: number, decimals: number): number {
  return Number(value.toFixed(decimals));
}

/** Değer tam sayı mı? (kayan nokta toleransıyla) */
export function isWhole(value: number): boolean {
  return Math.abs(value - Math.round(value)) < 1e-7;
}

/** Stok bulundurma maliyetinin hesaplandığı stok düzeyinin Q'ya oranı: Ī = Q/2 → 1/2, I_enb = Q → 1 */
export function stockFactor(basis: StockBasis): number {
  return basis === 'enb' ? 1 : 0.5;
}

/** Model girdisini hesaba hazır parametrelere çevirir: % → ondalık, A = A₁ + A₂. */
export function buildParams(input: ModelInput): Params {
  const integer = input.integer;
  const decimals = integer ? 0 : CONTINUOUS_DECIMALS;
  const i = input.iPercent / 100;

  const tiers: Tier[] = [];
  let lower = 0;
  let Vlower = 0;
  input.tiers.forEach((t, idx) => {
    const j = idx + 1;
    const F = Vlower - t.price * lower;
    tiers.push({ j, lower, upper: t.upper, price: t.price, Vlower, F });
    if (t.upper !== null) {
      Vlower = Vlower + t.price * (t.upper - lower);
      lower = t.upper;
    }
  });

  return {
    unit: input.unit,
    unitLabel: input.unitLabel,
    currency: input.currency,
    integer,
    decimals,
    D: input.D,
    A1: input.A1,
    A2: input.A2,
    A: input.A1 + input.A2,
    i,
    iPercent: input.iPercent,
    stockBasis: input.stockBasis,
    tiers,
    leadDays: input.leadDays ?? null,
    yearDays: input.yearDays ?? 365,
  };
}

/** Q miktarının düştüğü kademe: Nⱼ₋₁ < Q ≤ Nⱼ */
export function tierFor(params: Params, Q: number): Tier {
  for (const t of params.tiers) {
    if (t.upper === null || Q <= t.upper + EPS) return t;
  }
  return params.tiers[params.tiers.length - 1];
}

/** Partinin toplam değişken maliyeti V(Q) */
export function purchaseValue(params: Params, Q: number): number {
  if (Q <= 0) return 0;
  const t = tierFor(params, Q);
  return t.Vlower + t.price * (Q - t.lower);
}

/** Q miktarının kademelere dağılımı (sipariş önizlemesi) */
export function allocation(params: Params, Q: number) {
  return params.tiers.map((t) => {
    const top = t.upper === null ? Q : Math.min(Q, t.upper);
    const qty = Math.max(0, top - t.lower);
    return { tier: t, qty: snap(qty, 9), amount: qty * t.price };
  });
}

/**
 * K(Q) ve dört bağımsız maliyet kalemi: sipariş verme A₁D/Q, ilave parti A₂D/Q,
 * satın alma D·V(Q)/Q, stok bulundurma h(Q)·Ī = i·V(Q)/2 veya h(Q)·I_enb = i·V(Q).
 */
export function costAt(params: Params, Q: number): CostBreakdown {
  const { D, A1, A2, i } = params;
  const k = stockFactor(params.stockBasis);
  const V = purchaseValue(params, Q);
  const ordering = (A1 * D) / Q;
  const extraLot = (A2 * D) / Q;
  const purchase = (D * V) / Q;
  const holding = k * i * V;
  return {
    Q,
    tierJ: tierFor(params, Q).j,
    V,
    avgUnitCost: V / Q,
    hQ: (i * V) / Q,
    ordersPerYear: D / Q,
    stock: k * Q,
    ordering,
    extraLot,
    purchase,
    holding,
    total: ordering + extraLot + purchase + holding,
  };
}

/** Kademeye özgü Kⱼ(Q) — kademe aralığında K(Q) ile aynıdır. */
export function tierCost(params: Params, tier: Tier, Q: number): number {
  const { D, A, i } = params;
  const V = tier.Vlower + tier.price * (Q - tier.lower);
  return (D * (A + V)) / Q + stockFactor(params.stockBasis) * i * V;
}

/**
 * Teorik Qⱼ⁰: ortalama stokta √{2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁] / (icⱼ)},
 * en büyük stokta √{D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁] / (icⱼ)}.
 */
export function theoreticalQ(params: Params, tier: Tier) {
  const numer = (params.stockBasis === 'enb' ? 1 : 2) * params.D * (params.A + tier.F);
  const denom = params.i * tier.price;
  return { numer, denom, Q0: Math.sqrt(numer / denom) };
}

/** Qⱼ⁰ kendi kademe aralığında mı? Nⱼ₋₁ < Qⱼ⁰ ≤ Nⱼ */
export function isRealizable(tier: Tier, Q0: number): boolean {
  return Q0 > tier.lower && (tier.upper === null || Q0 <= tier.upper);
}

/**
 * Geçerli (kendi aralığındaki) Qⱼ⁰ değerlerinden adayları üretir, aynı K(Q) ile
 * karşılaştırır ve Q*'ı seçer. Aralık dışındaki Qⱼ⁰ elenir; indirim sınırları aday değildir.
 */
export function optimize(params: Params): OptimizationResult {
  const byQ = new Map<number, { tierJ: number; sources: CandidateSource[] }>();
  const add = (Q: number, tierJ: number, source: CandidateSource) => {
    const key = params.integer ? Math.round(Q) : Q;
    const entry = byQ.get(key);
    if (entry) {
      if (!entry.sources.includes(source)) entry.sources.push(source);
    } else {
      byQ.set(key, { tierJ, sources: [source] });
    }
  };

  const tierInfo = params.tiers.map((tier) => {
    const { numer, denom, Q0 } = theoreticalQ(params, tier);
    const inRange = isRealizable(tier, Q0);
    let floorQ: number | null = null;
    let ceilQ: number | null = null;
    if (inRange) {
      if (params.integer) {
        // Kⱼ kademe içinde dışbükey olduğundan en iyi tam sayı ⌊Qⱼ⁰⌋ veya ⌈Qⱼ⁰⌉'dir.
        floorQ = Math.floor(Q0 + EPS);
        ceilQ = Math.ceil(Q0 - EPS);
        if (floorQ >= 1) add(floorQ, tier.j, 'asagi');
        add(ceilQ, tier.j, 'yukari');
      } else {
        add(Q0, tier.j, 'teorik');
      }
    }
    return { tier, numer, denom, Q0, inRange, floorQ, ceilQ };
  });

  const candidates: Candidate[] = [...byQ.entries()]
    .map(([Q, e]) => ({ Q, tierJ: e.tierJ, sources: e.sources, cost: costAt(params, Q), isBest: false }))
    .sort((a, b) => a.Q - b.Q);

  // A = A₁ + A₂ > 0 ve icⱼ > 0 iken K(Q) iki uçta sonsuza gider ve kırılma noktaları
  // yerel en küçük olamaz; bu yüzden en az bir Qⱼ⁰ kendi aralığındadır.
  if (candidates.length === 0) throw new Error(t('engine.noRealizableQ0'));

  // En düşük (yuvarlanmamış) K(Q); tam eşitlikte küçük Q (liste artan sıralı).
  let best = candidates[0];
  for (const c of candidates) {
    if (c.cost.total < best.cost.total) best = c;
  }
  best.isBest = true;

  const tiers: TierAnalysis[] = tierInfo.map((ti) => {
    const own = candidates.filter((c) => c.tierJ === ti.tier.j);
    let bestInTier: Candidate | null = own[0] ?? null;
    for (const c of own) if (bestInTier && c.cost.total < bestInTier.cost.total) bestInTier = c;
    return { ...ti, candidates: own, bestInTier };
  });

  return { params, tiers, candidates, best, bestTier: tierFor(params, best.Q) };
}

/** İndirimsiz referans: aynı D, A₁, A₂, i ve stok düzeyi; bütün miktarlara ilk kademe fiyatı. */
export function referenceParams(params: Params): Params {
  const c1 = params.tiers[0].price;
  return {
    ...params,
    tiers: [{ j: 1, lower: 0, upper: null, price: c1, Vlower: 0, F: 0 }],
  };
}

export function compareWithReference(result: OptimizationResult): ReferenceComparison {
  const reference = optimize(referenceParams(result.params));
  const savings = reference.best.cost.total - result.best.cost.total;
  return { reference, savings, savingsPct: savings / reference.best.cost.total };
}

export function analyze(input: ModelInput) {
  const params = buildParams(input);
  const result = optimize(params);
  const comparison = compareWithReference(result);
  return { params, result, comparison };
}

// ---------------------------------------------------------------------------
// Grafik verileri — hesap motorundan üretilir, kırılma noktaları veri noktasıdır.

export interface ChartPoint {
  Q: number;
  K: number | null; // Q > 0 için
  V: number;
}

export interface ChartData {
  points: ChartPoint[];
  breakpoints: { j: number; Q: number; K: number; V: number }[];
  qMin: number;
  qMax: number;
  best: { Q: number; K: number; V: number };
}

export function chartData(result: OptimizationResult, samples = 240): ChartData {
  const { params, best } = result;
  const finite = params.tiers.filter((t) => t.upper !== null).map((t) => t.upper as number);
  const lastN = finite.length ? finite[finite.length - 1] : 0;
  const firstN = finite.length ? finite[0] : best.Q;
  // Sayılabilir birimde grafik noktaları tam sayıdır; ondalıklı birimde 6 haneye sabitlenir.
  const q = (v: number) => (params.integer ? Math.round(v) : snap(v, 6));

  const qMax = params.integer ? Math.ceil(Math.max(best.Q, lastN) * 1.5) : q(Math.max(best.Q, lastN) * 1.5);
  // K(Q) yalnız pozitif Q'larda çizilir; çok küçük Q'da A·D/Q baskın olduğundan
  // görünür aralık Q* ve ilk kırılma noktasının bir kesrinden başlar.
  const lowest = params.integer ? 1 : qMax / 1e4;
  const qMin = Math.max(lowest, params.integer ? Math.floor(Math.min(best.Q, firstN) * 0.3) : q(Math.min(best.Q, firstN) * 0.3));

  const qs = new Set<number>();
  for (let s = 0; s <= samples; s++) {
    qs.add(q(qMin + ((qMax - qMin) * s) / samples));
  }
  for (const n of finite) {
    qs.add(n);
    if (params.integer) qs.add(n + 1);
  }
  for (const c of result.candidates) qs.add(c.Q);

  const sorted = [...qs].filter((q) => q >= qMin && q <= qMax).sort((a, b) => a - b);
  const points: ChartPoint[] = sorted.map((Q) => ({ Q, K: costAt(params, Q).total, V: purchaseValue(params, Q) }));

  // V(Q) grafiği 0'dan başlar (V(0) = 0); K tanımsız olduğundan null.
  const vPoints: ChartPoint[] = [{ Q: 0, K: null, V: 0 }];
  for (const n of finite) if (n < qMin) vPoints.push({ Q: n, K: null, V: purchaseValue(params, n) });

  return {
    points: [...vPoints, ...points],
    breakpoints: params.tiers
      .filter((t) => t.upper !== null)
      .map((t) => ({ j: t.j, Q: t.upper as number, K: costAt(params, t.upper as number).total, V: purchaseValue(params, t.upper as number) })),
    qMin,
    qMax,
    best: { Q: best.Q, K: best.cost.total, V: best.cost.V },
  };
}
