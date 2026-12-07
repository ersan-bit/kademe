import { FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { CostCharts } from '../components/Charts';
import {
  AllocationList,
  Section,
  costItems,
  cur as curOf,
  fmtQ,
  kFormula,
  stockName,
  texCostSubst,
  texStockLevel,
  txMoney,
  txNum,
  txQ,
  txUnit,
  tx,
  unitL,
} from '../components/common';
import { Decision } from '../components/Decision';
import { ReorderPanel } from '../components/Reorder';
import { Staircase } from '../components/Staircase';
import { Tex } from '../components/Tex';
import { fmt, fmtMoney, fmtPct } from '../engine/format';
import { useState } from 'react';
import type { CostBreakdown, Params } from '../engine/types';
import { useStore } from '../state/store';
import { exportExcel, exportReport } from '../state/report';
import { rich, t } from '../i18n';

export function EmptyState() {
  const { go, calculate } = useStore();
  return (
    <div className="empty">
      <h2>{t('results.emptyTitle')}</h2>
      <p>{t('results.emptyText')}</p>
      <div className="btn-row center">
        <button className="btn btn-secondary" onClick={() => go('analiz')}>
          {t('results.createAnalysis')}
        </button>
        <button className="btn btn-primary" onClick={() => calculate()}>
          {t('results.calculate')}
        </button>
      </div>
    </div>
  );
}

export function StaleBanner() {
  const { stale, calculate } = useStore();
  if (!stale) return null;
  return (
    <div className="stale-banner no-print" role="status">
      <p>{t('results.staleText')}</p>
      <button className="btn btn-on-dark btn-sm" onClick={() => calculate()}>
        <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
        {t('results.recalculate')}
      </button>
    </div>
  );
}

export function ResultsScreen() {
  const { analysis, calcDraft, stale } = useStore();
  if (!analysis || !calcDraft) return <EmptyState />;
  const { params, result, comparison } = analysis;
  const best = result.best;
  const c = best.cost;
  const cur = curOf(params);
  const unit = unitL(params);
  const bestTier = result.bestTier;

  return (
    <div className="stack">
      <StaleBanner />

      <div className="result-head no-print">
        <div className="product-id">
          <span className="product-name">{calcDraft.productName || t('results.unnamedProduct')}</span>
          {calcDraft.productCode && <span className="code-chip">{calcDraft.productCode}</span>}
        </div>
      </div>

      <section className={`answer no-print ${stale ? 'is-stale' : ''}`} aria-label={t('results.recommendedQty')}>
        <div className="answer-main">
          <p className="answer-kicker">{t('results.recommendedQty')}</p>
          <p className="answer-figure">
            <span className="answer-q">{fmtQ(params, best.Q)}</span>
            <span className="answer-unit">{t('results.unitPerOrder', { unit })}</span>
          </p>
          <dl className="answer-facts">
            <div>
              <dt>{t('results.annualTotalCost')}</dt>
              <dd>
                {fmtMoney(c.total)} {cur}
              </dd>
            </div>
            <div>
              <dt>{t('results.orderPricing', { j: bestTier.j })}</dt>
              <dd>
                <AllocationList params={params} Q={best.Q} />
              </dd>
            </div>
            <div>
              <dt>{t('results.vsNoDiscount')}</dt>
              <dd>
                {comparison.savings >= 0.005
                  ? t('results.savings', { amount: fmtMoney(comparison.savings), cur, pct: fmtPct(comparison.savingsPct) })
                  : t('results.noSavings')}
              </dd>
            </div>
          </dl>
        </div>
        <div className="answer-chart">
          <Staircase result={result} />
        </div>
      </section>

      <div className="metrics no-print">
        <Metric label={stockName(params)} tex={texStockLevel(params, 'Q^*').replace('\\dfrac', '\\tfrac')} value={fmtQ(params, c.stock)} unit={unit} />
        <Metric label={t('results.metricOrders')} tex="\tfrac{D}{Q^*}" value={fmt(c.ordersPerYear, 2, 2)} unit={t('results.ordersPerYear')} />
        <Metric label={t('results.metricOrderValue')} tex="V(Q^*)" value={fmtMoney(c.V)} unit={cur} />
        <Metric label={t('results.metricAvgCost')} tex="\bar{c}(Q^*)" value={fmt(c.avgUnitCost, 2, 4)} unit={`${cur}/${unit}`} />
      </div>

      <Section title={t('results.breakdownTitle')} className="no-print">
        <Tex block math={kFormula(params)} />
        <CostTable params={params} cost={c} />
        <HNote params={params} cost={c} />
      </Section>

      <Section title={t('results.chartsTitle')} description={t('results.chartsDesc')} className="no-print">
        <CostCharts result={result} />
      </Section>

      <Section
        title={t('results.reorderTitle')}
        description={t('results.reorderDesc')}
        className="no-print"
      >
        <ReorderPanel params={params} Q={best.Q} />
      </Section>

      <Section title={t('results.decisionTitle')} className="no-print">
        <Decision analysis={analysis} />
      </Section>

    </div>
  );
}

function Metric({ label, tex, value, unit }: { label: string; tex: string; value: string; unit: string }) {
  return (
    <div className="metric">
      <div className="metric-label">
        <span>{label}</span>
        <Tex math={tex} className="metric-tex" />
      </div>
      <div className="metric-value">
        {value} <span className="metric-unit">{unit}</span>
      </div>
    </div>
  );
}

/** h(Q*) = i·c̄(Q*) = i·V(Q*)/Q*: yıllık birim stok bulundurma maliyeti (girdi değil, hesaplanır) */
export function HNote({ params, cost }: { params: Params; cost: CostBreakdown }) {
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <p className="cost-note">
      {rich('results.hNote', {
        formula: (
          <Tex
            math={`h(Q^*) = i\\,\\bar c(Q^*) = \\dfrac{i\\,V(Q^*)}{Q^*} = \\dfrac{${txNum(params.i, 6)} \\times ${txMoney(cost.V)}}{${txQ(params, cost.Q)}} = ${tx(cost.hQ, 2, 4)}${txUnit(t('results.hUnit', { cur, unit }))}`}
          />
        ),
        level: <Tex math={texStockLevel(params, 'Q^*')} />,
      })}
    </p>
  );
}

