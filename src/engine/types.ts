// KADEME hesap motoru veri tipleri

export type Unit =
  | 'adet'
  | 'koli'
  | 'paket'
  | 'kutu'
  | 'palet'
  | 'rulo'
  | 'cift'
  | 'takim'
  | 'top'
  | 'gram'
  | 'kg'
  | 'ton'
  | 'metre'
  | 'm2'
  | 'litre'
  | 'm3'
  | 'ozel';
export type Currency = 'TRY' | 'USD' | 'EUR' | 'GBP' | 'CHF' | 'JPY' | 'CNY';
/** Stok bulundurma maliyetinin hesaplandığı stok düzeyi: ortalama stok Ī = Q/2 veya en büyük stok I_enb = Q */
export type StockBasis = 'ortalama' | 'enb';

export interface UnitDef {
  id: Exclude<Unit, 'ozel'>;
  /** Metinlerde ve formüllerde kullanılan kısa ad */
  label: string;
  /** Seçim listesinde görünen ad */
  name: string;
  /** Sayılabilir birim mi? Evetse sipariş miktarı tam sayıdır; değilse ondalıklı olabilir. */
  integer: boolean;
  group: 'Sayılabilir' | 'Kütle' | 'Uzunluk' | 'Alan' | 'Hacim';
}

/** Hazır birim kataloğu; "ozel" (Diğer) seçildiğinde birimin adını kullanıcı yazar ve sayılabilir kabul edilir. */
export const UNITS: UnitDef[] = [
  { id: 'adet', label: 'adet', name: 'Adet', integer: true, group: 'Sayılabilir' },
  { id: 'koli', label: 'koli', name: 'Koli', integer: true, group: 'Sayılabilir' },
  { id: 'paket', label: 'paket', name: 'Paket', integer: true, group: 'Sayılabilir' },
  { id: 'kutu', label: 'kutu', name: 'Kutu', integer: true, group: 'Sayılabilir' },
  { id: 'palet', label: 'palet', name: 'Palet', integer: true, group: 'Sayılabilir' },
  { id: 'rulo', label: 'rulo', name: 'Rulo', integer: true, group: 'Sayılabilir' },
  { id: 'cift', label: 'çift', name: 'Çift', integer: true, group: 'Sayılabilir' },
  { id: 'takim', label: 'takım', name: 'Takım', integer: true, group: 'Sayılabilir' },
  { id: 'top', label: 'top', name: 'Top (kumaş)', integer: true, group: 'Sayılabilir' },
  { id: 'gram', label: 'gram', name: 'Gram', integer: true, group: 'Kütle' },
  { id: 'kg', label: 'kg', name: 'Kilogram', integer: false, group: 'Kütle' },
  { id: 'ton', label: 'ton', name: 'Ton', integer: false, group: 'Kütle' },
  { id: 'metre', label: 'metre', name: 'Metre', integer: false, group: 'Uzunluk' },
  { id: 'm2', label: 'm²', name: 'Metrekare (m²)', integer: false, group: 'Alan' },
  { id: 'litre', label: 'litre', name: 'Litre', integer: false, group: 'Hacim' },
  { id: 'm3', label: 'm³', name: 'Metreküp (m³)', integer: false, group: 'Hacim' },
];

/** Ondalıklı (ölçülebilir) birimlerde miktarların gösterildiği en çok ondalık hane */
export const CONTINUOUS_DECIMALS = 3;
export const UNIT_GROUPS: UnitDef['group'][] = ['Sayılabilir', 'Kütle', 'Uzunluk', 'Alan', 'Hacim'];

export const CURRENCIES: { id: Currency; label: string; name: string }[] = [
  { id: 'TRY', label: 'TL', name: 'Türk lirası' },
  { id: 'USD', label: 'USD', name: 'ABD doları' },
  { id: 'EUR', label: 'EUR', name: 'Avro' },
  { id: 'GBP', label: 'GBP', name: 'İngiliz sterlini' },
  { id: 'CHF', label: 'CHF', name: 'İsviçre frangı' },
  { id: 'JPY', label: 'JPY', name: 'Japon yeni' },
  { id: 'CNY', label: 'CNY', name: 'Çin yuanı' },
];

export const CURRENCY_LABEL = Object.fromEntries(CURRENCIES.map((c) => [c.id, c.label])) as Record<Currency, string>;

/** Hazır birimin tanımı; "ozel" veya tanınmayan değerde undefined */
export function unitDef(u: string): UnitDef | undefined {
  return UNITS.find((x) => x.id === u);
}

/** Bir fiyat kademesi: upper = Nⱼ (kümülatif üst sınır), null = ∞ */
export interface TierInput {
  upper: number | null;
  price: number;
}

