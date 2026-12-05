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
    h: '0,10',
    hPeriod: 'aylik',
    tiers: [
      { id: newTierId(), upper: '10.000', unlimited: false, price: '1,00' },
      { id: newTierId(), upper: '30.000', unlimited: false, price: '0,98' },
      { id: newTierId(), upper: '50.000', unlimited: false, price: '0,96' },
      { id: newTierId(), upper: '', unlimited: true, price: '0,94' },
    ],
  };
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

describe('Montaj Parçası / MNT-007', () => {
  const input = inputOf(montaj());
  const params = buildParams(input);
  const result = optimize(params);

  it('dönüşümleri uygular: i = 0,20 ve h = 0,10 × 12 = 1,20', () => {
    expect(params.i).toBeCloseTo(0.2, 12);
    expect(params.h).toBeCloseTo(1.2, 12);
    expect(params.A).toBe(100);
  });

  it('V(Q) beklenen değerleri verir', () => {
    expect(purchaseValue(params, 10000)).toBeCloseTo(10000, 8);
    expect(purchaseValue(params, 30000)).toBeCloseTo(29600, 8);
    expect(purchaseValue(params, 50000)).toBeCloseTo(48800, 8);
    expect(purchaseValue(params, 0)).toBe(0);
  });

  it('teorik Qⱼ° ve aralık durumu', () => {
    expect(result.tiers[0].Q0).toBeCloseTo(6546.54, 2);
    expect(result.tiers[1].Q0).toBeCloseTo(11355.17, 2);
    expect(result.tiers.map((t) => t.inRange)).toEqual([true, true, false, false]);
  });

  it('Q* = 6.547 ve K(Q*) ≈ 309.165,15 USD/yıl', () => {
    expect(result.best.Q).toBe(6547);
    expect(result.best.cost.total).toBeCloseTo(309165.15, 2);
    expect(result.bestTier.j).toBe(1);
  });

  it('Kⱼ(Q) kendi aralığında K(Q) ile çakışır', () => {
    for (const t of result.tiers) {
      for (const c of t.candidates) {
        expect(tierCost(params, t.tier, c.Q)).toBeCloseTo(c.cost.total, 6);
      }
    }
  });

  it('yalnız kendi aralığındaki Qⱼ° aday üretir; indirim sınırları aday değildir', () => {
    expect(result.candidates.map((c) => c.Q)).toEqual([6546, 6547, 11355, 11356]);
    expect(result.tiers[2].candidates).toEqual([]);
    expect(result.tiers[3].candidates).toEqual([]);
    expect(result.tiers[2].bestInTier).toBeNull();
    expect(result.tiers[3].floorQ).toBeNull();
  });

  it('kaba tarama ile aynı sonucu verir', () => {
    const bf = bruteForce(input, 80000);
    expect(bf.bestQ).toBe(result.best.Q);
    expect(bf.bestK).toBeCloseTo(result.best.cost.total, 8);
  });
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

  it('maliyet dökümü', () => {
    const c = result.best.cost;
    expect(c.purchase).toBeCloseTo(364000, 6);
    expect(c.ordering + c.extraLot).toBeCloseTo(1200, 6);
    expect(c.holding).toBeCloseTo(13650, 6);
    expect(c.storage).toBe(0);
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
      unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY', D: 1000, A1: 50, A2: 0, iPercent: 25, h: 0, hPeriod: 'yillik',
      tiers: [{ upper: null, price: 20 }],
    };
    const { result } = analyze(input);
    const eoq = Math.sqrt((2 * 1000 * 50) / (0.25 * 20)); // 141,42
    expect(result.tiers[0].Q0).toBeCloseTo(eoq, 8);
    expect(result.tiers[0].inRange).toBe(true);
    expect(result.best.Q).toBe(141);
    expect(bruteForce(input, 2000).bestQ).toBe(141);
  });
});

