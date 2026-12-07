import { Fragment, useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, Copy, FolderOpen, Lightbulb, Save, Scale, Trash2 } from 'lucide-react';
import { Section, draftTitle, stockName, texStockLevel } from '../components/common';
import { Tex } from '../components/Tex';
import { buildCommentary } from '../engine/commentary';
import { dateFormat, fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import { CURRENCY_LABEL } from '../engine/types';
import { draftUnitLabel } from '../engine/validate';
import { analysisOf, type Analysis, type Scenario, useStore } from '../state/store';
import { rich, t } from '../i18n';

/** İki senaryo aynı birimde mi? Özel birimlerde ad da aynı olmalı. */
function sameUnit(x: Scenario, y: Scenario): boolean {
  if (x.draft.unit !== y.draft.unit) return false;
  if (x.draft.unit !== 'ozel') return true;
  return draftUnitLabel(x.draft) === draftUnitLabel(y.draft);
}

export function ScenariosScreen() {
  const s = useStore();
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const analyses = useMemo(() => new Map(s.scenarios.map((sc) => [sc.id, analysisOf(sc.draft)])), [s.scenarios]);
  const current = s.scenarioId ? s.scenarios.find((x) => x.id === s.scenarioId) : undefined;
  const dirty = current ? JSON.stringify(current.draft) !== JSON.stringify(s.draft) || current.name !== s.scenarioName.trim() : true;

  // Silinen senaryolar seçimden düşer.
  useEffect(() => {
    setSelected((sel) => {
      const ids = new Set(s.scenarios.map((x) => x.id));
      const next = new Set([...sel].filter((id) => ids.has(id)));
      return next.size === sel.size ? sel : next;
    });
  }, [s.scenarios]);
  useEffect(() => {
    if (selected.size === 0) setConfirmBulk(false);
  }, [selected]);

  const allSelected = s.scenarios.length > 0 && selected.size === s.scenarios.length;
  const someSelected = selected.size > 0 && !allSelected;
  const toggle = (id: string) =>
    setSelected((sel) => {
      const next = new Set(sel);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(s.scenarios.map((x) => x.id)));

  const doSave = (asNew: boolean) => {
    const sc = s.saveScenario(asNew);
    if (sc) s.setNotice({ kind: 'ok', text: t('scenarios.savedNotice', { name: sc.name }) });
  };

  const bulkDelete = () => {
    const n = selected.size;
    s.deleteScenarios([...selected]);
    setSelected(new Set());
    setConfirmBulk(false);
    s.setNotice({ kind: 'ok', text: t('scenarios.bulkDeleted', { n }) });
  };

  const dateFmt = dateFormat({ dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="stack">
      <Section title={t('scenarios.saveTitle')} description={t('scenarios.saveDesc')}>
        <div className="save-row">
          <div className="field grow">
            <label htmlFor="scnName" className="field-label">
              {t('scenarios.nameLabel')}
            </label>
            <div className="input-wrap">
              <input id="scnName" value={s.scenarioName} placeholder={t('scenarios.namePlaceholder', { title: draftTitle(s.draft) })} onChange={(e) => s.setScenarioName(e.target.value)} />
            </div>
            <p className="field-hint">
              {current
                ? rich(dirty ? 'scenarios.openDirty' : 'scenarios.openClean', { name: <>{current.name}</> })
                : rich('scenarios.notSavedYet', { title: <>{draftTitle(s.draft)}</> })}
              {!s.validation.ok && <span className="warn-text"> {t('scenarios.inputErrors')}</span>}
            </p>
          </div>
          <div className="btn-row">
            {current && (
              <button className="btn btn-secondary" onClick={() => doSave(true)}>
                {t('scenarios.saveAsNew')}
              </button>
            )}
            <button className="btn btn-primary" onClick={() => doSave(false)}>
              <Save size={16} strokeWidth={1.9} aria-hidden="true" />
              {current ? t('scenarios.saveChanges') : t('scenarios.saveScenario')}
            </button>
          </div>
        </div>
      </Section>

      <Section
        title={t('scenarios.listTitle', { n: s.scenarios.length })}
        description={t('scenarios.listDesc')}
      >
        {s.scenarios.length === 0 ? (
          <p className="muted">{t('scenarios.empty')}</p>
        ) : (
          <>
            <div className={`bulk-bar ${selected.size ? 'has-selection' : ''}`} role="toolbar" aria-label={t('scenarios.selectionToolbar')}>
              {selected.size === 0 ? (
                <span className="muted">{t('scenarios.noneSelected')}</span>
              ) : confirmBulk ? (
                <>
                  <span>{rich('scenarios.bulkConfirm', { n: selected.size })}</span>
                  <div className="btn-row">
                    <button className="btn btn-sm btn-danger" onClick={bulkDelete}>
                      <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      {t('scenarios.bulkConfirmYes', { n: selected.size })}
                    </button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setConfirmBulk(false)}>
                      {t('scenarios.cancel')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span>{rich('scenarios.nSelected', { n: selected.size })}</span>
                  <div className="btn-row">
                    <button className="btn btn-sm btn-secondary" onClick={() => setSelected(new Set())}>
                      {t('scenarios.clearSelection')}
                    </button>
                    <button className="btn btn-sm btn-danger-outline" onClick={() => setConfirmBulk(true)}>
                      <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      {t('scenarios.deleteSelected')}
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="table-wrap">
              <table className="table scn-table">
                <thead>
                  <tr>
                    <th className="c check-col">
                      <input
                        type="checkbox"
                        aria-label={allSelected ? t('scenarios.deselectAll') : t('scenarios.selectAll')}
                        checked={allSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someSelected;
                        }}
                        onChange={toggleAll}
                      />
                    </th>
                    <th>{t('scenarios.colScenario')}</th>
                    <th>{t('scenarios.colProduct')}</th>
                    <th className="c">{t('scenarios.colUnitCurrency')}</th>
                    <th className="r">
                      <Tex math="D" />
                    </th>
                    <th className="r">
                      <Tex math="Q^*" />
                    </th>
                    <th className="r">
                      <Tex math="K(Q^*)" />
                    </th>
                    <th>{t('scenarios.colSaved')}</th>
                    <th className="r">{t('scenarios.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {s.scenarios.map((sc) => {
                    const a = analyses.get(sc.id);
                    const cur = CURRENCY_LABEL[sc.draft.currency];
                    const isSel = selected.has(sc.id);
                    return (
                      <tr key={sc.id} className={`${sc.id === s.scenarioId ? 'current-row' : ''} ${isSel ? 'selected-row' : ''}`}>
                        <td className="c check-col">
                          <input type="checkbox" aria-label={t('scenarios.selectOne', { name: sc.name })} checked={isSel} onChange={() => toggle(sc.id)} />
                        </td>
                        <td>
                          <strong>{sc.name}</strong>
                          {sc.draft.legacyH && (
                            <div className="warn-text legacy-note">
                              {t('scenarios.legacyH', { h: sc.draft.legacyH })}
                            </div>
                          )}
                        </td>
                        <td>
                          {sc.draft.productName || '—'} {sc.draft.productCode && <span className="code-chip">{sc.draft.productCode}</span>}
                        </td>
                        <td className="c">
                          {draftUnitLabel(sc.draft)} / {cur}
                          <div className="muted basis-note">
                            <Tex math={sc.draft.stockBasis === 'enb' ? 'I_{enb}' : '\\bar I'} /> {sc.draft.stockBasis === 'enb' ? t('scenarios.basisMax') : t('scenarios.basisAvg')}
                          </div>
                        </td>
                        <td className="r num">{a ? fmt(a.params.D, 0, 2) : '—'}</td>
                        <td className="r num">{a ? fmt(a.result.best.Q, 0, a.params.decimals) : <span className="warn-text">{t('scenarios.invalid')}</span>}</td>
                        <td className="r num nowrap">{a ? `${fmtMoney(a.result.best.cost.total)} ${cur}` : '—'}</td>
                        <td className="muted nowrap">{dateFmt.format(new Date(sc.savedAt))}</td>
                        <td className="r">
                          <div className="btn-row end nowrap">
                            <button className="btn btn-sm btn-secondary" onClick={() => s.openScenario(sc.id)}>
                              <FolderOpen size={14} strokeWidth={1.9} aria-hidden="true" />
                              {t('scenarios.open')}
                            </button>
                            <button className="btn btn-sm btn-secondary" onClick={() => s.copyScenario(sc.id)}>
                              <Copy size={14} strokeWidth={1.9} aria-hidden="true" />
                              {t('scenarios.copyEdit')}
                            </button>
                            {confirmDel === sc.id ? (
                              <>
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() => {
                                    s.deleteScenario(sc.id);
                                    setConfirmDel(null);
                                  }}
                                >
                                  {t('scenarios.confirmDelete')}
                                </button>
                                <button className="btn btn-sm btn-ghost" onClick={() => setConfirmDel(null)}>
                                  {t('scenarios.cancel')}
                                </button>
                              </>
                            ) : (
                              <button className="btn btn-sm btn-ghost" onClick={() => setConfirmDel(sc.id)} aria-label={t('scenarios.deleteOneAria', { name: sc.name })}>
                                <Trash2 size={14} strokeWidth={1.9} aria-hidden="true" />
                                {t('scenarios.delete')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>

      <Compare scenarios={s.scenarios} analyses={analyses} />
    </div>
  );
}

/** Senaryonun ürün kodu (baştaki ve sondaki boşluklar sayılmaz) */
const codeOf = (x: Scenario) => x.draft.productCode.trim();

/** İki senaryo aynı ürün mü? Karşılaştırma için iki ürün kodu da dolu ve birebir aynı olmalı. */
export function sameProduct(x: Scenario, y: Scenario): boolean {
  return codeOf(x) !== '' && codeOf(x) === codeOf(y);
}

/** İki senaryoda stok maliyeti aynı yöntemle (Ī veya I_enb) mi hesaplanıyor? */
export function sameBasis(x: Scenario, y: Scenario): boolean {
  return x.draft.stockBasis === y.draft.stockBasis;
}

const basisWords = (x: Scenario) => (x.draft.stockBasis === 'enb' ? t('scenarios.basisWordsMax') : t('scenarios.basisWordsAvg'));

/** Karşılaştırmayı engelleyen sorun (ürün kodu veya stok maliyeti hesaplama yöntemi); sorun yoksa null */
function compareBlock(A: Scenario, B: Scenario): string | null {
  const missing = [A, B].filter((x) => codeOf(x) === '').map((x) => x.name);
  if (missing.length === 1) return t('scenarios.blockNoCodeOne', { name: missing[0] });
  if (missing.length) return t('scenarios.blockNoCodeBoth', { a: missing[0], b: missing[1] });
  if (!sameProduct(A, B)) return t('scenarios.blockDiffProduct', { a: codeOf(A), b: codeOf(B) });
  if (!sameBasis(A, B)) return t('scenarios.blockDiffBasis', { a: basisWords(A), b: basisWords(B) });
  return null;
}

function Compare({ scenarios, analyses }: { scenarios: Scenario[]; analyses: Map<string, Analysis | null> }) {
  const valid = scenarios.filter((sc) => analyses.get(sc.id));
  const [aId, setAId] = useState<string>('');
  const [bId, setBId] = useState<string>('');
  const sameKind = (x: Scenario, y: Scenario) => x.id !== y.id && sameUnit(x, y) && x.draft.currency === y.draft.currency;
  // Varsayılan temel: aynı üründen eşi olan en eski senaryo (liste en yeniden eskiye sıralı)
  const oldestFirst = [...valid].reverse();
  const defaultA =
    oldestFirst.find((x) => valid.some((y) => sameKind(x, y) && sameProduct(x, y) && sameBasis(x, y))) ??
    oldestFirst.find((x) => valid.some((y) => sameKind(x, y))) ??
    valid[0];
  const A = valid.find((x) => x.id === aId) ?? defaultA;
  const compatible = (x: Scenario) => !!A && sameKind(A, x);
  const B =
    valid.find((x) => x.id === bId && compatible(x)) ??
    valid.find((x) => compatible(x) && !!A && sameProduct(A, x) && sameBasis(A, x)) ??
    valid.find(compatible);

  if (valid.length < 2) {
    return (
      <Section title={t('scenarios.compareTitle')}>
        <p className="muted">{t('scenarios.compareNeedTwo')}</p>
      </Section>
    );
  }

  const a = A ? analyses.get(A.id) : null;
  const b = B ? analyses.get(B.id) : null;
  const optLabel = (x: Scenario) =>
    t('scenarios.optLabel', {
      name: x.name,
      code: codeOf(x) || t('scenarios.noCode'),
      unit: draftUnitLabel(x.draft),
      cur: CURRENCY_LABEL[x.draft.currency],
      basis: x.draft.stockBasis === 'enb' ? t('scenarios.basisMax') : t('scenarios.basisAvg'),
    });
  const block = A && B ? compareBlock(A, B) : null;

  return (
    <Section title={t('scenarios.compareTitle')} description={t('scenarios.compareDesc')}>
      <div className="grid-2 compare-pick">
        <div className="field">
          <label className="field-label" htmlFor="cmpA">
            {t('scenarios.scenarioA')}
          </label>
          <select id="cmpA" value={A?.id ?? ''} onChange={(e) => setAId(e.target.value)}>
            {valid.map((x) => (
              <option key={x.id} value={x.id}>
                {optLabel(x)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="cmpB">
            {t('scenarios.scenarioB')}
          </label>
          <select id="cmpB" value={B?.id ?? ''} onChange={(e) => setBId(e.target.value)}>
            {!B && <option value="">{t('scenarios.noCompatible')}</option>}
            {valid
              .filter((x) => x.id !== A?.id)
              .map((x) => (
                <option key={x.id} value={x.id} disabled={!compatible(x)}>
                  {compatible(x) ? optLabel(x) : t('scenarios.optIncompatible', { label: optLabel(x) })}
                </option>
              ))}
          </select>
        </div>
      </div>
      {A && B && a && b ? (
        block ? (
          <div className="banner danger" role="alert">
            <CircleAlert size={20} strokeWidth={2} aria-hidden="true" />
            <p>{block}</p>
          </div>
        ) : (
          <>
            <ManagerComment a={a} b={b} A={A} B={B} />
            <CompareTable a={a} b={b} nameA={A.name} nameB={B.name} />
          </>
        )
      ) : (
        <p className="muted">{t('scenarios.noSameKind')}</p>
      )}
    </Section>
  );
}

function ManagerComment({ a, b, A, B }: { a: Analysis; b: Analysis; A: Scenario; B: Scenario }) {
  const c = buildCommentary(
    { name: A.name, productCode: A.draft.productCode, params: a.params, result: a.result, comparison: a.comparison },
    { name: B.name, productCode: B.draft.productCode, params: b.params, result: b.result, comparison: b.comparison },
  );
  return (
    <article className={`manager-comment verdict-${c.verdict}`} aria-label={t('scenarios.managerComment')}>
      <header className="mc-head">
        <span className="mc-icon" aria-hidden="true">
          {c.verdict === 'esit' ? <Scale size={20} strokeWidth={1.8} /> : <CircleCheck size={20} strokeWidth={1.8} />}
        </span>
        <div>
          <p className="mc-kicker">{t('scenarios.managerComment')}</p>
          <h3>{c.headline}</h3>
          <p className="mc-summary">{c.summary}</p>
        </div>
      </header>
      <div className="mc-grid">
        <section>
          <h4>{t('scenarios.why')}</h4>
          <ul>
            {c.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
        <section>
          <h4>{t('scenarios.operations')}</h4>
          <ul>
            {c.operations.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>
      <section className="mc-cautions">
        <h4>
          <CircleAlert size={15} strokeWidth={2} aria-hidden="true" /> {t('scenarios.cautions')}
        </h4>
        <ul>
          {c.cautions.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <p className="mc-reco">
        <Lightbulb size={16} strokeWidth={2} aria-hidden="true" />
        <span>{rich('scenarios.recommendation', { text: <>{c.recommendation}</> })}</span>
      </p>
    </article>
  );
}

function CompareTable({ a, b, nameA, nameB }: { a: Analysis; b: Analysis; nameA: string; nameB: string }) {
  const cur = CURRENCY_LABEL[a.params.currency];
  const unit = a.params.unitLabel;
  const dec = a.params.decimals;
  const q = (n: number) => fmt(n, 0, dec);
  const offer = (x: Analysis) =>
    x.params.tiers.map((tier) => `${tier.upper === null ? '∞' : fmt(tier.upper, 0, dec)}: ${fmtPrice(tier.price)}`).join(', ');

  type Row = { label: string; sym?: string; va: number | string; vb: number | string; f?: (n: number) => string; unit?: string; good?: 'low' | 'high'; section?: string };
  // Not: LaTeX ifadelerinde ters eğik çizgi JavaScript dizgesinde iki kez yazılmalıdır
  // ('\\bar'); tek yazılırsa '\b' geri silme karakterine dönüşür ve formül bozulur.
  const perYear = t('scenarios.perYear', { unit });
  const curPerYear = t('scenarios.perYear', { unit: cur });
  const perOrder = t('scenarios.perOrder', { cur });
  const ref = `K_{\\text{${t('scenarios.refSub')}}}`;
  const rows: Row[] = [
    { section: t('scenarios.secInputs'), label: t('scenarios.rowDemand'), sym: 'D', va: a.params.D, vb: b.params.D, f: (n) => fmt(n, 0, 2), unit: perYear },
    { label: t('scenarios.rowOrderCost'), sym: 'A_1', va: a.params.A1, vb: b.params.A1, f: fmtMoney, unit: perOrder },
    { label: t('scenarios.rowBatchCost'), sym: 'A_2', va: a.params.A2, vb: b.params.A2, f: fmtMoney, unit: perOrder },
    { label: t('scenarios.rowHoldingRate'), sym: 'i', va: a.params.i, vb: b.params.i, f: (n) => fmtPct(n, 2), unit: t('scenarios.perYearOnly') },
    { label: t('scenarios.rowStockMethod'), va: stockName(a.params), vb: stockName(b.params) },
    { label: t('scenarios.rowOffer'), sym: 'N_j : c_j', va: offer(a), vb: offer(b) },
    { section: t('scenarios.secResult'), label: t('scenarios.rowBestQ'), sym: 'Q^*', va: a.result.best.Q, vb: b.result.best.Q, f: q, unit },
    { label: t('scenarios.rowTotalCost'), sym: 'K(Q^*)', va: a.result.best.cost.total, vb: b.result.best.cost.total, f: fmtMoney, unit: curPerYear, good: 'low' },
    { label: stockName(a.params), sym: texStockLevel(a.params, 'Q^*').replace('\\dfrac', '\\tfrac'), va: a.result.best.cost.stock, vb: b.result.best.cost.stock, f: q, unit },
    { label: t('scenarios.rowUnitHolding'), sym: 'h(Q^*)', va: a.result.best.cost.hQ, vb: b.result.best.cost.hQ, f: (n) => fmt(n, 2, 4), unit: t('scenarios.perUnitPerYear', { cur, unit }) },
    { label: t('scenarios.rowOrdersPerYear'), sym: 'D/Q^*', va: a.result.best.cost.ordersPerYear, vb: b.result.best.cost.ordersPerYear, f: (n) => fmt(n, 2, 2), unit: t('scenarios.ordersPerYear') },
    { label: t('scenarios.rowAvgUnitCost'), sym: '\\bar{c}(Q^*)', va: a.result.best.cost.avgUnitCost, vb: b.result.best.cost.avgUnitCost, f: (n) => fmt(n, 4, 4), unit: `${cur}/${unit}`, good: 'low' },
    { label: t('scenarios.rowTierOfQ'), va: t('scenarios.tierRange', { j: a.result.bestTier.j }), vb: t('scenarios.tierRange', { j: b.result.bestTier.j }) },
    { section: t('scenarios.secNoDiscount'), label: t('scenarios.rowRefBestQ'), va: a.comparison.reference.best.Q, vb: b.comparison.reference.best.Q, f: q, unit },
    { label: t('scenarios.rowTotalCost'), sym: ref, va: a.comparison.reference.best.cost.total, vb: b.comparison.reference.best.cost.total, f: fmtMoney, unit: curPerYear },
    { label: t('scenarios.rowSavings'), sym: `${ref} - K(Q^*)`, va: a.comparison.savings, vb: b.comparison.savings, f: fmtMoney, unit: curPerYear, good: 'high' },
    { label: t('scenarios.rowSavingsPct'), va: a.comparison.savingsPct, vb: b.comparison.savingsPct, f: (n) => fmtPct(n, 2), good: 'high' },
  ];

  return (
    <div className="table-wrap">
      <table className="table compare-table">
        <thead>
          <tr>
            <th>{t('scenarios.colIndicator')}</th>
            <th className="r">A: {nameA}</th>
            <th className="r">B: {nameB}</th>
            <th className="r">{t('scenarios.colChange')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const numeric = typeof r.va === 'number' && typeof r.vb === 'number';
            const diff = numeric ? (r.vb as number) - (r.va as number) : 0;
            const pct = numeric && r.va !== 0 ? diff / Math.abs(r.va as number) : null;
            const same = numeric ? Math.abs(diff) < 1e-9 : r.va === r.vb;
            let tone = '';
            if (numeric && !same && r.good) tone = (r.good === 'low' ? diff < 0 : diff > 0) ? 'ok-text' : 'warn-text';
            const show = (v: number | string) => (typeof v === 'number' && r.f ? r.f(v) : String(v));
            return (
              <Fragment key={ri}>
                {r.section && (
                  <tr className="section-row">
                    <td colSpan={4}>{r.section}</td>
                  </tr>
                )}
                <tr className={same ? '' : 'changed'}>
                  <td>
                    {r.label} {r.sym && <Tex math={r.sym} className="row-sym" />}
                  </td>
                  <td className="r num">
                    {show(r.va)} {r.unit && numeric && <span className="muted small">{r.unit}</span>}
                  </td>
                  <td className="r num">
                    {show(r.vb)} {r.unit && numeric && <span className="muted small">{r.unit}</span>}
                  </td>
                  <td className={`r num ${tone}`}>
                    {same ? (
                      <span className="muted">—</span>
                    ) : numeric ? (
                      <>
                        {diff > 0 ? '+' : ''}
                        {r.f ? r.f(diff) : fmt(diff)}
                        {pct !== null && <span className="small"> ({diff > 0 ? '+' : '−'}{fmtPct(Math.abs(pct), 1)})</span>}
                      </>
                    ) : (
                      <span className="muted">{t('scenarios.changed')}</span>
                    )}
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
