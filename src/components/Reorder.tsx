import type { ReactElement } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { fmt } from '../engine/format';
import { reorderPoint, stockSeries, type ReorderInfo } from '../engine/reorder';
import type { Params } from '../engine/types';
import { useTheme } from '../state/theme';
import { fmtQ, isEnb, tx, txNum, txQ, txUnit, unitL } from './common';
import { Tex } from './Tex';

const PALETTE = {
  light: { INK: '#1D2430', ACCENT: '#A87807', GRID: '#E6E9EE', MUTED: '#6B7482', BG: '#FFFFFF', RED: '#B4432F' },
  dark: { INK: '#E7EAEE', ACCENT: '#D9A21B', GRID: '#262D37', MUTED: '#8B94A2', BG: '#14181F', RED: '#E07A64' },
};

const fmtDays = (n: number) => fmt(n, 0, 1);

/** R ve stok seviyesi için TeX satırları (Hesap adımları ve rapor) */
export function reorderTex(params: Params, Q: number, rp: ReorderInfo): string[] {
  const unit = unitL(params);
  const G = txNum(rp.yearDays);
  const lines = [
    `d = \\dfrac{D}{G} = \\dfrac{${txNum(params.D)}}{${G}} = ${tx(rp.daily, 2, 4)}${txUnit(`${unit}/gün`)}`,
    `T = \\dfrac{G\\,Q^*}{D} = \\dfrac{${G} \\times ${txQ(params, Q)}}{${txNum(params.D)}} = ${tx(rp.cycleDays, 0, 1)}${txUnit('gün')}`,
    `R = d\\,L = \\dfrac{D\\,L}{G} = \\dfrac{${txNum(params.D)} \\times ${txNum(rp.leadDays)}}{${G}} = ${tx(rp.leadDemand, 0, 4)}${rp.rounded ? ` \\;\\Rightarrow\\; R = \\lceil ${tx(rp.leadDemand, 0, 4)} \\rceil = ${txQ(params, rp.R)}` : ''}${txUnit(unit)}`,
  ];
  if (rp.inTransit > 0) {
    lines.push(
      `m = \\left\\lfloor \\dfrac{R}{Q^*} \\right\\rfloor = \\left\\lfloor \\dfrac{${tx(rp.R, 0, params.decimals)}}{${txQ(params, Q)}} \\right\\rfloor = ${rp.inTransit}, \\qquad R - m\\,Q^* = ${tx(rp.R, 0, params.decimals)} - ${rp.inTransit} \\times ${txQ(params, Q)} = ${tx(rp.onHand, 0, params.decimals)}${txUnit(unit)}`,
    );
  }
  return lines;
}

/** Yeniden sipariş noktasının sade anlatımı */
export function reorderSentence(params: Params, rp: ReorderInfo): string {
  const unit = unitL(params);
  if (rp.inTransit === 0) {
    return `Eldeki stok ${fmtQ(params, rp.R)} ${unit} düzeyine indiğinde yeni sipariş verilir; parti ${fmtDays(rp.leadDays)} gün sonra stok bittiği anda gelir.`;
  }
  return `Teslim süresi (${fmtDays(rp.leadDays)} gün) siparişler arası süreden (${fmtDays(rp.cycleDays)} gün) uzun olduğundan sipariş verildiği anda yolda ${rp.inTransit} sipariş bulunur. Stok pozisyonu (eldeki + yoldaki) ${fmtQ(params, rp.R)} ${unit} düzeyine, yani eldeki stok ${fmtQ(params, rp.onHand)} ${unit} düzeyine indiğinde yeni sipariş verilir.`;
}

/** Sonuçlar ekranı ve rapor: T, L, R özet bilgileri */
export function ReorderFacts({ params, Q }: { params: Params; Q: number }) {
  const unit = unitL(params);
  const rp = reorderPoint(params, Q);
  const T = (params.yearDays * Q) / params.D;
  return (
    <dl className="facts reorder-facts">
      <div>
        <dt>
          Siparişler arası süre <Tex math="T = G\,Q^*/D" />
        </dt>
        <dd>{fmtDays(T)} gün</dd>
      </div>
      <div>
        <dt>
          Yıllık çalışma günü <Tex math="G" />
        </dt>
        <dd>{fmt(params.yearDays, 0, 2)} gün/yıl</dd>
      </div>
      {rp ? (
        <>
          <div>
            <dt>
              Teslim süresi <Tex math="L" />
            </dt>
            <dd>{fmtDays(rp.leadDays)} gün</dd>
          </div>
          <div>
            <dt>
              Yeniden sipariş noktası <Tex math="R = D\,L/G" />
            </dt>
            <dd>
              {fmtQ(params, rp.R)} {unit}
              {rp.inTransit > 0 ? ' (stok pozisyonu)' : ''}
            </dd>
          </div>
          {rp.inTransit > 0 && (
            <>
              <div>
                <dt>
                  Sipariş anında yoldaki sipariş <Tex math="m" />
                </dt>
                <dd>{rp.inTransit}</dd>
              </div>
              <div>
                <dt>
                  Sipariş anında eldeki stok <Tex math="R - m\,Q^*" />
                </dt>
                <dd>
                  {fmtQ(params, rp.onHand)} {unit}
                </dd>
              </div>
            </>
          )}
        </>
      ) : (
        <div>
          <dt>
            Yeniden sipariş noktası <Tex math="R" />
          </dt>
          <dd className="muted">Teslim süresi girilmedi</dd>
        </div>
      )}
    </dl>
  );
}

