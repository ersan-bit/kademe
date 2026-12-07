import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import type { NegoSummary } from '../engine/negoReport';
import { rich, t } from '../i18n';
import type { Analysis } from '../state/store';
import { cur as curOf, fmtQ, rangeText, unitL } from './common';
import { Tex } from './Tex';

const signed = (n: number, f: (x: number) => string) => (Math.abs(n) < 1e-9 ? '0' : `${n > 0 ? '+' : '−'}${f(Math.abs(n))}`);

/** Hedef tasarruf için gereken fiyatlar */
export function PriceTargetTable({ analysis, summary }: { analysis: Analysis; summary: NegoSummary }) {
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th className="c">{t('negoTables.colTier')}</th>
            <th>{t('negoTables.colRange', { unit })}</th>
            <th className="r">{t('negoTables.colCurrentPrice', { cur, unit })}</th>
            <th className="r">{t('negoTables.colMaxPrice')}</th>
            <th className="r">{t('negoTables.colDiscount')}</th>
            <th className="r">{t('negoTables.colNewQ')}</th>
            <th className="c">{t('negoTables.colNewTier')}</th>
            <th className="r">{t('negoTables.colNewK', { cur })}</th>
          </tr>
        </thead>
        <tbody>
          {summary.prices.map((p) => {
            const tier = params.tiers[p.j - 1];
            const next = params.tiers[p.j];
            return (
              <tr key={p.j}>
                <td className="c num">{p.j}</td>
                <td>{rangeText(params, tier)}</td>
                <td className="r num">{fmtPrice(p.current)}</td>
                {p.price !== null && p.solution ? (
                  <>
                    <td className="r num strong">{fmtPrice(p.price)}</td>
                    <td className="r num">
                      {fmtPrice(p.current - p.price)} ({fmtPct((p.current - p.price) / p.current, 2)})
                    </td>
                    <td className="r num">{fmtQ(params, p.solution.Q)}</td>
                    <td className="c num">{p.solution.tierJ}</td>
                    <td className="r num">{fmtMoney(p.solution.total)}</td>
                  </>
                ) : (
                  <td className="r muted" colSpan={5}>
                    {next
                      ? t('negoTables.unreachablePriceNext', { j: p.j + 1, price: fmtPrice(next.price), cur, amount: fmtMoney(p.maxSaving) })
                      : t('negoTables.unreachablePriceZero', { amount: fmtMoney(p.maxSaving), cur })}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Hedef tasarruf için gereken kademe sınırları */
export function BoundaryTargetTable({ analysis, summary }: { analysis: Analysis; summary: NegoSummary }) {
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  if (summary.boundaries.length === 0) return <p className="muted">{t('negoTables.noBoundaries')}</p>;
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th>{t('negoTables.colBoundary')}</th>
            <th className="r">{t('negoTables.colCurrent', { unit })}</th>
            <th className="r">{t('negoTables.colMaxBoundary', { unit })}</th>
            <th className="r">{t('negoTables.colChange')}</th>
            <th className="r">{t('negoTables.colNewQ')}</th>
            <th className="c">{t('negoTables.colNewTier')}</th>
            <th className="r">{t('negoTables.colNewK', { cur })}</th>
          </tr>
        </thead>
        <tbody>
          {summary.boundaries.map((b) => (
            <tr key={b.j}>
              <td>{rich('negoTables.boundaryDesc', { n: <Tex math={`N_{${b.j}}`} />, j: b.j + 1, price: fmtPrice(params.tiers[b.j].price), cur })}</td>
              <td className="r num">{fmtQ(params, b.current)}</td>
              {b.upper !== null && b.solution ? (
                <>
                  <td className="r num strong">{fmtQ(params, b.upper)}</td>
                  <td className="r num">
                    {signed(b.upper - b.current, (n) => fmtQ(params, n))} ({fmtPct((b.upper - b.current) / b.current, 1)})
                  </td>
                  <td className="r num">{fmtQ(params, b.solution.Q)}</td>
                  <td className="c num">{b.solution.tierJ}</td>
                  <td className="r num">{fmtMoney(b.solution.total)}</td>
                </>
              ) : (
                <td className="r muted" colSpan={5}>
                  {t('negoTables.unreachableBoundary', { q: fmtQ(params, b.minUpper), unit, amount: fmtMoney(b.maxSaving), cur })}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Kademeyi seçilir kılan fiyat (hedeften bağımsız) */
export function SwitchTable({ analysis, summary }: { analysis: Analysis; summary: NegoSummary }) {
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th className="c">{t('negoTables.colTier')}</th>
            <th>{t('negoTables.colRange', { unit })}</th>
            <th className="r">{t('negoTables.colCurrentPrice', { cur, unit })}</th>
            <th className="r">{t('negoTables.colThreshold')}</th>
            <th>{t('negoTables.colMeaning')}</th>
          </tr>
        </thead>
        <tbody>
          {summary.switches.map((s) => {
            const tier = params.tiers[s.j - 1];
            let price = '—';
            let text: string;
            if (s.kind === 'oneri') {
              if (s.price === null) text = t('negoTables.switchFirstNoCap');
              else if (s.holdsToCap) {
                price = fmtPrice(s.price);
                text = t('negoTables.switchHoldsToCap', { price: fmtPrice(s.price), cur });
              } else {
                price = fmtPrice(s.price);
                text = t('negoTables.switchLeaves', { price: fmtPrice(s.price), cur });
              }
            } else if (s.kind === 'gecis' && s.price !== null && s.solution) {
              price = fmtPrice(s.price);
              text = t('negoTables.switchEnters', {
                price: fmtPrice(s.price),
                cur,
                pct: fmtPct((s.current - s.price) / s.current, 2),
                q: fmtQ(params, s.solution.Q),
                unit,
                total: fmtMoney(s.solution.total),
              });
            } else {
              text = s.j < params.tiers.length ? t('negoTables.switchNeverNext', { j: s.j + 1 }) : t('negoTables.switchNeverZero');
            }
            return (
              <tr key={s.j} className={s.kind === 'oneri' ? 'best-row' : ''}>
                <td className="c num">{s.j}</td>
                <td>{rangeText(params, tier)}</td>
                <td className="r num">{fmtPrice(s.current)}</td>
                <td className="r num strong">{price}</td>
                <td className="nego-text">{text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Mevcut teklif ile "ya şöyle olursa?" teklifinin karşılaştırması */
export function WhatIfCompare({ base, alt }: { base: Analysis; alt: Analysis }) {
  const { params } = base;
  const cur = curOf(params);
  const unit = unitL(params);
  const a = base.result.best.cost;
  const b = alt.result.best.cost;
  const rows: { label: string; x: number; y: number; f: (n: number) => string }[] = [
    { label: t('negoTables.rowQ', { unit }), x: a.Q, y: b.Q, f: (n) => fmtQ(params, n) },
    { label: t('negoTables.rowTierOfQ'), x: base.result.bestTier.j, y: alt.result.bestTier.j, f: (n) => fmt(n, 0, 0) },
    { label: t('negoTables.rowOrdersPerYear'), x: a.ordersPerYear, y: b.ordersPerYear, f: (n) => fmt(n, 2, 2) },
    { label: t('negoTables.rowOrderValue', { cur }), x: a.V, y: b.V, f: fmtMoney },
    { label: t('negoTables.rowAvgUnitCost', { cur, unit }), x: a.avgUnitCost, y: b.avgUnitCost, f: (n) => fmt(n, 2, 4) },
    { label: t('negoTables.rowPurchase', { cur }), x: a.purchase, y: b.purchase, f: fmtMoney },
    { label: t('negoTables.rowHolding', { cur }), x: a.holding, y: b.holding, f: fmtMoney },
  ];
  const d = b.total - a.total;
  return (
    <>
      <div className="table-wrap">
        <table className="table nego-table">
          <thead>
            <tr>
              <th />
              <th className="r">{t('negoTables.colCurrentOffer')}</th>
              <th className="r">{t('negoTables.colNewOffer')}</th>
              <th className="r">{t('negoTables.colDiff')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className="r num">{r.f(r.x)}</td>
                <td className="r num">{r.f(r.y)}</td>
                <td className="r num">{signed(r.y - r.x, r.f)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{t('negoTables.totalRow', { cur })}</td>
              <td className="r num">{fmtMoney(a.total)}</td>
              <td className="r num">{fmtMoney(b.total)}</td>
              <td className="r num">{signed(d, fmtMoney)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="nego-verdict">
        {Math.abs(d) < 0.005
          ? t('negoTables.verdictSame')
          : d < 0
            ? t('negoTables.verdictCheaper', { amount: fmtMoney(-d), cur, pct: fmtPct(-d / a.total, 2) })
            : t('negoTables.verdictDearer', { amount: fmtMoney(d), cur, pct: fmtPct(d / a.total, 2) })}
      </p>
    </>
  );
}

/** Kademe fiyat ve sınırlarının mevcut ve yeni hali (rapor için) */
export function WhatIfTiers({ base, alt }: { base: Analysis; alt: Analysis }) {
  const { params } = base;
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th className="c">{t('negoTables.colTier')}</th>
            <th>{t('negoTables.colCurrentRange', { unit })}</th>
            <th>{t('negoTables.colNewRange', { unit })}</th>
            <th className="r">{t('negoTables.colCurrentPrice', { cur, unit })}</th>
            <th className="r">{t('negoTables.colNewPrice', { cur, unit })}</th>
          </tr>
        </thead>
        <tbody>
          {params.tiers.map((tier, k) => {
            const n = alt.params.tiers[k];
            return (
              <tr key={tier.j}>
                <td className="c num">{tier.j}</td>
                <td>{rangeText(params, tier)}</td>
                <td>{n ? rangeText(alt.params, n) : '—'}</td>
                <td className="r num">{fmtPrice(tier.price)}</td>
                <td className="r num">{n ? fmtPrice(n.price) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
