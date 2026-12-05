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
export type HPeriod = 'aylik' | 'yillik';

export interface UnitDef {
  id: Exclude<Unit, 'ozel'>;
  /** Metinlerde ve formüllerde kullanılan kısa ad */
  label: string;
  /** Seçim listesinde görünen ad */
  name: string;
  /** Sipariş adımı (en küçük sipariş artışı) */
  step: number;
  group: 'Sayılabilir' | 'Kütle' | 'Uzunluk' | 'Alan' | 'Hacim';
}

/** Hazır birim kataloğu; "ozel" (Diğer) seçildiğinde ad ve adımı kullanıcı yazar. */
export const UNITS: UnitDef[] = [
  { id: 'adet', label: 'adet', name: 'Adet', step: 1, group: 'Sayılabilir' },
  { id: 'koli', label: 'koli', name: 'Koli', step: 1, group: 'Sayılabilir' },
  { id: 'paket', label: 'paket', name: 'Paket', step: 1, group: 'Sayılabilir' },
  { id: 'kutu', label: 'kutu', name: 'Kutu', step: 1, group: 'Sayılabilir' },
  { id: 'palet', label: 'palet', name: 'Palet', step: 1, group: 'Sayılabilir' },
  { id: 'rulo', label: 'rulo', name: 'Rulo', step: 1, group: 'Sayılabilir' },
  { id: 'cift', label: 'çift', name: 'Çift', step: 1, group: 'Sayılabilir' },
  { id: 'takim', label: 'takım', name: 'Takım', step: 1, group: 'Sayılabilir' },
  { id: 'top', label: 'top', name: 'Top (kumaş)', step: 1, group: 'Sayılabilir' },
  { id: 'gram', label: 'gram', name: 'Gram', step: 1, group: 'Kütle' },
  { id: 'kg', label: 'kg', name: 'Kilogram', step: 0.01, group: 'Kütle' },
  { id: 'ton', label: 'ton', name: 'Ton', step: 0.001, group: 'Kütle' },
  { id: 'metre', label: 'metre', name: 'Metre', step: 0.01, group: 'Uzunluk' },
  { id: 'm2', label: 'm²', name: 'Metrekare (m²)', step: 0.01, group: 'Alan' },
  { id: 'litre', label: 'litre', name: 'Litre', step: 0.01, group: 'Hacim' },
  { id: 'm3', label: 'm³', name: 'Metreküp (m³)', step: 0.001, group: 'Hacim' },
];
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
  step: number; // sipariş adımı
  currency: Currency;
  D: number; // birim/yıl
  A1: number; // para/parti
  A2: number; // para/parti
  iPercent: number; // %/yıl
  h: number; // girilen değer
  hPeriod: HPeriod; // h aylık mı yıllık mı girildi
  tiers: TierInput[];
}

/** Hesapta kullanılan kademe bilgisi */
export interface Tier {
  j: number; // 1 tabanlı kademe numarası
  lower: number; // Nⱼ₋₁
  upper: number | null; // Nⱼ (null = ∞)
  price: number; // cⱼ
  Vlower: number; // V(Nⱼ₋₁)
  F: number; // Fⱼ = V(Nⱼ₋₁) − cⱼ·Nⱼ₋₁
}

/** Hesaba hazır parametreler (yıllık ve ondalık) */
export interface Params {
  unit: Unit;
  unitLabel: string;
  currency: Currency;
  step: number; // sipariş adımı
  decimals: number; // adımın ondalık hane sayısı
  D: number;
  A1: number;
  A2: number;
  A: number; // A₁ + A₂
  i: number; // ondalık
  iPercent: number;
  h: number; // yıllık
  hEntered: number;
  hPeriod: HPeriod;
  tiers: Tier[];
}

/** K(Q) maliyet dökümü */
export interface CostBreakdown {
  Q: number;
  tierJ: number;
  V: number; // V(Q)
  avgUnitCost: number; // c̄(Q) = V(Q)/Q
  ordersPerYear: number; // D/Q
  avgStock: number; // Q/2
  ordering: number; // A₁D/Q
  extraLot: number; // A₂D/Q
  purchase: number; // D·V(Q)/Q
  holding: number; // i·V(Q)/2
  storage: number; // h·Q/2
  total: number; // K(Q)
}

export type CandidateSource = 'asagi' | 'yukari' | 'alt-sinir' | 'ust-sinir' | 'kirilma';

export interface Candidate {
  Q: number;
  tierJ: number;
  sources: CandidateSource[];
  cost: CostBreakdown;
  isBest: boolean;
}

export interface TierAnalysis {
  tier: Tier;
  denom: number; // icⱼ + h
  numer: number; // 2D(A + Fⱼ)
  Q0: number; // teorik Qⱼ°
  inRange: boolean; // Nⱼ₋₁ < Qⱼ° ≤ Nⱼ
  validLow: number; // Nⱼ₋₁ + adım
  validHigh: number | null; // Nⱼ
  floorQ: number; // Qⱼ° aşağı yuvarlanmış
  ceilQ: number; // Qⱼ° yukarı yuvarlanmış
  candidates: Candidate[]; // bu kademenin geçerli adayları (Q'ya göre artan)
  bestInTier: Candidate;
}

export interface OptimizationResult {
  params: Params;
  tiers: TierAnalysis[];
  candidates: Candidate[]; // tüm adaylar, Q'ya göre artan
  best: Candidate;
  bestTier: Tier;
}

export interface ReferenceComparison {
  reference: OptimizationResult; // indirimsiz (tüm miktarlara c₁)
  savings: number; // K_ref − K(Q*)
  savingsPct: number; // savings / K_ref
}
