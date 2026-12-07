import { allocation } from '../engine/engine';
import { reorderPoint } from '../engine/reorder';
import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import { rich, t } from '../i18n';
import type { Analysis } from '../state/store';
import { basisText, cur as curOf, fmtQ, rangeText, stockName, unitL } from './common';

/**
 * Artımlı indirimde önerilen miktarın fiyatlandırılmasını cümleyle anlatır:
 * "ilk 500 adet için birim fiyat 50,00 TL, sonraki 500 adet için 47,00 TL, kalan 2.000 adet için 44,00 TL".
 */
function pricingWords(analysis: Analysis, Q: number): string {
  const { params } = analysis;
  const unit = unitL(params);
  const cur = curOf(params);
  const parts = allocation(params, Q).filter((r) => r.qty > 0);
  if (parts.length === 1) return t('decision.pricingSingle', { price: fmtPrice(parts[0].tier.price), cur });
  const items = parts.map((r, n) => {
    const key = n === 0 ? 'decision.pricingFirst' : n === parts.length - 1 ? 'decision.pricingLast' : 'decision.pricingNext';
    return t(key, { qty: fmtQ(params, r.qty), unit, price: fmtPrice(r.tier.price), cur });
  });
  return t('decision.pricingList', { items: items.join(t('decision.pricingListSep')) });
}

/** Qⱼ⁰ kendi kademe aralığına düşmediğinde gösterilen ifade */
export const notValidText = () => t('decision.notValid');
function NotValid() {
  return <>{notValidText()}</>;
}
/** JSX içinde kullanım için (metin çizim anında etkin dilde okunur) */
export const NOT_VALID = <NotValid />;

/** Karar: önerinin ne olduğunu ve nedenini sade bir dille, maddeler halinde anlatır. */
export function Decision({ analysis, compact = false }: { analysis: Analysis; compact?: boolean }) {
  const { params, result, comparison } = analysis;
  const { best } = result;
  const cur = curOf(params);
  const unit = unitL(params);
  const bt = result.bestTier;
  const c = best.cost;

  const tierBests = result.tiers.map((ta) => ta.bestInTier).filter((x): x is NonNullable<typeof x> => x !== null);
  const runner = tierBests.filter((x) => x.tierJ !== best.tierJ).sort((a, b) => a.cost.total - b.cost.total)[0];
  const ref = comparison.reference.best;
  const purchaseShare = c.purchase / c.total;
  const daysBetween = params.yearDays / c.ordersPerYear;
  const rp = reorderPoint(params, best.Q);

  return (
    <div className={`decision ${compact ? 'compact' : ''}`}>
      <p className="decision-lead">
        {rich('decision.lead', {
          qty: fmtQ(params, best.Q),
          unit,
          j: bt.j,
          pricing: pricingWords(analysis, best.Q),
          avg: fmt(c.avgUnitCost, 2, 4),
          cur,
        })}
      </p>

      <div className="decision-grid">
        <div>
          <h3>{t('decision.whyTitle')}</h3>
          <ul className="reasons">
            <li>
              {result.candidates.length === 1
                ? rich('decision.reasonOnlyOne', { total: fmtMoney(c.total), cur })
                : rich('decision.reasonCompared', { n: result.candidates.length, total: fmtMoney(c.total), cur })}
            </li>
            {runner && (
              <li>
                {t('decision.reasonRunner', { qty: fmtQ(params, runner.Q), unit, j: runner.tierJ, diff: fmtMoney(runner.cost.total - c.total), cur })}
              </li>
            )}
            {comparison.savings >= 0.005 ? (
              <li>
                {rich('decision.reasonSavings', {
                  price: fmtPrice(params.tiers[0].price),
                  cur,
                  refQty: fmtQ(params, ref.Q),
                  unit,
                  refTotal: fmtMoney(ref.cost.total),
                  savings: fmtMoney(comparison.savings),
                  pct: fmtPct(comparison.savingsPct),
                })}
              </li>
            ) : (
              <li>{t('decision.reasonNoSavings')}</li>
            )}
            <li>{t('decision.reasonPurchaseShare', { pct: fmtPct(purchaseShare, 1), basis: basisText(params) })}</li>
          </ul>
        </div>
        <div>
          <h3>{t('decision.practiceTitle')}</h3>
          <dl className="facts">
            <div>
              <dt>{t('decision.orderFrequency')}</dt>
              <dd>{t('decision.orderFrequencyValue', { count: fmt(c.ordersPerYear, 2, 2), days: fmt(daysBetween, 0, 0) })}</dd>
            </div>
            {rp && (
              <div>
                <dt>{t('decision.reorderPoint')}</dt>
                <dd>
                  {rp.inTransit > 0
                    ? t('decision.reorderOnHand', { qty: fmtQ(params, rp.onHand), unit, n: rp.inTransit })
                    : t('decision.reorderAtLevel', { qty: fmtQ(params, rp.R), unit })}
                </dd>
              </div>
            )}
            <div>
              <dt>{stockName(params)}</dt>
              <dd>
                {fmtQ(params, c.stock)} {unit}
              </dd>
            </div>
            <div>
              <dt>{t('decision.orderValue')}</dt>
              <dd>
                {fmtMoney(c.V)} {cur}
              </dd>
            </div>
            <div>
              <dt>{t('decision.avgUnitCost')}</dt>
              <dd>
                {fmt(c.avgUnitCost, 2, 4)} {cur}/{unit}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {!compact && (
        <>
          <h3>{t('decision.tableTitle')}</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="c">{t('decision.colTier')}</th>
                  <th>{t('decision.colRange', { unit })}</th>
                  <th className="r">{t('decision.colPrice', { cur, unit })}</th>
                  <th className="r">{t('decision.colBestQty')}</th>
                  <th className="r">{t('decision.colTotal', { cur })}</th>
                  <th className="r">{t('decision.colDiff', { cur })}</th>
                </tr>
              </thead>
              <tbody>
                {result.tiers.map((ta) => {
                  const b = ta.bestInTier;
                  const isBest = !!b?.isBest;
                  return (
                    <tr key={ta.tier.j} className={isBest ? 'best-row' : ''}>
                      <td className="c num">{ta.tier.j}</td>
                      <td>{rangeText(params, ta.tier)}</td>
                      <td className="r num">{fmtPrice(ta.tier.price)}</td>
                      {b ? (
                        <>
                          <td className="r num">{fmtQ(params, b.Q)}</td>
                          <td className="r num">{fmtMoney(b.cost.total)}</td>
                          <td className="r num">{isBest ? t('decision.recommended') : `+${fmtMoney(b.cost.total - c.total)}`}</td>
                        </>
                      ) : (
                        <td className="r muted" colSpan={3}>
                          {notValidText()}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
