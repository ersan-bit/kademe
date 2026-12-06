import type { ReactElement } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartData } from '../engine/engine';
import { fmt, sub } from '../engine/format';
import type { OptimizationResult } from '../engine/types';
import { CURRENCY_LABEL } from '../engine/types';
import { Tex } from './Tex';
import { useTheme } from '../state/theme';

const PALETTE = {
  light: { INK: '#1D2430', ACCENT: '#A87807', GRID: '#E6E9EE', MUTED: '#6B7482', BG: '#FFFFFF' },
  dark: { INK: '#E7EAEE', ACCENT: '#D9A21B', GRID: '#262D37', MUTED: '#8B94A2', BG: '#14181F' },
};

/** Okunaklı eksen adımı: 1, 2, 2,5 veya 5 × 10ⁿ */
function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const f = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return f * mag;
}

/** min–max aralığını kapsayan yuvarlak alan ve tik değerleri */
function niceAxis(min: number, max: number, count = 5, padRatio = 0.04): { domain: [number, number]; ticks: number[] } {
  const span = max - min || Math.abs(max) || 1;
  const step = niceStep(span * (1 + 2 * padRatio), count);
  const lo = Math.floor((min - span * padRatio) / step) * step;
  const hi = Math.ceil((max + span * padRatio) / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return { domain: [lo, hi], ticks };
}

/** X ekseni tikleri: verilen alan içinde yuvarlak değerler */
function innerTicks(min: number, max: number, count = 6): number[] {
  const step = niceStep(max - min, count);
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(Number(v.toPrecision(12)));
  return ticks;
}

const axisCompact = (v: number) => (Math.abs(v) >= 1e7 ? `${fmt(v / 1e6, 0, 2)} Mn` : fmt(v, 0, 2));

interface TipProps {
  active?: boolean;
  payload?: { payload: { Q: number; K: number | null; V: number } }[];
  kind: 'K' | 'V';
  unit: string;
  cur: string;
  dec: number;
}
function ChartTip({ active, payload, kind, unit, cur, dec }: TipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const val = kind === 'K' ? p.K : p.V;
  if (val === null) return null;
  return (
    <div className="chart-tip">
      <div>
        Q = <strong>{fmt(p.Q, 0, dec)}</strong> {unit}
      </div>
      <div>
        {kind}(Q) = <strong>{fmt(val, 2, 2)}</strong> {cur}
        {kind === 'K' ? '/yıl' : '/parti'}
      </div>
    </div>
  );
}

export function CostCharts({ result, height = 300, printWidth }: { result: OptimizationResult; height?: number; printWidth?: number }) {
  const theme = useTheme();
  const { INK, ACCENT, GRID, MUTED, BG } = PALETTE[printWidth ? 'light' : theme];
  // Raporda grafik sabit genişlikte çizilir; yazdırma anında boyut ölçümü beklenmez.
  const frame = (chart: ReactElement) =>
    printWidth ? (
      chart
    ) : (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer initialDimension={{ width: 560, height }}>{chart}</ResponsiveContainer>
      </div>
    );
  const size = printWidth ? { width: printWidth, height } : {};
  const data = chartData(result);
  const { params } = result;
  const unit = params.unitLabel;
  const cur = CURRENCY_LABEL[params.currency];
  const dec = params.decimals;

  const kPoints = data.points.filter((p) => p.K !== null && p.Q > 0);
  const kVals = kPoints.map((p) => p.K as number);
  const kAxis = niceAxis(Math.min(...kVals), Math.max(...kVals));
  const vAxis = niceAxis(0, Math.max(...data.points.map((p) => p.V)), 5, 0.02);
  const kXTicks = innerTicks(data.qMin, data.qMax);
  const vXTicks = innerTicks(0, data.qMax);

  const xTicksFmt = (v: number) => axisCompact(v);
  const breakLines = (kind: 'K' | 'V') =>
    data.breakpoints.map((b) => (
      <ReferenceLine
        key={`${kind}-n${b.j}`}
        x={b.Q}
        stroke={MUTED}
        strokeDasharray="4 4"
        strokeWidth={1}
        label={{ value: `N${sub(b.j)}`, position: 'insideTopRight', fill: MUTED, fontSize: 11 }}
      />
    ));
  const breakDots = (kind: 'K' | 'V') =>
    data.breakpoints.map((b) => (
      <ReferenceDot key={`${kind}-d${b.j}`} x={b.Q} y={kind === 'K' ? b.K : b.V} r={4} fill={BG} stroke={INK} strokeWidth={2} />
    ));

  return (
    <div className={printWidth ? 'charts print-charts' : 'charts'}>
      <figure className="chart-card">
        <figcaption>
          <strong>
            Yıllık toplam maliyet <Tex math="K(Q)" />
          </strong>
          <span className="muted">
            Pozitif sipariş miktarları için, {cur}/yıl; stok bulundurma maliyeti {params.stockBasis === 'enb' ? 'en büyük stok (I_enb = Q)' : 'ortalama stok (Ī = Q/2)'} üzerinden
          </span>
        </figcaption>
        {frame(
            <LineChart {...size} data={kPoints} margin={{ top: 22, right: 18, bottom: 26, left: 18 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="Q"
                type="number"
                domain={[data.qMin, data.qMax]}
                ticks={kXTicks}
                tickFormatter={xTicksFmt}
                tick={{ fill: MUTED, fontSize: 11 }}
                stroke={GRID}
                label={{ value: `Q, ${unit}`, position: 'insideBottom', offset: -14, fill: MUTED, fontSize: 12 }}
              />
              <YAxis
                type="number"
                domain={kAxis.domain}
                ticks={kAxis.ticks}
                tickFormatter={axisCompact}
                tick={{ fill: MUTED, fontSize: 11 }}
                stroke={GRID}
                width={78}
                label={{ value: `K(Q), ${cur}/yıl`, angle: -90, position: 'insideLeft', offset: -6, fill: MUTED, fontSize: 12, style: { textAnchor: 'middle' } }}
              />
              <Tooltip content={<ChartTip kind="K" unit={unit} cur={cur} dec={dec} />} cursor={{ stroke: MUTED, strokeWidth: 1 }} />
              {breakLines('K')}
              <ReferenceLine x={data.best.Q} stroke={ACCENT} strokeWidth={1.5} label={{ value: `Q* = ${fmt(data.best.Q, 0, dec)}`, position: 'top', fill: ACCENT, fontSize: 12, fontWeight: 600 }} />
              <Line type="linear" dataKey="K" stroke={INK} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: BG, strokeWidth: 2, fill: INK }} isAnimationActive={false} />
              {breakDots('K')}
              <ReferenceDot x={data.best.Q} y={data.best.K} r={6} fill={ACCENT} stroke={BG} strokeWidth={2} />
            </LineChart>,
        )}
      </figure>

      <figure className="chart-card">
        <figcaption>
          <strong>
            Siparişin toplam tutarı <Tex math="V(Q)" />
          </strong>
          <span className="muted">{cur}/sipariş; her kırılma noktasında eğim bir sonraki kademenin fiyatına iner</span>
        </figcaption>
        {frame(
            <LineChart {...size} data={data.points} margin={{ top: 22, right: 18, bottom: 26, left: 18 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="Q"
                type="number"
                domain={[0, data.qMax]}
                ticks={vXTicks}
                tickFormatter={xTicksFmt}
                tick={{ fill: MUTED, fontSize: 11 }}
                stroke={GRID}
                label={{ value: `Q, ${unit}`, position: 'insideBottom', offset: -14, fill: MUTED, fontSize: 12 }}
              />
              <YAxis
                type="number"
                domain={[0, vAxis.domain[1]]}
                ticks={vAxis.ticks.filter((t) => t >= 0)}
                tickFormatter={axisCompact}
                tick={{ fill: MUTED, fontSize: 11 }}
                stroke={GRID}
                width={78}
                label={{ value: `V(Q), ${cur}`, angle: -90, position: 'insideLeft', offset: -6, fill: MUTED, fontSize: 12, style: { textAnchor: 'middle' } }}
              />
              <Tooltip content={<ChartTip kind="V" unit={unit} cur={cur} dec={dec} />} cursor={{ stroke: MUTED, strokeWidth: 1 }} />
              {breakLines('V')}
              <ReferenceLine x={data.best.Q} stroke={ACCENT} strokeWidth={1.5} label={{ value: `Q* = ${fmt(data.best.Q, 0, dec)}`, position: 'top', fill: ACCENT, fontSize: 12, fontWeight: 600 }} />
              <Line type="linear" dataKey="V" stroke={INK} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: BG, strokeWidth: 2, fill: INK }} isAnimationActive={false} />
              {breakDots('V')}
              <ReferenceDot x={data.best.Q} y={data.best.V} r={6} fill={ACCENT} stroke={BG} strokeWidth={2} />
            </LineChart>,
        )}
      </figure>
    </div>
  );
}

