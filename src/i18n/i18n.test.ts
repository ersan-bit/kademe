// Dil dosyalarının tutarlılığı ve metin çözümleme testleri.
import { describe, expect, it } from 'vitest';
import { isValidElement, type ReactElement } from 'react';
import { LANGUAGES, rich, setLanguage, t, TR_DICT } from './index';
import { convertNumberString, fmt, fmtPct, parseNumber, parseTrNumber } from '../engine/format';

/** Bütün dillerin bütün bölümleri (yalnız test için hepsi birden yüklenir) */
const ALL = import.meta.glob<Record<string, string>>(['./locales/*/*.ts', '!./locales/*/index.ts'], { eager: true, import: 'default' });

function dictOf(lang: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, d] of Object.entries(ALL)) {
    const m = /\.\/locales\/([^/]+)\/([^/]+)\.ts$/.exec(path);
    if (!m || m[1] !== lang) continue;
    for (const [k, v] of Object.entries(d)) out[`${m[2]}.${k}`] = v;
  }
  return out;
}

/** Metindeki değişken adları (çoğul blokları dahil) */
function varsOf(s: string): string[] {
  const names = new Set<string>();
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') {
      if (depth === 0) {
        const m = /^\{\s*(\w+)\s*(?:,|\})/.exec(s.slice(i));
        if (m) names.add(m[1]);
      }
      depth++;
    } else if (s[i] === '}') depth = Math.max(0, depth - 1);
  }
  return [...names].sort();
}

/** Biçim etiketleri ve yuvalar (br hariç; çeviride satır kırılması değişebilir) */
function tagsOf(s: string): string[] {
  return [...s.matchAll(/<\/?([a-z][\w-]*)\s*\/?>/g)]
    .map((m) => m[1])
    .filter((x) => x !== 'br')
    .sort();
}

/** Biçim değil anlam taşıyan yuvalar: <b>, <strong> gibi biçim etiketleri çeviride değişebilir */
const STYLE_TAGS = new Set(['b', 'strong', 'em', 'i', 'u', 'code', 'kbd', 'sub', 'sup']);
const slotsOf = (s: string) => tagsOf(s).filter((x) => !STYLE_TAGS.has(x));

const OTHER = LANGUAGES.filter((l) => l.code !== 'tr').map((l) => l.code);
const PRESENT = OTHER.filter((code) => Object.keys(dictOf(code)).length > 0);

describe('Türkçe kaynak', () => {
  it('metinler yüklendi', () => {
    expect(Object.keys(TR_DICT).length).toBeGreaterThan(100);
  });
  it('boş metin yok', () => {
    expect(Object.entries(TR_DICT).filter(([, v]) => typeof v !== 'string' || v.trim() === '').map(([k]) => k)).toEqual([]);
  });
});

describe.each(PRESENT)('%s dil dosyası', (code) => {
  const d = dictOf(code);
  it('Türkçe ile aynı anahtarlar', () => {
    const missing = Object.keys(TR_DICT).filter((k) => !(k in d));
    const extra = Object.keys(d).filter((k) => !(k in TR_DICT));
    expect({ missing, extra }).toEqual({ missing: [], extra: [] });
  });
  it('aynı değişkenler', () => {
    const bad = Object.keys(TR_DICT)
      .filter((k) => k in d && varsOf(d[k]).join() !== varsOf(TR_DICT[k]).join())
      .map((k) => `${k}: ${varsOf(TR_DICT[k]).join()} ≠ ${varsOf(d[k]).join()}`);
    expect(bad).toEqual([]);
  });
  it('aynı yuvalar ve dengeli etiketler', () => {
    const bad = Object.keys(TR_DICT)
      .filter((k) => k in d)
      .filter((k) => {
        if (slotsOf(d[k]).join() !== slotsOf(TR_DICT[k]).join()) return true;
        const tags = [...d[k].matchAll(/<(\/?)([a-z][\w-]*)\s*(\/?)>/g)];
        const stack: string[] = [];
        for (const [, close, tag, self] of tags) {
          if (tag === 'br' || self) continue;
          if (!close) stack.push(tag);
          else if (stack.pop() !== tag) return true;
        }
        return stack.length > 0;
      });
    expect(bad).toEqual([]);
  });
  it('boş metin yok', () => {
    expect(Object.entries(d).filter(([, v]) => typeof v !== 'string' || v.trim() === '').map(([k]) => k)).toEqual([]);
  });
});