/** Doğrulanmış sayısal model girdisi (kullanıcı birimleriyle) */
export interface ModelInput {
  unit: Unit;
  unitLabel: string; // birimin metinlerdeki adı (özel birimde kullanıcının yazdığı)
  integer: boolean; // sayılabilir birim: miktarlar tam sayı
  currency: Currency;
  D: number; // birim/yıl
  A1: number; // para/parti
  A2: number; // para/parti
  iPercent: number; // %/yıl
  stockBasis: StockBasis; // stok maliyetinin hesaplandığı stok düzeyi
  tiers: TierInput[];
  /** Teslim süresi L (gün); girilmediyse null: yeniden sipariş noktası hesaplanmaz */
  leadDays?: number | null;
  /** Yıllık çalışma günü G (varsayılan 365); sipariş aralığı ve R bu gün sayısıyla hesaplanır */
  yearDays?: number;
}

/** Hesapta kullanılan kademe bilgisi */
export interface Tier {
  j: number; // 1 tabanlı kademe numarası
  lower: number; // Nⱼ₋₁
  upper: number | null; // Nⱼ (null = ∞)
  price: number; // cⱼ
  Vlower: number; // V(Nⱼ₋₁)
  F: number; // V(Nⱼ₋₁) − cⱼ·Nⱼ₋₁ (yalnız kod içi yardımcı değişken; arayüzde açık yazılır)
}

/** Hesaba hazır parametreler (yıllık ve ondalık) */
export interface Params {
  unit: Unit;
  unitLabel: string;
  currency: Currency;
  integer: boolean; // sayılabilir birim: Q tam sayıya yuvarlanır
  decimals: number; // miktarların gösterimdeki en çok ondalık hanesi (0 veya 3)
  D: number;
  A1: number;
  A2: number;
  A: number; // A₁ + A₂
  i: number; // ondalık
  iPercent: number;
  stockBasis: StockBasis;
  tiers: Tier[];
  leadDays: number | null; // L (gün) veya null
  yearDays: number; // G (gün/yıl)
}

/** K(Q) maliyet dökümü */
export interface CostBreakdown {
  Q: number;
  tierJ: number;
  V: number; // V(Q)
  avgUnitCost: number; // c̄(Q) = V(Q)/Q
  hQ: number; // h(Q) = i·c̄(Q) = i·V(Q)/Q (yıllık birim stok bulundurma maliyeti)
  ordersPerYear: number; // D/Q
  stock: number; // stok maliyetinin hesaplandığı stok düzeyi: Ī = Q/2 veya I_enb = Q
  ordering: number; // A₁D/Q
  extraLot: number; // A₂D/Q
  purchase: number; // D·V(Q)/Q
  holding: number; // h(Q)·Ī = i·V(Q)/2 veya h(Q)·I_enb = i·V(Q)
  total: number; // K(Q)
}

/** Adayın kaynağı: Qⱼ⁰'ın aşağı/yukarı tam sayıya yuvarlanması ya da (ondalıklı birimde) kendisi */
export type CandidateSource = 'asagi' | 'yukari' | 'teorik';

export interface Candidate {
  Q: number;
  tierJ: number; // adayı üreten kademe (Qⱼ⁰'ı kendi aralığında olan j)
  sources: CandidateSource[];
  cost: CostBreakdown;
  isBest: boolean;
}

export interface TierAnalysis {
  tier: Tier;
  denom: number; // icⱼ
  numer: number; // ortalama stokta 2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁], en büyük stokta D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]
  Q0: number; // teorik Qⱼ⁰
  inRange: boolean; // Nⱼ₋₁ < Qⱼ⁰ ≤ Nⱼ: geçerli (gerçekleşebilir) çözüm
  floorQ: number | null; // sayılabilir birimde ⌊Qⱼ⁰⌋ (yalnız aralıktaysa)
  ceilQ: number | null; // sayılabilir birimde ⌈Qⱼ⁰⌉ (yalnız aralıktaysa)
  candidates: Candidate[]; // bu kademenin adayları; Qⱼ⁰ aralık dışındaysa boş
  bestInTier: Candidate | null; // Qⱼ⁰ aralık dışındaysa null
}

export interface OptimizationResult {
  params: Params;
  tiers: TierAnalysis[];
  candidates: Candidate[]; // tüm adaylar, Q'ya göre artan
  best: Candidate;
  bestTier: Tier; // Q*'ın düştüğü kademe aralığı
}

export interface ReferenceComparison {
  reference: OptimizationResult; // indirimsiz (tüm miktarlara c₁)
  savings: number; // K_ref − K(Q*)
  savingsPct: number; // savings / K_ref
}
