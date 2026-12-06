import { describe, expect, it } from 'vitest';
import {
  analyze,
  buildParams,
  chartData,
  costAt,
  optimize,
  purchaseValue,
  tierCost,
  allocation,
  theoreticalQ,
} from './engine';
import { examplePackaging } from './examples';
import { newTierId, type AnalysisDraft as Draft } from './validate';
import { fmt, parseTrNumber } from './format';
import type { ModelInput } from './types';
import { validateDraft, type AnalysisDraft } from './validate';

/** Test verisi: Montaj Parçası / MNT-007 (dört kademeli artımlı indirim) */
function montaj(): Draft {
  return {
    productName: 'Montaj Parçası',
    productCode: 'MNT-007',
    unit: 'adet',
    customUnitLabel: '',
    currency: 'USD',
    D: '300.000',
    A1: '80',
    A2: '20',
    i: '20',
    stockBasis: 'ortalama',
    tiers: [
      { id: newTierId(), upper: '10.000', unlimited: false, price: '1,00' },
      { id: newTierId(), upper: '30.000', unlimited: false, price: '0,98' },
      { id: newTierId(), upper: '50.000', unlimited: false, price: '0,96' },
      { id: newTierId(), upper: '', unlimited: true, price: '0,94' },
    ],
    L: '',
    G: '365',
    legacyH: '',
  };
}

/** Kullanıcının verdiği formülle Kⱼ(Q) (bağımsız yazım): ortalama stokta i·V/2, en büyük stokta i·V */
function kjFormula(D: number, A: number, i: number, Vprev: number, Nprev: number, c: number, Q: number, enb: boolean) {
  const V = Vprev + c * (Q - Nprev);
  return (D * (A + V)) / Q + (enb ? i * V : (i * V) / 2);
}

function inputOf(draft: AnalysisDraft): ModelInput {
  const v = validateDraft(draft);
  if (!v.ok || !v.input) throw new Error('Taslak geçersiz: ' + JSON.stringify(v));
  return v.input;
}

/** Bütün tam sayı sipariş miktarlarını (1 … qMax) tarayarak en iyi Q'yu bulur. */
function bruteForce(input: ModelInput, qMax: number) {
  const params = buildParams(input);
  let bestQ = 0;
  let bestK = Infinity;
  for (let Q = 1; Q <= qMax; Q++) {
    const K = costAt(params, Q).total;
    if (K < bestK) {
      bestK = K;
      bestQ = Q;
    }
  }
  return { bestQ, bestK };
}

describe('Türkçe sayı ayrıştırma ve biçimlendirme', () => {
  it('binlik nokta ve ondalık virgülü kabul eder', () => {
    expect(parseTrNumber('300.000')).toBe(300000);
    expect(parseTrNumber('0,10')).toBeCloseTo(0.1, 12);
    expect(parseTrNumber('6.546,54')).toBeCloseTo(6546.54, 10);
    expect(parseTrNumber('1 250,5')).toBeCloseTo(1250.5, 10);
    expect(parseTrNumber('0.10')).toBeCloseTo(0.1, 12);
    expect(parseTrNumber('%20')).toBe(20);
    expect(parseTrNumber('')).toBeNull();
    expect(parseTrNumber('abc')).toBeNaN();
    expect(parseTrNumber('1,2,3')).toBeNaN();
    expect(parseTrNumber('12.34.5')).toBeNaN();
  });
  it('sayıları Türkçe biçimlendirir', () => {
    expect(fmt(309165.15)).toBe('309.165,15');
    expect(fmt(6547, 0, 0)).toBe('6.547');
  });
});

