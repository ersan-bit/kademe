// Kullanıcı taslağını (metin alanları) doğrular ve ModelInput'a çevirir.

import type { Currency, ModelInput, StockBasis, TierInput, Unit } from './types';
import { CURRENCY_LABEL, genericUnitLabel, unitDef } from './types';
import { isWhole } from './engine';
import { fmt, parseNumber } from './format';
import { t } from '../i18n';

export interface TierDraft {
  id: string;
  upper: string;
  unlimited: boolean;
  price: string;
}

export interface AnalysisDraft {
  productName: string;
  productCode: string;
  unit: Unit;
  /** Yalnız unit = 'ozel' iken: birimin adı (özel birim sayılabilir kabul edilir) */
  customUnitLabel: string;
  currency: Currency;
  D: string;
  A1: string;
  A2: string;
  i: string;
  /** Stok bulundurma maliyetinin hesaplandığı stok düzeyi: ortalama (Ī) veya en büyük (I_enb) */
  stockBasis: StockBasis;
  tiers: TierDraft[];
  /** Teslim süresi L (gün); boş bırakılabilir (o zaman yeniden sipariş noktası hesaplanmaz) */
  L: string;
  /** Yıllık çalışma günü G (gün/yıl) */
  G: string;
  /**
   * Eski sürümde girilmiş birim depolama maliyeti (h > 0) kaldırıldıysa kullanıcıya gösterilen
   * değerin metni (ör. "0,1 TL/adet/ay"); yoksa boş.
   */
  legacyH: string;
}

export type FieldKey = 'D' | 'A1' | 'A2' | 'i' | 'L' | 'G' | 'customUnitLabel';

export interface ValidationResult {
  ok: boolean;
  input: ModelInput | null;
  fieldErrors: Partial<Record<FieldKey, string>>;
  tierErrors: { upper?: string; price?: string }[];
  generalErrors: string[];
}

let idCounter = 0;
export function newTierId(): string {
  idCounter += 1;
  return `k${Date.now().toString(36)}${idCounter}`;
}

/** Yeni analizin birim ve para birimi varsayılanları (Ayarlar'dan gelir) */
export interface DraftDefaults {
  unit: Unit;
  customUnitLabel: string;
  currency: Currency;
}

export const BUILTIN_DEFAULTS: DraftDefaults = { unit: 'adet', customUnitLabel: '', currency: 'TRY' };

export function emptyDraft(defaults: DraftDefaults = BUILTIN_DEFAULTS): AnalysisDraft {
  return {
    productName: '',
    productCode: '',
    unit: defaults.unit,
    customUnitLabel: defaults.customUnitLabel,
    currency: defaults.currency,
    D: '',
    A1: '',
    A2: '0',
    i: '',
    stockBasis: 'ortalama',
    tiers: [{ id: newTierId(), upper: '', unlimited: true, price: '' }],
    L: '',
    G: '365',
    legacyH: '',
  };
}

/**
 * Eski sürümlerde kaydedilmiş taslakları bugünkü yapıya getirir: eksik alanlar
 * tamamlanır, tanınmayan birim veya para birimi varsayılana döner.
 */
export function normalizeDraft(raw: unknown): AnalysisDraft {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<AnalysisDraft> & { h?: unknown; hPeriod?: unknown };
  const base = emptyDraft();
  const str = (v: unknown, fb: string) => (typeof v === 'string' ? v : fb);
  const unit = d.unit === 'ozel' || unitDef(String(d.unit)) ? (d.unit as Unit) : base.unit;
  const currency = d.currency && d.currency in CURRENCY_LABEL ? d.currency : base.currency;
  const tiers = Array.isArray(d.tiers)
    ? d.tiers.map((tr) => ({
        id: str(tr?.id, newTierId()),
        upper: str(tr?.upper, ''),
        unlimited: !!tr?.unlimited,
        price: str(tr?.price, ''),
      }))
    : base.tiers;
  return {
    productName: str(d.productName, ''),
    productCode: str(d.productCode, ''),
    unit,
    customUnitLabel: str(d.customUnitLabel, ''),
    currency,
    D: str(d.D, ''),
    A1: str(d.A1, ''),
    A2: str(d.A2, '0'),
    i: str(d.i, ''),
    stockBasis: d.stockBasis === 'enb' ? 'enb' : 'ortalama',
    tiers: tiers.length ? tiers : base.tiers,
    L: str(d.L, ''),
    G: str(d.G, '365'),
    legacyH: typeof d.legacyH === 'string' ? d.legacyH : legacyHText(d, unit, currency),
  };
}

