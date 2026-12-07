import { Fragment, useState } from 'react';
import {
  Section,
  basisText,
  costItems,
  cur as curOf,
  fmtQ,
  texCostSubst,
  texRange,
  texStockLevel,
  texV,
  texText,
  texVAt,
  tx,
  txMoney,
  txNum,
  txQ,
  txUnit,
  unitL,
} from '../components/common';
import { ModelDerivation, texTierQ0 } from '../components/ModelFormulas';
import { Decision, NOT_VALID } from '../components/Decision';
import { reorderSentence, reorderTex } from '../components/Reorder';
import { cycleDays, reorderPoint } from '../engine/reorder';
import { Tex } from '../components/Tex';
import { fmt, fmtMoney, fmtPrice } from '../engine/format';
import type { Candidate, CandidateSource, Params, TierAnalysis } from '../engine/types';
import { type Analysis, useStore } from '../state/store';
import { EmptyState, StaleBanner } from './ResultsScreen';
import { rich, t } from '../i18n';

/** Aday miktarın kaynağı (metinler okunduğu anda etkin dilde) */
export const SOURCE_LABEL: Record<CandidateSource, string> = {
  get asagi() {
    return t('steps.srcDown');
  },
  get yukari() {
    return t('steps.srcUp');
  },
  get teorik() {
    return t('steps.srcTheoretical');
  },
};

/** Aday tablosunun açıklaması */
export const candidateRule = () => t('steps.candidateRule');

/** Yeniden sipariş noktasının adım adım hesabı */
function ReorderSteps({ params, Q }: { params: Params; Q: number }) {
  const rp = reorderPoint(params, Q);
  if (!rp) {
    const T = cycleDays(params, Q);
    return (
      <div className="formula-list">
        <Tex
          block
          math={`T = \\dfrac{G\\,Q^*}{D} = \\dfrac{${txNum(params.yearDays)} \\times ${txQ(params, Q)}}{${txNum(params.D)}} = ${tx(T, 0, 1)}${txUnit(t('steps.days'))}`}
        />
        <p className="muted">{t('steps.noLeadTime')}</p>
      </div>
    );
  }
  return (
    <div className="formula-list">
      {reorderTex(params, Q, rp).map((m) => (
        <Tex key={m} block math={m} />
      ))}
      {rp.rounded && <p className="muted">{t('steps.reorderRounded')}</p>}
      <p>{reorderSentence(params, rp)}</p>
    </div>
  );
}

export function StepsScreen() {
  const { analysis } = useStore();
  if (!analysis) return <EmptyState />;
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);

  return (
    <div className="stack">
      <StaleBanner />

      <Section
        title={t('steps.step1Title')}
        description={t('steps.step1Desc', { basis: basisText(params) })}
      >
        <div className="formula-list">
          <Tex block math={`i = \\frac{${txNum(params.iPercent)}}{100} = ${txNum(params.i, 6)}${txUnit(t('steps.perYear'))}`} />
          <Tex block math={`A = A_1 + A_2 = ${txNum(params.A1)} + ${txNum(params.A2)} = ${txNum(params.A)}${txUnit(t('steps.curPerOrder', { cur }))}`} />
          <Tex block math={`N_0 = 0, \\qquad V(N_0) = 0, \\qquad N_{\\text{${texText(t('steps.lastSub'))}}} = \\infty`} />
          <Tex block math={`${texStockLevel(params)}, \\qquad h(Q) = \\frac{i\\,V(Q)}{Q}${txUnit(t('steps.hUnit', { cur, unit }))}`} />
        </div>
      </Section>

      <Section title={t('steps.step2Title')}>
        <div className="derivation">
          <ModelDerivation params={params} />
        </div>
      </Section>

      <Section
        title={t('steps.step3Title')}
        description={t('steps.step3Desc', { rule: candidateRule() })}
      >
        <CandidateTable analysis={analysis} interactive />
      </Section>

      <Section
        title={t('steps.step4Title')}
        description={t('steps.step4Desc')}
      >
        <ReorderSteps params={params} Q={analysis.result.best.Q} />
      </Section>

      <Section title={t('steps.step5Title')}>
        <Decision analysis={analysis} compact />
      </Section>
    </div>
  );
}