// Beklenen değerler bağımsız bir Python hesabıyla (kullanıcının formülleri + 1…200.000 tam tarama) bulunmuştur.
describe('Montaj Parçası / MNT-007, ortalama stok (Ī = Q/2)', () => {
  const input = inputOf(montaj());
  const params = buildParams(input);
  const result = optimize(params);

  it('hazırlık: i = 0,20, A = A₁ + A₂ = 100, yöntem ortalama stok', () => {
    expect(params.i).toBeCloseTo(0.2, 12);
    expect(params.A).toBe(100);
    expect(params.stockBasis).toBe('ortalama');
  });

  it('V(Q) beklenen değerleri verir; V(N₀) = 0', () => {
    expect(purchaseValue(params, 10000)).toBeCloseTo(10000, 8);
    expect(purchaseValue(params, 30000)).toBeCloseTo(29600, 8);
    expect(purchaseValue(params, 50000)).toBeCloseTo(48800, 8);
    expect(purchaseValue(params, 0)).toBe(0);
    expect(params.tiers.map((t) => t.Vlower)).toEqual([0, 10000, 29600, 48800]);
  });

  it('Qⱼ⁰ = √{2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(icⱼ)} ve aralık durumu', () => {
    const q = result.tiers.map((t) => t.Q0);
    expect(q[0]).toBeCloseTo(17320.508076, 5);
    expect(q[1]).toBeCloseTo(30304.576337, 5);
    expect(q[2]).toBeCloseTo(53033.008589, 5);
    expect(q[3]).toBeCloseTo(77870.596423, 5);
    expect(result.tiers.map((t) => t.inRange)).toEqual([false, false, false, true]);
    // pay ve payda: 2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁] ve icⱼ
    expect(result.tiers[3].numer).toBeCloseTo(2 * 300000 * (100 + 48800 - 0.94 * 50000), 4);
    expect(result.tiers[3].denom).toBeCloseTo(0.2 * 0.94, 12);
  });

  it('geçersiz Qⱼ⁰ elenir; yalnız 4. kademenin ⌊Qⱼ⁰⌋ ve ⌈Qⱼ⁰⌉ değerleri aday olur', () => {
    expect(result.candidates.map((c) => c.Q)).toEqual([77870, 77871]);
    for (const k of [0, 1, 2]) {
      expect(result.tiers[k].candidates).toEqual([]);
      expect(result.tiers[k].bestInTier).toBeNull();
      expect(result.tiers[k].floorQ).toBeNull();
    }
  });

  it('Q* ve K(Q*) bağımsız hesapla ve kaba taramayla aynı', () => {
    expect([77870, 77871]).toContain(result.best.Q);
    expect(result.best.cost.total).toBeCloseTo(296819.672128, 5);
    expect(result.bestTier.j).toBe(4);
    const bf = bruteForce(input, 120000);
    expect(bf.bestQ).toBe(result.best.Q);
    expect(bf.bestK).toBeCloseTo(result.best.cost.total, 8);
  });

  it('Kⱼ(Q) kullanıcının formülüyle ve K(Q) ile çakışır', () => {
    for (const t of result.tiers) {
      for (const Q of [t.tier.lower + 1, t.tier.upper ?? t.tier.lower + 5000]) {
        const expected = kjFormula(params.D, params.A, params.i, t.tier.Vlower, t.tier.lower, t.tier.price, Q, false);
        expect(tierCost(params, t.tier, Q)).toBeCloseTo(expected, 6);
        expect(costAt(params, Q).total).toBeCloseTo(expected, 6);
      }
    }
  });
});

describe('Montaj Parçası / MNT-007, en büyük stok (I_enb = Q)', () => {
  const input = inputOf({ ...montaj(), stockBasis: 'enb' });
  const params = buildParams(input);
  const result = optimize(params);

  it('Qⱼ⁰ = √{D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(icⱼ)} ve aralık durumu', () => {
    const q = result.tiers.map((t) => t.Q0);
    expect(q[0]).toBeCloseTo(12247.448714, 5);
    expect(q[1]).toBeCloseTo(21428.571429, 5);
    expect(q[2]).toBeCloseTo(37500, 6);
    expect(q[3]).toBeCloseTo(55062.826786, 5);
    expect(result.tiers.map((t) => t.inRange)).toEqual([false, true, true, true]);
    expect(result.tiers[1].numer).toBeCloseTo(300000 * (100 + 10000 - 0.98 * 10000), 4);
  });

  it('üç geçerli kademenin adayları; indirim sınırları aday değil', () => {
    expect(result.candidates.map((c) => c.Q)).toEqual([21428, 21429, 37500, 55062, 55063]);
    expect(result.candidates.some((c) => [10000, 30000, 50000].includes(c.Q))).toBe(false);
    expect(result.tiers[0].candidates).toEqual([]);
  });

  it('Q* = 21.429 ve K(Q*) ≈ 302.440,0000017; kaba taramayla aynı', () => {
    expect(result.best.Q).toBe(21429);
    expect(result.best.cost.total).toBeCloseTo(302440.0000016799, 6);
    expect(result.bestTier.j).toBe(2);
    const bf = bruteForce(input, 120000);
    expect(bf.bestQ).toBe(21429);
    expect(bf.bestK).toBeCloseTo(result.best.cost.total, 8);
  });

  it('stok bulundurma maliyeti h(Q)·I_enb = i·V(Q); h(Q) = i·V(Q)/Q', () => {
    const c = result.best.cost;
    expect(c.V).toBeCloseTo(21200.42, 6);
    expect(c.holding).toBeCloseTo(0.2 * 21200.42, 6);
    expect(c.hQ).toBeCloseTo((0.2 * 21200.42) / 21429, 10);
    expect(c.hQ * c.stock).toBeCloseTo(c.holding, 6);
    expect(c.stock).toBe(21429);
  });

  it('Kⱼ(Q) kullanıcının formülüyle ve K(Q) ile çakışır', () => {
    for (const t of result.tiers) {
      for (const Q of [t.tier.lower + 1, t.tier.upper ?? t.tier.lower + 5000]) {
        const expected = kjFormula(params.D, params.A, params.i, t.tier.Vlower, t.tier.lower, t.tier.price, Q, true);
        expect(tierCost(params, t.tier, Q)).toBeCloseTo(expected, 6);
        expect(costAt(params, Q).total).toBeCloseTo(expected, 6);
      }
    }
  });
});

