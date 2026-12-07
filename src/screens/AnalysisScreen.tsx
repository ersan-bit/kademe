import { useState, type ReactNode } from 'react';
import { FilePlus2, TriangleAlert } from 'lucide-react';
import { tx } from '../components/common';
import { CurrencySelect, Field, UnitSelect } from '../components/Field';
import { Tex } from '../components/Tex';
import { fmt, parseNumber } from '../engine/format';
import type { StockBasis } from '../engine/types';
import { CUSTOM_UNIT_MAX, draftCurrencyLabel, draftInteger, draftUnitLabel, type AnalysisDraft, type FieldKey } from '../engine/validate';
import { useStore } from '../state/store';
import { rich, t } from '../i18n';

function FormSection({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section className="form-section">
      <div className="form-section-intro">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="form-section-fields">{children}</div>
    </section>
  );
}

/** Seçenekler çizim anında kurulur (metinler etkin dilde olsun diye). */
const stockBasisOptions = (): { value: StockBasis; label: ReactNode; detail: ReactNode }[] => [
  {
    value: 'ortalama',
    label: rich('analysis.stockAvgLabel', { sym: <Tex math="\bar I" /> }),
    detail: rich('analysis.stockDetail', {
      level: <Tex math="\bar I = \tfrac{Q}{2}" />,
      cost: <Tex math="h(Q)\,\bar I = \tfrac{i\,V(Q)}{2}" />,
    }),
  },
  {
    value: 'enb',
    label: rich('analysis.stockMaxLabel', { sym: <Tex math="I_{enb}" /> }),
    detail: rich('analysis.stockDetail', {
      level: <Tex math="I_{enb} = Q" />,
      cost: <Tex math="h(Q)\,I_{enb} = i\,V(Q)" />,
    }),
  },
];

