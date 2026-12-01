// KADEME hesap motoru veri tipleri

export type Unit = 'adet' | 'kg' | 'metre';
export type Currency = 'TRY' | 'USD';
export type HPeriod = 'aylik' | 'yillik';

export const UNIT_STEP: Record<Unit, number> = { adet: 1, kg: 0.01, metre: 0.01 };
export const UNIT_LABEL: Record<Unit, string> = { adet: 'adet', kg: 'kg', metre: 'metre' };
export const CURRENCY_LABEL: Record<Currency, string> = { TRY: 'TL', USD: 'USD' };

/** Bir fiyat kademesi: upper = Nⱼ (kümülatif üst sınır), null = ∞ */
export interface TierInput {
  upper: number | null;
  price: number;
}

/** Doğrulanmış sayısal model girdisi (kullanıcı birimleriyle) */
export interface ModelInput {
  unit: Unit;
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