describe('Ölçülebilir birim (kg): miktar ondalıklı', () => {
  const input: ModelInput = {
    unit: 'kg', unitLabel: 'kg', integer: false, currency: 'TRY', D: 120, A1: 15, A2: 5, iPercent: 30, h: 0.05, hPeriod: 'aylik',
    tiers: [
      { upper: 5.5, price: 40 },
      { upper: 12.25, price: 37.5 },
      { upper: null, price: 36 },
    ],
  };
  it('Q* yuvarlanmadan geçerli Qⱼ°’ın kendisidir', () => {
    const { result } = analyze(input);
    const own = result.tiers.find((t) => t.tier.j === result.best.tierJ)!;
    expect(own.inRange).toBe(true);
    expect(result.best.Q).toBe(own.Q0);
    expect(result.best.sources).toEqual(['teorik']);
    for (const t of result.tiers) expect(t.candidates.length).toBe(t.inRange ? 1 : 0);
  });
  it('ince taramadaki hiçbir miktar Q*’dan ucuz değildir', () => {
    const { result, params } = analyze(input);
    for (let q = 0.001; q <= 60; q += 0.001) {
      expect(costAt(params, q).total).toBeGreaterThanOrEqual(result.best.cost.total - 1e-9);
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
  it('rastgele 400 küçük örnekte optimizasyon = kaba tarama', () => {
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
        iPercent: Math.round(rnd() * 40),
        h: 0.1 + Math.round(rnd() * 30) / 10,
        hPeriod: 'yillik',
        tiers,
      };
      const { result } = analyze(input);
      const bf = bruteForce(input, 20000); // en iyi miktar 3.000’i aşabilir (ör. 4.541)
      expect(result.best.cost.total).toBeCloseTo(bf.bestK, 7);
      expect(result.best.Q).toBe(bf.bestQ);
    }
  });
});

describe('Eşitlikte küçük Q seçilir', () => {
  it('K(Q) tam eşitse küçük Q', () => {
    // K(Q) = 200/Q + 2Q (+ sabit): K(10) = 20 + 20 = 40 değil; simetrik nokta için
    // D=1, A=100, c=0 yerine: i=0, h=4 → K = 100/Q + D·c + 2Q; Q=7: 14,2857+14; Q=8: 12,5+16
    // Doğrudan simetri: A·D = 2·h/2·Q1·Q2 → A·D/Q + (h/2)Q eşit olur, Q1=5, Q2=6 için A·D = (h/2)·30
    const input: ModelInput = {
      unit: 'adet', unitLabel: 'adet', integer: true, currency: 'TRY', D: 30, A1: 1, A2: 0, iPercent: 0, h: 2, hPeriod: 'yillik',
      tiers: [{ upper: null, price: 1 }],
    };
    const { result } = analyze(input);
    // K(5) = 30/5 + 30 + 5 = 41 ; K(6) = 30/6 + 30 + 6 = 41
    expect(costAt(result.params, 5).total).toBe(costAt(result.params, 6).total);
    expect(result.best.Q).toBe(5);
  });
});

describe('Geçersiz girdiler', () => {
  const base = montaj;
  it('D, A₁ ve fiyatlar pozitif olmalı', () => {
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
  it('A₂, i ve h negatif olamaz; sıfır kabul edilir', () => {
    const d = base();
    d.A2 = '0';
    d.i = '0';
    expect(validateDraft(d).ok).toBe(true);
    d.A2 = '-1';
    d.h = '-0,1';
    const v = validateDraft(d);
    expect(v.fieldErrors.A2).toBeTruthy();
    expect(v.fieldErrors.h).toBeTruthy();
  });
  it('i ve h aynı anda sıfırsa icⱼ + h > 0 hatası', () => {
    const d = base();
    d.i = '0';
    d.h = '0';
    const v = validateDraft(d);
    expect(v.ok).toBe(false);
    expect(v.fieldErrors.i).toMatch(/icⱼ \+ h/);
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
    const { result } = analyze(inputOf(montaj()));
    const cd = chartData(result);
    const qs = cd.points.map((p) => p.Q);
    for (const n of [10000, 30000, 50000, 6547]) expect(qs).toContain(n);
    for (const p of cd.points) if (p.Q <= 0) expect(p.K).toBeNull();
    expect(cd.points.filter((p) => p.K !== null).every((p) => p.Q > 0)).toBe(true);
    expect(cd.best.Q).toBe(6547);
  });
});
