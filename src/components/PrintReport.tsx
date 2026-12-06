import { fmt, fmtMoney, fmtNum, fmtPct, fmtPrice } from '../engine/format';
import { CandidateTable } from '../screens/StepsScreen';
import { analysisOf, useStore } from '../state/store';
import { CostCharts } from './Charts';
import { useSettings } from '../state/settings';
import {
  AllocationList,
  Logo,
  basisText,
  costItems,
  cur as curOf,
  draftTitle,
  fmtQ,
  kFormula,
  stockName,
  texCostSubst,
  texRange,
  texStockLevel,
  texV,
  tx,
  txMoney,
  txNum,
  txQ,
  txUnit,
  unitL,
} from './common';
import { ManagerReport } from './ManagerReport';
import { NegoReport } from './NegoReport';
import { Decision } from './Decision';
import { Staircase } from './Staircase';
import { Tex } from './Tex';

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' });
const shortDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });

/**
 * Analizin özetini, girdilerini, sonuçlarını ve yönetici odaklı kararını tek belgede toplayan rapor. Yalnız yazdırmada ve
 * PDF'e kaydederken görünür; hangi ekrandan alınırsa alınsın aynıdır.
 */
export function PrintReport() {
  const { analysis, calcDraft, calcAt, stale, scenarios, scenarioId, scenarioName, nego } = useStore();

  if (!analysis || !calcDraft) {
    return (
      <article className="print-report" aria-hidden="true">
        <ReportHead />
        <p className="pr-empty">Henüz hesaplanmış bir analiz yok. Girdileri ve fiyat kademelerini doldurup Hesapla’ya bastıktan sonra rapor alın.</p>
      </article>
    );
  }

  const { params, result, comparison } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  const best = result.best;
  const c = best.cost;
  const t = result.bestTier;

  return (
    <article className="print-report" aria-hidden="true">
      <ReportHead />

      <section className="pr-product">
        <div>
          <span className="pr-k">Ürün</span>
          <span className="pr-v">{draftTitle(calcDraft)}</span>
        </div>
        <div>
          <span className="pr-k">Ürün kodu</span>
          <span className="pr-v">{calcDraft.productCode || '—'}</span>
        </div>
        <div>
          <span className="pr-k">Senaryo</span>
          <span className="pr-v">{scenarioId && scenarioName ? scenarioName : 'Kaydedilmemiş analiz'}</span>
        </div>
        <div>
          <span className="pr-k">Hesaplama zamanı</span>
          <span className="pr-v">{calcAt ? dateFmt.format(new Date(calcAt)) : '—'}</span>
        </div>
      </section>
      {stale && <p className="pr-note">Girdiler son hesaplamadan sonra değiştirildi. Bu rapor son hesaplanan girdilere aittir.</p>}

      {/* 1. Özet */}
      <h2 className="pr-h2">1. Özet</h2>
      <div className="pr-summary">
        <div>
          <div className="pr-k">Önerilen sipariş miktarı</div>
          <div className="pr-hero">
            {fmtQ(params, best.Q)} <span>{unit} / sipariş</span>
          </div>
          <dl className="pr-facts">
            <div>
              <dt>Yıllık toplam maliyet</dt>
              <dd>
                {fmtMoney(c.total)} {cur}
              </dd>
            </div>
            <div>
              <dt>Siparişin fiyatlandırılması ({t.j}. kademe aralığına kadar)</dt>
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
        <Staircase result={result} />
      </div>

      {/* 2. Girdiler */}
      <h2 className="pr-h2">2. Girdiler</h2>
      <table className="table pr-table">
        <tbody>
          <tr>
            <td>
              Yıllık gereksinim <Tex math="D" />
            </td>
            <td className="r num">
              {fmtNum(params.D)} {unit}/yıl
            </td>
            <td>Birim ve para birimi</td>
            <td className="r">
              {unit}, {cur}
            </td>
          </tr>
          <tr>
            <td>
              Sipariş verme maliyeti <Tex math="A_1" />
            </td>
            <td className="r num">
              {fmtMoney(params.A1)} {cur}/sipariş
            </td>
            <td>
              İlave parti maliyeti <Tex math="A_2" />
            </td>
            <td className="r num">
              {fmtMoney(params.A2)} {cur}/sipariş
            </td>
          </tr>
          <tr>
            <td>
              Yıllık stok bulundurma maliyeti oranı <Tex math="i" />
            </td>
            <td className="r num">%{fmt(params.iPercent, 0, 4)} yıllık</td>
            <td>Stok maliyeti hesaplama yöntemi</td>
            <td className="r">{basisText(params).replace(/^./, (ch) => ch.toUpperCase())}</td>
          </tr>
        </tbody>
      </table>
      <p className="pr-sub-h">Hesaba hazırlık</p>
      <div className="pr-formulas">
        <Tex block math={`i = \\frac{${txNum(params.iPercent)}}{100} = ${txNum(params.i, 6)}${txUnit('/yıl')}`} />
        <Tex block math={`A = A_1 + A_2 = ${txNum(params.A1)} + ${txNum(params.A2)} = ${txNum(params.A)}${txUnit(`${cur}/sipariş`)}`} />
        <Tex block math={`${texStockLevel(params)}, \\qquad h(Q) = \\frac{i\\,V(Q)}{Q}${txUnit(`${cur}/${unit}/yıl`)}`} />
      </div>

      {/* 3. Fiyat kademeleri */}
      <h2 className="pr-h2">3. Fiyat kademeleri</h2>
      <table className="table pr-table">
        <thead>
          <tr>
            <th className="c">Kademe</th>
            <th>Aralık</th>
            <th className="r">
              <Tex math="c_j" /> ({cur}/{unit})
            </th>
            <th className="r">
              <Tex math="V(N_{j-1})" /> ({cur})
            </th>
            <th className="r">
              <Tex math="V(N_{j-1}) - c_j N_{j-1}" />
            </th>
            <th>
              <Tex math="V(Q)" />
            </th>
          </tr>
        </thead>
        <tbody>
          {params.tiers.map((tt) => (
            <tr key={tt.j} className={tt.j === t.j ? 'best-row' : ''}>
              <td className="c num">{tt.j}</td>
              <td>
                <Tex math={texRange(params, tt)} />
              </td>
              <td className="r num">{fmtPrice(tt.price)}</td>
              <td className="r num">{fmtMoney(tt.Vlower)}</td>
              <td className="r num">{fmt(tt.F, 2, 4)}</td>
              <td>
                <Tex math={texV(params, tt)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 4. Sonuçlar */}
      <h2 className="pr-h2">4. Sonuçlar</h2>
      <table className="table pr-table pr-metrics">
        <tbody>
          <tr>
            <td>
              {stockName(params)} <Tex math={texStockLevel(params, 'Q^*').replace('\\dfrac', '\\tfrac')} />
            </td>
            <td className="r num">
              {fmtQ(params, c.stock)} {unit}
            </td>
            <td>
              Yıllık sipariş sayısı <Tex math="D/Q^*" />
            </td>
            <td className="r num">{fmt(c.ordersPerYear, 2, 2)} sipariş/yıl</td>
          </tr>
          <tr>
            <td>
              Bir siparişin tutarı <Tex math="V(Q^*)" />
            </td>
            <td className="r num">
              {fmtMoney(c.V)} {cur}
            </td>
            <td>
              Ortalama birim maliyet <Tex math="\bar{c}(Q^*)" />
            </td>
            <td className="r num">
              {fmt(c.avgUnitCost, 2, 4)} {cur}/{unit}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="pr-sub-h">Yıllık maliyet dökümü</p>
      <Tex block math={kFormula(params)} />
      <table className="table pr-table">
        <thead>
          <tr>
            <th>Maliyet kalemi</th>
            <th>Formül</th>
            <th>
              Değerler yerine yazılınca (<Tex math={`Q^* = ${txQ(params, best.Q)}`} />)
            </th>
            <th className="r">Sonuç</th>
            <th>Birim</th>
            <th className="r">Pay</th>
          </tr>
        </thead>
        <tbody>
          {costItems(params).map((it) => (
            <tr key={it.key}>
              <td>{it.label}</td>
              <td>
                <Tex math={it.tex} />
              </td>
              <td>
                <Tex math={texCostSubst(params, c, it.key)} />
              </td>
              <td className="r num">{fmtMoney(c[it.key] as number)}</td>
              <td>{cur}/yıl</td>
              <td className="r num">{fmtPct((c[it.key] as number) / c.total, 1)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>
              Yıllık toplam maliyet <Tex math="K(Q^*)" /> (dört kalemin toplamı)
            </td>
            <td className="r num">{fmtMoney(c.total)}</td>
            <td>{cur}/yıl</td>
            <td className="r num">%100</td>
          </tr>
        </tfoot>
      </table>
      <div className="pr-formulas">
        <Tex
          block
          math={`h(Q^*) = i\\,\\bar c(Q^*) = \\frac{i\\,V(Q^*)}{Q^*} = \\frac{${txNum(params.i, 6)} \\times ${txMoney(c.V)}}{${txQ(params, best.Q)}} = ${tx(c.hQ, 2, 4)}${txUnit(`${cur}/${unit}/yıl`)}`}
        />
      </div>

      <div className="pr-block">
        <p className="pr-sub-h">Maliyet eğrileri</p>
        <CostCharts result={result} height={230} printWidth={700} />
        <p className="pr-caption">Kesikli çizgiler fiyat kırılma noktalarını, sarı işaret önerilen miktarı gösterir.</p>
      </div>

      {/* 5. Adaylar */}
      <h2 className="pr-h2">5. Aday tablosu</h2>
      <CandidateTable analysis={analysis} />

      {/* 6. Karar */}
      <h2 className="pr-h2">6. Karar</h2>
      <Decision analysis={analysis} />
      <ManagerReport analysis={analysis} />

      {/* 7. Pazarlık */}
      <NegoReport title="7. Pazarlık analizi" analysis={analysis} calcDraft={calcDraft} nego={nego} />

      {/* 8. Senaryolar */}
      <h2 className="pr-h2">8. Kayıtlı senaryolar</h2>
      <ScenarioSummary />

      <footer className="pr-foot">KADEME ile hazırlanmıştır. Bütün hesaplar bu bilgisayarda yapılmıştır.</footer>
    </article>
  );

  function ScenarioSummary() {
    if (scenarios.length === 0) return <p className="pr-text">Kayıtlı senaryo yok.</p>;
    return (
      <table className="table pr-table">
        <thead>
          <tr>
            <th>Senaryo</th>
            <th>Ürün</th>
            <th className="r">
              <Tex math="D" />
            </th>
            <th className="r">
              <Tex math="Q^*" />
            </th>
            <th className="r">
              <Tex math="K(Q^*)" />
            </th>
            <th className="r">İndirimsiz alıma göre tasarruf</th>
            <th className="r">Kayıt</th>
          </tr>
        </thead>
        <tbody>
          {scenarios.map((sc) => {
            const a = analysisOf(sc.draft);
            const sc_cur = a ? curOf(a.params) : '';
            return (
              <tr key={sc.id} className={sc.id === scenarioId ? 'best-row' : ''}>
                <td>{sc.name}</td>
                <td>
                  {draftTitle(sc.draft)}
                  {sc.draft.productCode ? `, ${sc.draft.productCode}` : ''}
                </td>
                <td className="r num">{a ? fmtNum(a.params.D) : '—'}</td>
                <td className="r num">{a ? `${fmtQ(a.params, a.result.best.Q)} ${unitL(a.params)}` : 'Hesaplanamadı'}</td>
                <td className="r num">{a ? `${fmtMoney(a.result.best.cost.total)} ${sc_cur}` : '—'}</td>
                <td className="r num">{a ? (a.comparison.savings >= 0.005 ? `${fmtMoney(a.comparison.savings)} ${sc_cur} (${fmtPct(a.comparison.savingsPct)})` : 'Yok') : '—'}</td>
                <td className="r">{shortDate.format(new Date(sc.savedAt))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
}

function ReportHead() {
  const { preparedBy, organization } = useSettings();
  return (
    <header className="pr-head">
      <div className="pr-brand">
        <Logo size={26} />
        <div>
          <div className="pr-name">KADEME</div>
          <div className="pr-sub">Kademeli indirim analizi raporu</div>
        </div>
      </div>
      <div className="pr-meta">
        {organization.trim() && <div>{organization.trim()}</div>}
        {preparedBy.trim() && <div>Hazırlayan: {preparedBy.trim()}</div>}
        <div>{dateFmt.format(new Date())}</div>
      </div>
    </header>
  );
}

/** Bir kademenin teorik miktarı, aralık kontrolü ve (geçerliyse) adaylarının maliyet kalemleri */
