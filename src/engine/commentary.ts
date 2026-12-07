// İki senaryonun karşılaştırması için yönetici yorumu. Kurallıdır (internet veya yapay
// zekâ kullanmaz): aynı girdiler her zaman aynı yorumu verir. Bütün sayılar hesap
// motorunun sonuçlarından gelir; eşik veya tahmin kullanılmaz.
// Metinler etkin dildedir (src/i18n/locales/<dil>/commentary.ts); her cümle tek bir şablondur.
import { purchaseValue, stockFactor } from './engine';
import { fmt, fmtMoney, fmtPct, fmtPrice } from './format';
import { getLocale, t } from '../i18n';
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

type ComponentKey = keyof CostBreakdown | 'orderingAll';

/** Maliyet kalemleri; ad etkin dilde okunur */
const COMPONENTS: { key: ComponentKey; readonly label: string }[] = [
  {
    key: 'purchase',
    get label() {
      return t('commentary.compPurchase');
    },
  },
  {
    key: 'orderingAll',
    get label() {
      return t('commentary.compOrdering');
    },
  },
  {
    key: 'holding',
    get label() {
      return t('commentary.compHolding');
    },
  },
];

function comp(c: CostBreakdown, key: ComponentKey): number {
  return key === 'orderingAll' ? c.ordering + c.extraLot : (c[key] as number);
}

function sameOffer(a: Params, b: Params): boolean {
  return a.tiers.length === b.tiers.length && a.tiers.every((t, k) => t.upper === b.tiers[k].upper && Math.abs(t.price - b.tiers[k].price) < 1e-12);
}

type InputDiff = 'D' | 'A1' | 'A2' | 'i' | 'offer';
const DIFF_KEY: Record<InputDiff, string> = {
  D: 'commentary.diffD',
  A1: 'commentary.diffA1',
  A2: 'commentary.diffA2',
  i: 'commentary.diffI',
  offer: 'commentary.diffOffer',
};

/** Hangi girdilerin farklı olduğunu listeler. */
function inputDiffs(a: Params, b: Params): InputDiff[] {
  const out: InputDiff[] = [];
  const near = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
  if (!near(a.D, b.D)) out.push('D');
  if (!near(a.A1, b.A1)) out.push('A1');
  if (!near(a.A2, b.A2)) out.push('A2');
  if (!near(a.i, b.i)) out.push('i');
  if (!sameOffer(a, b)) out.push('offer');
  return out;
}

/** Etkin dilde "a, b ve c" biçiminde liste */
function listWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return new Intl.ListFormat(getLocale(), { style: 'long', type: 'conjunction' }).format(items);
}