/**
 * 1.2.1 ve öncesinde girilebilen birim depolama maliyeti h artık girdi değildir (h = i·V(Q)/Q).
 * Eski kayıtta h > 0 girilmişse kullanıcıya bildirmek için değerin metnini döndürür; yoksa ''.
 */
function legacyHText(d: { h?: unknown; hPeriod?: unknown; customUnitLabel?: unknown }, unit: Unit, currency: Currency): string {
  if (typeof d.h !== 'string') return '';
  // Eski kayıtlar yalnız Türkçe sürümde yazıldığından değer Türkçe biçimde okunur.
  const v = parseNumber(d.h, ',');
  if (v === null || Number.isNaN(v) || !(v > 0)) return '';
  const unitLabel = draftUnitLabel({ unit, customUnitLabel: typeof d.customUnitLabel === 'string' ? d.customUnitLabel : '' });
  return t(d.hPeriod === 'aylik' ? 'validate.legacyHMonthly' : 'validate.legacyHYearly', {
    value: d.h.trim(),
    cur: CURRENCY_LABEL[currency],
    unit: unitLabel,
  });
}

/** Taslağın birim adı (özel birimde kullanıcının yazdığı ad; boşsa genel ad, Türkçede "birim") */
export function draftUnitLabel(d: Pick<AnalysisDraft, 'unit' | 'customUnitLabel'>): string {
  if (d.unit === 'ozel') return d.customUnitLabel.trim() || genericUnitLabel();
  return unitDef(d.unit)?.label ?? genericUnitLabel();
}

/** Özel birim adındaki karakter sınırı */
export const CUSTOM_UNIT_MAX = 16;

/** Taslağın birimi sayılabilir mi (miktarlar tam sayı)? Özel birim sayılabilir kabul edilir. */
export function draftInteger(d: Pick<AnalysisDraft, 'unit'>): boolean {
  if (d.unit === 'ozel') return true;
  return unitDef(d.unit)?.integer ?? true;
}

/** Taslağın para birimi kısaltması */
export const draftCurrencyLabel = (d: Pick<AnalysisDraft, 'currency'>) => CURRENCY_LABEL[d.currency] ?? d.currency;

function numField(
  raw: string,
  label: string,
  rule: 'positive' | 'nonnegative',
): { value: number | null; error?: string } {
  const v = parseNumber(raw);
  if (v === null) return { value: null, error: t('validate.fieldRequired', { label }) };
  if (Number.isNaN(v)) return { value: null, error: t('validate.invalidNumberExample') };
  if (rule === 'positive' && !(v > 0)) return { value: null, error: t('validate.fieldPositive', { label }) };
  if (rule === 'nonnegative' && v < 0) return { value: null, error: t('validate.fieldNonNegative', { label }) };
  return { value: v };
}

