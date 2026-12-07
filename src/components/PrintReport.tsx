import { dateFormat, fmt, fmtMoney, fmtNum, fmtPct, fmtPrice } from '../engine/format';
import { getLocale, rich, t } from '../i18n';
import { CandidateTable } from '../screens/StepsScreen';
import { analysisOf, useStore } from '../state/store';
import { CostCharts } from './Charts';
import { useSettings } from '../state/settings';
import {
  AllocationList,
  Logo,
  basisText,
  costItems,
  cur as curOf,
  draftTitle,
  fmtQ,
  kFormula,
  stockName,
  texCostSubst,
  texRange,
  texStockLevel,
  texV,
  tx,
  txMoney,
  txNum,
  txQ,
  txUnit,
  unitL,
} from './common';
import { ManagerReport } from './ManagerReport';
import { NegoReport } from './NegoReport';
import { Decision } from './Decision';
import { Staircase } from './Staircase';
import { Tex } from './Tex';

const longDateTime = () => dateFormat({ dateStyle: 'long', timeStyle: 'short' });

/** Yüzde: gereksiz sıfırlar olmadan en çok 4 ondalık (etkin dilde) */
function pctUpTo4(ratio: number): string {
  return new Intl.NumberFormat(getLocale(), { style: 'percent', minimumFractionDigits: 0, maximumFractionDigits: 4 })
    .format(ratio)
    .replace(/[\u200e\u200f\u061c]/g, '');
}

/**
 * Analizin özetini, girdilerini, sonuçlarını ve yönetici odaklı kararını tek belgede toplayan rapor. Yalnız yazdırmada ve
 * PDF'e kaydederken görünür; hangi ekrandan alınırsa alınsın aynıdır.
 */