describe('Türevler: Kⱼ′(Qⱼ⁰) = 0 ve Kⱼ″ > 0 (iki yöntemde)', () => {
  for (const basis of ['ortalama', 'enb'] as const) {
    it(`${basis}: sayısal türev teorik miktarda sıfır, ikinci türev pozitif`, () => {
      const params = buildParams(inputOf({ ...montaj(), stockBasis: basis }));
      for (const t of params.tiers) {
        const { Q0 } = theoreticalQ(params, t);
        const k = (Q: number) => kjFormula(params.D, params.A, params.i, t.Vlower, t.lower, t.price, Q, basis === 'enb');
        const hstep = 1e-2;
        const d1 = (k(Q0 + hstep) - k(Q0 - hstep)) / (2 * hstep);
        const d2 = (k(Q0 + hstep) - 2 * k(Q0) + k(Q0 - hstep)) / (hstep * hstep);
        // Analitik: Kⱼ'(Q) = −D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/Q² + (icⱼ/2 veya icⱼ)
        const br = params.A + t.Vlower - t.price * t.lower;
        const a1 = (-params.D * br) / (Q0 * Q0) + (basis === 'enb' ? 1 : 0.5) * params.i * t.price;
        const a2 = (2 * params.D * br) / Q0 ** 3;
        expect(Math.abs(a1)).toBeLessThan(1e-12);
        expect(Math.abs(d1)).toBeLessThan(1e-4);
        expect(d2).toBeCloseTo(a2, 4);
        expect(a2).toBeGreaterThan(0);
      }
    });
  }
});

describe('Sevkiyat Kolisi / AMB-001', () => {
  const { params, result, comparison } = analyze(inputOf(examplePackaging()));

  it('V(1.200) = 57.300 TL', () => {
    expect(purchaseValue(params, 1200)).toBeCloseTo(57300, 8);
  });

  it('Q* = 3.000 ve K(Q*) = 378.850 TL/yıl', () => {
    expect(result.best.Q).toBe(3000);
    expect(result.best.cost.total).toBeCloseTo(378850, 6);
    expect(result.bestTier.j).toBe(3);
  });

  it('maliyet dökümü: dört bağımsız kalem, toplamı K(Q*)', () => {
    const c = result.best.cost;
    expect(c.ordering).toBeCloseTo((400 * 8000) / 3000, 6);
    expect(c.extraLot).toBeCloseTo((50 * 8000) / 3000, 6);
    expect(c.purchase).toBeCloseTo(364000, 6);
    expect(c.holding).toBeCloseTo(13650, 6); // i·V(Q)/2 = 0,20 × 136.500 / 2
    expect(c.ordering + c.extraLot + c.purchase + c.holding).toBeCloseTo(c.total, 9);
    expect(Object.keys(c)).not.toContain('storage');
    expect(c.hQ).toBeCloseTo(0.2 * 136500 / 3000, 10); // h(Q*) = i·c̄(Q*)
    expect(c.stock).toBe(1500); // Ī = Q*/2
  });

  it('en büyük stok yönteminde Q* = 2.121, K ≈ 390.235,2385 (bağımsız hesap)', () => {
    const e = analyze(inputOf({ ...examplePackaging(), stockBasis: 'enb' }));
    expect(e.result.tiers.map((t) => t.inRange)).toEqual([false, false, true]);
    expect(e.result.tiers[2].Q0).toBeCloseTo(2121.320344, 5);
    expect(e.result.best.Q).toBe(2121);
    expect(e.result.best.cost.total).toBeCloseTo(390235.2384724, 6);
    expect(e.result.best.cost.holding).toBeCloseTo(0.2 * 97824, 6);
    expect(bruteForce(inputOf({ ...examplePackaging(), stockBasis: 'enb' }), 10000).bestQ).toBe(2121);
  });

  it('indirimsiz referans 849 adet, ≈ 408.485,28 TL/yıl; tasarruf ≈ 29.635,28 TL', () => {
    expect(comparison.reference.best.Q).toBe(849);
    expect(comparison.reference.best.cost.total).toBeCloseTo(408485.28, 2);
    expect(comparison.savings).toBeCloseTo(29635.28, 2);
    expect(comparison.savingsPct).toBeCloseTo(29635.28 / 408485.28, 6);
  });

  it('kaba tarama ile aynı sonucu verir', () => {
    const bf = bruteForce(inputOf(examplePackaging()), 10000);
    expect(bf.bestQ).toBe(3000);
  });
});

