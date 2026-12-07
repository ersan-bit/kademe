import { useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { Section, cur as curOf, fmtQ, unitL } from '../components/common';
import { BoundaryTargetTable, PriceTargetTable, SwitchTable, WhatIfCompare } from '../components/NegoTables';
import { Segmented } from '../components/Field';
import { Tex } from '../components/Tex';
import { fmtMoney, fmtPct, parseNumber, toInputString, percentFirst } from '../engine/format';
import { negoSummary, tiersKey, whatIfOf } from '../engine/negoReport';
import type { TierDraft } from '../engine/validate';
import { useStore } from '../state/store';
import { EmptyState, StaleBanner } from './ResultsScreen';
import { rich, t } from '../i18n';

export function NegotiationScreen() {
  const { analysis, calcDraft, nego, setNego, saveAsScenario, setNotice, scenarioName } = useStore();
  const [saveName, setSaveName] = useState('');

  const summary = useMemo(
    () => (analysis ? negoSummary(analysis.params, nego.targetMode, nego.target) : null),
    [analysis, nego.targetMode, nego.target],
  );

  if (!analysis || !calcDraft || !summary) return <EmptyState />;
  const { params, result } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  const baseKey = tiersKey(calcDraft.tiers);
  // Hesaplanan kademeler değiştiyse eski "ya şöyle olursa?" girişi kullanılmaz
  const wiTiers: TierDraft[] = nego.whatIf && nego.whatIf.base === baseKey ? nego.whatIf.tiers : calcDraft.tiers;
  const changed = tiersKey(wiTiers) !== baseKey;
  const wi = whatIfOf(calcDraft, wiTiers);

  const setTier = (idx: number, patch: Partial<TierDraft>) =>
    setNego((n) => ({ ...n, whatIf: { base: baseKey, tiers: wiTiers.map((tr, k) => (k === idx ? { ...tr, ...patch } : tr)) } }));
  const reformat = (idx: number, k: 'upper' | 'price') => {
    const raw = wiTiers[idx][k];
    const v = parseNumber(raw);
    if (v !== null && !Number.isNaN(v)) {
      const f = toInputString(v);
      if (f !== raw) setTier(idx, { [k]: f });
    }
  };
  const reset = () => setNego((n) => ({ ...n, whatIf: null }));
  const defaultName = t('negoScreen.defaultName', { name: scenarioName || calcDraft.productName || t('negoScreen.analysisFallback') });
  const save = () => {
    const name = saveName.trim() || defaultName;
    saveAsScenario(wi.draft, name);
    setSaveName('');
    setNotice({ kind: 'ok', text: t('negoScreen.savedNotice', { name }) });
  };

  const tierMessages = [
    ...new Set(
      wi.validation.tierErrors
        .flatMap((e, idx) => [
          e.upper ? t('negoScreen.msgUpper', { n: idx + 1, error: e.upper }) : '',
          e.price ? t('negoScreen.msgPrice', { n: idx + 1, error: e.price }) : '',
        ])
        .filter(Boolean),
    ),
  ];

  return (
    <div className="stack">
      <StaleBanner />

      <Section title={t('negoScreen.currentTitle')} description={t('negoScreen.currentDesc')}>
        <dl className="facts nego-base">
          <div>
            <dt>{t('negoScreen.recommendedQty')}</dt>
            <dd>{t('negoScreen.qtyInTier', { q: fmtQ(params, result.best.Q), unit, j: result.bestTier.j })}</dd>
          </div>
          <div>
            <dt>{rich('negoScreen.annualCost', { sym: <Tex math="K(Q^*)" /> })}</dt>
            <dd>{t('negoScreen.amountPerYear', { amount: fmtMoney(result.best.cost.total), cur })}</dd>
          </div>
        </dl>
      </Section>

      <Section
        title={t('negoScreen.whatIfTitle')}
        description={t('negoScreen.whatIfDesc')}
        actions={
          changed ? (
            <button className="btn btn-sm btn-ghost" onClick={reset}>
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              {t('negoScreen.backToCurrent')}
            </button>
          ) : undefined
        }
      >
        <div className="table-wrap">
          <table className="table tiers-table nego-edit">
            <thead>
              <tr>
                <th className="c">{t('negoScreen.colTier')}</th>
                <th>{rich('negoScreen.colUpper', { sym: <Tex math="N_j" />, unit })}</th>
                <th className="r">{t('negoScreen.colCurrentUpper')}</th>
                <th>{rich('negoScreen.colPrice', { sym: <Tex math="c_j" />, cur, unit })}</th>
                <th className="r">{t('negoScreen.colCurrentPrice')}</th>
              </tr>
            </thead>
            <tbody>
              {wiTiers.map((tr, idx) => {
                const isLast = idx === wiTiers.length - 1;
                const orig = calcDraft.tiers[idx];
                const e = wi.validation.tierErrors[idx] ?? {};
                return (
                  <tr key={tr.id} className={e.upper || e.price ? 'row-error' : ''}>
                    <td className="c num tier-no">{idx + 1}</td>
                    <td>
                      {isLast ? (
                        <div className="inf-cell">
                          <Tex math="\infty" />
                        </div>
                      ) : (
                        <input
                          className={`num cell-input ${tr.upper !== orig?.upper ? 'changed' : ''}`}
                          inputMode="decimal"
                          aria-label={t('negoScreen.ariaUpper', { n: idx + 1 })}
                          aria-invalid={!!e.upper}
                          value={tr.upper}
                          onChange={(ev) => setTier(idx, { upper: ev.target.value })}
                          onBlur={() => reformat(idx, 'upper')}
                        />
                      )}
                    </td>
                    <td className="r num muted">{isLast ? '∞' : orig?.upper}</td>
                    <td>
                      <input
                        className={`num cell-input ${tr.price !== orig?.price ? 'changed' : ''}`}
                        inputMode="decimal"
                        aria-label={t('negoScreen.ariaPrice', { n: idx + 1 })}
                        aria-invalid={!!e.price}
                        value={tr.price}
                        onChange={(ev) => setTier(idx, { price: ev.target.value })}
                        onBlur={() => reformat(idx, 'price')}
                      />
                    </td>
                    <td className="r num muted">{orig?.price}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {tierMessages.length > 0 && (
          <ul className="field-error msg-list" role="alert">
            {tierMessages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
        {changed && wi.analysis && (
          <>
            <WhatIfCompare base={analysis} alt={wi.analysis} />
            <div className="save-row nego-save">
              <div className="field grow">
                <label className="field-label" htmlFor="negoName">
                  {t('negoScreen.saveLabel')}
                </label>
                <div className="input-wrap">
                  <input
                    id="negoName"
                    value={saveName}
                    placeholder={defaultName}
                    onChange={(ev) => setSaveName(ev.target.value)}
                  />
                </div>
              </div>
              <button className="btn btn-secondary" onClick={save}>
                <Save size={15} strokeWidth={1.9} aria-hidden="true" />
                {t('negoScreen.save')}
              </button>
            </div>
          </>
        )}
        {!changed && <p className="muted nego-hint">{t('negoScreen.compareHint')}</p>}
      </Section>

      <Section
        title={t('negoScreen.targetTitle')}
        description={t('negoScreen.targetDesc')}
      >
        <div className="nego-target">
          <Segmented
            label={t('negoScreen.targetKind')}
            value={nego.targetMode}
            options={[
              { value: 'yuzde', label: t('negoScreen.modePercent') },
              { value: 'tutar', label: t('negoScreen.modeAmount', { cur }) },
            ]}
            onChange={(v) => setNego((n) => ({ ...n, targetMode: v }))}
          />
          <div className={`field nego-target-input ${summary.targetError ? 'has-error' : ''}`}>
            <div className="input-wrap">
              {nego.targetMode === 'yuzde' && percentFirst() && <span className="input-prefix">%</span>}
              <input
                id="negoTarget"
                className="num"
                inputMode="decimal"
                aria-label={t('negoScreen.targetAria')}
                aria-invalid={!!summary.targetError}
                value={nego.target}
                onChange={(ev) => setNego((n) => ({ ...n, target: ev.target.value }))}
              />
              {nego.targetMode === 'yuzde' && !percentFirst() && <span className="input-unit">%</span>}
              <span className="input-unit">{nego.targetMode === 'yuzde' ? t('negoScreen.ofAnnualCost') : t('negoScreen.curPerYear', { cur })}</span>
            </div>
          </div>
          <p className="nego-target-text">
            {summary.targetError ? (
              <span className="field-error">{summary.targetError}</span>
            ) : (
              rich('negoScreen.targetText', {
                saving: fmtMoney(summary.saving as number),
                cur,
                k: <Tex math="K(Q^*)" />,
                kt: fmtMoney(summary.Kt as number),
                pct: fmtPct((summary.saving as number) / summary.K0, 2),
              })
            )}
          </p>
        </div>
      </Section>

      <Section
        title={t('negoScreen.priceTitle')}
        description={t('negoScreen.priceDesc')}
      >
        {summary.Kt === null ? <p className="muted">{t('negoScreen.enterValidTarget')}</p> : <PriceTargetTable analysis={analysis} summary={summary} />}
      </Section>

      <Section
        title={t('negoScreen.switchTitle')}
        description={t('negoScreen.switchDesc')}
      >
        <SwitchTable analysis={analysis} summary={summary} />
      </Section>

      <Section
        title={t('negoScreen.boundaryTitle')}
        description={t('negoScreen.boundaryDesc')}
      >
        {summary.Kt === null ? <p className="muted">{t('negoScreen.enterValidTarget')}</p> : <BoundaryTargetTable analysis={analysis} summary={summary} />}
      </Section>
    </div>
  );
}
