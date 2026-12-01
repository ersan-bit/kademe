// Kullanıcı taslağını (metin alanları) doğrular ve ModelInput'a çevirir.

import type { Currency, HPeriod, ModelInput, TierInput, Unit } from './types';
import { UNIT_LABEL, UNIT_STEP } from './types';
import { isOnStep } from './engine';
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
  currency: Currency;
  D: string;
  A1: string;
  A2: string;
  i: string;
  h: string;
  hPeriod: HPeriod;
  tiers: TierDraft[];
}

export type FieldKey = 'D' | 'A1' | 'A2' | 'i' | 'h';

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

export function emptyDraft(): AnalysisDraft {
  return {
    productName: '',
    productCode: '',
    unit: 'adet',
    currency: 'TRY',
    D: '',
    A1: '',
    A2: '0',
    i: '',
    h: '0',
    hPeriod: 'yillik',
    tiers: [{ id: newTierId(), upper: '', unlimited: true, price: '' }],
  };
}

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
  const step = UNIT_STEP[d.unit];

  const D = numField(d.D, 'Yıllık gereksinim (D)', 'positive');
  const A1 = numField(d.A1, 'Sipariş verme maliyeti (A₁)', 'positive');
  const A2 = numField(d.A2, 'İlave parti maliyeti (A₂)', 'nonnegative');
  const i = numField(d.i, 'Stokta bulundurma oranı (i)', 'nonnegative');
  const h = numField(d.h, 'Birim depolama maliyeti (h)', 'nonnegative');
  if (D.error) fieldErrors.D = D.error;
  if (A1.error) fieldErrors.A1 = A1.error;
  if (A2.error) fieldErrors.A2 = A2.error;
  if (i.error) fieldErrors.i = i.error;
  if (h.error) fieldErrors.h = h.error;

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
      else if (!isOnStep(u, step))
        err.upper = `Üst sınır sipariş adımına (${fmt(step, 0, 2)} ${UNIT_LABEL[d.unit]}) uymalı.`;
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

  // icⱼ + h > 0 kontrolü (fiyatlar artmadığından en küçük değer son kademededir)
  if (i.value !== null && h.value !== null && tiersOk) {
    const hAnnual = d.hPeriod === 'aylik' ? h.value * 12 : h.value;
    const minDenom = Math.min(...tiers.map((t) => (i.value as number) / 100 * t.price + hAnnual));
    if (!(minDenom > 0)) {
      const msg = 'i ve h aynı anda sıfır olamaz: her kademede icⱼ + h pozitif olmalı.';
      fieldErrors.i = fieldErrors.i ?? msg;
      fieldErrors.h = fieldErrors.h ?? msg;
    }
  }

  const ok = Object.keys(fieldErrors).length === 0 && tiersOk && generalErrors.length === 0;
  const input: ModelInput | null = ok
    ? {
        unit: d.unit,
        currency: d.currency,
        D: D.value as number,
        A1: A1.value as number,
        A2: A2.value as number,
        iPercent: i.value as number,
        h: h.value as number,
        hPeriod: d.hPeriod,
        tiers,
      }
    : null;
  return { ok, input, fieldErrors, tierErrors, generalErrors };
}
