import { describe, expect, it } from 'vitest';
import { analyze, costAt, optimize } from './engine';
import { demandSensitivity, flexRange } from './management';
import { examplePackaging } from './examples';
import { validateDraft, type AnalysisDraft } from './validate';
import type { StockBasis } from './types';

function run(d: AnalysisDraft) {
  const v = validateDraft(d);
  if (!v.ok || !v.input) throw new Error('geçersiz');
  return analyze(v.input);
}

const koli = (basis: StockBasis) => run({ ...examplePackaging(), stockBasis: basis });
const kg = (basis: StockBasis) =>
  run({
    ...examplePackaging(),
    unit: 'kg',
    D: '12.500,5',
    stockBasis: basis,
    tiers: [
      { id: 'a', upper: '300,5', unlimited: false, price: '20' },
      { id: 'b', upper: '900', unlimited: false, price: '18,5' },
      { id: 'c', upper: '', unlimited: true, price: '17,25' },
    ],
  });

describe('esneklik aralığı', () => {
  for (const basis of ['ortalama', 'enb'] as const) {
    it(`sayılabilir birimde tam sayı taramasıyla aynı aralık (${basis})`, () => {
      const { params, result } = koli(basis);
      const Qs = result.best.Q;
      for (const pct of [0.005, 0.01]) {
        const f = flexRange(params, Qs, pct);
        const limit = result.best.cost.total * (1 + pct);
        expect(f.limit).toBeCloseTo(limit, 6);
        // Q*'dan iki yöne tam sayı taraması
        let lo = Qs;
        while (lo > 1 && costAt(params, lo - 1).total <= limit) lo--;
        let hi = Qs;
        while (costAt(params, hi + 1).total <= limit) hi++;
        expect(f.lo).toBe(lo);
        expect(f.hi).toBe(hi);
        expect(f.lo).toBeLessThanOrEqual(Qs);
        expect(f.hi).toBeGreaterThanOrEqual(Qs);
      }
    });

    it(`ölçülebilir birimde sınırda K = limit (${basis})`, () => {
      const { params, result } = kg(basis);
      const Qs = result.best.Q;
      const f = flexRange(params, Qs, 0.01);
      expect(f.Klo).toBeLessThanOrEqual(f.limit);
      expect(f.Khi).toBeLessThanOrEqual(f.limit);
      expect(f.Klo / f.limit).toBeGreaterThan(1 - 1e-9);
      expect(f.Khi / f.limit).toBeGreaterThan(1 - 1e-9);
      expect(costAt(params, f.lo * 0.999).total).toBeGreaterThan(f.limit);
      expect(costAt(params, f.hi * 1.001).total).toBeGreaterThan(f.limit);
    });
  }
});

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
