import { FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { CostCharts } from '../components/Charts';
import {
  AllocationList,
  Section,
  costItems,
  cur as curOf,
  fmtQ,
  kFormula,
  stockName,
  texCostSubst,
  texStockLevel,
  txMoney,
  txNum,
  txQ,
  txUnit,
  tx,
  unitL,
} from '../components/common';
import { Decision } from '../components/Decision';
import { ReorderPanel } from '../components/Reorder';
import { Staircase } from '../components/Staircase';
import { Tex } from '../components/Tex';
import { fmt, fmtMoney, fmtPct } from '../engine/format';
import { useState } from 'react';
import type { CostBreakdown, Params } from '../engine/types';
import { useStore } from '../state/store';
import { exportExcel, exportReport } from '../state/report';

export function EmptyState() {
  const { go, calculate } = useStore();
  return (
    <div className="empty">
      <h2>Henüz sonuç yok</h2>
      <p>Ürün bilgilerini ve fiyat kademelerini girin, ardından Hesapla’ya basın.</p>
      <div className="btn-row center">
        <button className="btn btn-secondary" onClick={() => go('analiz')}>
          Analiz oluştur
        </button>
        <button className="btn btn-primary" onClick={() => calculate()}>
          Hesapla
        </button>
      </div>
    </div>
  );
}

export function StaleBanner() {
  const { stale, calculate } = useStore();
  if (!stale) return null;
  return (
    <div className="stale-banner no-print" role="status">
      <p>Girdiler son hesaplamadan sonra değişti. Aşağıdaki sonuçlar önceki girdilere ait.</p>
      <button className="btn btn-on-dark btn-sm" onClick={() => calculate()}>
        <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
        Yeniden hesapla
      </button>
    </div>
  );
}

export function ResultsScreen() {
  const { analysis, calcDraft, stale } = useStore();
  if (!analysis || !calcDraft) return <EmptyState />;
  const { params, result, comparison } = analysis;
  const best = result.best;
  const c = best.cost;
  const cur = curOf(params);
  const unit = unitL(params);
  const t = result.bestTier;

  return (
    <div className="stack">
      <StaleBanner />

      <div className="result-head no-print">
        <div className="product-id">
          <span className="product-name">{calcDraft.productName || 'Adsız ürün'}</span>
          {calcDraft.productCode && <span className="code-chip">{calcDraft.productCode}</span>}
        </div>
      </div>

      <section className={`answer no-print ${stale ? 'is-stale' : ''}`} aria-label="Önerilen sipariş miktarı">
        <div className="answer-main">
          <p className="answer-kicker">Önerilen sipariş miktarı</p>
          <p className="answer-figure">
            <span className="answer-q">{fmtQ(params, best.Q)}</span>
            <span className="answer-unit">{unit} / sipariş</span>
          </p>
          <dl className="answer-facts">
            <div>
              <dt>Yıllık toplam maliyet</dt>
              <dd>
                {fmtMoney(c.total)} {cur}
              </dd>
            </div>
            <div>
              <dt>
                Siparişin fiyatlandırılması ({t.j}. kademe aralığına kadar)
              </dt>
              <dd>
                <AllocationList params={params} Q={best.Q} />
              </dd>
            </div>
            <div>
              <dt>İndirimsiz alıma göre</dt>
              <dd>{comparison.savings >= 0.005 ? `${fmtMoney(comparison.savings)} ${cur} tasarruf (${fmtPct(comparison.savingsPct)})` : 'Ek tasarruf yok'}</dd>
            </div>
          </dl>
        </div>
        <div className="answer-chart">
          <Staircase result={result} />
        </div>
      </section>

      <div className="metrics no-print">
        <Metric label={stockName(params)} tex={texStockLevel(params, 'Q^*').replace('\\dfrac', '\\tfrac')} value={fmtQ(params, c.stock)} unit={unit} />
        <Metric label="Yıllık sipariş sayısı" tex="\tfrac{D}{Q^*}" value={fmt(c.ordersPerYear, 2, 2)} unit="sipariş/yıl" />
        <Metric label="Bir siparişin tutarı" tex="V(Q^*)" value={fmtMoney(c.V)} unit={cur} />
        <Metric label="Ortalama birim maliyet" tex="\bar{c}(Q^*)" value={fmt(c.avgUnitCost, 2, 4)} unit={`${cur}/${unit}`} />
      </div>

      <Section title="Yıllık maliyet dökümü" className="no-print">
        <Tex block math={kFormula(params)} />
        <CostTable params={params} cost={c} />
        <HNote params={params} cost={c} />
      </Section>

      <Section title="Maliyet eğrileri" description="Kesikli çizgiler fiyat kırılma noktalarını, sarı işaret önerilen miktarı gösterir." className="no-print">
        <CostCharts result={result} />
      </Section>

      <Section
        title="Stok seviyesi ve yeniden sipariş noktası"
        description="Siparişler arası süre ve yeniden sipariş noktası, Analiz oluştur ekranındaki teslim süresi (L) ve yıllık çalışma günü (G) ile hesaplanır."
        className="no-print"
      >
        <ReorderPanel params={params} Q={best.Q} />
      </Section>

      <Section title="Karar" className="no-print">
        <Decision analysis={analysis} />
      </Section>

    </div>
  );
}

function Metric({ label, tex, value, unit }: { label: string; tex: string; value: string; unit: string }) {
  return (
    <div className="metric">
      <div className="metric-label">
        <span>{label}</span>
        <Tex math={tex} className="metric-tex" />
      </div>
      <div className="metric-value">
        {value} <span className="metric-unit">{unit}</span>
      </div>
    </div>
  );
}

/** h(Q*) = i·c̄(Q*) = i·V(Q*)/Q*: yıllık birim stok bulundurma maliyeti (girdi değil, hesaplanır) */
export function HNote({ params, cost }: { params: Params; cost: CostBreakdown }) {
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <p className="cost-note">
      Yıllık birim stok bulundurma maliyeti girdi değildir; önerilen miktarda{' '}
      <Tex
        math={`h(Q^*) = i\\,\\bar c(Q^*) = \\dfrac{i\\,V(Q^*)}{Q^*} = \\dfrac{${txNum(params.i, 6)} \\times ${txMoney(cost.V)}}{${txQ(params, cost.Q)}} = ${tx(cost.hQ, 2, 4)}${txUnit(`${cur}/${unit}/yıl`)}`}
      />
      . Stok bulundurma maliyetinin hesaplandığı stok düzeyi <Tex math={texStockLevel(params, 'Q^*')} />.
    </p>
  );
}

