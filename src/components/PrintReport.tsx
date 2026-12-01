import { fmt, fmtMoney, fmtNum, fmtPct, fmtPrice, sub } from '../engine/format';
import type { AnalysisDraft } from '../engine/validate';
import { CandidateTable } from '../screens/StepsScreen';
import { conclusionText, CostTable } from '../screens/ResultsScreen';
import type { Analysis } from '../state/store';
import { cur as curOf, fmtQ, Logo, rangeText, unitL, vExpr } from './common';

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' });

/** Yalnız yazdırmada görünen rapor (Yazdır / PDF Kaydet) */
export function PrintReport({ analysis, draft }: { analysis: Analysis; draft: AnalysisDraft }) {
  const { params, result, comparison } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  const best = result.best;
  const t = result.bestTier;

  return (
    <article className="print-report" aria-hidden="true">
      <header className="pr-head">
        <div className="pr-brand">
          <span className="pr-logo">
            <Logo size={30} />
          </span>
          <div>
            <div className="pr-name">KADEME</div>
            <div className="pr-sub">Kademeli İndirim Analizi Raporu</div>
          </div>
        </div>
        <div className="pr-meta">{dateFmt.format(new Date())}</div>
      </header>

      <section className="pr-product">
        <div>
          <span className="pr-k">Ürün adı</span>
          <span className="pr-v">{draft.productName || '—'}</span>
        </div>
        <div>
          <span className="pr-k">Ürün kodu</span>
          <span className="pr-v">{draft.productCode || '—'}</span>
        </div>
        <div>
          <span className="pr-k">Birim / Para birimi</span>
          <span className="pr-v">
            {unit} / {params.currency}
          </span>
        </div>
      </section>

      <section className="pr-reco">
        <div>
          <div className="pr-k">Önerilen parti büyüklüğü</div>
          <div className="pr-big">
            Q* = {fmtQ(params, best.Q)} {unit}/parti
          </div>
        </div>
        <div>
          <div className="pr-k">Ortalama yıllık toplam maliyet</div>
          <div className="pr-big">
            K(Q*) = {fmtMoney(best.cost.total)} {cur}/yıl
          </div>
        </div>
        <div>
          <div className="pr-k">Seçilen kademe</div>
          <div className="pr-big">
            {t.j}. kademe · c{sub(t.j)} = {fmtPrice(t.price)}
          </div>
        </div>
      </section>

      <h3>Girdiler</h3>
      <table className="table pr-table">
        <tbody>
          <tr>
            <td>D — Yıllık gereksinim</td>
            <td className="r num">
              {fmtNum(params.D)} {unit}/yıl
            </td>
            <td>A₁ — Sipariş verme maliyeti</td>
            <td className="r num">
              {fmtMoney(params.A1)} {cur}/parti
            </td>
          </tr>
          <tr>
            <td>A₂ — İlave parti maliyeti</td>
            <td className="r num">
              {fmtMoney(params.A2)} {cur}/parti
            </td>
            <td>i — Stokta bulundurma oranı</td>
            <td className="r num">
              %{fmtNum(params.iPercent)} = {fmtNum(params.i, 6)} /yıl
            </td>
          </tr>
          <tr>
            <td>h — Birim depolama maliyeti</td>
            <td className="r num" colSpan={3}>
              {params.hPeriod === 'aylik'
                ? `${fmtNum(params.hEntered, 6)} ${cur}/${unit}/ay × 12 = ${fmtNum(params.h, 6)} ${cur}/${unit}/yıl`
                : `${fmtNum(params.h, 6)} ${cur}/${unit}/yıl`}
            </td>
          </tr>
        </tbody>
      </table>

      <h3>Fiyat kademeleri</h3>
      <table className="table pr-table">
        <thead>
          <tr>
            <th className="c">j</th>
            <th>Aralık</th>
            <th className="r">cⱼ ({cur}/{unit})</th>
            <th className="r">V(Nⱼ₋₁) ({cur})</th>
            <th>V(Q) ifadesi</th>
          </tr>
        </thead>
        <tbody>
          {params.tiers.map((tt) => (
            <tr key={tt.j}>
              <td className="c">{tt.j}</td>
              <td className="num">{rangeText(params, tt)}</td>
              <td className="r num">{fmtPrice(tt.price)}</td>
              <td className="r num">{fmtMoney(tt.Vlower)}</td>
              <td className="num">{vExpr(params, tt)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Aday tablosu</h3>
      <CandidateTable analysis={analysis} />

      <h3>Maliyet dökümü — Q* = {fmtQ(params, best.Q)}</h3>
      <CostTable cost={best.cost} cur={cur} />
      <p className="pr-small">
        Ortalama stok {fmtQ(params, best.cost.avgStock)} {unit} · Yıllık sipariş sayısı {fmt(best.cost.ordersPerYear, 2, 2)} · V(Q*) = {fmtMoney(best.cost.V)} {cur} · c̄(Q*) ={' '}
        {fmt(best.cost.avgUnitCost, 4, 4)} {cur}/{unit} · İndirimsiz referans: Q = {fmtQ(params, comparison.reference.best.Q)}, K = {fmtMoney(comparison.reference.best.cost.total)}{' '}
        {cur}/yıl · Yıllık tasarruf {fmtMoney(comparison.savings)} {cur} ({fmtPct(comparison.savingsPct)})
      </p>

      <h3>Sonuç</h3>
      <p>{conclusionText(analysis)}</p>
      <footer className="pr-foot">KADEME · Üretim Planlaması — Kademeli İndirim (Örnek 7 gösterimi) · Hesaplar tarayıcıda yapılmıştır.</footer>
    </article>
  );
}
