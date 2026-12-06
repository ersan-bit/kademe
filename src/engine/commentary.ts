// İki senaryonun karşılaştırması için yönetici yorumu. Kurallıdır (internet veya yapay
// zekâ kullanmaz): aynı girdiler her zaman aynı yorumu verir. Bütün sayılar hesap
// motorunun sonuçlarından gelir; eşik veya tahmin kullanılmaz.
import { purchaseValue, stockFactor } from './engine';
import { fmt, fmtMoney, fmtPct, fmtPrice } from './format';
import type { CostBreakdown, OptimizationResult, Params, ReferenceComparison } from './types';
import { CURRENCY_LABEL } from './types';

export interface Side {
  name: string;
  productCode: string;
  params: Params;
  result: OptimizationResult;
  comparison: ReferenceComparison;
}

export interface Commentary {
  /** Tercih edilen taraf; maliyetler eşitse "esit" */
  verdict: 'A' | 'B' | 'esit';
  headline: string;
  summary: string;
  /** Farkın nedenleri (maliyet kalemleri ve girdiler) */
  reasons: string[];
  /** Uygulamaya etkisi: sipariş, stok, nakit */
  operations: string[];
  /** Dikkat edilmesi gerekenler */
  cautions: string[];
  recommendation: string;
}

const EPS_MONEY = 0.005;

function q(p: Params, n: number) {
  return fmt(n, 0, p.decimals);
}

function signed(n: number, f: (x: number) => string) {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${f(Math.abs(n))}`;
}

const COMPONENTS: { key: keyof CostBreakdown | 'orderingAll'; label: string }[] = [
  { key: 'purchase', label: 'satın alma bedeli' },
  { key: 'orderingAll', label: 'sipariş maliyetleri (A₁ + A₂)' },
  { key: 'holding', label: 'stok bulundurma maliyeti' },
];

/** Stok bulundurma maliyetinin hesaplandığı stok değerinin adı: iV(Q)/2 → V/2, iV(Q) → V */
function stockValueName(p: Params): string {
  return p.stockBasis === 'enb' ? 'En büyük stok değeri V(Q*)' : 'Ortalama stok değeri V(Q*)/2';
}

function comp(c: CostBreakdown, key: (typeof COMPONENTS)[number]['key']): number {
  return key === 'orderingAll' ? c.ordering + c.extraLot : (c[key] as number);
}

function sameOffer(a: Params, b: Params): boolean {
  return a.tiers.length === b.tiers.length && a.tiers.every((t, k) => t.upper === b.tiers[k].upper && Math.abs(t.price - b.tiers[k].price) < 1e-12);
}

/** Hangi girdilerin farklı olduğunu Türkçe adlarıyla listeler. */
function inputDiffs(a: Params, b: Params): string[] {
  const out: string[] = [];
  const near = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
  if (!near(a.D, b.D)) out.push('yıllık gereksinim (D)');
  if (!near(a.A1, b.A1)) out.push('sipariş verme maliyeti (A₁)');
  if (!near(a.A2, b.A2)) out.push('ilave parti maliyeti (A₂)');
  if (!near(a.i, b.i)) out.push('yıllık stok bulundurma maliyeti oranı (i)');
  if (!sameOffer(a, b)) out.push('fiyat teklifi (kademe sınırları veya fiyatlar)');
  return out;
}

function listWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ve ${items[items.length - 1]}`;
}

