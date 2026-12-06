import { describe, expect, it } from 'vitest';
import { analyze, costAt } from '../engine/engine';
import { fmt, parseTrNumber } from '../engine/format';
import { targetPrice } from '../engine/negotiation';
import { reorderPoint } from '../engine/reorder';
import { validateDraft } from '../engine/validate';
import { dogruMu, soruUret, tohumlu, turTipi, type SoruTipi } from './sorular';

const TIPLER: SoruTipi[] = ['q', 'k', 'r', 'fiyat'];

describe('yarışma soruları', () => {
  it('tur sırası: Q*, R, pazarlık, K(Q*) …', () => {
    expect([1, 2, 3, 4, 5].map(turTipi)).toEqual(['q', 'r', 'fiyat', 'k', 'q']);
  });

  for (const tip of TIPLER) {
    it(`${tip}: 60 rastgele soruda cevap hesap motoruyla aynı, metin bütün verileri içeriyor`, () => {
      const rnd = tohumlu(1000 + TIPLER.indexOf(tip));
      for (let n = 0; n < 60; n++) {
        const { soru, cevap, draft } = soruUret(n + 1, tip, rnd);
        expect(soru.tip).toBe(tip);
        const v = validateDraft(draft);
        expect(v.ok).toBe(true);
        const a = analyze(v.input!);
        const metin = soru.metin.join(' ');
        // Oyun ekranı bilgileri: birim ve ürün sorudan gelir; yalnız gereken kutular açılır
        expect(soru.ortam).toBeDefined();
        expect(soru.ortam!.unit).toBe(draft.unit);
        expect(soru.ortam!.urun).toBe(draft.productName);
        expect(soru.ortam!.a2).toBe(a.params.A2 > 0);
        expect(soru.ortam!.teslim).toBe(tip === 'r');
        if (tip === 'fiyat') {
          expect(soru.soru).toContain(`${soru.ortam!.kademe}. kademenin`);
          expect(soru.soru).toContain(`en az %${soru.ortam!.hedefYuzde} düşürmek`);
        } else {
          expect(soru.ortam!.kademe).toBeUndefined();
          expect(soru.ortam!.hedefYuzde).toBeUndefined();
        }
        // Yarışmacının ihtiyaç duyduğu her değer metinde veya teklif tablosunda yazıyor
        const D = a.params.D;
        expect(metin.includes(draft.D) || metin.includes(fmt(D / 12, 0, 0))).toBe(true);
        expect(metin).toContain(`${draft.A1} TL sipariş verme`);
        if (a.params.A2 > 0) expect(metin).toContain(`${draft.A2} TL ilave parti`);
        expect(metin).toContain(`%${draft.i}`);
        expect(metin).toContain(draft.stockBasis === 'enb' ? 'en büyük stok' : 'ortalama stok');
        expect(soru.teklif.length).toBe(draft.tiers.length);
        if (tip === 'r') {
          expect(metin).toContain(`teslim süresi ${draft.L} gün`);
          expect(metin).toContain(`yılda ${draft.G} gün`);
        }

        let beklenen: number;
        if (tip === 'q') beklenen = a.result.best.Q;
        else if (tip === 'k') beklenen = a.result.best.cost.total;
        else if (tip === 'r') {
          const rp = reorderPoint(a.params, a.result.best.Q)!;
          expect(rp.inTransit).toBe(0);
          beklenen = rp.R;
        } else {
          const pct = Number(/en az %(\d)/.exec(soru.soru)![1]);
          const j = Number(/(\d)\. kademenin/.exec(soru.soru)![1]);
          beklenen = targetPrice(a.params, j, a.result.best.cost.total * (1 - pct / 100)).price!;
        }
        expect(cevap.deger).toBeCloseTo(beklenen, 9);
        // Ekranda gösterilen (yuvarlanmış) değer kabul edilir
        const gosterilen = parseTrNumber(cevap.gosterim.split(' ')[0])!;
        expect(dogruMu(cevap, gosterilen)).toBe(true);
        // Belirgin biçimde yanlış değer reddedilir
        expect(dogruMu(cevap, cevap.deger * 1.02 + 1)).toBe(false);
      }
    });
  }

  it('sayılabilir birimde Q* tam sayıların taranmasıyla bulunan en iyi miktar', () => {
    const rnd = tohumlu(7);
    for (let n = 0; n < 15; n++) {
      const { cevap, draft } = soruUret(1, 'q', rnd);
      const a = analyze(validateDraft(draft).input!);
      if (!a.params.integer) continue;
      let best = { q: 1, K: Infinity };
      for (let q = 1; q <= 40000; q++) {
        const K = costAt(a.params, q).total;
        if (K < best.K - 1e-9) best = { q, K };
      }
      expect(cevap.deger).toBe(best.q);
    }
  });

  it('pazarlık sorusunda tam iki ondalığa yuvarlanmış fiyat da kabul edilir', () => {
    const rnd = tohumlu(99);
    for (let n = 0; n < 20; n++) {
      const { cevap } = soruUret(3, 'fiyat', rnd);
      expect(dogruMu(cevap, Math.round(cevap.deger * 100) / 100)).toBe(true);
      expect(dogruMu(cevap, cevap.deger - 0.02)).toBe(false);
    }
  });
});