/** Dört bağımsız maliyet kalemi: formül, değerlerin yerine yazılması, sonuç ve birim */
export function CostTable({ params, cost }: { params: Params; cost: CostBreakdown }) {
  const cur = curOf(params);
  return (
    <div className="table-wrap">
      <table className="table cost-table">
        <thead>
          <tr>
            <th>{t('results.colItem')}</th>
            <th>{t('results.colFormula')}</th>
            <th>{t('results.colSubstituted')}</th>
            <th className="r">{t('results.colResult')}</th>
            <th>{t('results.colUnit')}</th>
            <th className="r share-col">{t('results.colShare')}</th>
          </tr>
        </thead>
        <tbody>
          {costItems(params).map((it) => {
            const v = cost[it.key] as number;
            const share = v / cost.total;
            return (
              <tr key={it.key}>
                <td>{it.label}</td>
                <td className="formula-cell">
                  <Tex math={it.tex} />
                </td>
                <td className="formula-cell">
                  <Tex math={texCostSubst(params, cost, it.key)} />
                </td>
                <td className="r num">{fmtMoney(v)}</td>
                <td>{t('results.curPerYear', { cur })}</td>
                <td className="r share-col">
                  <div className="share">
                    <div className="share-bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(0, share * 100)}%` }} />
                    </div>
                    <span className="num">{fmtPct(share, 1)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td>{t('results.annualTotalCost')}</td>
            <td className="formula-cell">
              <Tex math="K(Q^*)" />
            </td>
            <td className="formula-cell">{t('results.sumOfItems')}</td>
            <td className="r num strong">{fmtMoney(cost.total)}</td>
            <td>{t('results.curPerYear', { cur })}</td>
            <td className="r share-col num">{fmtPct(1, 0)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Analiz raporunu PDF olarak verir. */
export function ReportButton({ small = false }: { small?: boolean }) {
  const { analysis, calcDraft, setNotice } = useStore();
  const run = async () => {
    const r = await exportReport(calcDraft);
    if (r.ok && r.path) setNotice({ kind: 'ok', text: t('results.reportSaved', { path: r.path }) });
    else if (r.error) setNotice({ kind: 'error', text: t('results.reportFailed', { error: r.error }) });
  };
  return (
    <button
      className={`btn btn-secondary ${small ? 'btn-sm' : ''}`}
      onClick={run}
      disabled={!analysis}
      title={analysis ? t('results.reportTitle') : t('results.reportNeedsCalc')}
      aria-label={t('results.reportAria')}
    >
      <FileText size={16} strokeWidth={1.8} aria-hidden="true" />
      <span className="btn-label">{t('results.pdfReport')}</span>
    </button>
  );
}

/** Canlı formüllü Excel çalışma kitabını kaydeder (PDF'ten farklı içerik). */
export function ExcelButton({ small = false }: { small?: boolean }) {
  const { analysis, calcDraft, scenarios, nego, setNotice } = useStore();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!analysis || !calcDraft) return;
    setBusy(true);
    const r = await exportExcel(analysis, calcDraft, scenarios, nego);
    setBusy(false);
    if (r.ok && r.path) setNotice({ kind: 'ok', text: t('results.excelSaved', { path: r.path }) });
    else if (r.ok) setNotice({ kind: 'ok', text: t('results.excelDownloaded') });
    else if (r.error) setNotice({ kind: 'error', text: t('results.excelFailed', { error: r.error }) });
  };
  return (
    <button
      className={`btn btn-secondary ${small ? 'btn-sm' : ''}`}
      onClick={run}
      disabled={!analysis || busy}
      title={analysis ? t('results.excelTitle') : t('results.reportNeedsCalc')}
      aria-label={t('results.excelAria')}
    >
      <FileSpreadsheet size={16} strokeWidth={1.8} aria-hidden="true" />
      <span className="btn-label">{busy ? t('results.preparing') : t('results.excelReport')}</span>
    </button>
  );
}
