// Kullanıcı taslağını (metin alanları) doğrular ve ModelInput'a çevirir.

import type { Currency, ModelInput, StockBasis, TierInput, Unit } from './types';
import { CURRENCY_LABEL, unitDef } from './types';
import { isWhole } from './engine';
import { fmt, parseTrNumber } from './format';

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
    ? d.tiers.map((t) => ({
        id: str(t?.id, newTierId()),
        upper: str(t?.upper, ''),
        unlimited: !!t?.unlimited,
        price: str(t?.price, ''),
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
  const v = parseTrNumber(d.h);
  if (v === null || Number.isNaN(v) || !(v > 0)) return '';
  const unitLabel = draftUnitLabel({ unit, customUnitLabel: typeof d.customUnitLabel === 'string' ? d.customUnitLabel : '' });
  return `${d.h.trim()} ${CURRENCY_LABEL[currency]}/${unitLabel}/${d.hPeriod === 'aylik' ? 'ay' : 'yıl'}`;
}

/** Taslağın birim adı (özel birimde kullanıcının yazdığı ad; boşsa "birim") */
export function draftUnitLabel(d: Pick<AnalysisDraft, 'unit' | 'customUnitLabel'>): string {
  if (d.unit === 'ozel') return d.customUnitLabel.trim() || 'birim';
  return unitDef(d.unit)?.label ?? 'birim';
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
  const v = parseTrNumber(raw);
  if (v === null) return { value: null, error: `${label} giriniz.` };
  if (Number.isNaN(v)) return { value: null, error: 'Geçerli bir sayı giriniz (ör. 1.250,50).' };
  if (rule === 'positive' && !(v > 0)) return { value: null, error: `${label} sıfırdan büyük olmalı.` };
  if (rule === 'nonnegative' && v < 0) return { value: null, error: `${label} negatif olamaz; sıfır veya pozitif giriniz.` };
  return { value: v };
}

export function validateDraft(d: AnalysisDraft): ValidationResult {
  const fieldErrors: ValidationResult['fieldErrors'] = {};
  const generalErrors: string[] = [];
  const integer = draftInteger(d);
  const unitLabel = draftUnitLabel(d);
  if (d.unit === 'ozel') {
    const lbl = d.customUnitLabel.trim();
    if (!lbl) fieldErrors.customUnitLabel = 'Birimin adını yazınız (ör. bidon).';
    else if (lbl.length > CUSTOM_UNIT_MAX) fieldErrors.customUnitLabel = `Birim adı en çok ${CUSTOM_UNIT_MAX} karakter olabilir.`;
  }

  const D = numField(d.D, 'Yıllık gereksinim (D)', 'positive');
  const A1 = numField(d.A1, 'Sipariş verme maliyeti (A₁)', 'nonnegative');
  const A2 = numField(d.A2, 'İlave parti maliyeti (A₂)', 'nonnegative');
  const i = numField(d.i, 'Yıllık stok bulundurma maliyeti oranı (i)', 'positive');
  if (D.error) fieldErrors.D = D.error;
  // Teslim süresi isteğe bağlıdır; boşsa yeniden sipariş noktası hesaplanmaz.
  const L = d.L.trim() === '' ? { value: null as number | null } : numField(d.L, 'Teslim süresi (L)', 'nonnegative');
  const G = numField(d.G, 'Yıllık çalışma günü (G)', 'positive');
  if (L.error) fieldErrors.L = L.error;
  if (G.error) fieldErrors.G = G.error;
  else if ((G.value as number) > 366) fieldErrors.G = 'Yıllık çalışma günü (G) en çok 366 olabilir.';
  if (A1.error) fieldErrors.A1 = A1.error;
  if (A2.error) fieldErrors.A2 = A2.error;
  if (i.error) fieldErrors.i = i.error;
  // A = A₁ + A₂ > 0: sipariş başına sabit maliyet olmazsa en iyi miktar sıfıra gider.
  if (A1.value !== null && A2.value !== null && !(A1.value + A2.value > 0)) {
    const msg = 'A₁ ve A₂ aynı anda sıfır olamaz: A = A₁ + A₂ sıfırdan büyük olmalı.';
    fieldErrors.A1 = msg;
    fieldErrors.A2 = msg;
  }

  const tierErrors: ValidationResult['tierErrors'] = d.tiers.map(() => ({}));
  const tiers: TierInput[] = [];
  let prevUpper = 0;
  let prevPrice: number | null = null;
  let tiersOk = true;

  if (d.tiers.length === 0) {
    generalErrors.push('En az bir fiyat kademesi tanımlayınız.');
    tiersOk = false;
  }

  d.tiers.forEach((t, idx) => {
    const isLast = idx === d.tiers.length - 1;
    const err = tierErrors[idx];
    let upper: number | null = null;

    if (isLast && t.unlimited) {
      upper = null;
    } else if (!isLast && t.unlimited) {
      err.upper = 'Yalnız son kademenin üst sınırı olmayabilir.';
    } else {
      const u = parseTrNumber(t.upper);
      if (u === null) err.upper = 'Kümülatif üst sınırı (Nⱼ) giriniz.';
      else if (Number.isNaN(u)) err.upper = 'Geçerli bir sayı giriniz.';
      else if (!(u > 0)) err.upper = 'Üst sınır sıfırdan büyük olmalı.';
      else if (integer && !isWhole(u))
        err.upper = `${unitLabel} sayılabilir bir birim; üst sınır tam sayı olmalı.`;
      else if (u <= prevUpper + 1e-9)
        err.upper = `Üst sınır bir önceki sınırdan (${fmt(prevUpper, 0, 2)}) büyük olmalı.`;
      else upper = u;
      if (isLast && !err.upper)
        err.upper = 'Son kademenin üst sınırı ∞ olmalı: “Üst sınır yok” seçeneğini işaretleyin veya yeni kademe ekleyin.';
    }

    const p = parseTrNumber(t.price);
    let price: number | null = null;
    if (p === null) err.price = 'Birim fiyatı (cⱼ) giriniz.';
    else if (Number.isNaN(p)) err.price = 'Geçerli bir sayı giriniz.';
    else if (!(p > 0)) err.price = 'Birim fiyat sıfırdan büyük olmalı.';
    else if (prevPrice !== null && p > prevPrice + 1e-12)
      err.price = `Fiyat önceki kademeden (${fmt(prevPrice, 2, 4)}) yüksek olamaz.`;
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