/** Tam cümleleri art arda birleştirir (boş olanlar atlanır). */
const sentences = (...parts: string[]) => parts.filter(Boolean).join(' ');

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
  const label = (tag: string, s: Side) => t('commentary.sideLabel', { tag, name: s.name });

  const diffs = inputDiffs(A.params, B.params);
  const onlyOffer = diffs.length === 1 && diffs[0] === 'offer';

  const reasons: string[] = [];
  const operations: string[] = [];
  const cautions: string[] = [];

  // Girdi farkları
  if (diffs.length === 0) {
    reasons.push(t('commentary.reasonSameInputs'));
  } else if (onlyOffer) {
    reasons.push(t('commentary.reasonOnlyOffer'));
  } else {
    reasons.push(t('commentary.reasonInputDiffs', { list: listWords(diffs.map((d) => t(DIFF_KEY[d]))) }));
  }

  let headline: string;
  let summary: string;
  if (tie) {
    headline = t(onlyOffer ? 'commentary.headlineTieOffer' : 'commentary.headlineTieScenario');
    summary = sameD
      ? t('commentary.summaryTieTotal', { total: fmtMoney(ca.total), cur })
      : t('commentary.summaryTiePerUnit', { value: fmt(metricA, 4, 4), cur, unit });
  } else {
    const gap = sameD ? cl.total - cw.total : (cl.total / L.params.D - cw.total / W.params.D);
    const gapPct = sameD ? gap / cl.total : gap / (cl.total / L.params.D);
    headline = t('commentary.headlineWinner', { side: label(wTag, W) });
    summary = sameD
      ? t('commentary.summaryTotal', {
          w: wTag,
          l: lTag,
          wTotal: fmtMoney(cw.total),
          lTotal: fmtMoney(cl.total),
          gap: fmtMoney(gap),
          gapPct: fmtPct(gapPct, 1),
          cur,
        })
      : t('commentary.summaryPerUnit', {
          w: wTag,
          l: lTag,
          wValue: fmt(cw.total / W.params.D, 4, 4),
          lValue: fmt(cl.total / L.params.D, 4, 4),
          gapPct: fmtPct(gapPct, 1),
          cur,
          unit,
        });

    // Maliyet kalemlerine ayrıştırma (yalnız talepler aynıysa toplamlar anlamlıdır)
    if (sameD) {
      const parts = COMPONENTS.map((c) => ({ key: c.key, label: c.label, d: comp(cl, c.key) - comp(cw, c.key) })).filter(
        (x) => Math.abs(x.d) >= EPS_MONEY,
      );
      const helps = parts.filter((x) => x.d > 0).sort((x, y) => y.d - x.d);
      const hurts = parts.filter((x) => x.d < 0).sort((x, y) => x.d - y.d);
      if (helps.length) {
        const top = helps[0];
        let why = '';
        if (top.key === 'purchase')
          why = t('commentary.whyPurchase', { from: fmt(cl.avgUnitCost, 2, 4), to: fmt(cw.avgUnitCost, 2, 4), cur, unit });
        else if (top.key === 'orderingAll') why = t('commentary.whyOrdering', { from: fmt(cl.ordersPerYear, 2, 2), to: fmt(cw.ordersPerYear, 2, 2) });
        else if (top.key === 'holding')
          why = t(W.params.stockBasis === 'enb' ? 'commentary.whyHoldingMax' : 'commentary.whyHoldingAvg', {
            from: fmtMoney(stockFactor(L.params.stockBasis) * cl.V),
            to: fmtMoney(stockFactor(W.params.stockBasis) * cw.V),
            cur,
          });
        reasons.push(
          sentences(
            t('commentary.advantageMain', { component: top.label, side: label(wTag, W), amount: fmtMoney(top.d), cur }),
            why,
            helps.length > 1
              ? t('commentary.advantageAlso', {
                  list: listWords(helps.slice(1).map((h) => t('commentary.advantageItem', { component: h.label, amount: fmtMoney(h.d), cur }))),
                  w: wTag,
                })
              : '',
          ),
        );
      }
      if (hurts.length) {
        reasons.push(
          t('commentary.disadvantages', {
            list: listWords(hurts.map((h) => t('commentary.disadvantageItem', { component: h.label, amount: fmtMoney(-h.d), cur }))),
            w: wTag,
          }),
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
        t('commentary.priceOnly', {
          qty: q(W.params, Qref),
          unit,
          valueA: fmtMoney(vA),
          valueB: fmtMoney(vB),
          cheaper,
          diff: fmtMoney(Math.abs(vA - vB)),
          cur,
        }),
      );
    }
    const c1a = A.params.tiers[0].price;
    const c1b = B.params.tiers[0].price;
    const cLa = A.params.tiers[A.params.tiers.length - 1].price;
    const cLb = B.params.tiers[B.params.tiers.length - 1].price;
    if (Math.abs(c1a - c1b) > 1e-12 || Math.abs(cLa - cLb) > 1e-12) {
      reasons.push(
        t('commentary.priceRange', { firstA: fmtPrice(c1a), lastA: fmtPrice(cLa), firstB: fmtPrice(c1b), lastB: fmtPrice(cLb), cur, unit }),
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
      t(dQ > 0 ? 'commentary.opsQtyMore' : 'commentary.opsQtyLess', {
        x: xT,
        y: yT,
        qx: q(X.params, X.result.best.Q),
        qy: q(Y.params, Y.result.best.Q),
        dq: signed(dQ, (n) => q(X.params, n)),
        unit,
      }),
    );
  } else {
    operations.push(t('commentary.opsQtySame', { qty: q(X.params, X.result.best.Q), unit }));
  }
  operations.push(
    t('commentary.opsFrequency', {
      ordersX: fmt(cx.ordersPerYear, 2, 2),
      daysX: fmt(X.params.yearDays / cx.ordersPerYear, 0, 0),
      y: yT,
      ordersY: fmt(cy.ordersPerYear, 2, 2),
      daysY: fmt(Y.params.yearDays / cy.ordersPerYear, 0, 0),
    }),
  );
  const dV = cx.V - cy.V;
  if (Math.abs(dV) >= EPS_MONEY) {
    operations.push(
      t('commentary.opsPayment', {
        from: fmtMoney(cy.V),
        to: fmtMoney(cx.V),
        diff: signed(dV, fmtMoney),
        stockFrom: fmtMoney(stockFactor(Y.params.stockBasis) * cy.V),
        stockTo: fmtMoney(stockFactor(X.params.stockBasis) * cx.V),
        cur,
      }),
    );
  }
  const savingsText = (s: Side) =>
    s.comparison.savings >= EPS_MONEY
      ? t('commentary.savingsAmount', { amount: fmtMoney(s.comparison.savings), cur, pct: fmtPct(s.comparison.savingsPct, 1) })
      : t('commentary.savingsNone');
  operations.push(t('commentary.opsSavings', { x: xT, savingsX: savingsText(X), y: yT, savingsY: savingsText(Y) }));

  // Dikkat edilmesi gerekenler
  if (!tie) {
    const moreStock = cw.stock > cl.stock + 1e-9;
    const moreCash = cw.V > cl.V + EPS_MONEY;
    if (moreStock || moreCash) {
      const key = moreStock && moreCash ? 'commentary.cautionStockAndCash' : moreStock ? 'commentary.cautionStock' : 'commentary.cautionCash';
      cautions.push(t(key, { w: wTag }));
    } else {
      cautions.push(t('commentary.cautionAligned', { w: wTag }));
    }
    cautions.push(t('commentary.cautionNetSavings'));
  }
  if (!sameD) cautions.push(t('commentary.cautionDemandDiffers'));
  cautions.push(t('commentary.cautionModelScope'));

  const recommendation = tie
    ? sentences(
        t(onlyOffer ? 'commentary.recTieOffer' : 'commentary.recTieScenario'),
        cx.stock < cy.stock
          ? t('commentary.recTieLessStock', { side: xT })
          : cy.stock < cx.stock
            ? t('commentary.recTieLessStock', { side: yT })
            : t('commentary.recTieChoose'),
      )
    : sentences(
        t('commentary.recWinner', { side: label(wTag, W), qty: q(W.params, W.result.best.Q), unit, orders: fmt(cw.ordersPerYear, 2, 2) }),
        sameD ? t('commentary.recSaving', { l: lTag, amount: fmtMoney(cl.total - cw.total), cur }) : '',
      );

  return { verdict: tie ? 'esit' : winB ? 'B' : 'A', headline, summary, reasons, operations, cautions, recommendation };
}
