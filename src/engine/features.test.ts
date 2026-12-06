import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import katex from 'katex';
import { buildCommentary, type Side } from './commentary';
import { examplePackaging } from './examples';
import { normalizeDraft, validateDraft, type AnalysisDraft } from './validate';
import { analysisOf } from '../state/store';
import { buildWorkbook } from '../excel/workbook';
import { costItems, kFormula, texCostSubst, texHolding, texStockLevel } from '../components/common';
import { COMMON_FORMULAS, methodFormulas, texTierQ0 } from '../components/ModelFormulas';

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
    for (const m of ['\\bar{c}(Q^*)', 'K_{\\text{ref}}', 'K_{\\text{ref}} - K(Q^*)', 'N_j : c_j', 'D/Q^*', 'h(Q^*)', '\\bar I = \\tfrac{Q^*}{2}', 'I_{enb} = Q^*']) {
      expect(() => katex.renderToString(m, { throwOnError: true })).not.toThrow();
    }
  });

  it('iki yöntemin bütün model formülleri ve sayısal yerine koymaları KaTeX ile hatasız çizilir', () => {
    for (const basis of ['ortalama', 'enb'] as const) {
      const a = analysisOf({ ...examplePackaging(), stockBasis: basis })!;
      const p = a.params;
      const all = [
        ...COMMON_FORMULAS,
        ...methodFormulas(p).map((f) => f.tex),
        kFormula(p),
        texHolding(p),
        texStockLevel(p),
        ...costItems(p).map((it) => `${it.tex} = ${texCostSubst(p, a.result.best.cost, it.key)}`),
        ...a.result.tiers.flatMap((ta) => texTierQ0(p, ta)),
      ];
      for (const m of all) expect(() => katex.renderToString(m, { throwOnError: true }), m).not.toThrow();
      // Kullanıcıya gösterilen formüllerde F_j notasyonu yok; Qⱼ⁰ üst simge sıfırla yazılır
      for (const m of all) {
        expect(m).not.toMatch(/F_/);
        expect(m).not.toMatch(/\\circ/);
      }
    }
  });

  it('formüllerdeki stok terimi seçilen yönteme uyar', () => {
    const avg = analysisOf(examplePackaging())!.params;
    const enb = analysisOf({ ...examplePackaging(), stockBasis: 'enb' })!.params;
    expect(kFormula(avg)).toContain('\\dfrac{i\\,V(Q)}{2}');
    expect(kFormula(enb)).not.toContain('{2}');
    expect(methodFormulas(avg).find((f) => f.label.startsWith('Teorik'))!.tex).toContain('2D');
    expect(methodFormulas(enb).find((f) => f.label.startsWith('Teorik'))!.tex).not.toContain('2D');
    expect(costItems(avg)).toHaveLength(4);
    expect(costItems(enb).map((c) => c.key)).toEqual(['ordering', 'extraLot', 'purchase', 'holding']);
  });
});

