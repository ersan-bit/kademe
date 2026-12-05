import { fmt, fmtMoney, fmtNum, fmtPct, fmtPrice } from '../engine/format';
import type { TierAnalysis } from '../engine/types';
import { CandidateTable, SOURCE_LABEL } from '../screens/StepsScreen';
import { type Analysis, analysisOf, useStore } from '../state/store';
import { CostCharts } from './Charts';
import { useSettings } from '../state/settings';
import {
  AllocationList,
  COST_ITEMS,
  K_FORMULA,
  Logo,
  cur as curOf,
  draftTitle,
  fmtQ,
  texCostSubst,
  texRange,
  texV,
  tx,
  txMoney,
  txNum,
  txPrice,
  txQ,
  txUnit,
  unitL,
} from './common';
import { Decision } from './Decision';
import { Staircase } from './Staircase';
import { Tex } from './Tex';

const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' });
const shortDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });

/**
 * Bütün ekranların içeriğini tek belgede toplayan rapor. Yalnız yazdırmada ve
 * PDF'e kaydederken görünür; hangi ekrandan alınırsa alınsın aynıdır.
 */
export function PrintReport() {
  const { analysis, calcDraft, calcAt, stale, scenarios, scenarioId, scenarioName } = useStore();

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
              Stokta bulundurma oranı <Tex math="i" />
            </td>
            <td className="r num">%{fmt(params.iPercent, 0, 4)} yıllık</td>
            <td>
              Birim depolama maliyeti <Tex math="h" />
            </td>
            <td className="r num">
              {fmt(params.hEntered, 0, 6)} {cur}/{unit}/{params.hPeriod === 'aylik' ? 'ay' : 'yıl'}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="pr-sub-h">Hesaba hazırlık</p>
      <div className="pr-formulas">
        <Tex block math={`i = \\frac{${txNum(params.iPercent)}}{100} = ${txNum(params.i, 6)}`} />
        <Tex
          block
          math={
            params.hPeriod === 'aylik'
              ? `h = ${txNum(params.hEntered, 6)} \\times 12 = ${txNum(params.h, 6)}${txUnit(`${cur}/${unit}/yıl`)}`
              : `h = ${txNum(params.h, 6)}${txUnit(`${cur}/${unit}/yıl`)}`
          }
        />
        <Tex block math={`A = A_1 + A_2 = ${txNum(params.A1)} + ${txNum(params.A2)} = ${txNum(params.A)}${txUnit(`${cur}/sipariş`)}`} />
        <Tex block math={`\\Delta Q = ${tx(params.step, 0, 2)}${txUnit(unit)}`} />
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
              <Tex math="F_j" />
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
              Ortalama stok <Tex math="Q^*/2" />
            </td>
            <td className="r num">
              {fmtQ(params, c.avgStock)} {unit}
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
      <Tex block math={K_FORMULA} />
      <table className="table pr-table">
        <thead>
          <tr>
            <th>Maliyet kalemi</th>
            <th>
              <Tex math={`Q^* = ${txQ(params, best.Q)}`} /> için hesap
            </th>
            <th className="r">Tutar ({cur}/yıl)</th>
            <th className="r">Pay</th>
          </tr>
        </thead>
        <tbody>
          {COST_ITEMS.map((it) => (
            <tr key={it.key}>
              <td>{it.label}</td>
              <td>
                <Tex math={`${it.tex} = ${texCostSubst(params, c, it.key)}`} />
              </td>
              <td className="r num">{fmtMoney(c[it.key] as number)}</td>
              <td className="r num">{fmtPct((c[it.key] as number) / c.total, 1)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>
              Yıllık toplam maliyet <Tex math="K(Q^*)" />
            </td>
            <td className="r num">{fmtMoney(c.total)}</td>
            <td className="r num">%100</td>
          </tr>
        </tfoot>
      </table>

      <div className="pr-block">
        <p className="pr-sub-h">Maliyet eğrileri</p>
        <CostCharts result={result} height={230} printWidth={700} />
        <p className="pr-caption">Kesikli çizgiler fiyat kırılma noktalarını, sarı işaret önerilen miktarı gösterir.</p>
      </div>

      {/* 5. Model */}
      <h2 className="pr-h2">5. Model ve çözüm yöntemi</h2>
      <div className="pr-text">
        <p>
          Talep yıl boyunca sabit hızla oluşur, her sipariş tek seferde teslim alınır ve stoksuz kalmaya izin verilmez. Her fiyat yalnız kendi kademesine düşen miktara
          uygulanır.
        </p>
        <Tex block math="V(Q) = V(N_{j-1}) + c_j\,(Q - N_{j-1}), \qquad V(0) = 0" />
        <Tex block math={K_FORMULA} />
        <p>
          Kademe <Tex math="j" /> içinde <Tex math="V(Q) = c_j Q + F_j" /> yazılır; burada <Tex math="F_j = V(N_{j-1}) - c_j N_{j-1}" />. Yerine konunca:
        </p>
        <Tex block math="K_j(Q) = \frac{D\,(A + F_j)}{Q} + D\,c_j + \frac{i\,F_j}{2} + \frac{(i\,c_j + h)\,Q}{2}" />
        <p>Türevi sıfıra eşitlenerek kademenin teorik en iyi miktarı bulunur:</p>
        <Tex block math="\frac{dK_j}{dQ} = -\frac{D\,(A + F_j)}{Q^2} + \frac{i\,c_j + h}{2} = 0 \quad\Longrightarrow\quad Q_j^{\circ} = \sqrt{\frac{2D\,(A + F_j)}{i\,c_j + h}}" />
        <p>
          Her kademede <Tex math="Q_j^{\circ}" /> sipariş adımına aşağı ve yukarı yuvarlanır, kademe aralığına sınırlanır; fiyat kırılma noktaları da ayrıca aday olur. Bütün
          adaylar aynı <Tex math="K(Q)" /> fonksiyonuyla karşılaştırılır ve en düşük maliyetli miktar <Tex math="Q^*" /> seçilir.
        </p>
      </div>

      {/* 6. Adaylar */}
      <h2 className="pr-h2">6. Aday tablosu</h2>
      <CandidateTable analysis={analysis} />

      {/* 7. Kademe kademe hesap */}
      <h2 className="pr-h2">7. Kademe kademe hesap</h2>
      {result.tiers.map((ta) => (
        <TierWork key={ta.tier.j} analysis={analysis} ta={ta} />
      ))}

      {/* 8. Karar */}
      <h2 className="pr-h2">8. Karar</h2>
      <Decision analysis={analysis} />

      {/* 9. Senaryolar */}
      <h2 className="pr-h2">9. Kayıtlı senaryolar</h2>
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

/** Bir kademenin teorik miktarı, yuvarlama adımları ve adaylarının maliyet kalemleri */
function TierWork({ analysis, ta }: { analysis: Analysis; ta: TierAnalysis }) {
  const { params } = analysis;
  const t = ta.tier;
  const j = t.j;
  const cur = curOf(params);
  const validRange = ta.validHigh === null ? `[${txQ(params, ta.validLow)},\\ \\infty)` : `[${txQ(params, ta.validLow)},\\ ${txQ(params, ta.validHigh)}]`;
  return (
    <section className="pr-tier">
      <h3>
        {j}. kademe <Tex math={texRange(params, t)} />, <Tex math={`c_{${j}} = ${txPrice(t.price)}`} />
      </h3>
      <Tex block math={`F_{${j}} = ${txMoney(t.Vlower)} - ${txPrice(t.price)} \\times ${txQ(params, t.lower)} = ${tx(t.F, 2, 4)}`} />
      <Tex
        block
        math={`Q_{${j}}^{\\circ} = \\sqrt{\\frac{2 \\times ${txNum(params.D)} \\times (${txNum(params.A)} + ${tx(t.F, 0, 4)})}{${txNum(params.i, 6)} \\times ${txPrice(t.price)} + ${txNum(params.h, 6)}}} = ${tx(ta.Q0, 2, 2)}`}
      />
      <Tex
        block
        math={`\\lfloor Q_{${j}}^{\\circ} \\rfloor = ${txQ(params, ta.floorQ)}, \\quad \\lceil Q_{${j}}^{\\circ} \\rceil = ${txQ(params, ta.ceilQ)}, \\quad \\text{geçerli aralık } ${validRange}`}
      />
      <p className="pr-text">
        {ta.inRange ? 'Teorik miktar kendi aralığında.' : 'Teorik miktar aralığın dışında; aday, kademenin en yakın geçerli sınırına çekildi.'} Adaylar:{' '}
        {ta.candidates.map((cd) => `${fmtQ(params, cd.Q)} (${cd.sources.map((s) => SOURCE_LABEL[s]).join(', ')})`).join('; ')}.
      </p>
      <table className="table pr-table">
        <thead>
          <tr>
            <th>Maliyet kalemi ({cur}/yıl)</th>
            {ta.candidates.map((cd) => (
              <th key={cd.Q} className="r">
                <Tex math={`Q = ${txQ(params, cd.Q)}`} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              Siparişin tutarı <Tex math="V(Q)" />
            </td>
            {ta.candidates.map((cd) => (
              <td key={cd.Q} className="r num">
                {fmtMoney(cd.cost.V)}
              </td>
            ))}
          </tr>
          {COST_ITEMS.map((it) => (
            <tr key={it.key}>
              <td>
                {it.label} <Tex math={it.tex} />
              </td>
              {ta.candidates.map((cd) => (
                <td key={cd.Q} className="r num">
                  {fmtMoney(cd.cost[it.key] as number)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>
              Toplam <Tex math="K(Q)" />
            </td>
            {ta.candidates.map((cd) => (
              <td key={cd.Q} className={`r num ${cd.isBest ? 'pr-best' : ''}`}>
                {fmtMoney(cd.cost.total)}
                {cd.isBest ? ' (önerilen)' : ''}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
