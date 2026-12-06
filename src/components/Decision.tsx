import { allocation } from '../engine/engine';
import { reorderPoint } from '../engine/reorder';
import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import type { Analysis } from '../state/store';
import { basisText, cur as curOf, fmtQ, rangeText, stockName, unitL } from './common';

/**
 * Artımlı indirimde önerilen miktarın fiyatlandırılmasını cümleyle anlatır:
 * "ilk 500 adet için birim fiyat 50,00 TL, sonraki 500 adet için 47,00 TL, kalan 2.000 adet için 44,00 TL".
 */
function pricingWords(analysis: Analysis, Q: number): string {
  const { params } = analysis;
  const unit = unitL(params);
  const cur = curOf(params);
  const parts = allocation(params, Q).filter((r) => r.qty > 0);
  if (parts.length === 1) return `bütün miktar 1. kademe aralığındadır ve birim fiyat ${fmtPrice(parts[0].tier.price)} ${cur} uygulanır`;
  return (
    parts
      .map((r, n) => {
        const lead = n === 0 ? 'ilk' : n === parts.length - 1 ? 'kalan' : 'sonraki';
        const price = n === 0 ? `birim fiyat ${fmtPrice(r.tier.price)} ${cur}` : `${fmtPrice(r.tier.price)} ${cur}`;
        return `${lead} ${fmtQ(params, r.qty)} ${unit} için ${price}`;
      })
      .join(', ') + ' uygulanır'
  );
}

/** Qⱼ⁰ kendi kademe aralığına düşmediğinde gösterilen ifade */
export const NOT_VALID = 'Uygun çözüm aralığında olmadığı için geçerli çözüm değil.';

/** Karar: önerinin ne olduğunu ve nedenini sade bir dille, maddeler halinde anlatır. */
export function Decision({ analysis, compact = false }: { analysis: Analysis; compact?: boolean }) {
  const { params, result, comparison } = analysis;
  const { best } = result;
  const cur = curOf(params);
  const unit = unitL(params);
  const t = result.bestTier;
  const c = best.cost;

  const tierBests = result.tiers.map((ta) => ta.bestInTier).filter((x): x is NonNullable<typeof x> => x !== null);
  const runner = tierBests.filter((x) => x.tierJ !== best.tierJ).sort((a, b) => a.cost.total - b.cost.total)[0];
  const ref = comparison.reference.best;
  const purchaseShare = c.purchase / c.total;
  const daysBetween = params.yearDays / c.ordersPerYear;
  const rp = reorderPoint(params, best.Q);

  return (
    <div className={`decision ${compact ? 'compact' : ''}`}>
      <p className="decision-lead">
        Her siparişte <strong>{fmtQ(params, best.Q)} {unit}</strong> alın. Bu miktar {t.j}. kademe aralığına düşer; kademeli (artımlı) indirimde miktarın her parçası kendi
        aralığının fiyatıyla ödenir: {pricingWords(analysis, best.Q)}. Siparişin ortalama birim maliyeti {fmt(c.avgUnitCost, 2, 4)} {cur}/{unit} olur ve bu miktar yıllık
        toplam maliyeti en düşük olan seçenektir.
      </p>

      <div className="decision-grid">
        <div>
          <h3>Neden bu miktar?</h3>
          <ul className="reasons">
            <li>
              {result.candidates.length === 1
                ? 'Kendi kademe aralığına düşen tek geçerli sipariş miktarı bu. Yıllık toplam maliyet'
                : `Kendi kademe aralığına düşen ${result.candidates.length} geçerli sipariş miktarı karşılaştırıldı. En düşük yıllık toplam maliyet`}{' '}
              <strong>
                {fmtMoney(c.total)} {cur}
              </strong>{' '}
              ile bu miktarda oluşuyor.
            </li>
            {runner && (
              <li>
                En yakın seçenek {fmtQ(params, runner.Q)} {unit} ({runner.tierJ}. kademe aralığında). Bu miktar yılda {fmtMoney(runner.cost.total - c.total)} {cur} daha pahalıya geliyor.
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
              Yıllık maliyetin {fmtPct(purchaseShare, 1)} kadarı malın satın alma bedeli; kalanı sipariş verme, ilave parti ve stok bulundurma maliyeti (stok maliyeti{' '}
              {basisText(params)} hesaplandı).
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
            {rp && (
              <div>
                <dt>Yeniden sipariş noktası</dt>
                <dd>
                  {rp.inTransit > 0 ? `Eldeki stok ${fmtQ(params, rp.onHand)} ${unit} (yolda ${rp.inTransit} sipariş)` : `Stok ${fmtQ(params, rp.R)} ${unit} düzeyine inince`}
                </dd>
              </div>
            )}
            <div>
              <dt>{stockName(params)}</dt>
              <dd>
                {fmtQ(params, c.stock)} {unit}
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
          <h3>Her kademe aralığındaki en iyi sipariş miktarı</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="c">Kademe</th>
                  <th>Aralık ({unit})</th>
                  <th className="r">
                    Aralığın birim fiyatı ({cur}/{unit})
                  </th>
                  <th className="r">En iyi sipariş miktarı</th>
                  <th className="r">Yıllık toplam maliyet ({cur})</th>
                  <th className="r">Öneriye göre fark ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {result.tiers.map((ta) => {
                  const b = ta.bestInTier;
                  const isBest = !!b?.isBest;
                  return (
                    <tr key={ta.tier.j} className={isBest ? 'best-row' : ''}>
                      <td className="c num">{ta.tier.j}</td>
                      <td>{rangeText(params, ta.tier)}</td>
                      <td className="r num">{fmtPrice(ta.tier.price)}</td>
                      {b ? (
                        <>
                          <td className="r num">{fmtQ(params, b.Q)}</td>
                          <td className="r num">{fmtMoney(b.cost.total)}</td>
                          <td className="r num">{isBest ? 'Önerilen' : `+${fmtMoney(b.cost.total - c.total)}`}</td>
                        </>
                      ) : (
                        <td className="r muted" colSpan={3}>
                          {NOT_VALID}
                        </td>
                      )}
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
