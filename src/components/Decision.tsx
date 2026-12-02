import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import type { Analysis } from '../state/store';
import { cur as curOf, fmtQ, rangeText, unitL } from './common';

function rangeWords(decimals: number, lower: number, upper: number | null, unit: string): string {
  if (upper === null) return `${fmt(lower, 0, decimals)} ${unit} üzeri`;
  if (lower === 0) return `ilk ${fmt(upper, 0, decimals)} ${unit}`;
  return `${fmt(lower, 0, decimals)} – ${fmt(upper, 0, decimals)} ${unit} arası`;
}

/** Karar: önerinin ne olduğunu ve nedenini sade bir dille, maddeler halinde anlatır. */
export function Decision({ analysis, compact = false }: { analysis: Analysis; compact?: boolean }) {
  const { params, result, comparison } = analysis;
  const { best } = result;
  const cur = curOf(params);
  const unit = unitL(params);
  const t = result.bestTier;
  const c = best.cost;

  const tierBests = result.tiers.map((ta) => ta.bestInTier);
  const runner = tierBests.filter((x) => x.tierJ !== best.tierJ).sort((a, b) => a.cost.total - b.cost.total)[0];
  const ref = comparison.reference.best;
  const purchaseShare = c.purchase / c.total;
  const daysBetween = 365 / c.ordersPerYear;

  return (
    <div className={`decision ${compact ? 'compact' : ''}`}>
      <p className="decision-lead">
        Her siparişte <strong>{fmtQ(params, best.Q)} {unit}</strong> alın. Bu miktar {t.j}. fiyat kademesine düşer ({rangeWords(params.decimals, t.lower, t.upper, unit)}, birim fiyat{' '}
        {fmtPrice(t.price)} {cur}) ve yıllık toplam maliyeti en düşük olan seçenektir.
      </p>

      <div className="decision-grid">
        <div>
          <h3>Neden bu miktar?</h3>
          <ul className="reasons">
            <li>
              Geçerli {result.candidates.length} sipariş miktarı karşılaştırıldı. En düşük yıllık toplam maliyet{' '}
              <strong>
                {fmtMoney(c.total)} {cur}
              </strong>{' '}
              ile bu miktarda oluşuyor.
            </li>
            {runner && (
              <li>
                En yakın seçenek {fmtQ(params, runner.Q)} {unit} ({runner.tierJ}. kademe). Bu miktar yılda {fmtMoney(runner.cost.total - c.total)} {cur} daha pahalıya geliyor.
              </li>
            )}
            {comparison.savings >= 0.005 ? (
              <li>
                İndirim olmasaydı her adet {fmtPrice(params.tiers[0].price)} {cur} olurdu. O durumda en iyi miktar {fmtQ(params, ref.Q)} {unit}, yıllık maliyet{' '}
                {fmtMoney(ref.cost.total)} {cur} olurdu. Kademeli teklif yılda{' '}
                <strong>
                  {fmtMoney(comparison.savings)} {cur}
                </strong>{' '}
                ({fmtPct(comparison.savingsPct)}) tasarruf sağlıyor.
              </li>
            ) : (
              <li>Önerilen miktar ilk kademede kaldığı için tedarikçinin indirimi bu koşullarda ek tasarruf sağlamıyor.</li>
            )}
            <li>
              Yıllık maliyetin {fmtPct(purchaseShare, 1)} kadarı malın satın alma bedeli; kalanı sipariş, stokta bulundurma ve depolama maliyeti.
            </li>
          </ul>
        </div>
        <div>
          <h3>Uygulamada</h3>
          <dl className="facts">
            <div>
              <dt>Sipariş sıklığı</dt>
              <dd>
                Yılda {fmt(c.ordersPerYear, 2, 2)} kez, yaklaşık {fmt(daysBetween, 0, 0)} günde bir
              </dd>
            </div>
            <div>
              <dt>Ortalama stok</dt>
              <dd>
                {fmtQ(params, c.avgStock)} {unit}
              </dd>
            </div>
            <div>
              <dt>Bir siparişin tutarı</dt>
              <dd>
                {fmtMoney(c.V)} {cur}
              </dd>
            </div>
            <div>
              <dt>Ortalama birim maliyet</dt>
              <dd>
                {fmt(c.avgUnitCost, 2, 4)} {cur}/{unit}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {!compact && (
        <>
          <h3>Her kademenin en iyi seçeneği</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="c">Kademe</th>
                  <th>Aralık ({unit})</th>
                  <th className="r">
                    Birim fiyat ({cur}/{unit})
                  </th>
                  <th className="r">En iyi sipariş miktarı</th>
                  <th className="r">Yıllık toplam maliyet ({cur})</th>
                  <th className="r">Öneriye göre fark ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {result.tiers.map((ta) => {
                  const b = ta.bestInTier;
                  const isBest = b.isBest;
                  return (
                    <tr key={ta.tier.j} className={isBest ? 'best-row' : ''}>
                      <td className="c num">{ta.tier.j}</td>
                      <td>{rangeText(params, ta.tier)}</td>
                      <td className="r num">{fmtPrice(ta.tier.price)}</td>
                      <td className="r num">{fmtQ(params, b.Q)}</td>
                      <td className="r num">{fmtMoney(b.cost.total)}</td>
                      <td className="r num">{isBest ? 'Önerilen' : `+${fmtMoney(b.cost.total - c.total)}`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