/** Dört bağımsız maliyet kalemi: formül, değerlerin yerine yazılması, sonuç ve birim */
export function CostTable({ params, cost }: { params: Params; cost: CostBreakdown }) {
  const cur = curOf(params);
  return (
    <div className="table-wrap">
      <table className="table cost-table">
        <thead>
          <tr>
            <th>Maliyet kalemi</th>
            <th>Formül</th>
            <th>Değerler yerine yazılınca</th>
            <th className="r">Sonuç</th>
            <th>Birim</th>
            <th className="r share-col">Pay</th>
          </tr>
        </thead>
        <tbody>
          {costItems(params).map((it) => {
            const v = cost[it.key] as number;
            const share = v / cost.total;
            return (
              <tr key={it.key}>
                <td>{it.label}</td>
                <td className="formula-cell">
                  <Tex math={it.tex} />
                </td>
                <td className="formula-cell">
                  <Tex math={texCostSubst(params, cost, it.key)} />
                </td>
                <td className="r num">{fmtMoney(v)}</td>
                <td>{cur}/yıl</td>
                <td className="r share-col">
                  <div className="share">
                    <div className="share-bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(0, share * 100)}%` }} />
                    </div>
                    <span className="num">{fmtPct(share, 1)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td>Yıllık toplam maliyet</td>
            <td className="formula-cell">
              <Tex math="K(Q^*)" />
            </td>
            <td className="formula-cell">dört kalemin toplamı</td>
            <td className="r num strong">{fmtMoney(cost.total)}</td>
            <td>{cur}/yıl</td>
            <td className="r share-col num">%100</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Analiz raporunu PDF olarak verir. */
export function ReportButton({ small = false }: { small?: boolean }) {
  const { analysis, calcDraft, setNotice } = useStore();
  const run = async () => {
    const r = await exportReport(calcDraft);
    if (r.ok && r.path) setNotice({ kind: 'ok', text: `Rapor kaydedildi: ${r.path}` });
    else if (r.error) setNotice({ kind: 'error', text: `Rapor kaydedilemedi: ${r.error}` });
  };
  return (
    <button
      className={`btn btn-secondary ${small ? 'btn-sm' : ''}`}
      onClick={run}
      disabled={!analysis}
      title={analysis ? 'Analiz raporunu PDF olarak kaydeder' : 'Rapor için önce Hesapla’ya basın'}
      aria-label="Raporu PDF olarak al"
    >
      <FileText size={16} strokeWidth={1.8} aria-hidden="true" />
      <span className="btn-label">PDF rapor</span>
    </button>
  );
}

/** Canlı formüllü Excel çalışma kitabını kaydeder (PDF'ten farklı içerik). */
export function ExcelButton({ small = false }: { small?: boolean }) {
  const { analysis, calcDraft, scenarios, nego, setNotice } = useStore();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!analysis || !calcDraft) return;
    setBusy(true);
    const r = await exportExcel(analysis, calcDraft, scenarios, nego);
    setBusy(false);
    if (r.ok && r.path) setNotice({ kind: 'ok', text: `Excel raporu kaydedildi: ${r.path}` });
    else if (r.ok) setNotice({ kind: 'ok', text: 'Excel raporu indirildi.' });
    else if (r.error) setNotice({ kind: 'error', text: `Excel raporu kaydedilemedi: ${r.error}` });
  };
  return (
    <button
      className={`btn btn-secondary ${small ? 'btn-sm' : ''}`}
      onClick={run}
      disabled={!analysis || busy}
      title={analysis ? 'Girdileri değiştirince yeniden hesaplanan, canlı formüllü Excel çalışma kitabı' : 'Rapor için önce Hesapla’ya basın'}
      aria-label="Raporu Excel olarak al"
    >
      <FileSpreadsheet size={16} strokeWidth={1.8} aria-hidden="true" />
      <span className="btn-label">{busy ? 'Hazırlanıyor…' : 'Excel rapor'}</span>
    </button>
  );
}