describe('Fiyat eşiği ve eşiğin bir birim üzeri', () => {
  const params = buildParams(inputOf(montaj()));
  it('eşikte önceki fiyat, bir birim üzerinde yeni fiyat geçerli', () => {
    expect(costAt(params, 10000).tierJ).toBe(1);
    expect(costAt(params, 10001).tierJ).toBe(2);
    expect(purchaseValue(params, 10001)).toBeCloseTo(10000.98, 8);
    expect(purchaseValue(params, 30001)).toBeCloseTo(29600.96, 8);
    expect(purchaseValue(params, 50001)).toBeCloseTo(48800.94, 8);
  });
  it('K(Q) eşikte süreklidir (artımlı indirim)', () => {
    const a = costAt(params, 10000).total;
    const b = costAt(params, 10001).total;
    expect(Math.abs(a - b)).toBeLessThan(5);
  });
  it('sipariş önizlemesi miktarı kademelere dağıtır', () => {
    const al = allocation(params, 31000);
    expect(al.map((a) => a.qty)).toEqual([10000, 20000, 1000, 0]);
    expect(al.reduce((s, a) => s + a.amount, 0)).toBeCloseTo(purchaseValue(params, 31000), 8);
  });
});

describe('Tek fiyatlı analiz', () => {
  it('klasik EOQ ile çakışır', () => {
    const input: ModelInput = {
      unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY', D: 1000, A1: 50, A2: 0, iPercent: 25, stockBasis: 'ortalama',
      tiers: [{ upper: null, price: 20 }],
    };
    const { result } = analyze(input);
    const eoq = Math.sqrt((2 * 1000 * 50) / (0.25 * 20)); // 141,42
    expect(result.tiers[0].Q0).toBeCloseTo(eoq, 8);
    expect(result.tiers[0].inRange).toBe(true);
    expect(result.best.Q).toBe(141);
    expect(bruteForce(input, 2000).bestQ).toBe(141);
  });
  it('en büyük stokta √(DA/(ic))', () => {
    const input: ModelInput = {
      unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY', D: 1000, A1: 50, A2: 0, iPercent: 25, stockBasis: 'enb',
      tiers: [{ upper: null, price: 20 }],
    };
    const { result } = analyze(input);
    expect(result.tiers[0].Q0).toBeCloseTo(Math.sqrt((1000 * 50) / (0.25 * 20)), 8); // 100
    expect(result.best.Q).toBe(100);
    expect(bruteForce(input, 2000).bestQ).toBe(100);
  });
});

