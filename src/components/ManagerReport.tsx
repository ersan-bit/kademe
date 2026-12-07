import { demandSensitivity } from '../engine/management';
import { fmt, fmtMoney, fmtNum, fmtPct, fmtPrice } from '../engine/format';
import type { CostBreakdown } from '../engine/types';
import { getLocale, rich, t } from '../i18n';
import type { Analysis } from '../state/store';
import { basisText, costItems, cur as curOf, fmtQ, stockName, unitL } from './common';
import { ReorderPanel } from './Reorder';
import { Tex } from './Tex';

/** Fark hücresi: işaretli tutar (öneri − indirimsiz). */
function diff(n: number, f: (x: number) => string): string {
  if (Math.abs(n) < 0.005) return '0';
  return `${n > 0 ? '+' : '−'}${f(Math.abs(n))}`;
}

/**
 * PDF raporundaki Karar bölümünün yönetici odaklı eki: indirimsiz alımla karşılaştırma,
 * nakit ve stok etkisi ve talep değişirse ne olacağı.
 */
export function ManagerReport({ analysis }: { analysis: Analysis }) {
  const { params, result, comparison } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  const c = result.best.cost;
  const r = comparison.reference.best.cost;
  const Qs = result.best.Q;
  const c1 = params.tiers[0].price;
  const q = (x: number) => fmtQ(params, x);
  const qs = (x: number) => fmt(x, 0, Math.max(params.decimals, 1));

  type Row = {
    label: string;
    get: (x: CostBreakdown) => number;
    show: (n: number) => string;
    diffShow: (n: number) => string;
  };
  const rows: Row[] = [
    {
      label: t('managerReport.rowQ', { unit }),
      get: (x) => x.Q,
      show: q,
      diffShow: q,
    },
    {
      label: t('managerReport.rowOrdersPerYear'),
      get: (x) => x.ordersPerYear,
      show: (n) => fmt(n, 2, 2),
      diffShow: (n) => fmt(n, 2, 2),
    },
    // Ī = Q/2 sayılabilir birimde de buçuklu olabilir; yuvarlanmadan gösterilir
    {
      label: `${stockName(params)} (${unit})`,
      get: (x) => x.stock,
      show: qs,
      diffShow: qs,
    },
    {
      label: t('managerReport.rowOrderValue', { cur }),
      get: (x) => x.V,
      show: fmtMoney,
      diffShow: fmtMoney,
    },
    {
      label: t('managerReport.rowAvgUnitCost', { cur, unit }),
      get: (x) => x.avgUnitCost,
      show: (n) => fmt(n, 2, 4),
      diffShow: (n) => fmt(n, 2, 4),
    },
    ...costItems(params).map((it) => ({
      label: t('managerReport.rowCostItem', { label: it.label, cur }),
      get: (x: CostBreakdown) => x[it.key] as number,
      show: fmtMoney,
      diffShow: fmtMoney,
    })),
  ];

  // Tasarrufun kaynağı: hangi kalemler azalıyor, hangileri artıyor
  const items = costItems(params).map((it) => ({
    label: it.label.toLocaleLowerCase(getLocale()),
    d: (c[it.key] as number) - (r[it.key] as number),
  }));
  const down = items.filter((x) => x.d <= -0.005);
  const up = items.filter((x) => x.d >= 0.005);
  const list = (xs: typeof items) => xs.map((x) => t('managerReport.savingItem', { label: x.label, amount: fmtMoney(Math.abs(x.d)), cur })).join(t('managerReport.listSep'));

  const demand = demandSensitivity(params, Qs);
  const nextDays = params.yearDays / c.ordersPerYear;

  return (
    <div className="pr-manager">
      <section className="pr-block">
        <p className="pr-sub-h">{t('managerReport.comparisonTitle')}</p>
        <p className="pr-text">{t('managerReport.comparisonIntro', { price: fmtPrice(c1), cur, unit })}</p>
        <table className="table pr-table">
          <thead>
            <tr>
              <th />
              <th className="r">{t('managerReport.colNoDiscount')}</th>
              <th className="r">{t('managerReport.colTiered')}</th>
              <th className="r">{t('managerReport.colDiff')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td className="r num">{row.show(row.get(r))}</td>
                <td className="r num">{row.show(row.get(c))}</td>
                <td className="r num">{diff(row.get(c) - row.get(r), row.diffShow)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{t('managerReport.totalRow', { cur })}</td>
              <td className="r num">{fmtMoney(r.total)}</td>
              <td className="r num">{fmtMoney(c.total)}</td>
              <td className="r num">{diff(c.total - r.total, fmtMoney)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="pr-text">
          {comparison.savings >= 0.005 ? (
            <>
              {rich('managerReport.savingsSentence', { amount: fmtMoney(comparison.savings), cur, pct: fmtPct(comparison.savingsPct) })}
              {down.length > 0 && <> {t('managerReport.decreasingItems', { list: list(down) })}</>}
              {up.length > 0 && <> {t('managerReport.increasingItems', { list: list(up) })}</>}
            </>
          ) : (
            t('managerReport.noSaving')
          )}
        </p>
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">{t('managerReport.cashTitle')}</p>
        <dl className="pr-facts pr-facts-wide">
          <div>
            <dt>
              {t('managerReport.orderValue')} <Tex math="V(Q^*)" />
            </dt>
            <dd>
              {t('managerReport.orderValueDetail', { amount: fmtMoney(c.V), cur, n: fmt(c.ordersPerYear, 2, 2), days: fmt(nextDays, 0, 0) })}
            </dd>
          </div>
          <div>
            <dt>
              {t('managerReport.annualPurchase')} <Tex math="D\,V(Q^*)/Q^*" />
            </dt>
            <dd>
              {fmtMoney(c.purchase)} {t('managerReport.perYear', { u: cur })}
            </dd>
          </div>
          <div>
            <dt>
              {rich('managerReport.maxStock', { q: <Tex math="Q^*" />, v: <Tex math="V(Q^*)" /> })}
            </dt>
            <dd>
              {q(Qs)} {unit}; {fmtMoney(c.V)} {cur}
            </dd>
          </div>
          {params.stockBasis === 'ortalama' && (
            <div>
              <dt>
                {rich('managerReport.avgStock', { i: <Tex math="\bar I = Q^*/2" />, v: <Tex math="\bar c(Q^*)\,\bar I = V(Q^*)/2" /> })}
              </dt>
              <dd>
                {qs(c.stock)} {unit}; {fmtMoney(c.V / 2)} {cur}
              </dd>
            </div>
          )}
          <div>
            <dt>{t('managerReport.holdingCost', { basis: basisText(params) })}</dt>
            <dd>
              {fmtMoney(c.holding)} {t('managerReport.perYear', { u: cur })}
            </dd>
          </div>
        </dl>
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">{t('managerReport.reorderTitle')}</p>
        <ReorderPanel params={params} Q={Qs} printWidth={700} />
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">{t('managerReport.demandTitle')}</p>
        <p className="pr-text">{t('managerReport.demandIntro', { q: q(Qs), unit })}</p>
        <table className="table pr-table">
          <thead>
            <tr>
              <th>{t('managerReport.colDemandChange')}</th>
              <th className="r">
                <Tex math="D" /> ({t('managerReport.perYear', { u: unit })})
              </th>
              <th className="r">{rich('managerReport.colNewQ', { q: <Tex math="Q^*" />, unit })}</th>
              <th className="c">{t('managerReport.colTier')}</th>
              <th className="r">{t('managerReport.colOrdersPerYear')}</th>
              <th className="r">
                <Tex math="K(Q^*)" /> ({t('managerReport.perYear', { u: cur })})
              </th>
              <th className="r">{t('managerReport.colKeep', { q: q(Qs), cur })}</th>
              <th className="r">{t('managerReport.colGain', { cur })}</th>
            </tr>
          </thead>
          <tbody>
            {demand.map((d) => {
              const base = Math.abs(d.factor - 1) < 1e-9;
              return (
                <tr key={d.factor} className={base ? 'best-row' : ''}>
                  <td>{base ? t('managerReport.currentDemand') : diff((d.factor - 1) * 100, (n) => fmtPct(n / 100, 0))}</td>
                  <td className="r num">{fmtNum(d.D)}</td>
                  <td className="r num">{q(d.Q)}</td>
                  <td className="c num">{d.tierJ}</td>
                  <td className="r num">{fmt(d.ordersPerYear, 2, 2)}</td>
                  <td className="r num">{fmtMoney(d.total)}</td>
                  <td className="r num">{fmtMoney(d.keepTotal)}</td>
                  <td className="r num">{base ? '—' : fmtMoney(d.gain)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
