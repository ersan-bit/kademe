import { describe, expect, it } from 'vitest';
import { analyze, costAt, optimize, tierFor } from './engine';
import { examplePackaging } from './examples';
import { negoSummary, whatIfOf } from './negoReport';
import { targetBoundary, targetCost, targetPrice, tierSwitchPrice, withTiers } from './negotiation';
import { cycleDays, reorderPoint, stockSeries } from './reorder';
import type { Params } from './types';
import { normalizeDraft, validateDraft, type AnalysisDraft } from './validate';

function run(d: AnalysisDraft) {
  const v = validateDraft(d);
  if (!v.ok || !v.input) throw new Error('geçersiz: ' + JSON.stringify(v.fieldErrors));
  return analyze(v.input);
}
const koli = (over: Partial<AnalysisDraft> = {}) => run({ ...examplePackaging(), ...over });
const montaj = (over: Partial<AnalysisDraft> = {}) =>
  run({
    ...examplePackaging(),
    productCode: 'MNT-007',
    currency: 'USD',
    D: '300.000',
    A1: '80',
    A2: '20',
    i: '20',
    tiers: [
      { id: 'a', upper: '10.000', unlimited: false, price: '1,00' },
      { id: 'b', upper: '30.000', unlimited: false, price: '0,98' },
      { id: 'c', upper: '50.000', unlimited: false, price: '0,96' },
      { id: 'd', upper: '', unlimited: true, price: '0,94' },
    ],
    ...over,
  });

/** Bağımsız kontrol: 1..qMax tam sayılarının taranmasıyla en düşük K ve kademesi */
function brute(p: Params, qMax = 20000) {
  let best = { Q: 1, K: Infinity };
  for (let q = 1; q <= qMax; q++) {
    const K = costAt(p, q).total;
    if (K < best.K) best = { Q: q, K };
  }
  return { ...best, tierJ: tierFor(p, best.Q).j };
}
const withPrice = (p: Params, j: number, c: number) => withTiers(p, p.tiers.map((t) => ({ upper: t.upper, price: t.j === j ? c : t.price })));
const withUpper = (p: Params, j: number, N: number) => withTiers(p, p.tiers.map((t) => ({ upper: t.j === j ? N : t.upper, price: t.price })));

describe('teslim süresi ve yıllık çalışma günü girdileri', () => {
  it('L boş bırakılabilir; G varsayılan 365', () => {
    const { params } = koli();
    expect(params.leadDays).toBeNull();
    expect(params.yearDays).toBe(365);
    expect(reorderPoint(params, 3000)).toBeNull();
  });
  it('geçersiz L ve G', () => {
    const v = (over: Partial<AnalysisDraft>) => validateDraft({ ...examplePackaging(), ...over }).fieldErrors;
    expect(v({ L: '-1' }).L).toMatch(/negatif/);
    expect(v({ L: 'abc' }).L).toMatch(/Geçerli/);
    expect(v({ L: '0' }).L).toBeUndefined();
    expect(v({ G: '0' }).G).toMatch(/sıfırdan büyük/);
    expect(v({ G: '' }).G).toMatch(/giriniz/);
    expect(v({ G: '400' }).G).toMatch(/366/);
    expect(v({ G: '250' }).G).toBeUndefined();
  });
  it('eski kayıtlarda L boş, G 365 olur', () => {
    const d = normalizeDraft({ ...examplePackaging(), L: undefined, G: undefined });
    expect(d.L).toBe('');
    expect(d.G).toBe('365');
  });
});