describe('Ölçülebilir birim (kg): miktar ondalıklı', () => {
  const input: ModelInput = {
    unit: 'kg', unitLabel: 'kg', integer: false, currency: 'TRY', D: 120, A1: 15, A2: 5, iPercent: 30, stockBasis: 'ortalama',
    tiers: [
      { upper: 5.5, price: 40 },
      { upper: 12.25, price: 37.5 },
      { upper: null, price: 36 },
    ],
  };
  it('Q* yuvarlanmadan geçerli Qⱼ⁰’ın kendisidir', () => {
    const { result } = analyze(input);
    const own = result.tiers.find((t) => t.tier.j === result.best.tierJ)!;
    expect(own.inRange).toBe(true);
    expect(result.best.Q).toBe(own.Q0);
    expect(result.best.sources).toEqual(['teorik']);
    for (const t of result.tiers) expect(t.candidates.length).toBe(t.inRange ? 1 : 0);
  });
  it('ince taramadaki hiçbir miktar Q*’dan ucuz değildir', () => {
    for (const basis of ['ortalama', 'enb'] as const) {
      const { result, params } = analyze({ ...input, stockBasis: basis });
      for (let q = 0.001; q <= 60; q += 0.001) {
        expect(costAt(params, q).total).toBeGreaterThanOrEqual(result.best.cost.total - 1e-9);
      }
    }
  });
  it('kademe sınırları ondalıklı girilebilir', () => {
    const d = examplePackaging();
    const v = validateDraft({ ...d, unit: 'kg', tiers: [{ ...d.tiers[0], upper: '500,25' }, { ...d.tiers[1], upper: '1.000,5' }, d.tiers[2]] });
    expect(v.ok).toBe(true);
  });
});

describe('Küçük örneklerde tam tarama', () => {
  // Deterministik sözde rastgele üretici
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  it('rastgele 400 küçük örnekte (iki yöntem karışık) optimizasyon = kaba tarama', () => {
    for (let n = 0; n < 400; n++) {
      const tierCount = 1 + Math.floor(rnd() * 4);
      const tiers: ModelInput['tiers'] = [];
      let upper = 0;
      let price = 10 + Math.round(rnd() * 40);
      for (let k = 0; k < tierCount; k++) {
        const last = k === tierCount - 1;
        upper += 5 + Math.floor(rnd() * 120);
        tiers.push({ upper: last ? null : upper, price });
        price = Math.max(1, price - Math.round(rnd() * 6));
      }
      const input: ModelInput = {
        unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY',
        D: 100 + Math.floor(rnd() * 5000),
        A1: 5 + Math.round(rnd() * 200),
        A2: Math.round(rnd() * 50),
        iPercent: 5 + Math.round(rnd() * 60),
        stockBasis: rnd() < 0.5 ? 'ortalama' : 'enb',
        tiers,
      };
      const { result } = analyze(input);
      for (const t of result.tiers) expect(t.candidates.length > 0).toBe(t.inRange);
      const bf = bruteForce(input, 20000);
      expect(result.best.cost.total).toBeCloseTo(bf.bestK, 7);
      expect(result.best.Q).toBe(bf.bestQ);
    }
  });
});

describe('Eşitlikte küçük Q seçilir', () => {
  // Tek fiyatta K(Q) = AD/Q + Dc + m·Q (m = icⱼ/2 veya icⱼ). AD = 30·m iken K(5) = K(6).
  it('ortalama stok: i = %100, c = 2 → m = 1; K(5) = K(6) = 71', () => {
    const input: ModelInput = {
      unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY', D: 30, A1: 1, A2: 0, iPercent: 100, stockBasis: 'ortalama',
      tiers: [{ upper: null, price: 2 }],
    };
    const { result } = analyze(input);
    expect(costAt(result.params, 5).total).toBe(71);
    expect(costAt(result.params, 6).total).toBe(71);
    expect(result.best.Q).toBe(5);
  });
  it('en büyük stok: i = %50, c = 2 → m = 1; K(5) = K(6) = 71', () => {
    const input: ModelInput = {
      unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY', D: 30, A1: 1, A2: 0, iPercent: 50, stockBasis: 'enb',
      tiers: [{ upper: null, price: 2 }],
    };
    const { result } = analyze(input);
    expect(costAt(result.params, 5).total).toBe(71);
    expect(costAt(result.params, 6).total).toBe(71);
    expect(result.best.Q).toBe(5);
  });
});

