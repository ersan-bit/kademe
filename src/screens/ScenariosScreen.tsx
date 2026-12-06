import { Fragment, useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, Copy, FolderOpen, Lightbulb, Save, Scale, Trash2 } from 'lucide-react';
import { Section, draftTitle, stockName, texStockLevel } from '../components/common';
import { Tex } from '../components/Tex';
import { buildCommentary } from '../engine/commentary';
import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import { CURRENCY_LABEL } from '../engine/types';
import { draftUnitLabel } from '../engine/validate';
import { analysisOf, type Analysis, type Scenario, useStore } from '../state/store';

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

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
    if (sc) s.setNotice({ kind: 'ok', text: `“${sc.name}” kaydedildi.` });
  };

  const bulkDelete = () => {
    const n = selected.size;
    s.deleteScenarios([...selected]);
    setSelected(new Set());
    setConfirmBulk(false);
    s.setNotice({ kind: 'ok', text: `${n} senaryo silindi.` });
  };

  return (
    <div className="stack">
      <Section title="Bu analizi senaryo olarak kaydet" description="Senaryolar bu bilgisayarda (yerel depoda) saklanır.">
        <div className="save-row">
          <div className="field grow">
            <label htmlFor="scnName" className="field-label">
              Senaryo adı
            </label>
            <div className="input-wrap">
              <input id="scnName" value={s.scenarioName} placeholder={`Örneğin ${draftTitle(s.draft)}, yeni teklif`} onChange={(e) => s.setScenarioName(e.target.value)} />
            </div>
            <p className="field-hint">
              {current ? (
                <>
                  Açık senaryo: <strong>{current.name}</strong>. {dirty ? 'Kaydedilmemiş değişiklikler var.' : 'Bütün değişiklikler kayıtlı.'}
                </>
              ) : (
                <>
                  Çalışılan analiz (<strong>{draftTitle(s.draft)}</strong>) henüz senaryo olarak kaydedilmedi.
                </>
              )}
              {!s.validation.ok && <span className="warn-text"> Girdilerde hata var; senaryo kaydedilir ama hesaplanamaz.</span>}
            </p>
          </div>
          <div className="btn-row">
            {current && (
              <button className="btn btn-secondary" onClick={() => doSave(true)}>
                Yeni senaryo olarak kaydet
              </button>
            )}
            <button className="btn btn-primary" onClick={() => doSave(false)}>
              <Save size={16} strokeWidth={1.9} aria-hidden="true" />
              {current ? 'Değişiklikleri kaydet' : 'Senaryoyu kaydet'}
            </button>
          </div>
        </div>
      </Section>

      <Section
        title={`Kayıtlı senaryolar (${s.scenarios.length})`}
        description="Aç: senaryoyu yükler ve hesaplar. Kopyasını düzenle: aynı girdilerle yeni, kaydedilmemiş bir analiz başlatır. Birden çok senaryoyu silmek için soldaki kutuları işaretleyin."
      >
        {s.scenarios.length === 0 ? (
          <p className="muted">Henüz kayıtlı senaryo yok. Bir analiz girip yukarıdan kaydedebilirsiniz.</p>
        ) : (
          <>
            <div className={`bulk-bar ${selected.size ? 'has-selection' : ''}`} role="toolbar" aria-label="Seçili senaryolar">
              {selected.size === 0 ? (
                <span className="muted">Seçili senaryo yok.</span>
              ) : confirmBulk ? (
                <>
                  <span>
                    <strong>{selected.size}</strong> senaryo kalıcı olarak silinecek. Bu işlem geri alınamaz.
                  </span>
                  <div className="btn-row">
                    <button className="btn btn-sm btn-danger" onClick={bulkDelete}>
                      <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      Evet, {selected.size} senaryoyu sil
                    </button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setConfirmBulk(false)}>
                      Vazgeç
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span>
                    <strong>{selected.size}</strong> senaryo seçildi.
                  </span>
                  <div className="btn-row">
                    <button className="btn btn-sm btn-secondary" onClick={() => setSelected(new Set())}>
                      Seçimi temizle
                    </button>
                    <button className="btn btn-sm btn-danger-outline" onClick={() => setConfirmBulk(true)}>
                      <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      Seçilenleri sil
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
                        aria-label={allSelected ? 'Bütün seçimleri kaldır' : 'Bütün senaryoları seç'}
                        checked={allSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someSelected;
                        }}
                        onChange={toggleAll}
                      />
                    </th>
                    <th>Senaryo</th>
                    <th>Ürün</th>
                    <th className="c">Birim / Para</th>
                    <th className="r">
                      <Tex math="D" />
                    </th>
                    <th className="r">
                      <Tex math="Q^*" />
                    </th>
                    <th className="r">
                      <Tex math="K(Q^*)" />
                    </th>
                    <th>Kayıt</th>
                    <th className="r">İşlemler</th>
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
                          <input type="checkbox" aria-label={`“${sc.name}” senaryosunu seç`} checked={isSel} onChange={() => toggle(sc.id)} />
                        </td>
                        <td>
                          <strong>{sc.name}</strong>
                          {sc.draft.legacyH && (
                            <div className="warn-text legacy-note">
                              Eski kayıttaki h değeri ({sc.draft.legacyH}) kaldırıldı; sonuç yalnız i ile hesaplandı.
                            </div>
                          )}
                        </td>
                        <td>
                          {sc.draft.productName || '—'} {sc.draft.productCode && <span className="code-chip">{sc.draft.productCode}</span>}
                        </td>
                        <td className="c">
                          {draftUnitLabel(sc.draft)} / {cur}
                          <div className="muted basis-note">
                            <Tex math={sc.draft.stockBasis === 'enb' ? 'I_{enb}' : '\\bar I'} /> {sc.draft.stockBasis === 'enb' ? 'en büyük stok' : 'ortalama stok'}
                          </div>
                        </td>
                        <td className="r num">{a ? fmt(a.params.D, 0, 2) : '—'}</td>
                        <td className="r num">{a ? fmt(a.result.best.Q, 0, a.params.decimals) : <span className="warn-text">geçersiz</span>}</td>
                        <td className="r num nowrap">{a ? `${fmtMoney(a.result.best.cost.total)} ${cur}` : '—'}</td>
                        <td className="muted nowrap">{dateFmt.format(new Date(sc.savedAt))}</td>
                        <td className="r">
                          <div className="btn-row end nowrap">
                            <button className="btn btn-sm btn-secondary" onClick={() => s.openScenario(sc.id)}>
                              <FolderOpen size={14} strokeWidth={1.9} aria-hidden="true" />
                              Aç
                            </button>
                            <button className="btn btn-sm btn-secondary" onClick={() => s.copyScenario(sc.id)}>
                              <Copy size={14} strokeWidth={1.9} aria-hidden="true" />
                              Kopyasını düzenle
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
                              <button className="btn btn-sm btn-ghost" onClick={() => setConfirmDel(sc.id)} aria-label={`“${sc.name}” senaryosunu sil`}>
                                <Trash2 size={14} strokeWidth={1.9} aria-hidden="true" />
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

const basisWords = (x: Scenario) => (x.draft.stockBasis === 'enb' ? 'en büyük stok (I_enb) üzerinden' : 'ortalama stok (Ī) üzerinden');

/** Karşılaştırmayı engelleyen sorun (ürün kodu veya stok maliyeti hesaplama yöntemi); sorun yoksa null */
function compareBlock(A: Scenario, B: Scenario): string | null {
  const missing = [A, B].filter((x) => codeOf(x) === '').map((x) => `“${x.name}”`);
  if (missing.length)
    return `Karşılaştırma yapılamaz: ${missing.join(' ve ')} senaryosunun ürün kodu girilmemiş. Senaryo karşılaştırması yalnız aynı ürün için anlamlıdır; iki senaryoda da aynı ürün kodu bulunmalıdır.`;
  if (!sameProduct(A, B))
    return `Karşılaştırma yapılamaz: seçilen senaryolar farklı ürünlere ait (${codeOf(A)} / ${codeOf(B)}). Senaryo karşılaştırması yalnız aynı ürün için anlamlıdır; aynı ürün koduna sahip iki senaryo seçin.`;
  if (!sameBasis(A, B))
    return `Karşılaştırma yapılamaz: seçilen senaryolarda stok maliyeti farklı yöntemle hesaplanıyor (A: ${basisWords(A)}, B: ${basisWords(B)}). Maliyetler farklı esasla hesaplandığından karşılaştırma yalnız stok maliyeti aynı yöntemle hesaplanan senaryolar arasında yapılır.`;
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
      <Section title="Senaryo karşılaştırma">
        <p className="muted">
          Karşılaştırma için aynı ürün kodu, birim ve para biriminde en az iki hesaplanabilir senaryo kaydedin. Bir analizi kaydedin, “Kopyasını düzenle” ile talebi, fiyatları veya yıllık stok bulundurma maliyeti oranını değiştirip ikinci senaryo olarak kaydedin.
        </p>
      </Section>
    );
  }

  const a = A ? analyses.get(A.id) : null;
  const b = B ? analyses.get(B.id) : null;
  const optLabel = (x: Scenario) =>
    `${x.name} (${codeOf(x) || 'ürün kodu yok'}; ${draftUnitLabel(x.draft)}, ${CURRENCY_LABEL[x.draft.currency]}; ${x.draft.stockBasis === 'enb' ? 'en büyük stok' : 'ortalama stok'})`;
  const block = A && B ? compareBlock(A, B) : null;

  return (
    <Section title="Senaryo karşılaştırma" description="Aynı ürüne ait iki teklifi veya senaryoyu seçin: önce yönetici yorumu hangi seçeneğin neden tercih edilmesi gerektiğini anlatır, altındaki tablo bütün göstergeleri ve değişimleri verir. Karşılaştırma yalnız aynı ürün için anlamlıdır; bu yüzden yalnız ürün kodu aynı olan (ve aynı birim, para birimi ve stok maliyeti hesaplama yöntemindeki) senaryolar karşılaştırılır.">
      <div className="grid-2 compare-pick">
        <div className="field">
          <label className="field-label" htmlFor="cmpA">
            Senaryo A (temel)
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
            Senaryo B (karşılaştırılan)
          </label>
          <select id="cmpB" value={B?.id ?? ''} onChange={(e) => setBId(e.target.value)}>
            {!B && <option value="">Uygun senaryo yok</option>}
            {valid
              .filter((x) => x.id !== A?.id)
              .map((x) => (
                <option key={x.id} value={x.id} disabled={!compatible(x)}>
                  {optLabel(x)}
                  {!compatible(x) ? ' (birim/para birimi farklı)' : ''}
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
        <p className="muted">Seçilen temel senaryo ile aynı birim ve para biriminde başka senaryo yok.</p>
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
    <article className={`manager-comment verdict-${c.verdict}`} aria-label="Yönetici yorumu">
      <header className="mc-head">
        <span className="mc-icon" aria-hidden="true">
          {c.verdict === 'esit' ? <Scale size={20} strokeWidth={1.8} /> : <CircleCheck size={20} strokeWidth={1.8} />}
        </span>
        <div>
          <p className="mc-kicker">Yönetici yorumu</p>
          <h3>{c.headline}</h3>
          <p className="mc-summary">{c.summary}</p>
        </div>
      </header>
      <div className="mc-grid">
        <section>
          <h4>Neden?</h4>
          <ul>
            {c.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
        <section>
          <h4>Uygulamaya etkisi</h4>
          <ul>
            {c.operations.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>
      <section className="mc-cautions">
        <h4>
          <CircleAlert size={15} strokeWidth={2} aria-hidden="true" /> Dikkat edilmesi gerekenler
        </h4>
        <ul>
          {c.cautions.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
      <p className="mc-reco">
        <Lightbulb size={16} strokeWidth={2} aria-hidden="true" />
        <span>
          <strong>Öneri:</strong> {c.recommendation}
        </span>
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
    x.params.tiers.map((t) => `${t.upper === null ? '∞' : fmt(t.upper, 0, dec)}: ${fmtPrice(t.price)}`).join(', ');

  type Row = { label: string; sym?: string; va: number | string; vb: number | string; f?: (n: number) => string; unit?: string; good?: 'low' | 'high'; section?: string };
  // Not: LaTeX ifadelerinde ters eğik çizgi JavaScript dizgesinde iki kez yazılmalıdır
  // ('\\bar'); tek yazılırsa '\b' geri silme karakterine dönüşür ve formül bozulur.
  const rows: Row[] = [
    { section: 'Girdiler', label: 'Yıllık gereksinim', sym: 'D', va: a.params.D, vb: b.params.D, f: (n) => fmt(n, 0, 2), unit: `${unit}/yıl` },
    { label: 'Sipariş verme maliyeti', sym: 'A_1', va: a.params.A1, vb: b.params.A1, f: fmtMoney, unit: `${cur}/sipariş` },
    { label: 'İlave parti maliyeti', sym: 'A_2', va: a.params.A2, vb: b.params.A2, f: fmtMoney, unit: `${cur}/sipariş` },
    { label: 'Yıllık stok bulundurma maliyeti oranı', sym: 'i', va: a.params.i, vb: b.params.i, f: (n) => fmtPct(n, 2), unit: '/yıl' },
    { label: 'Stok maliyeti hesaplama yöntemi', va: stockName(a.params), vb: stockName(b.params) },
    { label: 'Fiyat teklifi', sym: 'N_j : c_j', va: offer(a), vb: offer(b) },
    { section: 'Sonuç', label: 'Önerilen sipariş miktarı', sym: 'Q^*', va: a.result.best.Q, vb: b.result.best.Q, f: q, unit },
    { label: 'Yıllık toplam maliyet', sym: 'K(Q^*)', va: a.result.best.cost.total, vb: b.result.best.cost.total, f: fmtMoney, unit: `${cur}/yıl`, good: 'low' },
    { label: stockName(a.params), sym: texStockLevel(a.params, 'Q^*').replace('\\dfrac', '\\tfrac'), va: a.result.best.cost.stock, vb: b.result.best.cost.stock, f: q, unit },
    { label: 'Yıllık birim stok bulundurma maliyeti', sym: 'h(Q^*)', va: a.result.best.cost.hQ, vb: b.result.best.cost.hQ, f: (n) => fmt(n, 2, 4), unit: `${cur}/${unit}/yıl` },
    { label: 'Yıllık sipariş sayısı', sym: 'D/Q^*', va: a.result.best.cost.ordersPerYear, vb: b.result.best.cost.ordersPerYear, f: (n) => fmt(n, 2, 2), unit: 'sipariş/yıl' },
    { label: 'Ortalama birim maliyet', sym: '\\bar{c}(Q^*)', va: a.result.best.cost.avgUnitCost, vb: b.result.best.cost.avgUnitCost, f: (n) => fmt(n, 4, 4), unit: `${cur}/${unit}`, good: 'low' },
    { label: 'Q*’ın düştüğü kademe aralığı', va: `${a.result.bestTier.j}. kademe aralığı`, vb: `${b.result.bestTier.j}. kademe aralığı` },
    { section: 'İndirimsiz alım (bütün miktarlara ilk kademe fiyatı)', label: 'En iyi sipariş miktarı', va: a.comparison.reference.best.Q, vb: b.comparison.reference.best.Q, f: q, unit },
    { label: 'Yıllık toplam maliyet', sym: 'K_{\\text{ref}}', va: a.comparison.reference.best.cost.total, vb: b.comparison.reference.best.cost.total, f: fmtMoney, unit: `${cur}/yıl` },
    { label: 'Yıllık tasarruf', sym: 'K_{\\text{ref}} - K(Q^*)', va: a.comparison.savings, vb: b.comparison.savings, f: fmtMoney, unit: `${cur}/yıl`, good: 'high' },
    { label: 'Tasarruf oranı', va: a.comparison.savingsPct, vb: b.comparison.savingsPct, f: (n) => fmtPct(n, 2), good: 'high' },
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
