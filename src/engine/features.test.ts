import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import katex from 'katex';
import { buildCommentary, type Side } from './commentary';
import { examplePackaging } from './examples';
import { normalizeDraft, validateDraft, type AnalysisDraft } from './validate';
import { analysisOf } from '../state/store';
import { buildWorkbook } from '../excel/workbook';

const side = (name: string, d: AnalysisDraft): Side => {
  const a = analysisOf(d);
  if (!a) throw new Error('geçersiz taslak');
  return { name, productCode: d.productCode, params: a.params, result: a.result, comparison: a.comparison };
};

describe('LaTeX kaçış hataları (ör. "\\bar" yerine "\\\\bar")', () => {
  // JavaScript dizgesinde tek ters eğik çizgi + b/t/f/n/r/v harf dizisini kontrol karakterine
  // çevirir: '\bar' → geri silme + "ar". Bu test kaynak kodda böyle bir kullanım kalmadığını doğrular.
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts')) files.push(p);
    }
  };
  walk(join(__dirname, '..'));

  it('kaynak dosyalar bulundu', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files.map((f) => [f.replace(/.*src[\\/]/, 'src/'), f]))('%s içinde kontrol karakterine dönüşen LaTeX komutu yok', (_n, file) => {
    const src = readFileSync(file, 'utf8');
    const bad: string[] = [];
    const literal = /'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
    for (const m of src.matchAll(literal)) {
      const s = m[0];
      for (let i = 1; i < s.length - 1; i++) {
        if (s[i] !== '\\') continue;
        if (/[btfnrv]/.test(s[i + 1]) && /[a-zA-Z{]/.test(s[i + 2] ?? '')) bad.push(s.slice(Math.max(0, i - 10), i + 12));
        i++;
      }
    }
    expect(bad).toEqual([]);
  });

  it('karşılaştırma tablosundaki formüller KaTeX ile hatasız çizilir', () => {
    for (const m of ['\\bar{c}(Q^*)', 'K_{\\text{ref}}', 'K_{\\text{ref}} - K(Q^*)', 'N_j : c_j', 'D/Q^*', 'Q^*/2']) {
      expect(() => katex.renderToString(m, { throwOnError: true })).not.toThrow();
    }
  });
});

describe('eski kayıtlarla uyumluluk ve özel birim', () => {
  it('1.1 sürümünde kaydedilmiş taslak yeni alanlarla tamamlanır', () => {
    const old = { ...examplePackaging() } as Partial<AnalysisDraft>;
    delete old.customUnitLabel;
    delete old.customUnitStep;
    const d = normalizeDraft(old);
    expect(d.customUnitLabel).toBe('');
    expect(d.customUnitStep).toBe('1');
    expect(validateDraft(d).ok).toBe(true);
  });

  it('tanınmayan birim ve para birimi varsayılana döner', () => {
    const d = normalizeDraft({ ...examplePackaging(), unit: 'xyz', currency: 'ABC' });
    expect(d.unit).toBe('adet');
    expect(d.currency).toBe('TRY');
  });

  it('özel birim: ad ve adım zorunlu, sınırlar adıma uymalı', () => {
    const base = { ...examplePackaging(), unit: 'ozel' as const, customUnitLabel: '', customUnitStep: '' };
    const v1 = validateDraft(base);
    expect(v1.ok).toBe(false);
    expect(v1.fieldErrors.customUnitLabel).toBeTruthy();
    expect(v1.fieldErrors.customUnitStep).toBeTruthy();

    const v2 = validateDraft({ ...base, customUnitLabel: 'bidon', customUnitStep: '0,5' });
    expect(v2.ok).toBe(true);
    expect(v2.input?.unitLabel).toBe('bidon');
    expect(v2.input?.step).toBe(0.5);

    const v3 = validateDraft({ ...base, customUnitLabel: 'bidon', customUnitStep: '0,5', tiers: [{ id: 'a', upper: '500,25', unlimited: false, price: '50' }, { id: 'b', upper: '', unlimited: true, price: '44' }] });
    expect(v3.tierErrors[0].upper).toMatch(/adımına/);
  });

  it('ton (adım 0,001) ile hesap yapılır ve Q* adıma uyar', () => {
    const a = analysisOf({ ...examplePackaging(), unit: 'ton', D: '120,5', tiers: [{ id: 'a', upper: '10,5', unlimited: false, price: '50' }, { id: 'b', upper: '', unlimited: true, price: '44' }] });
    expect(a).not.toBeNull();
    const q = a!.result.best.Q * 1000;
    expect(Math.abs(q - Math.round(q))).toBeLessThan(1e-6);
  });
});

describe('yönetici yorumu', () => {
  const koli = examplePackaging();
  const pahali: AnalysisDraft = { ...koli, tiers: koli.tiers.map((t, k) => ({ ...t, price: ['52', '49', '46'][k] })) };

  it('daha ucuz teklifi önerir ve farkı doğru söyler', () => {
    const A = side('Pahalı teklif', pahali);
    const B = side('Ucuz teklif', koli);
    const c = buildCommentary(A, B);
    expect(c.verdict).toBe('B');
    expect(c.headline).toContain('Ucuz teklif');
    const gap = A.result.best.cost.total - B.result.best.cost.total;
    expect(gap).toBeGreaterThan(0);
    expect(c.summary).toContain('daha ucuz');
    expect(c.reasons.join(' ')).toContain('yalnız fiyat teklifinde farklı');
    expect(c.reasons.join(' ')).toContain('satın alma bedeli');
    expect(c.recommendation).toContain('Ucuz teklif');
  });

  it('A ve B yer değiştirince karar da değişir', () => {
    const c = buildCommentary(side('Ucuz', koli), side('Pahalı', pahali));
    expect(c.verdict).toBe('A');
  });

  it('aynı girdilerde eşitlik bildirir', () => {
    const c = buildCommentary(side('X', koli), side('Y', koli));
    expect(c.verdict).toBe('esit');
    expect(c.headline).toContain('eşdeğer');
  });

  it('talepler farklıysa birim talep başına maliyetle karşılaştırır', () => {
    const c = buildCommentary(side('X', koli), side('Y', { ...koli, D: '16.000' }));
    expect(c.summary).toContain('K/D');
    expect(c.cautions.join(' ')).toContain('Yıllık gereksinimler farklı');
  });
});

describe('Excel çalışma kitabı', () => {
  it('canlı formüllü sayfalar ve adlar üretilir', async () => {
    const ExcelJS = (await import('exceljs')).default;
    const d = examplePackaging();
    const a = analysisOf(d)!;
    const bytes = await buildWorkbook(a, d, [{ id: 's1', name: 'Koli', savedAt: new Date().toISOString(), draft: d }]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Özet', 'Girdiler', 'Adaylar', 'Maliyet eğrisi', 'Senaryolar']);
    // Q* formülü ve önbellekteki sonuç programla aynı
    let found = false;
    wb.getWorksheet('Adaylar')!.eachRow((row) =>
      row.eachCell((cell) => {
        const v = cell.value as { formula?: string; result?: number } | null;
        if (v && typeof v === 'object' && v.formula?.startsWith('INDEX(') && cell.names.includes('Q_yildiz')) {
          found = true;
          expect(v.result).toBe(3000);
        }
      }),
    );
    expect(found).toBe(true);
  });
});