export function PrintReport() {
  const { analysis, calcDraft, calcAt, stale, scenarios, scenarioId, scenarioName, nego } = useStore();

  if (!analysis || !calcDraft) {
    return (
      <article className="print-report" aria-hidden="true">
        <ReportHead />
        <p className="pr-empty">{t('printReport.empty')}</p>
      </article>
    );
  }

  const { params, result, comparison } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  const best = result.best;
  const c = best.cost;
  const bestTier = result.bestTier;

  return (
    <article className="print-report" aria-hidden="true">
      <ReportHead />

      <section className="pr-product">
        <div>
          <span className="pr-k">{t('printReport.product')}</span>
          <span className="pr-v">{draftTitle(calcDraft)}</span>
        </div>
        <div>
          <span className="pr-k">{t('printReport.productCode')}</span>
          <span className="pr-v">{calcDraft.productCode || '—'}</span>
        </div>
        <div>
          <span className="pr-k">{t('printReport.scenario')}</span>
          <span className="pr-v">{scenarioId && scenarioName ? scenarioName : t('printReport.unsavedAnalysis')}</span>
        </div>
        <div>
          <span className="pr-k">{t('printReport.calcTime')}</span>
          <span className="pr-v">{calcAt ? longDateTime().format(new Date(calcAt)) : '—'}</span>
        </div>
      </section>
      {stale && <p className="pr-note">{t('printReport.staleNote')}</p>}

      {/* 1. Özet */}
      <h2 className="pr-h2">{t('printReport.h1Summary')}</h2>
      <div className="pr-summary">
        <div>
          <div className="pr-k">{t('printReport.recommendedQ')}</div>
          <div className="pr-hero">
            {fmtQ(params, best.Q)} <span>{t('printReport.heroPerOrder', { unit })}</span>
          </div>
          <dl className="pr-facts">
            <div>
              <dt>{t('printReport.annualTotalCost')}</dt>
              <dd>
                {fmtMoney(c.total)} {cur}
              </dd>
            </div>
            <div>
              <dt>{t('printReport.orderPricing', { j: bestTier.j })}</dt>
              <dd>
                <AllocationList params={params} Q={best.Q} />
              </dd>
            </div>
            <div>
              <dt>{t('printReport.vsNoDiscount')}</dt>
              <dd>{comparison.savings >= 0.005 ? t('printReport.savingsValue', { amount: fmtMoney(comparison.savings), cur, pct: fmtPct(comparison.savingsPct) }) : t('printReport.noExtraSaving')}</dd>
            </div>
          </dl>
        </div>
        <Staircase result={result} />
      </div>

      {/* 2. Girdiler */}
      <h2 className="pr-h2">{t('printReport.h2Inputs')}</h2>
      <table className="table pr-table">
        <tbody>
          <tr>
            <td>
              {t('printReport.annualDemand')} <Tex math="D" />
            </td>
            <td className="r num">
              {fmtNum(params.D)} {t('printReport.perYear', { u: unit })}
            </td>
            <td>{t('printReport.unitAndCurrency')}</td>
            <td className="r">
              {unit}, {cur}
            </td>
          </tr>
          <tr>
            <td>
              {t('printReport.orderingCost')} <Tex math="A_1" />
            </td>
            <td className="r num">
              {fmtMoney(params.A1)} {t('printReport.perOrder', { u: cur })}
            </td>
            <td>
              {t('printReport.extraLotCost')} <Tex math="A_2" />
            </td>
            <td className="r num">
              {fmtMoney(params.A2)} {t('printReport.perOrder', { u: cur })}
            </td>
          </tr>
          <tr>
            <td>
              {t('printReport.holdingRate')} <Tex math="i" />
            </td>
            <td className="r num">{t('printReport.holdingRateValue', { pct: pctUpTo4(params.iPercent / 100) })}</td>
            <td>{t('printReport.stockMethod')}</td>
            <td className="r">{basisText(params).replace(/^./, (ch) => ch.toUpperCase())}</td>
          </tr>
        </tbody>
      </table>
      <p className="pr-sub-h">{t('printReport.prep')}</p>
      <div className="pr-formulas">
        <Tex block math={`i = \\frac{${txNum(params.iPercent)}}{100} = ${txNum(params.i, 6)}${txUnit(t('printReport.perYear', { u: '' }))}`} />
        <Tex block math={`A = A_1 + A_2 = ${txNum(params.A1)} + ${txNum(params.A2)} = ${txNum(params.A)}${txUnit(t('printReport.perOrder', { u: cur }))}`} />
        <Tex block math={`${texStockLevel(params)}, \\qquad h(Q) = \\frac{i\\,V(Q)}{Q}${txUnit(t('printReport.perYear', { u: `${cur}/${unit}` }))}`} />
      </div>

      {/* 3. Fiyat kademeleri */}
      <h2 className="pr-h2">{t('printReport.h3Tiers')}</h2>
      <table className="table pr-table">
        <thead>
          <tr>
            <th className="c">{t('printReport.colTier')}</th>
            <th>{t('printReport.colRange')}</th>
            <th className="r">
              <Tex math="c_j" /> ({cur}/{unit})
            </th>
            <th className="r">
              <Tex math="V(N_{j-1})" /> ({cur})
            </th>
            <th className="r">
              <Tex math="V(N_{j-1}) - c_j N_{j-1}" />
            </th>
            <th>
              <Tex math="V(Q)" />
            </th>
          </tr>
        </thead>
        <tbody>
          {params.tiers.map((tt) => (
            <tr key={tt.j} className={tt.j === bestTier.j ? 'best-row' : ''}>
              <td className="c num">{tt.j}</td>
              <td>
                <Tex math={texRange(params, tt)} />
              </td>
              <td className="r num">{fmtPrice(tt.price)}</td>
              <td className="r num">{fmtMoney(tt.Vlower)}</td>
              <td className="r num">{fmt(tt.F, 2, 4)}</td>
              <td>
                <Tex math={texV(params, tt)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 4. Sonuçlar */}
      <h2 className="pr-h2">{t('printReport.h4Results')}</h2>
      <table className="table pr-table pr-metrics">
        <tbody>
          <tr>
            <td>
              {stockName(params)} <Tex math={texStockLevel(params, 'Q^*').replace('\\dfrac', '\\tfrac')} />
            </td>
            <td className="r num">
              {fmtQ(params, c.stock)} {unit}
            </td>
            <td>
              {t('printReport.ordersPerYear')} <Tex math="D/Q^*" />
            </td>
            <td className="r num">{t('printReport.ordersPerYearValue', { n: fmt(c.ordersPerYear, 2, 2) })}</td>
          </tr>
          <tr>
            <td>
              {t('printReport.orderValue')} <Tex math="V(Q^*)" />
            </td>
            <td className="r num">
              {fmtMoney(c.V)} {cur}
            </td>
            <td>
              {t('printReport.avgUnitCost')} <Tex math="\bar{c}(Q^*)" />
            </td>
            <td className="r num">
              {fmt(c.avgUnitCost, 2, 4)} {cur}/{unit}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="pr-sub-h">{t('printReport.costBreakdown')}</p>
      <Tex block math={kFormula(params)} />
      <table className="table pr-table">
        <thead>
          <tr>
            <th>{t('printReport.colCostItem')}</th>
            <th>{t('printReport.colFormula')}</th>
            <th>{rich('printReport.colSubstituted', { q: <Tex math={`Q^* = ${txQ(params, best.Q)}`} /> })}</th>
            <th className="r">{t('printReport.colResult')}</th>
            <th>{t('printReport.colUnit')}</th>
            <th className="r">{t('printReport.colShare')}</th>
          </tr>
        </thead>
        <tbody>
          {costItems(params).map((it) => (
            <tr key={it.key}>
              <td>{it.label}</td>
              <td>
                <Tex math={it.tex} />
              </td>
              <td>
                <Tex math={texCostSubst(params, c, it.key)} />
              </td>
              <td className="r num">{fmtMoney(c[it.key] as number)}</td>
              <td>{t('printReport.perYear', { u: cur })}</td>
              <td className="r num">{fmtPct((c[it.key] as number) / c.total, 1)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>{rich('printReport.totalRow', { k: <Tex math="K(Q^*)" /> })}</td>
            <td className="r num">{fmtMoney(c.total)}</td>
            <td>{t('printReport.perYear', { u: cur })}</td>
            <td className="r num">{fmtPct(1, 0)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="pr-formulas">
        <Tex
          block
          math={`h(Q^*) = i\\,\\bar c(Q^*) = \\frac{i\\,V(Q^*)}{Q^*} = \\frac{${txNum(params.i, 6)} \\times ${txMoney(c.V)}}{${txQ(params, best.Q)}} = ${tx(c.hQ, 2, 4)}${txUnit(t('printReport.perYear', { u: `${cur}/${unit}` }))}`}
        />
      </div>

      <div className="pr-block">
        <p className="pr-sub-h">{t('printReport.costCurves')}</p>
        <CostCharts result={result} height={230} printWidth={700} />
        <p className="pr-caption">{t('printReport.chartCaption')}</p>
      </div>

      {/* 5. Adaylar */}
      <h2 className="pr-h2">{t('printReport.h5Candidates')}</h2>
      <CandidateTable analysis={analysis} />

      {/* 6. Karar */}
      <h2 className="pr-h2">{t('printReport.h6Decision')}</h2>
      <Decision analysis={analysis} />
      <ManagerReport analysis={analysis} />

      {/* 7. Pazarlık */}
      <NegoReport title={t('printReport.h7Nego')} analysis={analysis} calcDraft={calcDraft} nego={nego} />

      {/* 8. Senaryolar */}
      <h2 className="pr-h2">{t('printReport.h8Scenarios')}</h2>
      <ScenarioSummary />

      <footer className="pr-foot">{t('printReport.footer')}</footer>
    </article>
  );

  function ScenarioSummary() {
    if (scenarios.length === 0) return <p className="pr-text">{t('printReport.noScenarios')}</p>;
    const shortDate = dateFormat({ dateStyle: 'medium' });
    return (
      <table className="table pr-table">
        <thead>
          <tr>
            <th>{t('printReport.scenario')}</th>
            <th>{t('printReport.product')}</th>
            <th className="r">
              <Tex math="D" />
            </th>
            <th className="r">
              <Tex math="Q^*" />
            </th>
            <th className="r">
              <Tex math="K(Q^*)" />
            </th>
            <th className="r">{t('printReport.colSavingVsNoDiscount')}</th>
            <th className="r">{t('printReport.colSaved')}</th>
          </tr>
        </thead>
        <tbody>
          {scenarios.map((sc) => {
            const a = analysisOf(sc.draft);
            const sc_cur = a ? curOf(a.params) : '';
            return (
              <tr key={sc.id} className={sc.id === scenarioId ? 'best-row' : ''}>
                <td>{sc.name}</td>
                <td>
                  {draftTitle(sc.draft)}
                  {sc.draft.productCode ? `, ${sc.draft.productCode}` : ''}
                </td>
                <td className="r num">{a ? fmtNum(a.params.D) : '—'}</td>
                <td className="r num">{a ? `${fmtQ(a.params, a.result.best.Q)} ${unitL(a.params)}` : t('printReport.notComputable')}</td>
                <td className="r num">{a ? `${fmtMoney(a.result.best.cost.total)} ${sc_cur}` : '—'}</td>
                <td className="r num">{a ? (a.comparison.savings >= 0.005 ? `${fmtMoney(a.comparison.savings)} ${sc_cur} (${fmtPct(a.comparison.savingsPct)})` : t('printReport.none')) : '—'}</td>
                <td className="r">{shortDate.format(new Date(sc.savedAt))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
}

function ReportHead() {
  const { preparedBy, organization } = useSettings();
  return (
    <header className="pr-head">
      <div className="pr-brand">
        <Logo size={26} />
        <div>
          <div className="pr-name">KADEME</div>
          <div className="pr-sub">{t('printReport.reportSubtitle')}</div>
        </div>
      </div>
      <div className="pr-meta">
        {organization.trim() && <div>{organization.trim()}</div>}
        {preparedBy.trim() && <div>{t('printReport.preparedBy', { name: preparedBy.trim() })}</div>}
        <div>{longDateTime().format(new Date())}</div>
      </div>
    </header>
  );
}

/** Bir kademenin teorik miktarı, aralık kontrolü ve (geçerliyse) adaylarının maliyet kalemleri */
