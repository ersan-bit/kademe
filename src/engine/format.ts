// Türkçe sayı ayrıştırma ve biçimlendirme yardımcıları.

/**
 * Türkçe yazılmış bir sayıyı ayrıştırır.
 *  - "300.000"   → 300000  (nokta binlik ayırıcı)
 *  - "0,10"      → 0.1     (virgül ondalık ayırıcı)
 *  - "6.546,54"  → 6546.54
 *  - "1 250,5"   → 1250.5  (boşluk binlik ayırıcı)
 *  - "0.10"      → 0.1     (tek nokta ve 3 haneli grup değilse ondalık kabul edilir)
 *  - "%20"       → 20
 * Geçersiz girdide NaN, boş girdide null döner.
 */
export function parseTrNumber(raw: string): number | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/[\s  %]/g, '');
  if (s === '') return null;
  // Unicode eksi işareti
  s = s.replace(/−/g, '-');
  if (!/^[-+]?[0-9.,]+$/.test(s)) return Number.NaN;
  const sign = s.startsWith('-') ? -1 : 1;
  s = s.replace(/^[-+]/, '');
  if (s === '' || /^[.,]+$/.test(s)) return Number.NaN;

  let normalized: string;
  if (s.includes(',')) {
    // Virgül ondalık ayırıcıdır; noktalar binlik ayırıcıdır.
    if ((s.match(/,/g) ?? []).length > 1) return Number.NaN;
    const [intPart, fracPart] = s.split(',');
    if (intPart.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(intPart)) return Number.NaN;
    normalized = `${intPart.replace(/\./g, '') || '0'}.${fracPart}`;
  } else if (s.includes('.')) {
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, ''); // binlik gruplar
    } else if ((s.match(/\./g) ?? []).length === 1) {
      normalized = s; // tek nokta → ondalık
    } else {
      return Number.NaN;
    }
  } else {
    normalized = s;
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? sign * n : Number.NaN;
}

const fmtCache = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: min, maximumFractionDigits: max });
    fmtCache.set(key, f);
  }
  return f;
}

/** Sayıyı Türkçe biçimlendirir: 309165.15 → "309.165,15" */
export function fmt(n: number, minDigits = 2, maxDigits = minDigits): string {
  if (n === Infinity) return '∞';
  if (!Number.isFinite(n)) return '—';
  const out = nf(minDigits, maxDigits).format(Object.is(n, -0) ? 0 : n);
  return out.replace('-', '−');
}

let moneyDigits = 2;
/** Para tutarlarının ondalık hanesi (Ayarlar > Rapor bilgileri); varsayılan 2 */
export function setMoneyDigits(d: number) {
  moneyDigits = d === 0 ? 0 : 2;
}
export const getMoneyDigits = () => moneyDigits;
/** Para tutarı: ayardaki ondalık hane sayısıyla (varsayılan 2) */
export const fmtMoney = (n: number) => fmt(n, moneyDigits, moneyDigits);
/** Birim fiyat: en az 2, en çok 4 ondalık */
export const fmtPrice = (n: number) => fmt(n, 2, 4);
/** Genel sayı: gereksiz sıfırlar olmadan en çok 4 ondalık */
export const fmtNum = (n: number, max = 4) => fmt(n, 0, max);
/** Yüzde (ondalık değeri alır): 0.0725 → "%7,25" */
export const fmtPct = (ratio: number, digits = 2) => `%${fmt(ratio * 100, digits, digits)}`;

/** Bir değeri giriş alanına yazılabilecek Türkçe biçime çevirir (binlik ayırıcılı). */
export function toInputString(n: number, maxDigits = 6): string {
  return fmt(n, 0, maxDigits).replace('−', '-');
}

const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '-': '₋', '+': '₊', j: 'ⱼ',
};
/** Alt simge: sub(12) → "₁₂" */
export function sub(n: number | string): string {
  return String(n).split('').map((ch) => SUB[ch] ?? ch).join('');
}
