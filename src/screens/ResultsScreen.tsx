import { CostCharts } from '../components/Charts';
import { COST_ITEMS, K_FORMULA, Section, cur as curOf, fmtQ, unitL } from '../components/common';
import { Decision } from '../components/Decision';
import { Staircase } from '../components/Staircase';
import { Tex } from '../components/Tex';
import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import type { CostBreakdown } from '../engine/types';
import { useStore } from '../state/store';
import { exportReport } from '../state/report';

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
              <dt>Seçilen kademe</dt>
              <dd>
                {t.j}. kademe, {fmtPrice(t.price)} {cur}/{unit}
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
        <Metric label="Ortalama stok" tex="\tfrac{Q^*}{2}" value={fmtQ(params, c.avgStock)} unit={unit} />
        <Metric label="Yıllık sipariş sayısı" tex="\tfrac{D}{Q^*}" value={fmt(c.ordersPerYear, 2, 2)} unit="sipariş/yıl" />
        <Metric label="Bir siparişin tutarı" tex="V(Q^*)" value={fmtMoney(c.V)} unit={cur} />
        <Metric label="Ortalama birim maliyet" tex="\bar{c}(Q^*)" value={fmt(c.avgUnitCost, 2, 4)} unit={`${cur}/${unit}`} />
      </div>

      <Section title="Yıllık maliyet dökümü" className="no-print">
        <Tex block math={K_FORMULA} />
        <CostTable cost={c} cur={cur} />
      </Section>

      <Section title="Maliyet eğrileri" description="Kesikli çizgiler fiyat kırılma noktalarını, sarı işaret önerilen miktarı gösterir." className="no-print">
        <CostCharts result={result} />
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

export function CostTable({ cost, cur }: { cost: CostBreakdown; cur: string }) {
  return (
    <div className="table-wrap">
      <table className="table cost-table">
        <thead>
          <tr>
            <th>Maliyet kalemi</th>
            <th>Formül</th>
            <th className="r">Tutar ({cur}/yıl)</th>
            <th className="r share-col">Pay</th>
          </tr>
        </thead>
        <tbody>
          {COST_ITEMS.map((it) => {
            const v = cost[it.key] as number;
            const share = v / cost.total;
            return (
              <tr key={it.key}>
                <td>{it.label}</td>
                <td className="formula-cell">
                  <Tex math={it.tex} />
                </td>
                <td className="r num">{fmtMoney(v)}</td>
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
            <td className="r num strong">{fmtMoney(cost.total)}</td>
            <td className="r share-col num">%100</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function PrintIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 6V1.5h8V6M4 12H2.5A1 1 0 0 1 1.5 11V7a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="4" y="9.5" width="8" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/** Bütün ekranları kapsayan raporu PDF olarak verir. */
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
      title={analysis ? 'Bütün ekranları kapsayan raporu PDF olarak kaydeder' : 'Rapor için önce Hesapla’ya basın'}
    >
      <PrintIcon /> Raporu PDF olarak al
    </button>
  );
}