export function CandidateTable({ analysis, interactive = false }: { analysis: Analysis; interactive?: boolean }) {
  const { params, result } = analysis;
  const [open, setOpen] = useState<number | null>(null);
  const cur = curOf(params);
  const cols = interactive ? 10 : 9;

  return (
    <div className="table-wrap">
      <table className="table cand-table">
        <thead>
          <tr>
            <th className="c">{t('steps.colTier')}</th>
            <th>{t('steps.colRange')}</th>
            <th className="r">
              <Tex math="c_j" />
            </th>
            <th className="r">
              <Tex math="V(N_{j-1})" />
            </th>
            <th>
              <Tex math="V(Q)" />
            </th>
            <th className="r">
              <Tex math="Q_j^{0}" />
            </th>
            <th>{t('steps.colInRange')}</th>
            <th className="r">{t('steps.colCandidate')}</th>
            <th className="r">{rich('steps.colCost', { sym: <Tex math="K(Q)" />, cur })}</th>
            {interactive && (
              <th className="c no-print">
                <span className="sr-only">{t('steps.colDetail')}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {result.tiers.map((ta) =>
            ta.candidates.length === 0 ? (
              <tr key={`j${ta.tier.j}`} className="group-start excluded-row">
                <td className="c num tier-no">{ta.tier.j}</td>
                <td className="nowrap">
                  <Tex math={texRange(params, ta.tier)} />
                </td>
                <td className="r num">{fmtPrice(ta.tier.price)}</td>
                <td className="r num">{fmtMoney(ta.tier.Vlower)}</td>
                <td className="nowrap">
                  <Tex math={texV(params, ta.tier)} />
                </td>
                <td className="r num">{fmt(ta.Q0, 2, 2)}</td>
                <td>
                  <span className="status status-out">{t('steps.outOfRange')}</span>
                </td>
                <td colSpan={interactive ? 3 : 2} className="r muted">
                  {NOT_VALID}
                </td>
              </tr>
            ) : (
            ta.candidates.map((c, k) => {
              const first = k === 0;
              const isOpen = interactive && open === c.Q;
              const toggle = () => setOpen(isOpen ? null : c.Q);
              return (
                <Fragment key={c.Q}>
                  <tr
                    className={`${first ? 'group-start' : 'group-cont'} ${c.isBest ? 'best-row' : ''} ${interactive ? 'clickable' : ''} ${isOpen ? 'open' : ''}`}
                    onClick={interactive ? toggle : undefined}
                    tabIndex={interactive ? 0 : undefined}
                    aria-expanded={interactive ? isOpen : undefined}
                    onKeyDown={
                      interactive
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggle();
                            }
                          }
                        : undefined
                    }
                  >
                    {first ? (
                      <>
                        <td className="c num tier-no">{ta.tier.j}</td>
                        <td className="nowrap">
                          <Tex math={texRange(params, ta.tier)} />
                        </td>
                        <td className="r num">{fmtPrice(ta.tier.price)}</td>
                        <td className="r num">{fmtMoney(ta.tier.Vlower)}</td>
                        <td className="nowrap">
                          <Tex math={texV(params, ta.tier)} />
                        </td>
                        <td className="r num">{fmt(ta.Q0, 2, 2)}</td>
                        <td>
                          <span className={`status ${ta.inRange ? 'status-in' : 'status-out'}`}>{ta.inRange ? t('steps.inRange') : t('steps.outOfRange')}</span>
                        </td>
                      </>
                    ) : (
                      <td colSpan={7} className="cont-cell" aria-label={t('steps.otherCandidate', { j: ta.tier.j })} />
                    )}
                    <td className="r num">
                      <strong>{fmtQ(params, c.Q)}</strong>
                      <div className="src">{c.sources.map((s) => SOURCE_LABEL[s]).join(', ')}</div>
                    </td>
                    <td className="r num">
                      {fmtMoney(c.cost.total)}
                      {c.isBest && <div className="best-tag">{t('steps.recommended')}</div>}
                    </td>
                    {interactive && (
                      <td className="c no-print">
                        <span className={`chev ${isOpen ? 'up' : ''}`} aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 12 12">
                            <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </td>
                    )}
                  </tr>
                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={cols}>
                        <CandidateDetail params={params} ta={ta} c={c} cur={cur} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function CandidateDetail({ params, ta, c, cur }: { params: Params; ta: TierAnalysis; c: Candidate; cur: string }) {
  const tier = ta.tier;
  const j = tier.j;
  const q0 = tx(ta.Q0, 2, 2);
  const rangeCheck =
    tier.upper === null ? `${q0} > ${txQ(params, tier.lower)}` : `${txQ(params, tier.lower)} < ${q0} \\le ${txQ(params, tier.upper)}`;
  const [diff, q0Tex] = texTierQ0(params, ta);
  return (
    <div className="detail">
      <div className="detail-col">
        <h4>{t('steps.theoreticalQty')}</h4>
        <Tex block math={diff} />
        <Tex block math={q0Tex} />
        <h4>{params.integer ? t('steps.rangeCheckRounding') : t('steps.rangeCheck')}</h4>
        <Tex block math={`${rangeCheck} \\;\\Rightarrow\\; \\text{${texText(t('steps.inRangeValid'))}}`} />
        {params.integer && ta.floorQ !== null && ta.ceilQ !== null && (
          <Tex block math={`\\lfloor Q_{${j}}^{0} \\rfloor = ${txQ(params, ta.floorQ)}, \\qquad \\lceil Q_{${j}}^{0} \\rceil = ${txQ(params, ta.ceilQ)}`} />
        )}
        <p className="detail-note">
          {params.integer ? t('steps.integerNote') : t('steps.continuousNote')}{' '}
          {t('steps.rowSources', { sources: c.sources.map((s) => SOURCE_LABEL[s]).join(', ') })}
        </p>
      </div>
      <div className="detail-col">
        <h4>{rich('steps.costItemsFor', { q: <Tex math={`Q = ${txQ(params, c.Q)}`} /> })}</h4>
        <Tex block math={`V(Q) = ${texVAt(params, tier, c.Q)} = ${txMoney(c.cost.V)}${txUnit(cur)}`} />
        <Tex block math={`h(Q) = \\frac{i\\,V(Q)}{Q} = \\frac{${txNum(params.i, 6)} \\times ${txMoney(c.cost.V)}}{${txQ(params, c.Q)}} = ${tx(c.cost.hQ, 2, 4)}${txUnit(t('steps.hUnit', { cur, unit: params.unitLabel }))}`} />
        <table className="table mini">
          <tbody>
            {costItems(params).map((it) => (
              <tr key={it.key}>
                <td>{it.label}</td>
                <td className="nowrap">
                  <Tex math={`${it.tex} = ${texCostSubst(params, c.cost, it.key)}`} />
                </td>
                <td className="r num">
                  {fmtMoney(c.cost[it.key] as number)} {t('steps.curPerYear', { cur })}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>
                {rich('steps.totalK', { k: <Tex math="K(Q)" />, cur })}
              </td>
              <td className="r num strong">{fmtMoney(c.cost.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