/** İşletmenin stok bulundurma maliyetini hangi stok düzeyi üzerinden hesapladığı */
function StockBasisChoice({ value, onChange }: { value: StockBasis; onChange: (v: StockBasis) => void }) {
  return (
    <div className="field stock-basis">
      <span className="field-label" id="stockBasisLabel">
        {t('analysis.stockBasisQuestion')}
      </span>
      <div className="choice-cards" role="radiogroup" aria-labelledby="stockBasisLabel">
        {stockBasisOptions().map((o) => (
          <button
            type="button"
            key={o.value}
            role="radio"
            aria-checked={value === o.value}
            className={`choice-card${value === o.value ? ' on' : ''}`}
            onClick={() => onChange(o.value)}
          >
            <span className="choice-dot" aria-hidden="true" />
            <span className="choice-text">
              <strong>{o.label}</strong>
              <span>{o.detail}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="field-hint">{t('analysis.stockBasisHint')}</p>
    </div>
  );
}

export function AnalysisScreen() {
  const { draft, setDraft, validation, showErrors, go, newAnalysis } = useStore();
  const [confirmNew, setConfirmNew] = useState(false);
  const cur = draftCurrencyLabel(draft);
  const unit = draftUnitLabel(draft);
  const integer = draftInteger(draft);

  const set = <K extends keyof AnalysisDraft>(k: K, v: AnalysisDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const err = (k: FieldKey) => {
    const e = validation.fieldErrors[k];
    return e && (showErrors || draft[k].trim() !== '') ? e : undefined;
  };

  const iNum = parseNumber(draft.i);
  const iValid = iNum !== null && !Number.isNaN(iNum) && iNum > 0;

  return (
    <div className="stack">
      <div className="new-analysis-bar">
        {confirmNew ? (
          <div className="confirm-inline" role="group" aria-label={t('analysis.newConfirmAria')}>
            <span>{t('analysis.newConfirmText')}</span>
            <button
              className="btn btn-sm btn-danger"
              onClick={() => {
                newAnalysis();
                setConfirmNew(false);
              }}
            >
              {t('analysis.newConfirmYes')}
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setConfirmNew(false)}>
              {t('analysis.cancel')}
            </button>
          </div>
        ) : (
          <button className="btn btn-sm btn-secondary" onClick={() => setConfirmNew(true)} title={t('analysis.newAnalysisTitle')}>
            <FilePlus2 size={15} strokeWidth={1.9} aria-hidden="true" />
            {t('analysis.newAnalysis')}
          </button>
        )}
      </div>
      <div className="form-sheet">
        <FormSection title={t('analysis.productTitle')} description={t('analysis.productDesc')}>
          <div className="grid-2">
            <Field id="productName" label={t('analysis.productName')} numeric={false} value={draft.productName} onChange={(v) => set('productName', v)} placeholder={t('analysis.productNamePh')} />
            <Field id="productCode" label={t('analysis.productCode')} numeric={false} value={draft.productCode} onChange={(v) => set('productCode', v)} placeholder={t('analysis.productCodePh')} />
          </div>
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="unitSel">
                {t('analysis.unit')}
              </label>
              <UnitSelect id="unitSel" value={draft.unit} onChange={(v) => set('unit', v)} />
              <p className="field-hint">
                {draft.unit === 'ozel'
                  ? t('analysis.unitHintCustom')
                  : integer
                    ? t('analysis.unitHintCountable', { unit })
                    : t('analysis.unitHintMeasurable')}
              </p>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="curSel">
                {t('analysis.currency')}
              </label>
              <CurrencySelect id="curSel" value={draft.currency} onChange={(v) => set('currency', v)} />
              <p className="field-hint">{t('analysis.currencyHint')}</p>
            </div>
          </div>
          {draft.unit === 'ozel' && (
            <div className="grid-2">
              <Field
                id="customUnitLabel"
                label={t('analysis.customUnitName')}
                numeric={false}
                value={draft.customUnitLabel}
                onChange={(v) => set('customUnitLabel', v.slice(0, CUSTOM_UNIT_MAX))}
                error={err('customUnitLabel')}
                placeholder={t('analysis.customUnitPh')}
                hint={t('analysis.customUnitHint', { max: CUSTOM_UNIT_MAX })}
              />
            </div>
          )}
        </FormSection>

        <FormSection
          title={t('analysis.demandTitle')}
          description={t('analysis.demandDesc')}
        >
          <div className="grid-2">
            <Field
              id="D"
              symbol="D"
              label={t('analysis.annualDemand')}
              unit={t('analysis.unitPerYear', { unit })}
              value={draft.D}
              onChange={(v) => set('D', v)}
              error={err('D')}
              hint={t('analysis.annualDemandHint')}
              placeholder={fmt(300000, 0, 0)}
            />
            <Field
              id="A1"
              symbol="A_1"
              label={t('analysis.orderCost')}
              unit={t('analysis.curPerOrder', { cur })}
              value={draft.A1}
              onChange={(v) => set('A1', v)}
              error={err('A1')}
              hint={t('analysis.orderCostHint')}
              placeholder="80"
            />
            <Field
              id="A2"
              symbol="A_2"
              label={t('analysis.extraCost')}
              unit={t('analysis.curPerOrder', { cur })}
              value={draft.A2}
              onChange={(v) => set('A2', v)}
              error={err('A2')}
              hint={t('analysis.extraCostHint')}
            />
            <Field
              id="i"
              symbol="i"
              label={t('analysis.holdingRate')}
              prefix="%"
              unit={t('analysis.annual')}
              value={draft.i}
              onChange={(v) => set('i', v)}
              error={err('i')}
              placeholder="20"
              hint={
                <>
                  {t('analysis.holdingRateHint')}
                  {iValid && (
                    <>
                      {' '}
                      {rich('analysis.holdingRateDecimal', {
                        formula: <Tex math={`i = \\tfrac{${tx(iNum as number, 0, 4)}}{100} = ${tx((iNum as number) / 100, 0, 6)}`} />,
                      })}
                    </>
                  )}
                </>
              }
            />
          </div>
          <StockBasisChoice value={draft.stockBasis} onChange={(v) => set('stockBasis', v)} />
          {draft.legacyH && (
            <div className="banner warn" role="status">
              <TriangleAlert size={18} strokeWidth={2} aria-hidden="true" />
              <p>
                {rich('analysis.legacyH', { h: draft.legacyH, i: <Tex math="i" /> })}
              </p>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => set('legacyH', '')}>
                {t('analysis.legacyOk')}
              </button>
            </div>
          )}
        </FormSection>

        <FormSection
          title={t('analysis.leadTitle')}
          description={t('analysis.leadDesc')}
        >
          <div className="grid-2">
            <Field
              id="L"
              symbol="L"
              label={t('analysis.leadTime')}
              unit={t('analysis.days')}
              value={draft.L}
              onChange={(v) => set('L', v)}
              error={err('L')}
              placeholder={t('analysis.optional')}
              hint={t('analysis.leadTimeHint')}
            />
            <Field
              id="G"
              symbol="G"
              label={t('analysis.workDays')}
              unit={t('analysis.daysPerYear')}
              value={draft.G}
              onChange={(v) => set('G', v)}
              error={err('G')}
              placeholder="365"
              hint={rich('analysis.workDaysHint', { d: <Tex math="d = D/G" />, r: <Tex math="R = D\,L/G" /> })}
            />
          </div>
        </FormSection>
      </div>

      <div className="screen-actions">
        <span />
        <button className="btn btn-secondary" onClick={() => go('kademeler')}>
          {t('analysis.goTiers')}
        </button>
      </div>
    </div>
  );
}