describe('metin çözümleme', () => {
  it('değişken ve çoğul', async () => {
    await setLanguage('tr');
    expect(t('settings.backupHint', { n: 3 })).toContain('3');
    await setLanguage('en');
    const k = Object.keys(TR_DICT)[0];
    expect(typeof t(k)).toBe('string');
    await setLanguage('tr');
  });
  it('rich: etiketler ve React değişkenleri', () => {
    const node = rich('settings.restoreFound', { file: 'x.json', n: 2 }) as ReactElement;
    expect(isValidElement(node)).toBe(true);
  });
  it('bilinmeyen anahtar kendisini döndürür', () => {
    expect(t('yok.boyle')).toBe('yok.boyle');
  });
});

describe('dile göre sayı biçimi', () => {
  it('Türkçe', async () => {
    await setLanguage('tr');
    expect(fmt(309165.15)).toBe('309.165,15');
    expect(fmtPct(0.0725)).toBe('%7,25');
    expect(parseNumber('6.546,54')).toBeCloseTo(6546.54, 10);
  });
  it('İngilizce', async () => {
    await setLanguage('en');
    expect(fmt(309165.15)).toBe('309,165.15');
    expect(fmtPct(0.0725)).toBe('7.25%');
    expect(parseNumber('6,546.54')).toBeCloseTo(6546.54, 10);
    expect(parseNumber('300,000')).toBe(300000);
    expect(parseNumber('0.10')).toBeCloseTo(0.1, 12);
    expect(parseNumber('0,5')).toBeCloseTo(0.5, 12);
    expect(parseNumber('1,2,3')).toBeNaN();
    expect(parseTrNumber('0,10')).toBeCloseTo(0.1, 12);
    await setLanguage('tr');
  });
  it('Hintçe gruplama ve Arapça işaretleri', async () => {
    await setLanguage('hi');
    expect(parseNumber(fmt(3091650.15))).toBeCloseTo(3091650.15, 6);
    await setLanguage('ar');
    expect(parseNumber(fmt(-3091650.15))).toBeCloseTo(-3091650.15, 6);
    await setLanguage('fr');
    expect(parseNumber(fmt(3091650.15))).toBeCloseTo(3091650.15, 6);
    await setLanguage('tr');
  });
  it('dil değişince yazılı sayılar çevrilir', () => {
    expect(convertNumberString('0,10', ',', '.')).toBe('0.1');
    expect(convertNumberString('1.500', ',', '.')).toBe('1500');
    expect(convertNumberString('1,500', '.', ',')).toBe('1500');
    expect(convertNumberString('12,5', ',', '.')).toBe('12.5');
    expect(convertNumberString('abc', ',', '.')).toBe('abc');
    expect(convertNumberString('', ',', '.')).toBe('');
  });
});

describe('her dilde Excel raporu ve yorumlar', () => {
  it.each(LANGUAGES.map((l) => l.code))('%s', async (code) => {
    const { examplePackaging } = await import('../engine/examples');
    const { analysisOf } = await import('../state/store');
    const { buildWorkbook } = await import('../excel/workbook');
    const ExcelJS = (await import('exceljs')).default;
    await setLanguage(code);
    const d = examplePackaging();
    const a = analysisOf(d);
    expect(a).not.toBeNull();
    const bytes = await buildWorkbook(a!, d, [{ id: 's1', name: 'X', savedAt: new Date().toISOString(), draft: d }]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes as unknown as ArrayBuffer);
    expect(wb.worksheets.length).toBeGreaterThan(3);
    for (const ws of wb.worksheets) expect(ws.name.length).toBeLessThanOrEqual(31);
    await setLanguage('tr');
  }, 20000);
});
