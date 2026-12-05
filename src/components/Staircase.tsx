import { fmt } from '../engine/format';
import type { OptimizationResult } from '../engine/types';
import { CURRENCY_LABEL } from '../engine/types';

/**
 * Fiyat kademelerini basamak olarak çizer: yatay eksen sipariş miktarı, basamak
 * yüksekliği birim fiyat. Önerilen miktar Q* ve düştüğü kademe vurgulanır.
 */
export function Staircase({ result }: { result: OptimizationResult }) {
  const { params, best } = result;
  const tiers = params.tiers;
  const W = 560;
  const H = 210;
  const m = { l: 6, r: 6, t: 40, b: 30 };
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;

  const finite = tiers.filter((t) => t.upper !== null).map((t) => t.upper as number);
  const lastN = finite.length ? finite[finite.length - 1] : 0;
  const xMax = Math.max(best.Q, lastN) * 1.35 || best.Q * 2;
  const x = (q: number) => m.l + (Math.min(q, xMax) / xMax) * pw;

  const pMax = tiers[0].price;
  const pMin = tiers[tiers.length - 1].price;
  const spread = pMax - pMin;
  const base = spread > 0 ? pMin - spread * 1.1 : pMax * 0.4;
  const y = (p: number) => m.t + (1 - (p - base) / (pMax - base)) * ph;
  const yBase = m.t + ph;

  const qx = x(best.Q);
  const cur = CURRENCY_LABEL[params.currency];
  const unit = params.unitLabel;
  const dec = params.decimals;
  const labelAnchor = qx > W - 90 ? 'end' : qx < 90 ? 'start' : 'middle';

  return (
    <figure className="staircase">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Fiyat kademeleri; önerilen miktar ${fmt(best.Q, 0, dec)} ${unit}, ${result.bestTier.j}. kademe aralığına düşer; vurgulu alan siparişin her kademe aralığından alınan kısmıdır`}
      >
        {tiers.map((t) => {
          const x0 = x(t.lower);
          const x1 = t.upper === null ? m.l + pw : x(t.upper);
          const top = y(t.price);
          // Artımlı indirimde Q*'a kadar olan bütün aralıklar kullanılır; her birinin Q*'a kadar olan kısmı vurgulanır.
          const used = best.Q > t.lower;
          const w = Math.max(0, x1 - x0 - 2);
          const wUsed = used ? Math.max(0, Math.min(x1, qx) - x0 - (t.upper !== null && best.Q >= t.upper ? 2 : 0)) : 0;
          return (
            <g key={t.j}>
              <rect x={x0} y={top} width={w} height={yBase - top} className="step" />
              {wUsed > 0 && <rect x={x0} y={top} width={wUsed} height={yBase - top} className="step step-on" />}
              {w > 46 && (
                <text x={x0 + w / 2} y={top - 8} textAnchor="middle" className={used ? 'step-price on' : 'step-price'}>
                  {fmt(t.price, 2, 4)}
                </text>
              )}
              {t.upper !== null && (
                <text x={x1 - 1} y={yBase + 18} textAnchor="middle" className="step-axis">
                  {fmt(t.upper, 0, dec)}
                </text>
              )}
            </g>
          );
        })}
        <line x1={m.l} x2={m.l + pw} y1={yBase} y2={yBase} className="step-base" />
        <text x={m.l} y={yBase + 18} textAnchor="start" className="step-axis">
          0
        </text>
        <line x1={qx} x2={qx} y1={14} y2={yBase} className="q-marker" />
        <circle cx={qx} cy={yBase} r={4} className="q-dot" />
        <text x={labelAnchor === 'end' ? qx - 6 : labelAnchor === 'start' ? qx + 6 : qx} y={12} textAnchor={labelAnchor} className="q-label">
          Q* = {fmt(best.Q, 0, dec)}
        </text>
      </svg>
      <figcaption>
        Basamak yüksekliği birim fiyatı ({cur}/{unit}), genişliği kademenin miktar aralığını gösterir. Vurgulu alan, önerilen siparişin her kademe aralığından alınan
        kısmıdır.
      </figcaption>
    </figure>
  );
}