export function buildCommentary(A: Side, B: Side): Commentary {
  const cur = CURRENCY_LABEL[A.params.currency];
  const unit = A.params.unitLabel;
  const ca = A.result.best.cost;
  const cb = B.result.best.cost;
  const sameD = Math.abs(A.params.D - B.params.D) <= 1e-9 * Math.max(1, A.params.D);

  // Karşılaştırma ölçütü: talepler aynıysa yıllık toplam maliyet; farklıysa birim talep başına yıllık maliyet K/D.
  const metricA = sameD ? ca.total : ca.total / A.params.D;
  const metricB = sameD ? cb.total : cb.total / B.params.D;
  const tol = sameD ? EPS_MONEY : EPS_MONEY / Math.max(A.params.D, B.params.D);
  const tie = Math.abs(metricA - metricB) < tol;
  const winB = !tie && metricB < metricA;
  const W = winB ? B : A;
  const L = winB ? A : B;
  const wTag = winB ? 'B' : 'A';
  const lTag = winB ? 'A' : 'B';
  const cw = W.result.best.cost;
  const cl = L.result.best.cost;
  const label = (tag: string, s: Side) => `${tag} (“${s.name}”)`;

  const diffs = inputDiffs(A.params, B.params);
  const onlyOffer = diffs.length === 1 && diffs[0].startsWith('fiyat teklifi');
  const noun = onlyOffer ? 'teklif' : 'senaryo';

  const reasons: string[] = [];
  const operations: string[] = [];
  const cautions: string[] = [];

  // Girdi farkları
  if (diffs.length === 0) {
    reasons.push('İki senaryonun bütün girdileri aynı; sonuçlar da aynıdır.');
  } else if (onlyOffer) {
    reasons.push('İki senaryo yalnız fiyat teklifinde farklı. Talep ve maliyet girdileri aynı olduğundan aradaki bütün fark teklifin kademe yapısından kaynaklanıyor.');
  } else {
    reasons.push(`Senaryolar şu girdilerde farklı: ${listWords(diffs)}. Aşağıdaki fark bu girdilerin birlikte etkisidir.`);
  }

  let headline: string;
  let summary: string;
  if (tie) {
    headline = `İki ${noun} yıllık maliyet açısından eşdeğer`;
    summary = sameD
      ? `Yıllık toplam maliyet iki tarafta da ${fmtMoney(ca.total)} ${cur}. Seçim maliyet dışındaki koşullara (depo, nakit, tedarikçi) göre yapılmalı.`
      : `Birim talep başına yıllık maliyet iki tarafta da ${fmt(metricA, 4, 4)} ${cur}/${unit}. Seçim maliyet dışındaki koşullara göre yapılmalı.`;
  } else {
    const gap = sameD ? cl.total - cw.total : (cl.total / L.params.D - cw.total / W.params.D);
    const gapPct = sameD ? gap / cl.total : gap / (cl.total / L.params.D);
    headline = `${label(wTag, W)} tercih edilmeli`;
    summary = sameD
      ? `Yıllık toplam maliyet ${wTag} seçeneğinde ${fmtMoney(cw.total)} ${cur}, ${lTag} seçeneğinde ${fmtMoney(cl.total)} ${cur}. ${wTag}, yılda ${fmtMoney(gap)} ${cur} (${fmtPct(gapPct, 1)}) daha ucuz.`
      : `Talepler farklı olduğundan toplam maliyetler doğrudan karşılaştırılamaz; birim talep başına yıllık maliyet (K/D) kullanıldı. Bu ölçüt ${wTag} seçeneğinde ${fmt(cw.total / W.params.D, 4, 4)} ${cur}/${unit}, ${lTag} seçeneğinde ${fmt(cl.total / L.params.D, 4, 4)} ${cur}/${unit}; ${wTag} ${fmtPct(gapPct, 1)} daha ucuz.`;

    // Maliyet kalemlerine ayrıştırma (yalnız talepler aynıysa toplamlar anlamlıdır)
    if (sameD) {
      const parts = COMPONENTS.map((c) => ({ ...c, d: comp(cl, c.key) - comp(cw, c.key) })).filter((x) => Math.abs(x.d) >= EPS_MONEY);
      const helps = parts.filter((x) => x.d > 0).sort((x, y) => y.d - x.d);
      const hurts = parts.filter((x) => x.d < 0).sort((x, y) => x.d - y.d);
      if (helps.length) {
        const top = helps[0];
        let why = '';
        if (top.key === 'purchase')
          why = ` Siparişin ortalama birim maliyeti ${fmt(cl.avgUnitCost, 2, 4)} → ${fmt(cw.avgUnitCost, 2, 4)} ${cur}/${unit}.`;
        else if (top.key === 'orderingAll') why = ` Yıllık sipariş sayısı ${fmt(cl.ordersPerYear, 2, 2)} → ${fmt(cw.ordersPerYear, 2, 2)}.`;
        else if (top.key === 'holding') why = ` ${stockValueName(W.params)} ${fmtMoney(stockFactor(L.params.stockBasis) * cl.V)} → ${fmtMoney(stockFactor(W.params.stockBasis) * cw.V)} ${cur}.`;
        reasons.push(
          `Avantajın en büyük kaynağı ${top.label}: ${label(wTag, W)} bu kalemde yılda ${fmtMoney(top.d)} ${cur} daha az ödüyor.${why}` +
            (helps.length > 1 ? ` Ayrıca ${listWords(helps.slice(1).map((h) => `${h.label} (${fmtMoney(h.d)} ${cur})`))} da ${wTag} lehine.` : ''),
        );
      }
      if (hurts.length) {
        reasons.push(
          `Buna karşılık ${listWords(hurts.map((h) => `${h.label} ${fmtMoney(-h.d)} ${cur}`))} ${wTag} tarafında daha yüksek; bu artışlar avantajın bir kısmını götürse de toplamda ${wTag} yine daha ucuz.`,
        );
      }
    }
  }

  // Aynı miktarda teklif karşılaştırması: saf fiyat etkisi
  if (!sameOffer(A.params, B.params)) {
    const Qref = W.result.best.Q;
    const vA = purchaseValue(A.params, Qref);
    const vB = purchaseValue(B.params, Qref);
    if (Math.abs(vA - vB) >= EPS_MONEY) {
      const cheaper = vB < vA ? 'B' : 'A';
      reasons.push(
        `Yalnız fiyat tekliflerine bakıldığında: aynı ${q(W.params, Qref)} ${unit} siparişi A teklifiyle ${fmtMoney(vA)} ${cur}, B teklifiyle ${fmtMoney(vB)} ${cur} tutar; bu miktarda ${cheaper} teklifi sipariş başına ${fmtMoney(Math.abs(vA - vB))} ${cur} daha ucuz.`,
      );
    }
    const c1a = A.params.tiers[0].price;
    const c1b = B.params.tiers[0].price;
    const cLa = A.params.tiers[A.params.tiers.length - 1].price;
    const cLb = B.params.tiers[B.params.tiers.length - 1].price;
    if (Math.abs(c1a - c1b) > 1e-12 || Math.abs(cLa - cLb) > 1e-12) {
      reasons.push(
        `Fiyat aralığı: A teklifinde ilk kademe ${fmtPrice(c1a)}, son kademe ${fmtPrice(cLa)} ${cur}/${unit}; B teklifinde ilk kademe ${fmtPrice(c1b)}, son kademe ${fmtPrice(cLb)} ${cur}/${unit}.`,
      );
    }
  }

  // Uygulamaya etkisi (kazanan, kaybedene göre; eşitlikte B, A'ya göre)
  const X = tie ? B : W;
  const Y = tie ? A : L;
  const xT = tie ? 'B' : wTag;
  const yT = tie ? 'A' : lTag;
  const cx = X.result.best.cost;
  const cy = Y.result.best.cost;
  const dQ = X.result.best.Q - Y.result.best.Q;
  if (Math.abs(dQ) > 1e-9) {
    operations.push(
      `${xT} ile her siparişte ${q(X.params, X.result.best.Q)} ${unit} alınır (${yT}: ${q(Y.params, Y.result.best.Q)} ${unit}, ${signed(dQ, (n) => q(X.params, n))} ${unit}). En yüksek stok seviyesi sipariş miktarı kadar olduğundan depoda ${dQ > 0 ? 'daha fazla' : 'daha az'} yer gerekir.`,
    );
  } else {
    operations.push(`İki tarafta da her siparişte ${q(X.params, X.result.best.Q)} ${unit} alınır; depo ihtiyacı değişmez.`);
  }
  operations.push(
    `Yılda ${fmt(cx.ordersPerYear, 2, 2)} sipariş, yaklaşık ${fmt(X.params.yearDays / cx.ordersPerYear, 0, 0)} günde bir (${yT}: ${fmt(cy.ordersPerYear, 2, 2)} sipariş, ${fmt(Y.params.yearDays / cy.ordersPerYear, 0, 0)} günde bir).`,
  );
  const dV = cx.V - cy.V;
  if (Math.abs(dV) >= EPS_MONEY) {
    operations.push(
      `Bir siparişte ödenen tutar ${fmtMoney(cy.V)} → ${fmtMoney(cx.V)} ${cur} (${signed(dV, fmtMoney)} ${cur}); stok maliyetinin hesaplandığı stok değeri ${fmtMoney(stockFactor(Y.params.stockBasis) * cy.V)} → ${fmtMoney(stockFactor(X.params.stockBasis) * cx.V)} ${cur}.`,
    );
  }
  const sx = X.comparison.savings;
  const sy = Y.comparison.savings;
  operations.push(
    `İndirimsiz alıma göre tasarruf: ${xT} ${sx >= EPS_MONEY ? `${fmtMoney(sx)} ${cur}/yıl (${fmtPct(X.comparison.savingsPct, 1)})` : 'yok'}, ${yT} ${sy >= EPS_MONEY ? `${fmtMoney(sy)} ${cur}/yıl (${fmtPct(Y.comparison.savingsPct, 1)})` : 'yok'}.`,
  );

  // Dikkat edilmesi gerekenler
  if (!tie) {
    const moreStock = cw.stock > cl.stock + 1e-9;
    const moreCash = cw.V > cl.V + EPS_MONEY;
    if (moreStock || moreCash) {
      cautions.push(
        `${wTag} daha ucuz ama ${[moreStock ? 'daha büyük sipariş ve stok' : '', moreCash ? 'sipariş başına daha fazla nakit' : ''].filter(Boolean).join(' ile ')} gerektiriyor. Depo kapasitesi veya bütçe sınırı varsa önce bunun karşılanabildiğini doğrulayın.`,
      );
    } else {
      cautions.push(`${wTag} hem daha ucuz hem de daha az stok ve sipariş başına daha az nakit gerektiriyor; maliyet ve operasyon açısından aynı yönde avantajlı.`);
    }
    cautions.push('Maliyet farkına stokta bağlanan sermayenin maliyeti (i oranı) zaten dahildir; gösterilen tasarruf bu maliyet düşüldükten sonraki net tutardır.');
  }
  if (!sameD) cautions.push('Yıllık gereksinimler farklı: toplam maliyetler değil, birim talep başına maliyetler karşılaştırıldı.');
  cautions.push('Model yalnız maliyetleri karşılaştırır. Tedarikçinin teslim süresi, kalitesi, ödeme vadesi ve güvenilirliği gibi etkenler ayrıca değerlendirilmelidir.');

  const recommendation = tie
    ? `İki ${noun} maliyet açısından aynı. ${cx.stock < cy.stock ? `${xT} daha az stok gerektirdiği için operasyonel olarak daha rahat olabilir.` : cy.stock < cx.stock ? `${yT} daha az stok gerektirdiği için operasyonel olarak daha rahat olabilir.` : 'Seçimi maliyet dışındaki koşullara göre yapın.'}`
    : `${label(wTag, W)} ile çalışın ve her siparişte ${q(W.params, W.result.best.Q)} ${unit} sipariş verin (yılda ${fmt(cw.ordersPerYear, 2, 2)} sipariş). ${sameD ? `Bu seçim ${lTag} seçeneğine göre yılda ${fmtMoney(cl.total - cw.total)} ${cur} tasarruf sağlar.` : ''}`.trim();

  return { verdict: tie ? 'esit' : winB ? 'B' : 'A', headline, summary, reasons, operations, cautions, recommendation };
}