/** Stok seviyesi (testere dişi) grafiği: Q*, stok maliyetinin hesaplandığı düzey ve sipariş anları */
export function StockChart({ params, Q, height = 260, printWidth }: { params: Params; Q: number; height?: number; printWidth?: number }) {
  const theme = useTheme();
  const { INK, ACCENT, GRID, MUTED, BG, RED } = PALETTE[printWidth ? 'light' : theme];
  const s = stockSeries(params, Q);
  const rp = reorderPoint(params, Q);
  const unit = unitL(params);
  const level = isEnb(params) ? Q : Q / 2;
  const frame = (chart: ReactElement) =>
    printWidth ? (
      chart
    ) : (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer initialDimension={{ width: 560, height }}>{chart}</ResponsiveContainer>
      </div>
    );
  const size = printWidth ? { width: printWidth, height } : {};
  const step = s.horizon > 200 ? 30 : s.horizon > 60 ? 10 : s.horizon > 20 ? 5 : 1;
  const ticks: number[] = [];
  for (let v = 0; v <= s.horizon + 1e-9; v += step) ticks.push(v);
  const yMax = Q * 1.12;
  // Okunaklı dikey eksen aralığı: 1, 2, 2,5, 5 × 10ⁿ
  const rough = yMax / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const yStep = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= rough) ?? rough;
  const yTicks: number[] = [];
  for (let v = 0; v <= yMax + 1e-9; v += yStep) yTicks.push(v);

  return (
    <figure className="chart-card">
      <figcaption>
        <strong>Stok seviyesi</strong>
        <span className="muted">
          {s.fullYear
            ? `Bir yıl (G = ${fmt(params.yearDays, 0, 2)} gün), ${s.cycles} sipariş dönemi`
            : `Yılda ${fmt(params.D / Q, 2, 2)} sipariş olduğundan ilk ${s.cycles} sipariş dönemi gösterilir`}
          ; {isEnb(params) ? 'stok bulundurma maliyeti en büyük stok (I_enb = Q*)' : 'stok bulundurma maliyeti ortalama stok (Ī = Q*/2)'} üzerinden hesaplanır
          {rp ? '; noktalar sipariş verme anlarıdır' : ''}
        </span>
      </figcaption>
      {frame(
        <LineChart {...size} data={s.points} margin={{ top: 22, right: 24, bottom: 26, left: 18 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, s.horizon]}
            ticks={ticks}
            tickFormatter={(v: number) => fmt(v, 0, 0)}
            tick={{ fill: MUTED, fontSize: 11 }}
            stroke={GRID}
            label={{ value: 'Zaman, gün', position: 'insideBottom', offset: -14, fill: MUTED, fontSize: 12 }}
          />
          <YAxis
            type="number"
            domain={[0, yMax]}
            ticks={yTicks}
            tickFormatter={(v: number) => fmt(v, 0, params.decimals ? 1 : 0)}
            tick={{ fill: MUTED, fontSize: 11 }}
            stroke={GRID}
            width={70}
            label={{ value: `Stok, ${unit}`, angle: -90, position: 'insideLeft', offset: -4, fill: MUTED, fontSize: 12, style: { textAnchor: 'middle' } }}
          />
          <ReferenceLine
            y={level}
            stroke={ACCENT}
            strokeDasharray="6 4"
            strokeWidth={1.5}
            label={{ value: isEnb(params) ? `I_enb = ${fmtQ(params, level)}` : `Ī = ${fmt(level, 0, Math.max(params.decimals, 1))}`, position: 'insideTopRight', fill: ACCENT, fontSize: 11, fontWeight: 600 }}
          />
          {rp && rp.onHand > 0 && (
            <ReferenceLine
              y={rp.onHand}
              stroke={RED}
              strokeDasharray="3 3"
              strokeWidth={1.2}
              label={{ value: rp.inTransit > 0 ? `R − m·Q* = ${fmtQ(params, rp.onHand)}` : `R = ${fmtQ(params, rp.R)}`, position: 'insideBottomLeft', fill: RED, fontSize: 11 }}
            />
          )}
          <Line type="linear" dataKey="stock" stroke={INK} strokeWidth={1.8} dot={false} activeDot={false} isAnimationActive={false} />
          {s.orders.map((o, k) => (
            <ReferenceDot key={k} x={o.t} y={o.stock} r={3.5} fill={RED} stroke={BG} strokeWidth={1.5} />
          ))}
        </LineChart>,
      )}
    </figure>
  );
}

/** Sonuçlar ekranındaki panel: özet bilgiler, açıklama ve grafik */
export function ReorderPanel({ params, Q, printWidth }: { params: Params; Q: number; printWidth?: number }) {
  const rp = reorderPoint(params, Q);
  return (
    <div className={printWidth ? 'reorder reorder-print' : 'reorder'}>
      <div className="reorder-side">
        <ReorderFacts params={params} Q={Q} />
        <p className="reorder-note">
          {rp ? reorderSentence(params, rp) : 'Teslim süresini (L) Analiz oluştur ekranında girerseniz yeniden sipariş noktası hesaplanır ve sipariş anları grafikte gösterilir.'}
        </p>
      </div>
      <StockChart params={params} Q={Q} printWidth={printWidth} height={printWidth ? 220 : 280} />
    </div>
  );
}
