import { describe, expect, it } from 'vitest';
import { analyze, costAt, optimize } from './engine';
import { demandSensitivity } from './management';
import { examplePackaging } from './examples';
import { validateDraft, type AnalysisDraft } from './validate';
import type { StockBasis } from './types';

function run(d: AnalysisDraft) {
  const v = validateDraft(d);
  if (!v.ok || !v.input) throw new Error('geçersiz');
  return analyze(v.input);
}

const koli = (basis: StockBasis) => run({ ...examplePackaging(), stockBasis: basis });

describe('talep değişirse', () => {
  for (const basis of ['ortalama', 'enb'] as const) {
    it(`her satır yeniden çözülmüş modelle aynı; mevcut talep satırı öneriye eşit (${basis})`, () => {
      const { params, result } = koli(basis);
      const rows = demandSensitivity(params, result.best.Q);
      expect(rows.map((r) => r.factor)).toEqual([0.8, 0.9, 1, 1.1, 1.2]);
      for (const r of rows) {
        const p = { ...params, D: params.D * r.factor };
        const o = optimize(p);
        expect(r.D).toBeCloseTo(params.D * r.factor, 9);
        expect(r.Q).toBe(o.best.Q);
        expect(r.total).toBeCloseTo(o.best.cost.total, 6);
        expect(r.keepTotal).toBeCloseTo(costAt(p, result.best.Q).total, 6);
        expect(r.gain).toBeGreaterThanOrEqual(-1e-9);
        // yeni Q* tam sayı taramasıyla en iyi
        let bestBrute = Infinity;
        for (let q = 1; q <= 20000; q++) bestBrute = Math.min(bestBrute, costAt(p, q).total);
        expect(r.total).toBeCloseTo(bestBrute, 6);
      }
      const base = rows.find((r) => r.factor === 1)!;
      expect(base.Q).toBe(result.best.Q);
      expect(base.total).toBeCloseTo(result.best.cost.total, 9);
      expect(base.gain).toBeCloseTo(0, 9);
    });
  }
});
