import { useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { Section, cur as curOf, fmtQ, unitL } from '../components/common';
import { BoundaryTargetTable, PriceTargetTable, SwitchTable, WhatIfCompare } from '../components/NegoTables';
import { Segmented } from '../components/Field';
import { Tex } from '../components/Tex';
import { fmtMoney, fmtPct, parseTrNumber, toInputString } from '../engine/format';
import { negoSummary, tiersKey, whatIfOf } from '../engine/negoReport';
import type { TierDraft } from '../engine/validate';
import { useStore } from '../state/store';
import { EmptyState, StaleBanner } from './ResultsScreen';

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
    setNego((n) => ({ ...n, whatIf: { base: baseKey, tiers: wiTiers.map((t, k) => (k === idx ? { ...t, ...patch } : t)) } }));
  const reformat = (idx: number, k: 'upper' | 'price') => {
    const raw = wiTiers[idx][k];
    const v = parseTrNumber(raw);
    if (v !== null && !Number.isNaN(v)) {
      const f = toInputString(v);
      if (f !== raw) setTier(idx, { [k]: f });
    }
  };
  const reset = () => setNego((n) => ({ ...n, whatIf: null }));
  const save = () => {
    const name = saveName.trim() || `${scenarioName || calcDraft.productName || 'Analiz'} (pazarlık)`;
    saveAsScenario(wi.draft, name);
    setSaveName('');
    setNotice({ kind: 'ok', text: `“${name}” senaryo olarak kaydedildi. Senaryolar ekranında mevcut teklifle karşılaştırabilirsiniz.` });
  };

  const tierMessages = [
    ...new Set(
      wi.validation.tierErrors.flatMap((e, idx) => [e.upper ? `${idx + 1}. kademe sınırı: ${e.upper}` : '', e.price ? `${idx + 1}. kademe fiyatı: ${e.price}` : '']).filter(Boolean),
    ),
  ];

  return (
    <div className="stack">
      <StaleBanner />

      <Section title="Mevcut teklif" description="Pazarlık hesapları son hesaplanan analize göre yapılır; diğer bütün girdiler (D, A₁, A₂, i, stok yöntemi) aynı kalır.">
        <dl className="facts nego-base">
          <div>
            <dt>Önerilen sipariş miktarı</dt>
            <dd>
              {fmtQ(params, result.best.Q)} {unit} ({result.bestTier.j}. kademe aralığında)
            </dd>
          </div>
          <div>
            <dt>
              Yıllık toplam maliyet <Tex math="K(Q^*)" />
            </dt>
            <dd>
              {fmtMoney(result.best.cost.total)} {cur}/yıl
            </dd>
          </div>
        </dl>
      </Section>

      <Section
        title="1. Ya şöyle olursa?"
        description="Tedarikçiyle konuşulan fiyatları veya kademe sınırlarını yazın; yeni en iyi sipariş miktarı ve yıllık maliyet mevcut teklifle yan yana gösterilir. Analizin kendisi değişmez."
        actions={
          changed ? (
            <button className="btn btn-sm btn-ghost" onClick={reset}>
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              Mevcut teklife dön
            </button>
          ) : undefined
        }
      >
        <div className="table-wrap">
          <table className="table tiers-table nego-edit">
            <thead>
              <tr>
                <th className="c">Kademe</th>
                <th>
                  Üst sınır <Tex math="N_j" /> ({unit})
                </th>
                <th className="r">Mevcut sınır</th>
                <th>
                  Birim fiyat <Tex math="c_j" /> ({cur}/{unit})
                </th>
                <th className="r">Mevcut fiyat</th>
              </tr>
            </thead>
            <tbody>
              {wiTiers.map((t, idx) => {
                const isLast = idx === wiTiers.length - 1;
                const orig = calcDraft.tiers[idx];
                const e = wi.validation.tierErrors[idx] ?? {};
                return (
                  <tr key={t.id} className={e.upper || e.price ? 'row-error' : ''}>
                    <td className="c num tier-no">{idx + 1}</td>
                    <td>
                      {isLast ? (
                        <div className="inf-cell">
                          <Tex math="\infty" />
                        </div>
                      ) : (
                        <input
                          className={`num cell-input ${t.upper !== orig?.upper ? 'changed' : ''}`}
                          inputMode="decimal"
                          aria-label={`${idx + 1}. kademe yeni üst sınırı`}
                          aria-invalid={!!e.upper}
                          value={t.upper}
                          onChange={(ev) => setTier(idx, { upper: ev.target.value })}
                          onBlur={() => reformat(idx, 'upper')}
                        />
                      )}
                    </td>
                    <td className="r num muted">{isLast ? '∞' : orig?.upper}</td>
                    <td>
                      <input
                        className={`num cell-input ${t.price !== orig?.price ? 'changed' : ''}`}
                        inputMode="decimal"
                        aria-label={`${idx + 1}. kademe yeni birim fiyatı`}
                        aria-invalid={!!e.price}
                        value={t.price}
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
                  Yeni teklifi senaryo olarak kaydet
                </label>
                <div className="input-wrap">
                  <input
                    id="negoName"
                    value={saveName}
                    placeholder={`${scenarioName || calcDraft.productName || 'Analiz'} (pazarlık)`}
                    onChange={(ev) => setSaveName(ev.target.value)}
                  />
                </div>
              </div>
              <button className="btn btn-secondary" onClick={save}>
                <Save size={15} strokeWidth={1.9} aria-hidden="true" />
                Kaydet
              </button>
            </div>
          </>
        )}
        {!changed && <p className="muted nego-hint">Bir fiyatı veya sınırı değiştirdiğinizde karşılaştırma burada görünür.</p>}
      </Section>

      <Section
        title="Hedef tasarruf"
        description="2. ve 4. bölümler bu hedefe göre hesaplanır: yıllık toplam maliyetin en az bu kadar düşmesi için yalnız bir kademenin fiyatı veya sınırı ne olmalı?"
      >
        <div className="nego-target">
          <Segmented
            label="Hedefin türü"
            value={nego.targetMode}
            options={[
              { value: 'yuzde', label: 'Yüzde (%)' },
              { value: 'tutar', label: `Tutar (${cur}/yıl)` },
            ]}
            onChange={(v) => setNego((n) => ({ ...n, targetMode: v }))}
          />
          <div className={`field nego-target-input ${summary.targetError ? 'has-error' : ''}`}>
            <div className="input-wrap">
              {nego.targetMode === 'yuzde' && <span className="input-prefix">%</span>}
              <input
                id="negoTarget"
                className="num"
                inputMode="decimal"
                aria-label="Hedef yıllık tasarruf"
                aria-invalid={!!summary.targetError}
                value={nego.target}
                onChange={(ev) => setNego((n) => ({ ...n, target: ev.target.value }))}
              />
              <span className="input-unit">{nego.targetMode === 'yuzde' ? 'yıllık maliyetin' : `${cur}/yıl`}</span>
            </div>
          </div>
          <p className="nego-target-text">
            {summary.targetError ? (
              <span className="field-error">{summary.targetError}</span>
            ) : (
              <>
                Hedef: yılda {fmtMoney(summary.saving as number)} {cur} tasarruf, yani <Tex math="K(Q^*)" /> en fazla{' '}
                <strong>
                  {fmtMoney(summary.Kt as number)} {cur}/yıl
                </strong>{' '}
                ({fmtPct((summary.saving as number) / summary.K0, 2)}).
              </>
            )}
          </p>
        </div>
      </Section>

      <Section
        title="2. Hedef tasarruf için gereken fiyat"
        description="Diğer kademeler aynı kalırken yalnız bu kademenin fiyatı en fazla ne olmalı? Fiyat bir sonraki kademenin fiyatının altına inemez; gereken fiyat 4 ondalığa aşağı yuvarlanır."
      >
        {summary.Kt === null ? <p className="muted">Geçerli bir hedef girin.</p> : <PriceTargetTable analysis={analysis} summary={summary} />}
      </Section>

      <Section
        title="3. Kademeyi seçilir kılan fiyat"
        description="Hedeften bağımsızdır. Öneri dışındaki her kademe için: fiyat en fazla ne olursa önerilen miktar bu kademe aralığına geçer? Önerinin kademesi için: fiyat ne kadar artarsa öneri değişir?"
      >
        <SwitchTable analysis={analysis} summary={summary} />
      </Section>

      <Section
        title="4. Kademe sınırı değişirse"
        description="Diğer sınırlar ve fiyatlar aynı kalırken yalnız bu sınır en fazla ne olmalı? Sınır inince sonraki kademenin indirimli fiyatı daha erken başlar; sınır bir önceki sınırın üstünde kalır."
      >
        {summary.Kt === null ? <p className="muted">Geçerli bir hedef girin.</p> : <BoundaryTargetTable analysis={analysis} summary={summary} />}
      </Section>
    </div>
  );
}