describe('eski kayıtlarla uyumluluk ve özel birim', () => {
  it('eski sürümde kaydedilmiş taslak bugünkü yapıya getirilir', () => {
    const old = { ...examplePackaging(), customUnitStep: '0,5' } as Partial<AnalysisDraft> & { customUnitStep?: string };
    delete old.customUnitLabel;
    const d = normalizeDraft(old);
    expect(d.customUnitLabel).toBe('');
    expect('customUnitStep' in d).toBe(false);
    expect(validateDraft(d).ok).toBe(true);
  });

  it('eski kayıttaki h > 0 kaldırılır ve bildirim metni üretilir', () => {
    const old = { ...examplePackaging(), h: '0,10', hPeriod: 'aylik' } as unknown;
    delete (old as Partial<AnalysisDraft>).stockBasis;
    delete (old as Partial<AnalysisDraft>).legacyH;
    const d = normalizeDraft(old);
    expect('h' in d).toBe(false);
    expect('hPeriod' in d).toBe(false);
    expect(d.legacyH).toBe('0,10 TL/adet/ay');
    expect(d.stockBasis).toBe('ortalama');
    expect(validateDraft(d).ok).toBe(true);
    // yeniden okununca bildirim korunur; kullanıcı kapatınca boş kalır
    expect(normalizeDraft(JSON.parse(JSON.stringify(d))).legacyH).toBe('0,10 TL/adet/ay');
    expect(normalizeDraft({ ...d, legacyH: '' }).legacyH).toBe('');
  });

  it('eski kayıtta h = 0 ise bildirim yok; yöntem yoksa ortalama stok', () => {
    const old = { ...examplePackaging(), h: '0', hPeriod: 'yillik' } as unknown;
    delete (old as Partial<AnalysisDraft>).stockBasis;
    delete (old as Partial<AnalysisDraft>).legacyH;
    const d = normalizeDraft(old);
    expect(d.legacyH).toBe('');
    expect(d.stockBasis).toBe('ortalama');
    expect(normalizeDraft({ ...examplePackaging(), stockBasis: 'enb' }).stockBasis).toBe('enb');
  });

  it('tanınmayan birim ve para birimi varsayılana döner', () => {
    const d = normalizeDraft({ ...examplePackaging(), unit: 'xyz', currency: 'ABC' });
    expect(d.unit).toBe('adet');
    expect(d.currency).toBe('TRY');
  });

  it('özel birim: yalnız ad istenir ve sayılabilir (tam sayı) kabul edilir', () => {
    const base = { ...examplePackaging(), unit: 'ozel' as const, customUnitLabel: '' };
    const v1 = validateDraft(base);
    expect(v1.ok).toBe(false);
    expect(v1.fieldErrors.customUnitLabel).toBeTruthy();

    const v2 = validateDraft({ ...base, customUnitLabel: 'bidon' });
    expect(v2.ok).toBe(true);
    expect(v2.input?.unitLabel).toBe('bidon');
    expect(v2.input?.integer).toBe(true);

    const v3 = validateDraft({ ...base, customUnitLabel: 'bidon', tiers: [{ id: 'a', upper: '500,25', unlimited: false, price: '50' }, { id: 'b', upper: '', unlimited: true, price: '44' }] });
    expect(v3.tierErrors[0].upper).toMatch(/tam sayı/);
  });

  it('ton ölçülebilir birimdir: Q* yuvarlanmaz', () => {
    const a = analysisOf({ ...examplePackaging(), unit: 'ton', D: '120,5', tiers: [{ id: 'a', upper: '10,5', unlimited: false, price: '50' }, { id: 'b', upper: '', unlimited: true, price: '44' }] });
    expect(a).not.toBeNull();
    const own = a!.result.tiers.find((t) => t.inRange && t.candidates.some((c) => c.isBest))!;
    expect(a!.result.best.Q).toBe(own.Q0);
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
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Özet', 'Girdiler', 'Adaylar', 'Maliyet eğrisi', 'Pazarlık', 'Senaryolar']);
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

  it('en büyük stok yöntemi Excel’e taşınır; h girdisi yoktur', async () => {
    const ExcelJS = (await import('exceljs')).default;
    const d = { ...examplePackaging(), stockBasis: 'enb' as const };
    const a = analysisOf(d)!;
    const bytes = await buildWorkbook(a, d, []);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);
    const names = new Map<string, unknown>();
    wb.worksheets.forEach((ws) =>
      ws.eachRow((row) =>
        row.eachCell((cell) => {
          for (const n of cell.names) names.set(n, cell.value);
        }),
      ),
    );
    expect(names.get('Stok_yontemi')).toBe('En büyük stok (I_enb)');
    expect((names.get('Stok_k') as { result: number }).result).toBe(1);
    expect((names.get('Q_yildiz') as { result: number }).result).toBe(2121);
    expect([...names.keys()].some((n) => n.startsWith('Depo'))).toBe(false);
  });
});
