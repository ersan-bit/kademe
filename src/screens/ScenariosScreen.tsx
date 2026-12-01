import { Fragment, useMemo, useState } from 'react';
import { Card, draftTitle } from '../components/common';
import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import { CURRENCY_LABEL, UNIT_LABEL } from '../engine/types';
import { analysisOf, type Analysis, type Scenario, useStore } from '../state/store';

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

export function ScenariosScreen() {
  const s = useStore();
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const analyses = useMemo(() => new Map(s.scenarios.map((sc) => [sc.id, analysisOf(sc.draft)])), [s.scenarios]);
  const current = s.scenarioId ? s.scenarios.find((x) => x.id === s.scenarioId) : undefined;
  const dirty = current ? JSON.stringify(current.draft) !== JSON.stringify(s.draft) || current.name !== s.scenarioName.trim() : true;

  const doSave = (asNew: boolean) => {
    const sc = s.saveScenario(asNew);
    if (sc) s.setNotice({ kind: 'ok', text: `“${sc.name}” kaydedildi.` });
  };

  return (
    <div className="stack">
      <Card title="Bu analizi senaryo olarak kaydet" subtitle="Senaryolar bu bilgisayarda (yerel depoda) saklanır.">
        <div className="save-row">
          <div className="field grow">
            <label htmlFor="scnName" className="field-label">
              Senaryo adı
            </label>
            <div className="input-wrap">
              <input id="scnName" value={s.scenarioName} placeholder={`ör. ${draftTitle(s.draft)} — 2026 teklifi`} onChange={(e) => s.setScenarioName(e.target.value)} />
            </div>
            <p className="field-hint">
              Çalışılan analiz: <strong>{draftTitle(s.draft)}</strong>
              {current ? (
                <>
                  {' '}
                  · açık senaryo: <strong>{current.name}</strong> {dirty ? '(kaydedilmemiş değişiklik var)' : '(kayıtlı)'}
                </>
              ) : (
                ' · henüz kaydedilmedi'
              )}
              {!s.validation.ok && <span className="warn-text"> · Girdilerde hata var; senaryo kaydedilir ama hesaplanamaz.</span>}
            </p>
          </div>
          <div className="btn-row">
            {current && (
              <button className="btn btn-outline" onClick={() => doSave(true)}>
                Yeni Senaryo Olarak Kaydet
              </button>
            )}
            <button className="btn btn-primary" onClick={() => doSave(false)}>
              {current ? 'Değişiklikleri Kaydet' : 'Senaryoyu Kaydet'}
            </button>
          </div>
        </div>
      </Card>

      <Card title={`Kayıtlı senaryolar (${s.scenarios.length})`} subtitle="Aç: senaryoyu yükler ve hesaplar. Kopyasını düzenle: aynı girdilerle yeni, kaydedilmemiş bir analiz başlatır.">
        {s.scenarios.length === 0 ? (
          <p className="muted">Henüz kayıtlı senaryo yok. Bir örnek yükleyip yukarıdan kaydedebilirsiniz.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Senaryo</th>
                  <th>Ürün</th>
                  <th className="c">Birim / Para</th>
                  <th className="r">D</th>
                  <th className="r">Q*</th>
                  <th className="r">K(Q*)</th>
                  <th>Kayıt</th>
                  <th className="r">İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {s.scenarios.map((sc) => {
                  const a = analyses.get(sc.id);
                  const cur = CURRENCY_LABEL[sc.draft.currency];
                  return (
                    <tr key={sc.id} className={sc.id === s.scenarioId ? 'current-row' : ''}>
                      <td>
                        <strong>{sc.name}</strong>
                      </td>
                      <td>
                        {sc.draft.productName || '—'} {sc.draft.productCode && <span className="code-chip">{sc.draft.productCode}</span>}
                      </td>
                      <td className="c">
                        {UNIT_LABEL[sc.draft.unit]} / {sc.draft.currency}
                      </td>
                      <td className="r num">{a ? fmt(a.params.D, 0, 2) : '—'}</td>
                      <td className="r num">{a ? fmt(a.result.best.Q, a.params.decimals, a.params.decimals) : <span className="warn-text">geçersiz</span>}</td>
                      <td className="r num nowrap">{a ? `${fmtMoney(a.result.best.cost.total)} ${cur}` : '—'}</td>
                      <td className="muted nowrap">{dateFmt.format(new Date(sc.savedAt))}</td>
                      <td className="r">
                        <div className="btn-row end nowrap">
                          <button className="btn btn-sm btn-outline" onClick={() => s.openScenario(sc.id)}>
                            Aç
                          </button>
                          <button className="btn btn-sm btn-outline" onClick={() => s.copyScenario(sc.id)}>
                            Kopyasını Düzenle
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
                                Evet, sil
                              </button>
                              <button className="btn btn-sm btn-ghost" onClick={() => setConfirmDel(null)}>
                                Vazgeç
                              </button>
                            </>
                          ) : (
                            <button className="btn btn-sm btn-ghost" onClick={() => setConfirmDel(sc.id)}>
                              Sil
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
        )}
      </Card>

      <Compare scenarios={s.scenarios} analyses={analyses} />
    </div>
  );
}

function Compare({ scenarios, analyses }: { scenarios: Scenario[]; analyses: Map<string, Analysis | null> }) {
  const valid = scenarios.filter((sc) => analyses.get(sc.id));
  const [aId, setAId] = useState<string>('');
  const [bId, setBId] = useState<string>('');
  const sameKind = (x: Scenario, y: Scenario) => x.id !== y.id && x.draft.unit === y.draft.unit && x.draft.currency === y.draft.currency;
  // Varsayılan temel: eşi olan en eski senaryo (liste en yeniden eskiye sıralı)
  const defaultA = [...valid].reverse().find((x) => valid.some((y) => sameKind(x, y))) ?? valid[0];
  const A = valid.find((x) => x.id === aId) ?? defaultA;
  const compatible = (x: Scenario) => !!A && sameKind(A, x);
  const B = valid.find((x) => x.id === bId && compatible(x)) ?? valid.find(compatible);

  if (valid.length < 2) {
    return (
      <Card title="Senaryo karşılaştırma">
        <p className="muted">
          Karşılaştırma için aynı birim ve para biriminde en az iki hesaplanabilir senaryo kaydedin. Örneğin Ders Örneği 7’yi kaydedin, “Kopyasını Düzenle” ile talebi veya i oranını
          değiştirip ikinci senaryo olarak kaydedin.
        </p>
      </Card>
    );
  }

  const a = A ? analyses.get(A.id) : null;
  const b = B ? analyses.get(B.id) : null;

  return (
    <Card title="Senaryo karşılaştırma" subtitle="Talep, fiyat teklifi veya stokta bulundurma oranı değişikliğinin Q*, K(Q*) ve ortalama stoka etkisi. Yalnız aynı birim ve para birimindeki senaryolar karşılaştırılır.">
      <div className="grid-2 compare-pick">
        <div className="field">
          <label className="field-label" htmlFor="cmpA">
            Senaryo A (temel)
          </label>
          <select id="cmpA" value={A?.id ?? ''} onChange={(e) => setAId(e.target.value)}>
            {valid.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} — {UNIT_LABEL[x.draft.unit]}, {x.draft.currency}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="cmpB">
            Senaryo B (karşılaştırılan)
          </label>
          <select id="cmpB" value={B?.id ?? ''} onChange={(e) => setBId(e.target.value)}>
            {!B && <option value="">— uygun senaryo yok —</option>}
            {valid
              .filter((x) => x.id !== A?.id)
              .map((x) => (
                <option key={x.id} value={x.id} disabled={!compatible(x)}>
                  {x.name} — {UNIT_LABEL[x.draft.unit]}, {x.draft.currency}
                  {!compatible(x) ? ' (birim/para birimi farklı)' : ''}
                </option>
              ))}
          </select>
        </div>
      </div>
      {A && B && a && b ? (
        <>
          {A.draft.productCode !== B.draft.productCode && (
            <p className="banner info">Uyarı: senaryoların ürün kodları farklı ({A.draft.productCode || '—'} / {B.draft.productCode || '—'}). Karşılaştırma aynı ürün için anlamlıdır.</p>
          )}
          <CompareTable a={a} b={b} nameA={A.name} nameB={B.name} />
        </>
      ) : (
        <p className="muted">Seçilen temel senaryo ile aynı birim ve para biriminde başka senaryo yok.</p>
      )}
    </Card>
  );
}

function CompareTable({ a, b, nameA, nameB }: { a: Analysis; b: Analysis; nameA: string; nameB: string }) {
  const cur = CURRENCY_LABEL[a.params.currency];
  const unit = UNIT_LABEL[a.params.unit];
  const dec = a.params.decimals;
  const q = (n: number) => fmt(n, dec, dec);
  const offer = (x: Analysis) =>
    x.params.tiers.map((t) => `${t.upper === null ? '∞' : fmt(t.upper, 0, dec)}: ${fmtPrice(t.price)}`).join(' · ');

  type Row = { label: string; va: number | string; vb: number | string; f?: (n: number) => string; unit?: string; good?: 'low' | 'high'; section?: string };
  const rows: Row[] = [
    { section: 'Girdiler', label: 'D — Yıllık gereksinim', va: a.params.D, vb: b.params.D, f: (n) => fmt(n, 0, 2), unit: `${unit}/yıl` },
    { label: 'A₁ — Sipariş verme maliyeti', va: a.params.A1, vb: b.params.A1, f: fmtMoney, unit: `${cur}/parti` },
    { label: 'A₂ — İlave parti maliyeti', va: a.params.A2, vb: b.params.A2, f: fmtMoney, unit: `${cur}/parti` },
    { label: 'i — Stokta bulundurma oranı', va: a.params.i, vb: b.params.i, f: (n) => fmtPct(n, 2), unit: '/yıl' },
    { label: 'h — Birim depolama maliyeti', va: a.params.h, vb: b.params.h, f: (n) => fmt(n, 2, 4), unit: `${cur}/${unit}/yıl` },
    { label: 'Fiyat teklifi (Nⱼ: cⱼ)', va: offer(a), vb: offer(b) },
    { section: 'Sonuç', label: 'Q* — Önerilen parti büyüklüğü', va: a.result.best.Q, vb: b.result.best.Q, f: q, unit },
    { label: 'K(Q*) — Ortalama yıllık toplam maliyet', va: a.result.best.cost.total, vb: b.result.best.cost.total, f: fmtMoney, unit: `${cur}/yıl`, good: 'low' },
    { label: 'Ortalama stok (Q*/2)', va: a.result.best.cost.avgStock, vb: b.result.best.cost.avgStock, f: q, unit },
    { label: 'Yıllık sipariş sayısı (D/Q*)', va: a.result.best.cost.ordersPerYear, vb: b.result.best.cost.ordersPerYear, f: (n) => fmt(n, 2, 2), unit: 'parti/yıl' },
    { label: 'c̄(Q*) — Ortalama birim maliyet', va: a.result.best.cost.avgUnitCost, vb: b.result.best.cost.avgUnitCost, f: (n) => fmt(n, 4, 4), unit: `${cur}/${unit}`, good: 'low' },
    { label: 'Seçilen kademe', va: `${a.result.bestTier.j}. kademe`, vb: `${b.result.bestTier.j}. kademe` },
    { section: 'İndirimsiz referans (tüm miktarlara c₁, yeniden optimize)', label: 'Referans Q', va: a.comparison.reference.best.Q, vb: b.comparison.reference.best.Q, f: q, unit },
    { label: 'Referans K', va: a.comparison.reference.best.cost.total, vb: b.comparison.reference.best.cost.total, f: fmtMoney, unit: `${cur}/yıl` },
    { label: 'Yıllık tasarruf (K_ref − K(Q*))', va: a.comparison.savings, vb: b.comparison.savings, f: fmtMoney, unit: `${cur}/yıl`, good: 'high' },
    { label: 'Tasarruf oranı (referansa göre)', va: a.comparison.savingsPct, vb: b.comparison.savingsPct, f: (n) => fmtPct(n, 2), good: 'high' },
  ];

  return (
    <div className="table-wrap">
      <table className="table compare-table">
        <thead>
          <tr>
            <th>Gösterge</th>
            <th className="r">A: {nameA}</th>
            <th className="r">B: {nameB}</th>
            <th className="r">Değişim (B − A)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const numeric = typeof r.va === 'number' && typeof r.vb === 'number';
            const diff = numeric ? (r.vb as number) - (r.va as number) : 0;
            const pct = numeric && r.va !== 0 ? diff / Math.abs(r.va as number) : null;
            const same = numeric ? Math.abs(diff) < 1e-9 : r.va === r.vb;
            let tone = '';
            if (numeric && !same && r.good) tone = (r.good === 'low' ? diff < 0 : diff > 0) ? 'ok-text' : 'warn-text';
            const show = (v: number | string) => (typeof v === 'number' && r.f ? r.f(v) : String(v));
            return (
              <Fragment key={r.label}>
                {r.section && (
                  <tr className="section-row">
                    <td colSpan={4}>{r.section}</td>
                  </tr>
                )}
                <tr className={same ? '' : 'changed'}>
                  <td>{r.label}</td>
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
                        {pct !== null && <span className="small"> ({diff > 0 ? '+' : '−'}%{fmt(Math.abs(pct) * 100, 1, 1)})</span>}
                      </>
                    ) : (
                      <span className="muted">değişti</span>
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
