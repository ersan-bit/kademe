// Sayı ayrıştırma ve biçimlendirme yardımcıları. Biçim etkin dile göredir (src/i18n);
// rakamlar her dilde Latin rakamlarıdır. Türkçede: 309.165,15 — İngilizcede: 309,165.15
import { getLocale, onLanguageChange } from '../i18n';

export type DecimalSep = ',' | '.';

const sepCache = new Map<string, DecimalSep>();
/** Etkin dilin ondalık ayırıcısı */
export function decimalSep(locale = getLocale()): DecimalSep {
  let d = sepCache.get(locale);
  if (!d) {
    const part = new Intl.NumberFormat(locale).formatToParts(1.5).find((x) => x.type === 'decimal')?.value;
    d = part === ',' ? ',' : '.';
    sepCache.set(locale, d);
  }
  return d;
}

/**
 * Yazılmış bir sayıyı ayrıştırır. dec, ondalık ayırıcıdır (varsayılan: etkin dilinki); diğer
 * işaret (nokta veya virgül) binlik ayırıcı kabul edilir. Türkçe (dec = ","):
 *  - "300.000"   → 300000  (nokta binlik ayırıcı)
 *  - "0,10"      → 0.1     (virgül ondalık ayırıcı)
 *  - "6.546,54"  → 6546.54
 *  - "1 250,5"   → 1250.5  (boşluk binlik ayırıcı)
 *  - "0.10"      → 0.1     (tek nokta ve 3 haneli grup değilse ondalık kabul edilir)
 *  - "%20"       → 20
 * İngilizce (dec = ".") aynı kurallarla, virgül ve noktanın rolleri değişmiş olarak çalışır;
 * Hint gruplaması ("3,09,165.5") da kabul edilir.
 * Geçersiz girdide NaN, boş girdide null döner.
 */
export function parseNumber(raw: string, dec: DecimalSep = decimalSep()): number | null {
  if (raw == null) return null;
  let s = String(raw)
    .trim()
    .replace(/[\s\u00a0\u202f\u2009%٪\u200e\u200f\u061c]/g, '');
  if (s === '') return null;
  // Unicode eksi işareti
  s = s.replace(/−/g, '-');
  if (!/^[-+]?[0-9.,]+$/.test(s)) return Number.NaN;
  const sign = s.startsWith('-') ? -1 : 1;
  s = s.replace(/^[-+]/, '');
  if (s === '' || /^[.,]+$/.test(s)) return Number.NaN;

  const grp = dec === ',' ? '.' : ',';
  const esc = (c: string) => (c === '.' ? '\\.' : c);
  // Binlik gruplama: 3'lü gruplar veya Hint usulü (önce 2'li, en sonda 3'lü)
  const grouped = new RegExp(`^\\d{1,3}(${esc(grp)}\\d{3})+$|^\\d{1,2}(${esc(grp)}\\d{2})*${esc(grp)}\\d{3}$`);
  let normalized: string;
  if (s.includes(dec)) {
    // Ondalık ayırıcı var; diğer işaret binlik ayırıcıdır.
    if (s.split(dec).length > 2) return Number.NaN;
    const [intPart, fracPart] = s.split(dec);
    if (fracPart.includes(grp)) return Number.NaN;
    if (intPart.includes(grp) && !grouped.test(intPart)) return Number.NaN;
    normalized = `${intPart.split(grp).join('') || '0'}.${fracPart}`;
  } else if (s.includes(grp)) {
    if (grouped.test(s)) {
      normalized = s.split(grp).join(''); // binlik gruplar
    } else if (s.split(grp).length === 2) {
      normalized = s.replace(grp, '.'); // tek işaret ve grup değil → ondalık
    } else {
      return Number.NaN;
    }
  } else {
    normalized = s;
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? sign * n : Number.NaN;
}

/** Türkçe yazılmış sayı (çevrimiçi yarışma ve eski kayıtlar için) */
export const parseTrNumber = (raw: string) => parseNumber(raw, ',');

const fmtCache = new Map<string, Intl.NumberFormat>();
onLanguageChange(() => fmtCache.clear());
function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: min, maximumFractionDigits: max });
    fmtCache.set(key, f);
  }
  return f;
}

/** Sayıyı etkin dile göre biçimlendirir: 309165.15 → "309.165,15" (Türkçe) */
export function fmt(n: number, minDigits = 2, maxDigits = minDigits): string {
  if (n === Infinity) return '∞';
  if (!Number.isFinite(n)) return '—';
  const out = nf(minDigits, maxDigits).format(Object.is(n, -0) ? 0 : n);
  return out.replace(/[\u200e\u200f\u061c]/g, '').replace('-', '−');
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
/** Yüzde (ondalık değeri alır): 0.0725 → "%7,25" (Türkçe), "7.25%" (İngilizce) */
export function fmtPct(ratio: number, digits = 2): string {
  if (!Number.isFinite(ratio)) return fmt(ratio);
  const out = new Intl.NumberFormat(getLocale(), { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    Object.is(ratio, -0) ? 0 : ratio,
  );
  return out.replace(/[\u200e\u200f\u061c]/g, '').replace('-', '−');
}

/** Bir değeri giriş alanına yazılabilecek biçime çevirir (etkin dilde, binlik ayırıcılı). */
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

/** Tarih ve saat biçimlendirici (etkin dilde) */
export function dateFormat(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(getLocale(), opts);
}

/**
 * Girişlerde yazılı sayıyı bir dilin biçiminden diğerinin biçimine çevirir (dil değişince
 * kayıtlı taslaklar yeni dilde doğru okunabilsin diye). Sayı olmayan metin olduğu gibi kalır.
 */
export function convertNumberString(raw: string, from: DecimalSep, to: DecimalSep): string {
  if (from === to || typeof raw !== 'string' || raw.trim() === '') return raw;
  const n = parseNumber(raw, from);
  if (n == null || Number.isNaN(n)) return raw;
  const s = String(raw).trim();
  const pct = s.startsWith('%') ? '%' : '';
  const body = Math.abs(n).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 12 });
  const out = to === ',' ? body.replace('.', ',') : body;
  return `${n < 0 ? '-' : ''}${pct}${out}`;
}


/** Etkin dilde yüzde işareti sayıdan önce mi gelir? (Türkçe: %20, İngilizce: 20%) */
export function percentFirst(): boolean {
  const parts = new Intl.NumberFormat(getLocale(), { style: 'percent' }).formatToParts(0.2);
  const pi = parts.findIndex((x) => x.type === 'percentSign');
  const ni = parts.findIndex((x) => x.type === 'integer');
  return pi >= 0 && ni >= 0 && pi < ni;
}