describe('yeniden sipariş noktası', () => {
  it('L < T: R = ⌈D·L/G⌉, yolda sipariş yok (Sevkiyat Kolisi, L = 10 gün)', () => {
    const { params, result } = koli({ L: '10' });
    const rp = reorderPoint(params, result.best.Q)!;
    expect(rp.leadDemand).toBeCloseTo((8000 * 10) / 365, 9); // 219,178…
    expect(rp.R).toBe(220);
    expect(rp.rounded).toBe(true);
    expect(rp.inTransit).toBe(0);
    expect(rp.onHand).toBe(220);
    expect(rp.cycleDays).toBeCloseTo((365 * 3000) / 8000, 9); // 136,875 gün
  });
  it('L > T: stok pozisyonu ve eldeki stok (L = 200 gün)', () => {
    const { params, result } = koli({ L: '200' });
    const rp = reorderPoint(params, result.best.Q)!;
    expect(rp.R).toBe(Math.ceil((8000 * 200) / 365)); // 4.384
    expect(rp.inTransit).toBe(1);
    expect(rp.onHand).toBe(4384 - 3000);
  });
  it('G değişince R ve T değişir; tam bölünürse yuvarlanmaz', () => {
    const { params, result } = koli({ L: '10', G: '250' });
    const rp = reorderPoint(params, result.best.Q)!;
    expect(rp.R).toBe(320);
    expect(rp.rounded).toBe(false);
    expect(cycleDays(params, 3000)).toBeCloseTo(93.75, 9);
    // G sipariş miktarını değiştirmez
    expect(result.best.Q).toBe(3000);
  });
  it('ölçülebilir birimde R yuvarlanmaz', () => {
    const { params, result } = koli({ unit: 'kg', L: '3,5' });
    const rp = reorderPoint(params, result.best.Q)!;
    expect(rp.R).toBeCloseTo((8000 * 3.5) / 365, 9);
    expect(rp.rounded).toBe(false);
  });
  it('L tam olarak dönemin katıysa eldeki stok sıfır', () => {
    const { params } = koli({ L: '365', G: '365' });
    const rp = reorderPoint(params, 4000)!; // D·L/G = 8000 = 2·4000
    expect(rp.inTransit).toBe(2);
    expect(rp.onHand).toBe(0);
  });
});

describe('stok seviyesi grafiği', () => {
  it('testere dişi: her dönem Q*’dan sıfıra iner; sipariş anında stok R − m·Q*', () => {
    const { params, result } = koli({ L: '200' });
    const Q = result.best.Q;
    const s = stockSeries(params, Q);
    const T = cycleDays(params, Q);
    expect(s.fullYear).toBe(true);
    expect(s.horizon).toBe(365);
    expect(s.points[0]).toEqual({ t: 0, stock: Q });
    const drops = s.points.filter((pt) => pt.stock === 0);
    drops.forEach((pt, k) => expect(pt.t).toBeCloseTo((k + 1) * T, 9));
    const rp = reorderPoint(params, Q)!;
    const d = params.D / params.yearDays;
    for (const o of s.orders) {
      const stockAt = Q - d * (o.t % T);
      expect(stockAt).toBeCloseTo(rp.onHand, 6);
      expect(o.stock).toBe(rp.onHand);
    }
    expect(s.orders.length).toBeGreaterThan(0);
  });
  it('yılda 24’ten fazla sipariş varsa ilk 12 dönem gösterilir', () => {
    const { params } = koli();
    const s = stockSeries(params, 200); // yılda 40 sipariş
    expect(s.fullYear).toBe(false);
    expect(s.cycles).toBe(12);
    expect(s.horizon).toBeCloseTo(12 * cycleDays(params, 200), 9);
  });
});