describe('Geçersiz girdiler', () => {
  const base = montaj;
  it('D ve fiyatlar pozitif olmalı; A₁ negatif olamaz', () => {
    const d = base();
    d.D = '0';
    d.A1 = '-5';
    d.tiers[1].price = '0';
    const v = validateDraft(d);
    expect(v.ok).toBe(false);
    expect(v.fieldErrors.D).toBeTruthy();
    expect(v.fieldErrors.A1).toBeTruthy();
    expect(v.tierErrors[1].price).toBeTruthy();
  });
  it('A₁ ve A₂ sıfır olabilir ama A = A₁ + A₂ > 0 olmalı; negatif olamaz', () => {
    const d = base();
    d.A1 = '0';
    expect(validateDraft(d).ok).toBe(true); // A₂ = 20
    d.A2 = '0';
    const v = validateDraft(d);
    expect(v.ok).toBe(false);
    expect(v.fieldErrors.A1).toMatch(/A₁ \+ A₂/);
    expect(v.fieldErrors.A2).toMatch(/A₁ \+ A₂/);
    const e = base();
    e.A2 = '-1';
    expect(validateDraft(e).fieldErrors.A2).toMatch(/negatif/);
  });
  it('i sıfırdan büyük olmalı', () => {
    for (const val of ['0', '-5']) {
      const d = base();
      d.i = val;
      const v = validateDraft(d);
      expect(v.ok).toBe(false);
      expect(v.fieldErrors.i).toMatch(/sıfırdan büyük/);
    }
  });
  it('h artık girdi değildir: doğrulama sonucunda h alanı yok', () => {
    const v = validateDraft(base());
    expect(v.ok).toBe(true);
    expect(Object.keys(v.input!)).not.toContain('h');
    expect(v.input!.stockBasis).toBe('ortalama');
  });
  it('sınırlar kesin artan olmalı', () => {
    const d = base();
    d.tiers[1].upper = '10.000';
    const v = validateDraft(d);
    expect(v.tierErrors[1].upper).toMatch(/büyük olmalı/);
  });
  it('sayılabilir birimde sınırlar tam sayı olmalı; ölçülebilir birimde ondalıklı olabilir', () => {
    const d = base();
    d.tiers[0].upper = '10.000,5';
    expect(validateDraft(d).tierErrors[0].upper).toMatch(/tam sayı/);
    const k = base();
    k.unit = 'kg';
    k.tiers[0].upper = '10.000,005';
    expect(validateDraft(k).tierErrors[0].upper).toBeUndefined();
  });
  it('fiyatlar kademe ilerledikçe artmamalı', () => {
    const d = base();
    d.tiers[2].price = '0,99';
    expect(validateDraft(d).tierErrors[2].price).toMatch(/yüksek olamaz/);
  });
  it('son kademe ∞ olmalı; ara kademe ∞ olamaz', () => {
    const d = base();
    d.tiers[3].unlimited = false;
    d.tiers[3].upper = '80.000';
    expect(validateDraft(d).tierErrors[3].upper).toMatch(/∞/);
    const e = base();
    e.tiers[1].unlimited = true;
    expect(validateDraft(e).tierErrors[1].upper).toBeTruthy();
  });
  it('sayı olmayan ve boş girdiler', () => {
    const d = base();
    d.D = 'üç yüz';
    d.i = '';
    const v = validateDraft(d);
    expect(v.fieldErrors.D).toMatch(/Geçerli/);
    expect(v.fieldErrors.i).toMatch(/giriniz/);
  });
});

describe('Grafik verileri', () => {
  it('kırılma noktaları ve Q* veri noktası olarak bulunur, K yalnız pozitif Q için', () => {
    for (const basis of ['ortalama', 'enb'] as const) {
      const { result, params } = analyze(inputOf({ ...montaj(), stockBasis: basis }));
      const cd = chartData(result);
      const qs = cd.points.map((p) => p.Q);
      for (const n of [10000, 30000, 50000, result.best.Q]) expect(qs).toContain(n);
      for (const p of cd.points) if (p.Q <= 0) expect(p.K).toBeNull();
      expect(cd.points.filter((p) => p.K !== null).every((p) => p.Q > 0)).toBe(true);
      expect(cd.best.Q).toBe(result.best.Q);
      // Grafikteki K(Q) seçilen yöntemin formülüyle aynı
      for (const p of cd.points.filter((x) => x.K !== null)) {
        const t = params.tiers.find((tt) => tt.upper === null || p.Q <= tt.upper)!;
        expect(p.K as number).toBeCloseTo(kjFormula(params.D, params.A, params.i, t.Vlower, t.lower, t.price, p.Q, basis === 'enb'), 6);
      }
      // Grafikte hiçbir nokta Q*'dan ucuz değil
      expect(Math.min(...cd.points.filter((x) => x.K !== null).map((x) => x.K as number))).toBeGreaterThanOrEqual(result.best.cost.total - 1e-9);
    }
  });
});
