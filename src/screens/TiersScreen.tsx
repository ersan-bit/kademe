import { useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Section, tx, txMoney, txUnit } from '../components/common';
import { Tex } from '../components/Tex';
import { allocation, buildParams, costAt, isWhole, purchaseValue } from '../engine/engine';
import { CONTINUOUS_DECIMALS } from '../engine/types';
import { fmt, fmtMoney, fmtPrice, parseTrNumber, toInputString } from '../engine/format';
import { draftCurrencyLabel, draftInteger, draftUnitLabel, newTierId, type TierDraft } from '../engine/validate';
import { useStore } from '../state/store';

export function TiersScreen() {
  const { draft, setDraft, validation, showErrors, calculate, go } = useStore();
  const cur = draftCurrencyLabel(draft);
  const unit = draftUnitLabel(draft);
  const integer = draftInteger(draft);
  const dec = integer ? 0 : CONTINUOUS_DECIMALS;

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

  // Otomatik türetilen alt sınırlar ve V(Nⱼ₋₁); hatalı bir satırdan sonra gösterilmez.
  const derived = useMemo(() => {
    let lower: number | null = 0;
    let V: number | null = 0;
    let broken = false;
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
    const lastToggle = k === 'upper' && /∞ olmalı/.test(e);
    return showErrors || raw.trim() !== '' || lastToggle ? e : undefined;
  };

  const tierMessages = [
    ...validation.generalErrors,
    ...draft.tiers.flatMap((_, idx) =>
      (['upper', 'price'] as const)
        .map((k) => tierErr(idx, k))
        .map((e, n) => (e ? `${idx + 1}. kademe, ${n === 0 ? 'üst sınır' : 'birim fiyat'}: ${e}` : null))
        .filter((x): x is string => x !== null),
    ),
  ];

  const reformat = (idx: number, k: 'upper' | 'price') => {
    const n = parseTrNumber(draft.tiers[idx][k]);
    if (n !== null && !Number.isNaN(n)) {
      const f = toInputString(n);
      if (f !== draft.tiers[idx][k]) updateTier(idx, { [k]: f });
    }
  };

  return (
    <div className="stack">
      <Section
        title="Tedarikçinin kademeli fiyat teklifi"
        description={
          <>
            Her fiyat yalnız kendi kademesine düşen miktara uygulanır. Kademe <Tex math="j" /> aralığı <Tex math="N_{j-1} < Q \le N_j" /> olarak tanımlanır; ilk alt
            sınır <Tex math="N_0 = 0" />, son kademenin üst sınırı <Tex math="\infty" />.
          </>
        }
        actions={
          <button className="btn btn-secondary btn-sm" onClick={addTier}>
            <Plus size={15} strokeWidth={2} aria-hidden="true" />
            Kademe ekle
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
                <th className="c">Kademe</th>
                <th className="r">
                  Alt sınır <Tex math="N_{j-1}" />
                </th>
                <th>
                  Üst sınır <Tex math="N_j" /> ({unit})
                </th>
                <th>Aralık</th>
                <th>
                  Birim fiyat <Tex math="c_j" /> ({cur}/{unit})
                </th>
                <th className="r">
                  <Tex math="V(N_{j-1})" /> ({cur})
                </th>
                <th className="c">
                  <span className="sr-only">Kaldır</span>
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
                const lowerTex = d.lower === null ? '?' : tx(d.lower, 0, dec);
                const upperTex = u !== null && !Number.isNaN(u) ? tx(u, 0, dec) : '?';
                const rangeTex = isLast && t.unlimited ? `Q > ${lowerTex}` : `${lowerTex} < Q \\le ${upperTex}`;
                return (
                  <tr key={t.id} className={uErr || pErr ? 'row-error' : ''}>
                    <td className="c num tier-no">{idx + 1}</td>
                    <td className="r num">{d.lower === null ? '—' : fmt(d.lower, 0, dec)}</td>
                    <td>
                      {isLast && t.unlimited ? (
                        <div className="inf-cell">
                          <Tex math="\infty" />
                        </div>
                      ) : (
                        <input
                          className="num cell-input"
                          inputMode="decimal"
                          aria-label={`${idx + 1}. kademe üst sınırı`}
                          aria-invalid={!!uErr}
                          value={t.upper}
                          placeholder="10.000"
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
                    </td>
                    <td className="range-cell">
                      <Tex math={rangeTex} />
                    </td>
                    <td>
                      <input
                        className="num cell-input"
                        inputMode="decimal"
                        aria-label={`${idx + 1}. kademe birim fiyatı`}
                        aria-invalid={!!pErr}
                        value={t.price}
                        placeholder="0,98"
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
                        title={draft.tiers.length === 1 ? 'En az bir kademe olmalı' : 'Kademeyi kaldır'}
                        aria-label={`${idx + 1}. kademeyi kaldır`}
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
            Sınırlar {integer ? `tam sayı ${unit} olmalı ve ` : ''}her kademede büyümelidir. Fiyat bir sonraki kademede yükselemez. Tek fiyatlı bir teklif için yalnızca bir “Üst
            sınır yok” kademesi bırakın.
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
          Analiz girdilerine dön
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => {
            if (calculate()) go('sonuclar');
          }}
        >
          Hesapla ve sonuçları gör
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
  const q = parseTrNumber(qRaw);
  let qErr: string | undefined;
  if (qRaw.trim() !== '') {
    if (q === null || Number.isNaN(q)) qErr = 'Geçerli bir miktar girin.';
    else if (!(q > 0)) qErr = 'Miktar sıfırdan büyük olmalı.';
    else if (integer && !isWhole(q)) qErr = `${unit} sayılabilir bir birim; miktar tam sayı olmalı.`;
  }
  const ready = valid && q !== null && !Number.isNaN(q) && !qErr && qRaw.trim() !== '';
  const rows = ready ? allocation(valid, q) : [];
  const V = ready ? purchaseValue(valid, q) : 0;
  const K = ready ? costAt(valid, q) : null;

  return (
    <Section title="Sipariş önizlemesi" description="Bir sipariş miktarı yazın; miktarın kademelere nasıl dağıldığını ve siparişin toplam tutarını görün.">
      <div className="preview-input">
        <label htmlFor="previewQ" className="field-label">
          <span>Sipariş miktarı</span>
          <Tex math="Q" className="field-sym" />
        </label>
        <div className="input-wrap narrow">
          <input id="previewQ" className="num" inputMode="decimal" value={qRaw} placeholder="31.000" onChange={(e) => setQRaw(e.target.value)} aria-invalid={!!qErr} />
          <span className="input-unit">{unit}</span>
        </div>
        <div className="field-msg">
          <p className="field-hint" style={qErr ? { visibility: 'hidden' } : undefined}>
            {valid ? 'Miktarın her kademeye düşen kısmı ve tutarı aşağıda hesaplanır.' : 'Önizleme için önce girdilerdeki ve kademelerdeki hataları düzeltin.'}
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
                  <th className="c">Kademe</th>
                  <th>Aralık</th>
                  <th className="r">Kademeye düşen miktar ({unit})</th>
                  <th className="r">
                    <Tex math="c_j" /> ({cur}/{unit})
                  </th>
                  <th className="r">Tutar ({cur})</th>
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
                  <td colSpan={2}>Toplam</td>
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
                <Tex math={`K(${tx(q as number, 0, dec)}) = ${txMoney(K.total)}${txUnit(`${cur}/yıl`)}`} />
                <span className="muted">Bu miktar {K.tierJ}. kademe aralığına düşer; her parçası kendi aralığının fiyatıyla ödenir.</span>
              </>
            ) : (
              <span className="muted">Bir miktar yazdığınızda siparişin tutarı, ortalama birim maliyeti ve yıllık toplam maliyeti burada görünür.</span>
            )}
          </div>
        </>
      )}
    </Section>
  );
}