describe('pazarlık asistanı (tam sayı taramasıyla bağımsız kontrol)', () => {
  for (const basis of ['ortalama', 'enb'] as const) {
    const { params } = koli({ stockBasis: basis });
    const K0 = brute(params).K;
    const Kt = targetCost(K0, 'yuzde', 1)!;

    it(`hedef fiyat: hedefi tutturan en yüksek fiyat (4 ondalık) (${basis})`, () => {
      expect(Kt).toBeCloseTo(K0 * 0.99, 6);
      for (const t of params.tiers) {
        const r = targetPrice(params, t.j, Kt);
        const floor = params.tiers[t.j] ? params.tiers[t.j].price : 1e-4;
        const atFloor = brute(withPrice(params, t.j, floor)).K;
        if (r.price === null) {
          expect(atFloor).toBeGreaterThan(Kt);
          expect(r.maxSaving).toBeCloseTo(K0 - atFloor, 6);
        } else {
          expect(brute(withPrice(params, t.j, r.price)).K).toBeLessThanOrEqual(Kt + 1e-9);
          expect(brute(withPrice(params, t.j, r.price + 1e-4)).K).toBeGreaterThan(Kt);
          expect(r.solution!.total).toBeCloseTo(brute(withPrice(params, t.j, r.price)).K, 6);
          expect(r.price).toBeGreaterThanOrEqual(floor - 1e-12);
        }
      }
    });

    it(`sınır hedefi: hedefi tutturan en yüksek Nⱼ (${basis})`, () => {
      for (const t of params.tiers.filter((x) => x.upper !== null)) {
        const r = targetBoundary(params, t.j, Kt)!;
        if (r.upper === null) {
          expect(brute(withUpper(params, t.j, t.lower + 1)).K).toBeGreaterThan(Kt);
        } else {
          expect(Number.isInteger(r.upper)).toBe(true);
          expect(r.upper).toBeGreaterThan(t.lower);
          expect(brute(withUpper(params, t.j, r.upper)).K).toBeLessThanOrEqual(Kt + 1e-9);
          expect(brute(withUpper(params, t.j, r.upper + 1)).K).toBeGreaterThan(Kt);
        }
      }
    });

    it(`kademeyi seçilir kılan fiyat (${basis})`, () => {
      const base = brute(params);
      for (const t of params.tiers) {
        const s = tierSwitchPrice(params, t.j);
        if (base.tierJ === t.j) {
          expect(s.kind).toBe('oneri');
          if (s.price !== null && !s.holdsToCap) {
            expect(brute(withPrice(params, t.j, s.price)).tierJ).toBe(t.j);
            expect(brute(withPrice(params, t.j, s.price + 1e-4)).tierJ).not.toBe(t.j);
          }
        } else if (s.kind === 'gecis') {
          expect(brute(withPrice(params, t.j, s.price!)).tierJ).toBe(t.j);
          expect(brute(withPrice(params, t.j, s.price! + 1e-4)).tierJ).not.toBe(t.j);
        } else {
          // alt sınıra kadar 50 noktada hiçbir fiyatta öneri bu kademeye geçmez
          const floor = params.tiers[t.j] ? params.tiers[t.j].price : 1e-4;
          for (let k = 0; k <= 50; k++) {
            const c = t.price - ((t.price - floor) * k) / 50;
            expect(brute(withPrice(params, t.j, c)).tierJ).not.toBe(t.j);
          }
        }
      }
    });
  }

  it('Montaj Parçası: dört kademede hedef fiyat ve sınır yeniden çözülmüş modelle tutarlı', () => {
    const { params } = montaj();
    const K0 = optimize(params).best.cost.total;
    const sm = negoSummary(params, 'tutar', '500');
    expect(sm.Kt).toBeCloseTo(K0 - 500, 6);
    for (const x of sm.prices) {
      if (x.price === null) continue;
      expect(optimize(withPrice(params, x.j, x.price)).best.cost.total).toBeLessThanOrEqual(sm.Kt! + 1e-9);
      expect(optimize(withPrice(params, x.j, x.price + 1e-4)).best.cost.total).toBeGreaterThan(sm.Kt!);
    }
    for (const b of sm.boundaries) {
      if (b.upper === null) continue;
      expect(optimize(withUpper(params, b.j, b.upper)).best.cost.total).toBeLessThanOrEqual(sm.Kt! + 1e-9);
      expect(optimize(withUpper(params, b.j, b.upper + 1)).best.cost.total).toBeGreaterThan(sm.Kt!);
    }
    expect(sm.switches.find((s) => s.kind === 'oneri')!.j).toBe(optimize(params).bestTier.j);
  });

  it('hedef doğrulaması', () => {
    const { params } = koli();
    expect(negoSummary(params, 'yuzde', '').targetError).toMatch(/giriniz/);
    expect(negoSummary(params, 'yuzde', '0').targetError).toMatch(/%0/);
    expect(negoSummary(params, 'yuzde', '100').targetError).toMatch(/%0/);
    expect(negoSummary(params, 'tutar', '1.000.000').targetError).toMatch(/küçük/);
    expect(negoSummary(params, 'tutar', '1.000').Kt).toBeCloseTo(378850 - 1000, 6);
  });

  it('ya şöyle olursa: yalnız kademeler değişir; geçersiz kademe hata verir', () => {
    const d = examplePackaging();
    const tiers = d.tiers.map((t, k) => (k === 2 ? { ...t, price: '42' } : t));
    const wi = whatIfOf(d, tiers);
    expect(wi.analysis).not.toBeNull();
    expect(wi.analysis!.params.D).toBe(8000);
    expect(wi.analysis!.params.tiers[2].price).toBe(42);
    expect(wi.analysis!.result.best.cost.total).toBeCloseTo(brute(wi.analysis!.params).K, 6);
    const bad = whatIfOf(d, d.tiers.map((t, k) => (k === 1 ? { ...t, price: '60' } : t)));
    expect(bad.analysis).toBeNull();
    expect(bad.validation.tierErrors[1].price).toMatch(/yüksek olamaz/);
  });
});
