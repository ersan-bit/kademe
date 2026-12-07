import { useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Section, tx, txMoney, txUnit } from '../components/common';
import { Tex } from '../components/Tex';
import { allocation, buildParams, costAt, isWhole, purchaseValue } from '../engine/engine';
import { CONTINUOUS_DECIMALS } from '../engine/types';
import { fmt, fmtMoney, fmtPrice, parseNumber, toInputString } from '../engine/format';
import { draftCurrencyLabel, draftInteger, draftUnitLabel, newTierId, type TierDraft } from '../engine/validate';
import { useStore } from '../state/store';
import { rich, t } from '../i18n';

export function TiersScreen() {
  const { draft, setDraft, validation, showErrors, calculate, go } = useStore();
  const cur = draftCurrencyLabel(draft);
  const unit = draftUnitLabel(draft);
  const integer = draftInteger(draft);
  const dec = integer ? 0 : CONTINUOUS_DECIMALS;

  const updateTier = (idx: number, patch: Partial<TierDraft>) =>
    setDraft((d) => ({ ...d, tiers: d.tiers.map((tr, k) => (k === idx ? { ...tr, ...patch } : tr)) }));

  const addTier = () =>
    setDraft((d) => {
      const tiers = d.tiers.map((tr, k) => (k === d.tiers.length - 1 ? { ...tr, unlimited: false } : tr));
      return { ...d, tiers: [...tiers, { id: newTierId(), upper: '', unlimited: true, price: '' }] };
    });

  const removeTier = (idx: number) =>
    setDraft((d) => {
      const tiers = d.tiers.filter((_, k) => k !== idx);
      if (tiers.length) tiers[tiers.length - 1] = { ...tiers[tiers.length - 1], unlimited: true, upper: '' };
      return { ...d, tiers };
    });

  // Otomatik türetilen alt sınırlar ve V(Nⱼ₋₁); hatalı bir satırdan sonra gösterilmez.
  const derived = useMemo(() => {
    let lower: number | null = 0;
    let V: number | null = 0;
    let broken = false;
    return draft.tiers.map((tr, idx) => {
      const row = { lower, V: broken ? null : V };
      const e = validation.tierErrors[idx];
      if (e?.upper || e?.price) broken = true;
      const isLast = idx === draft.tiers.length - 1;
      const u = parseNumber(tr.upper);
      const p = parseNumber(tr.price);
      const upperOk = !(isLast && tr.unlimited) && u !== null && !Number.isNaN(u);
      if (upperOk && lower !== null && V !== null && p !== null && !Number.isNaN(p)) V = V + p * ((u as number) - lower);
      else V = null;
      lower = upperOk ? (u as number) : null;
      return row;
    });
  }, [draft.tiers, validation.tierErrors]);

  const tierErr = (idx: number, k: 'upper' | 'price') => {
    const e = validation.tierErrors[idx]?.[k];
    if (!e) return undefined;
    const raw = k === 'upper' ? draft.tiers[idx].upper : draft.tiers[idx].price;
    // "Son kademenin üst sınırı ∞ olmalı" hatası yalnız sınır yazılıyken oluşur; bu yüzden ayrıca denetlenmez.
    return showErrors || raw.trim() !== '' ? e : undefined;
  };

  const tierMessages = [
    ...validation.generalErrors,
    ...draft.tiers.flatMap((_, idx) =>
      (['upper', 'price'] as const)
        .map((k) => tierErr(idx, k))
        .map((e, n) => (e ? t(n === 0 ? 'tiers.msgUpper' : 'tiers.msgPrice', { n: idx + 1, error: e }) : null))
        .filter((x): x is string => x !== null),
    ),
  ];

  const reformat = (idx: number, k: 'upper' | 'price') => {
    const n = parseNumber(draft.tiers[idx][k]);
    if (n !== null && !Number.isNaN(n)) {
      const f = toInputString(n);
      if (f !== draft.tiers[idx][k]) updateTier(idx, { [k]: f });
    }
  };

  return (
    <div className="stack">
      <Section
        title={t('tiers.title')}
        description={rich('tiers.description', {
          j: <Tex math="j" />,
          range: <Tex math="N_{j-1} < Q \le N_j" />,
          n0: <Tex math="N_0 = 0" />,
          inf: <Tex math="\infty" />,
        })}
        actions={
          <button className="btn btn-secondary btn-sm" onClick={addTier}>
            <Plus size={15} strokeWidth={2} aria-hidden="true" />
            {t('tiers.addTier')}
          </button>
        }
      >
        <div className="table-wrap">
          <table className="table tiers-table">
            <colgroup>
              <col style={{ width: 72 }} />
              <col style={{ width: 110 }} />
              <col style={{ width: 210 }} />
              <col />
              <col style={{ width: 210 }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 64 }} />
            </colgroup>
            <thead>
              <tr>
                <th className="c">{t('tiers.colTier')}</th>
                <th className="r">{rich('tiers.colLower', { sym: <Tex math="N_{j-1}" /> })}</th>
                <th>{rich('tiers.colUpper', { sym: <Tex math="N_j" />, unit })}</th>
                <th>{t('tiers.colRange')}</th>
                <th>{rich('tiers.colPrice', { sym: <Tex math="c_j" />, cur, unit })}</th>
                <th className="r">
                  <Tex math="V(N_{j-1})" /> ({cur})
                </th>
                <th className="c">
                  <span className="sr-only">{t('tiers.colRemove')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {draft.tiers.map((tr, idx) => {
                const isLast = idx === draft.tiers.length - 1;
                const d = derived[idx];
                const uErr = tierErr(idx, 'upper');
                const pErr = tierErr(idx, 'price');
                const u = parseNumber(tr.upper);
                const lowerTex = d.lower === null ? '?' : tx(d.lower, 0, dec);
                const upperTex = u !== null && !Number.isNaN(u) ? tx(u, 0, dec) : '?';
                const rangeTex = isLast && tr.unlimited ? `Q > ${lowerTex}` : `${lowerTex} < Q \\le ${upperTex}`;
                return (
                  <tr key={tr.id} className={uErr || pErr ? 'row-error' : ''}>
                    <td className="c num tier-no">{idx + 1}</td>
                    <td className="r num">{d.lower === null ? '—' : fmt(d.lower, 0, dec)}</td>
                    <td>
                      {isLast && tr.unlimited ? (
                        <div className="inf-cell">
                          <Tex math="\infty" />
                        </div>
                      ) : (
                        <input
                          className="num cell-input"
                          inputMode="decimal"
                          aria-label={t('tiers.ariaUpper', { n: idx + 1 })}
                          aria-invalid={!!uErr}
                          value={tr.upper}
                          placeholder={fmt(10000, 0, 0)}
                          onChange={(e) => updateTier(idx, { upper: e.target.value })}
                          onBlur={() => reformat(idx, 'upper')}
                        />
                      )}
                      {isLast && (
                        <label className="check">
                          <input type="checkbox" checked={tr.unlimited} onChange={(e) => updateTier(idx, { unlimited: e.target.checked })} />
                          {t('tiers.noUpper')}
                        </label>
                      )}
                    </td>
                    <td className="range-cell">
                      <Tex math={rangeTex} />
                    </td>
                    <td>
                      <input
                        className="num cell-input"
                        inputMode="decimal"
                        aria-label={t('tiers.ariaPrice', { n: idx + 1 })}
                        aria-invalid={!!pErr}
                        value={tr.price}
                        placeholder={fmt(0.98, 2, 2)}
                        onChange={(e) => updateTier(idx, { price: e.target.value })}
                        onBlur={() => reformat(idx, 'price')}
                      />
                    </td>
                    <td className="r num">{d.V === null ? '—' : fmtMoney(d.V)}</td>
                    <td className="c">
                      <button
                        className="btn-icon"
                        onClick={() => removeTier(idx)}
                        disabled={draft.tiers.length === 1}
                        title={draft.tiers.length === 1 ? t('tiers.minOneTier') : t('tiers.removeTier')}
                        aria-label={t('tiers.ariaRemove', { n: idx + 1 })}
                      >
                        <X size={15} strokeWidth={1.9} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* Kurallar ve hatalar aynı alanı paylaşır; satırlar yazarken büyüyüp küçülmez. */}
        <div className="field-msg table-note">
          <p className="field-hint" aria-hidden={tierMessages.length > 0} style={tierMessages.length ? { visibility: 'hidden' } : undefined}>
            {integer ? t('tiers.hintRulesInteger', { unit }) : t('tiers.hintRules')}
          </p>
          {tierMessages.length > 0 && (
            <ul className="field-error msg-list" role="alert">
              {tierMessages.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      <OrderPreview />

      <div className="screen-actions">
        <button className="btn btn-ghost" onClick={() => go('analiz')}>
          {t('tiers.backToAnalysis')}
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => {
            if (calculate()) go('sonuclar');
          }}
        >
          {t('tiers.calculate')}
        </button>
      </div>
    </div>
  );
}

function OrderPreview() {
  const { draft, validation } = useStore();
  const [qRaw, setQRaw] = useState('');
  const cur = draftCurrencyLabel(draft);
  const unit = draftUnitLabel(draft);
  const integer = draftInteger(draft);
  const dec = integer ? 0 : CONTINUOUS_DECIMALS;

  const valid = validation.ok && validation.input ? buildParams(validation.input) : null;
  // Kademelerde geçici bir hata olduğunda tablo kaybolmasın: son geçerli kademeler soluk gösterilir.
  const lastValid = useRef(valid);
  if (valid) lastValid.current = valid;
  const params = valid ?? lastValid.current;
  const q = parseNumber(qRaw);
  let qErr: string | undefined;
  if (qRaw.trim() !== '') {
    if (q === null || Number.isNaN(q)) qErr = t('tiers.errQtyInvalid');
    else if (!(q > 0)) qErr = t('tiers.errQtyPositive');
    else if (integer && !isWhole(q)) qErr = t('tiers.errQtyInteger', { unit });
  }
  const ready = valid && q !== null && !Number.isNaN(q) && !qErr && qRaw.trim() !== '';
  const rows = ready ? allocation(valid, q) : [];
  const V = ready ? purchaseValue(valid, q) : 0;
  const K = ready ? costAt(valid, q) : null;

  return (
    <Section title={t('tiers.previewTitle')} description={t('tiers.previewDesc')}>
      <div className="preview-input">
        <label htmlFor="previewQ" className="field-label">
          <span>{t('tiers.orderQty')}</span>
          <Tex math="Q" className="field-sym" />
        </label>
        <div className="input-wrap narrow">
          <input id="previewQ" className="num" inputMode="decimal" value={qRaw} placeholder={fmt(31000, 0, 0)} onChange={(e) => setQRaw(e.target.value)} aria-invalid={!!qErr} />
          <span className="input-unit">{unit}</span>
        </div>
        <div className="field-msg">
          <p className="field-hint" style={qErr ? { visibility: 'hidden' } : undefined}>
            {valid ? t('tiers.previewHint') : t('tiers.previewFixErrors')}
          </p>
          {qErr && <p className="field-error">{qErr}</p>}
        </div>
      </div>
      {params && (
        <>
          <div className="table-wrap">
            <table className={`table preview-table ${valid ? '' : 'is-stale'}`}>
              <colgroup>
                <col style={{ width: 72 }} />
                <col />
                <col style={{ width: 230 }} />
                <col style={{ width: 160 }} />
                <col style={{ width: 170 }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="c">{t('tiers.colTier')}</th>
                  <th>{t('tiers.colRange')}</th>
                  <th className="r">{t('tiers.colQtyInTier', { unit })}</th>
                  <th className="r">
                    <Tex math="c_j" /> ({cur}/{unit})
                  </th>
                  <th className="r">{t('tiers.colAmount', { cur })}</th>
                </tr>
              </thead>
              <tbody>
                {params.tiers.map((tier, k) => {
                  const r = ready ? rows[k] : null;
                  return (
                    <tr key={tier.j} className={r && r.qty > 0 ? '' : 'dim'}>
                      <td className="c num">{tier.j}</td>
                      <td>
                        <Tex math={tier.upper === null ? `Q > ${tx(tier.lower, 0, dec)}` : `${tx(tier.lower, 0, dec)} < Q \\le ${tx(tier.upper, 0, dec)}`} />
                      </td>
                      <td className="r num">{r ? fmt(r.qty, 0, dec) : '—'}</td>
                      <td className="r num">{fmtPrice(tier.price)}</td>
                      <td className="r num">{r ? fmtMoney(r.amount) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>{t('tiers.total')}</td>
                  <td className="r num">{ready ? fmt(q as number, 0, dec) : '—'}</td>
                  <td className="r num">{ready ? fmt(V / (q as number), 2, 4) : '—'}</td>
                  <td className="r num strong">{ready ? fmtMoney(V) : '—'}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="preview-summary">
            {ready && K ? (
              <>
                <Tex math={`V(${tx(q as number, 0, dec)}) = ${txMoney(V)}${txUnit(cur)}`} />
                <Tex math={`\\bar{c} = \\tfrac{V(Q)}{Q} = ${tx(V / (q as number), 2, 4)}${txUnit(`${cur}/${unit}`)}`} />
                <Tex math={`K(${tx(q as number, 0, dec)}) = ${txMoney(K.total)}${txUnit(t('tiers.curPerYear', { cur }))}`} />
                <span className="muted">{t('tiers.fallsInTier', { j: K.tierJ })}</span>
              </>
            ) : (
              <span className="muted">{t('tiers.previewEmpty')}</span>
            )}
          </div>
        </>
      )}
    </Section>
  );
}
