import { CostCharts } from '../components/Charts';
import { Card, COST_ITEMS, cur as curOf, fmtQ, rangeText, unitL } from '../components/common';
import { PrintReport } from '../components/PrintReport';
import { fmt, fmtMoney, fmtPct, fmtPrice, sub } from '../engine/format';
import type { CostBreakdown } from '../engine/types';
import { useStore } from '../state/store';

export function EmptyState() {
  const { go, calculate } = useStore();
  return (
    <div className="empty">
      <h2>Henüz hesaplanmış bir analiz yok</h2>
      <p className="muted">Girdileri ve fiyat kademelerini doldurun veya hazır bir örnek yükleyin, ardından “Hesapla”ya basın.</p>
      <div className="btn-row center">
        <button className="btn btn-outline" onClick={() => go('analiz')}>
          Analiz Oluştur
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
    <div className="banner warn no-print" role="status">
      <span>
        <strong>Girdiler değişti.</strong> Aşağıdaki sonuçlar son hesaplamaya aittir; güncel girdilerle görmek için yeniden hesaplayın.
      </span>
      <button className="btn btn-primary btn-sm" onClick={() => calculate()}>
        Yeniden Hesapla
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
      <div className="screen-head no-print">
        <div>
          <div className="eyebrow">
            {calcDraft.productName || 'Adsız ürün'} {calcDraft.productCode && <span className="code-chip">{calcDraft.productCode}</span>}
          </div>
          <p className="muted">
            D = {fmt(params.D, 0, 4)} {unit}/yıl · A₁ = {fmt(params.A1, 0, 4)} · A₂ = {fmt(params.A2, 0, 4)} {cur}/parti · i = {fmtPct(params.i, 0)} · h ={' '}
            {fmt(params.h, 0, 4)} {cur}/{unit}/yıl · {params.tiers.length} kademe
          </p>
        </div>
        <button className={`btn ${stale ? 'btn-outline' : 'btn-primary'}`} onClick={() => window.print()}>
          <PrintIcon /> Yazdır / PDF Kaydet
        </button>
      </div>

      <div className={`hero no-print ${stale ? 'is-stale' : ''}`}>
        <div className="hero-main">
          <div className="hero-label">Önerilen parti büyüklüğü</div>
          <div className="hero-value">
            Q* = {fmtQ(params, best.Q)} <span className="hero-unit">{unit}/parti</span>
          </div>
          <div className="hero-sub">Her siparişte bu miktar alınmalı.</div>
        </div>
        <div className="hero-side">
          <div className="hero-label">Ortalama yıllık toplam maliyet</div>
          <div className="hero-value sm">
            K(Q*) = {fmtMoney(c.total)} <span className="hero-unit">{cur}/yıl</span>
          </div>
          <div className="hero-sub">
            {comparison.savings < 0.005 ? (
              <>İndirimsiz referansla aynı: Q* ilk kademede, ek tasarruf yok.</>
            ) : (
              <>
                İndirimsiz referansa göre yıllık tasarruf: <strong>{fmtMoney(comparison.savings)} {cur}</strong> ({fmtPct(comparison.savingsPct)})
              </>
            )}
          </div>
        </div>
        <div className="hero-side">
          <div className="hero-label">Seçilen fiyat kademesi</div>
          <div className="hero-value sm">{t.j}. kademe</div>
          <div className="hero-sub num-inline">
            {rangeText(params, t)} · c{sub(t.j)} = {fmtPrice(t.price)} {cur}/{unit}
          </div>
        </div>
      </div>

      <div className="kpis no-print">
        <Kpi label="Ortalama stok" formula="Q*/2" value={fmtQ(params, c.avgStock * 1)} unit={unit} />
        <Kpi label="Yıllık sipariş sayısı" formula="D/Q*" value={fmt(c.ordersPerYear, 2, 2)} unit="parti/yıl" />
        <Kpi label="Partinin değişken maliyeti" formula="V(Q*)" value={fmtMoney(c.V)} unit={`${cur}/parti`} />
        <Kpi label="Ortalama birim satın alma maliyeti" formula="c̄(Q*) = V/Q" value={fmt(c.avgUnitCost, 4, 4)} unit={`${cur}/${unit}`} />
      </div>

      <Card title="Maliyet kalemleri" subtitle="K(Q*) = A₁D/Q + A₂D/Q + D·V(Q)/Q + i·V(Q)/2 + h·Q/2" className="no-print">
        <CostTable cost={c} cur={cur} />
      </Card>

      <Card title="Maliyet eğrileri" subtitle="Grafik verileri hesap motorundan üretilir; fiyat kırılma noktaları ve Q* veri noktası olarak eklenmiştir." className="no-print">
        <CostCharts result={result} />
      </Card>

      <Card title="Karar" className="no-print">
        <p className="conclusion">{conclusionText(analysis)}</p>
      </Card>

      <PrintReport analysis={analysis} draft={calcDraft} />
    </div>
  );
}

