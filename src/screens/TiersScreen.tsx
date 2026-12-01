import { useMemo, useState } from 'react';
import { Card } from '../components/common';
import { allocation, buildParams, costAt, isOnStep, purchaseValue } from '../engine/engine';
import { fmt, fmtMoney, fmtPrice, parseTrNumber, sub, toInputString } from '../engine/format';
import { CURRENCY_LABEL, UNIT_LABEL, UNIT_STEP } from '../engine/types';
import { newTierId, type TierDraft } from '../engine/validate';
import { useStore } from '../state/store';

export function TiersScreen() {
  const { draft, setDraft, validation, showErrors, calculate, go } = useStore();
  const cur = CURRENCY_LABEL[draft.currency];
  const unit = UNIT_LABEL[draft.unit];
  const step = UNIT_STEP[draft.unit];
  const dec = step < 1 ? 2 : 0;

  const updateTier = (idx: number, patch: Partial<TierDraft>) =>
    setDraft((d) => ({ ...d, tiers: d.tiers.map((t, k) => (k === idx ? { ...t, ...patch } : t)) }));

  const addTier = () =>
    setDraft((d) => {
      const tiers = d.tiers.map((t, k) => (k === d.tiers.length - 1 ? { ...t, unlimited: false } : t));
      return { ...d, tiers: [...tiers, { id: newTierId(), upper: '', unlimited: true, price: '' }] };
    });

  const removeTier = (idx: number) =>
    setDraft((d) => {
      const tiers = d.tiers.filter((_, k) => k !== idx);
      if (tiers.length) tiers[tiers.length - 1] = { ...tiers[tiers.length - 1], unlimited: true, upper: '' };
      return { ...d, tiers };
    });

  // Otomatik türetilen alt sınırlar ve V(Nⱼ₋₁)
  const derived = useMemo(() => {
    let lower: number | null = 0;
    let V: number | null = 0;
    let broken = false; // önceki bir satır hatalıysa türetilen V gösterilmez
    return draft.tiers.map((t, idx) => {
      const row = { lower, V: broken ? null : V };
      const e = validation.tierErrors[idx];
      if (e?.upper || e?.price) broken = true;
      const isLast = idx === draft.tiers.length - 1;
      const u = parseTrNumber(t.upper);
      const p = parseTrNumber(t.price);
      const upperOk = !(isLast && t.unlimited) && u !== null && !Number.isNaN(u);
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
    const isLastUnlimitedToggle = k === 'upper' && /∞ olmalı/.test(e);
    return showErrors || raw.trim() !== '' || isLastUnlimitedToggle ? e : undefined;
  };

  const reformat = (idx: number, k: 'upper' | 'price') => {
    const n = parseTrNumber(draft.tiers[idx][k]);
    if (n !== null && !Number.isNaN(n)) {
      const f = toInputString(n);
      if (f !== draft.tiers[idx][k]) updateTier(idx, { [k]: f });
    }
  };

  return (
    <div className="stack">
      <Card
        title="Kademeli fiyat teklifi"
        subtitle={
          <>
            Her kademenin birim fiyatı yalnız o kademeye düşen miktara uygulanır. Kademeler N{sub('j-1')} &lt; Q ≤ N{sub('j')} aralıklarıdır; N₀ = 0 ve son kademenin üst
            sınırı ∞’dur.
          </>
        }
        actions={
          <button className="btn btn-outline" onClick={addTier}>
            + Kademe Ekle
          </button>
        }
      >
        {validation.generalErrors.map((g) => (
          <p className="field-error" key={g}>
            {g}
          </p>
        ))}
        <div className="table-wrap">
          <table className="table tiers-table">
            <thead>
              <tr>
                <th className="c">Kademe j</th>
                <th className="r">Alt sınır N{sub('j-1')}</th>
                <th>Kümülatif üst sınır N{sub('j')} ({unit})</th>
                <th>Parti büyüklüğü aralığı</th>
                <th>Birim fiyat c{sub('j')} ({cur}/{unit})</th>
                <th className="r">V(N{sub('j-1')}) ({cur})</th>
                <th className="c">
                  <span className="sr-only">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {draft.tiers.map((t, idx) => {
                const isLast = idx === draft.tiers.length - 1;
                const d = derived[idx];
                const uErr = tierErr(idx, 'upper');
                const pErr = tierErr(idx, 'price');
                const u = parseTrNumber(t.upper);
                const upperText = isLast && t.unlimited ? '∞' : u !== null && !Number.isNaN(u) ? fmt(u, 0, dec) : '…';
                return (
                  <tr key={t.id} className={uErr || pErr ? 'row-error' : ''}>
                    <td className="c">
                      <span className="tier-badge">{idx + 1}</span>
                    </td>
                    <td className="r num">{d.lower === null ? '—' : fmt(d.lower, 0, dec)}</td>
                    <td>
                      {isLast && t.unlimited ? (
                        <div className="inf-cell">∞</div>
                      ) : (
                        <input
                          className="num cell-input"
                          inputMode="decimal"
                          aria-label={`${idx + 1}. kademe üst sınırı`}
                          aria-invalid={!!uErr}
                          value={t.upper}
                          placeholder="ör. 10.000"
                          onChange={(e) => updateTier(idx, { upper: e.target.value })}
                          onBlur={() => reformat(idx, 'upper')}
                        />
                      )}
                      {isLast && (
                        <label className="check">
                          <input type="checkbox" checked={t.unlimited} onChange={(e) => updateTier(idx, { unlimited: e.target.checked })} />
                          Üst sınır yok
                        </label>
                      )}
                      {uErr && <p className="field-error">{uErr}</p>}
                    </td>
                    <td className="num range-cell">
                      {d.lower === null ? '—' : fmt(d.lower, 0, dec)} &lt; Q ≤ {upperText}
                    </td>
                    <td>
                      <input
                        className="num cell-input"
                        inputMode="decimal"
                        aria-label={`${idx + 1}. kademe birim fiyatı`}
                        aria-invalid={!!pErr}
                        value={t.price}
                        placeholder="ör. 0,98"
                        onChange={(e) => updateTier(idx, { price: e.target.value })}
                        onBlur={() => reformat(idx, 'price')}
                      />
                      {pErr && <p className="field-error">{pErr}</p>}
                    </td>
                    <td className="r num">{d.V === null ? '—' : fmtMoney(d.V)}</td>
                    <td className="c">
                      <button
                        className="btn btn-icon"
                        onClick={() => removeTier(idx)}
                        disabled={draft.tiers.length === 1}
                        title={draft.tiers.length === 1 ? 'En az bir kademe olmalı' : 'Kademeyi kaldır'}
                        aria-label={`${idx + 1}. kademeyi kaldır`}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="field-hint">
          Kurallar: sonlu sınırlar sipariş adımına ({fmt(step, 0, 2)} {unit}) uymalı ve kesin artan olmalı; fiyatlar kademe ilerledikçe artmamalı. Tek fiyatlı analiz
          için tek bir “Üst sınır yok” kademesi yeterlidir.
        </p>
      </Card>

      <OrderPreview />

      <div className="screen-actions">
        <button className="btn btn-ghost" onClick={() => go('analiz')}>
          ← Analiz girdileri
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => {
            if (calculate()) go('sonuclar');
          }}
        >
          Hesapla ve Sonuçları Gör →
        </button>
      </div>
    </div>
  );
}

function OrderPreview() {
  const { draft, validation } = useStore();
  const [qRaw, setQRaw] = useState('');
  const cur = CURRENCY_LABEL[draft.currency];
  const unit = UNIT_LABEL[draft.unit];
  const step = UNIT_STEP[draft.unit];
  const dec = step < 1 ? 2 : 0;

  const params = validation.ok && validation.input ? buildParams(validation.input) : null;
  const q = parseTrNumber(qRaw);
  let qErr: string | undefined;
  if (qRaw.trim() !== '') {
    if (q === null || Number.isNaN(q)) qErr = 'Geçerli bir miktar giriniz.';
    else if (!(q > 0)) qErr = 'Q sıfırdan büyük olmalı.';
    else if (!isOnStep(q, step)) qErr = `Q sipariş adımına (${fmt(step, 0, 2)} ${unit}) uymalı.`;
  }
  const ready = params && q !== null && !Number.isNaN(q) && !qErr && qRaw.trim() !== '';
  const rows = ready ? allocation(params, q) : [];
  const V = ready ? purchaseValue(params, q) : 0;
  const K = ready ? costAt(params, q) : null;

  return (
    <Card title="Sipariş önizlemesi" subtitle="Bir parti büyüklüğü girin; miktarın kademelere nasıl dağıldığını ve partinin toplam değişken maliyetini görün.">
      <div className="preview-input">
        <label htmlFor="previewQ" className="field-label">
          <span className="sym">Q</span> Parti büyüklüğü
        </label>
        <div className="input-wrap narrow">
          <input id="previewQ" className="num" inputMode="decimal" value={qRaw} placeholder="ör. 31.000" onChange={(e) => setQRaw(e.target.value)} aria-invalid={!!qErr} />
          <span className="input-unit">{unit}/parti</span>
        </div>
        {qErr && <p className="field-error">{qErr}</p>}
        {!params && <p className="field-hint warn-text">Önizleme için önce girdilerdeki ve kademelerdeki hataları düzeltin.</p>}
      </div>
      {ready && K && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="c">Kademe j</th>
                  <th>Aralık</th>
                  <th className="r">Kademeye düşen miktar ({unit})</th>
                  <th className="r">c{sub('j')} ({cur}/{unit})</th>
                  <th className="r">Tutar ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.tier.j} className={r.qty > 0 ? '' : 'dim'}>
                    <td className="c">{r.tier.j}</td>
                    <td className="num">
                      {fmt(r.tier.lower, 0, dec)} &lt; Q ≤ {r.tier.upper === null ? '∞' : fmt(r.tier.upper, 0, dec)}
                    </td>
                    <td className="r num">{fmt(r.qty, 0, dec)}</td>
                    <td className="r num">{fmtPrice(r.tier.price)}</td>
                    <td className="r num">{fmtMoney(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>Toplam</td>
                  <td className="r num">{fmt(q as number, 0, dec)}</td>
                  <td className="r num">c̄ = {fmt(V / (q as number), 2, 4)}</td>
                  <td className="r num strong">V(Q) = {fmtMoney(V)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="field-hint">
            Bu parti büyüklüğü {K.tierJ}. kademede yer alır. Ortalama yıllık toplam maliyet K(Q) = <strong className="num-inline">{fmtMoney(K.total)} {cur}/yıl</strong>.
          </p>
        </>
      )}
    </Card>
  );
}