export function validateDraft(d: AnalysisDraft): ValidationResult {
  const fieldErrors: ValidationResult['fieldErrors'] = {};
  const generalErrors: string[] = [];
  const integer = draftInteger(d);
  const unitLabel = draftUnitLabel(d);
  if (d.unit === 'ozel') {
    const lbl = d.customUnitLabel.trim();
    if (!lbl) fieldErrors.customUnitLabel = t('validate.customUnitRequired');
    else if (lbl.length > CUSTOM_UNIT_MAX) fieldErrors.customUnitLabel = t('validate.customUnitTooLong', { max: CUSTOM_UNIT_MAX });
  }

  const D = numField(d.D, t('validate.labelD'), 'positive');
  const A1 = numField(d.A1, t('validate.labelA1'), 'nonnegative');
  const A2 = numField(d.A2, t('validate.labelA2'), 'nonnegative');
  const i = numField(d.i, t('validate.labelI'), 'positive');
  if (D.error) fieldErrors.D = D.error;
  // Teslim süresi isteğe bağlıdır; boşsa yeniden sipariş noktası hesaplanmaz.
  const L = d.L.trim() === '' ? { value: null as number | null } : numField(d.L, t('validate.labelL'), 'nonnegative');
  const G = numField(d.G, t('validate.labelG'), 'positive');
  if (L.error) fieldErrors.L = L.error;
  if (G.error) fieldErrors.G = G.error;
  else if ((G.value as number) > 366) fieldErrors.G = t('validate.yearDaysMax');
  if (A1.error) fieldErrors.A1 = A1.error;
  if (A2.error) fieldErrors.A2 = A2.error;
  if (i.error) fieldErrors.i = i.error;
  // A = A₁ + A₂ > 0: sipariş başına sabit maliyet olmazsa en iyi miktar sıfıra gider.
  if (A1.value !== null && A2.value !== null && !(A1.value + A2.value > 0)) {
    const msg = t('validate.fixedCostZero');
    fieldErrors.A1 = msg;
    fieldErrors.A2 = msg;
  }

  const tierErrors: ValidationResult['tierErrors'] = d.tiers.map(() => ({}));
  const tiers: TierInput[] = [];
  let prevUpper = 0;
  let prevPrice: number | null = null;
  let tiersOk = true;

  if (d.tiers.length === 0) {
    generalErrors.push(t('validate.noTiers'));
    tiersOk = false;
  }

  d.tiers.forEach((tier, idx) => {
    const isLast = idx === d.tiers.length - 1;
    const err = tierErrors[idx];
    let upper: number | null = null;

    if (isLast && tier.unlimited) {
      upper = null;
    } else if (!isLast && tier.unlimited) {
      err.upper = t('validate.onlyLastUnlimited');
    } else {
      const u = parseNumber(tier.upper);
      if (u === null) err.upper = t('validate.upperRequired');
      else if (Number.isNaN(u)) err.upper = t('validate.invalidNumber');
      else if (!(u > 0)) err.upper = t('validate.upperPositive');
      else if (integer && !isWhole(u)) err.upper = t('validate.upperNotInteger', { unit: unitLabel });
      else if (u <= prevUpper + 1e-9) err.upper = t('validate.upperNotIncreasing', { prev: fmt(prevUpper, 0, 2) });
      else upper = u;
      if (isLast && !err.upper) err.upper = t('validate.lastMustBeUnlimited');
    }

    const p = parseNumber(tier.price);
    let price: number | null = null;
    if (p === null) err.price = t('validate.priceRequired');
    else if (Number.isNaN(p)) err.price = t('validate.invalidNumber');
    else if (!(p > 0)) err.price = t('validate.pricePositive');
    else if (prevPrice !== null && p > prevPrice + 1e-12) err.price = t('validate.priceIncreasing', { prev: fmt(prevPrice, 2, 4) });
    else price = p;

    if (err.upper || err.price) tiersOk = false;
    if (upper !== null) prevUpper = upper;
    if (price !== null) prevPrice = price;
    tiers.push({ upper, price: price ?? 0 });
  });

  const ok = Object.keys(fieldErrors).length === 0 && tiersOk && generalErrors.length === 0;
  const input: ModelInput | null = ok
    ? {
        unit: d.unit,
        unitLabel,
        integer,
        currency: d.currency,
        D: D.value as number,
        A1: A1.value as number,
        A2: A2.value as number,
        iPercent: i.value as number,
        stockBasis: d.stockBasis === 'enb' ? 'enb' : 'ortalama',
        tiers,
        leadDays: L.value,
        yearDays: G.value as number,
      }
    : null;
  return { ok, input, fieldErrors, tierErrors, generalErrors };
}