function Kpi({ label, formula, value, unit }: { label: string; formula: string; value: string; unit: string }) {
  return (
    <div className="kpi">
      <div className="kpi-label">
        {label} <span className="kpi-formula">{formula}</span>
      </div>
      <div className="kpi-value">
        {value} <span className="kpi-unit">{unit}</span>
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
                <td className="formula-cell">{it.formula}</td>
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
            <td>Ortalama yıllık toplam maliyet</td>
            <td className="formula-cell">K(Q)</td>
            <td className="r num strong">{fmtMoney(cost.total)}</td>
            <td className="r share-col num">%100</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function conclusionText(a: NonNullable<ReturnType<typeof useStore>['analysis']>): string {
  const { params, result, comparison } = a;
  const { best } = result;
  const cur = curOf(params);
  const unit = unitL(params);
  const t = result.bestTier;
  // En iyi rakip: başka bir kademedeki en düşük maliyetli aday
  const runner = result.tiers
    .filter((ta) => ta.tier.j !== best.tierJ)
    .map((ta) => ta.bestInTier)
    .sort((x, y) => x.cost.total - y.cost.total)[0];
  let s =
    `Değerlendirilen ${result.candidates.length} geçerli aday içinde en düşük ortalama yıllık toplam maliyeti Q* = ${fmtQ(params, best.Q)} ${unit}/parti verir: ` +
    `K(Q*) = ${fmtMoney(best.cost.total)} ${cur}/yıl. Bu miktar ${t.j}. kademede (${rangeText(params, t)}, c${sub(t.j)} = ${fmtPrice(t.price)} ${cur}/${unit}) yer alır; ` +
    `partinin değişken maliyeti V(Q*) = ${fmtMoney(best.cost.V)} ${cur}, ortalama birim maliyet c̄ = ${fmt(best.cost.avgUnitCost, 4, 4)} ${cur}/${unit}, ` +
    `yılda ortalama ${fmt(best.cost.ordersPerYear, 2, 2)} sipariş verilir ve ortalama stok ${fmtQ(params, best.cost.avgStock)} ${unit} olur.`;
  if (runner) {
    s += ` Diğer kademelerin en iyi adayı Q = ${fmtQ(params, runner.Q)} ${unit} (${runner.tierJ}. kademe) için K = ${fmtMoney(runner.cost.total)} ${cur}/yıl’dır; Q* yılda ${fmtMoney(runner.cost.total - best.cost.total)} ${cur} daha düşük maliyet verir.`;
  }
  const ref = comparison.reference.best;
  s += ` İndirimsiz referans (tüm miktarlara c₁ = ${fmtPrice(params.tiers[0].price)} ${cur}) Q = ${fmtQ(params, ref.Q)} ${unit} ve ${fmtMoney(ref.cost.total)} ${cur}/yıl verir; `;
  s +=
    comparison.savings < 0.005
      ? 'Q* ilk kademede kaldığından kademeli teklif bu girdilerde ek tasarruf sağlamaz.'
      : `kademeli teklif yılda ${fmtMoney(comparison.savings)} ${cur} (${fmtPct(comparison.savingsPct)}) tasarruf sağlar.`;
  return s;
}

export function PrintIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 6V1.5h8V6M4 12H2.5A1 1 0 0 1 1.5 11V7a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="4" y="9.5" width="8" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
