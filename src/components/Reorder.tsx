import type { ReactElement } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { fmt } from '../engine/format';
import { reorderPoint, stockSeries, type ReorderInfo } from '../engine/reorder';
import type { Params } from '../engine/types';
import { t } from '../i18n';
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
    `d = \\dfrac{D}{G} = \\dfrac{${txNum(params.D)}}{${G}} = ${tx(rp.daily, 2, 4)}${txUnit(t('reorderView.texUnitPerDay', { unit }))}`,
    `T = \\dfrac{G\\,Q^*}{D} = \\dfrac{${G} \\times ${txQ(params, Q)}}{${txNum(params.D)}} = ${tx(rp.cycleDays, 0, 1)}${txUnit(t('reorderView.texDays'))}`,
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
    return t('reorderView.sentenceSimple', { qty: fmtQ(params, rp.R), unit, lead: fmtDays(rp.leadDays) });
  }
  return t('reorderView.sentenceInTransit', {
    lead: fmtDays(rp.leadDays),
    cycle: fmtDays(rp.cycleDays),
    n: rp.inTransit,
    qty: fmtQ(params, rp.R),
    unit,
    onHand: fmtQ(params, rp.onHand),
  });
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
          {t('reorderView.cycleTime')} <Tex math="T = G\,Q^*/D" />
        </dt>
        <dd>{t('reorderView.days', { n: fmtDays(T) })}</dd>
      </div>
      <div>
        <dt>
          {t('reorderView.yearDays')} <Tex math="G" />
        </dt>
        <dd>{t('reorderView.daysPerYear', { n: fmt(params.yearDays, 0, 2) })}</dd>
      </div>
      {rp ? (
        <>
          <div>
            <dt>
              {t('reorderView.leadTime')} <Tex math="L" />
            </dt>
            <dd>{t('reorderView.days', { n: fmtDays(rp.leadDays) })}</dd>
          </div>
          <div>
            <dt>
              {t('reorderView.reorderPoint')} <Tex math="R = D\,L/G" />
            </dt>
            <dd>
              {rp.inTransit > 0 ? (
                t('reorderView.stockPosition', { qty: fmtQ(params, rp.R), unit })
              ) : (
                <>
                  {fmtQ(params, rp.R)} {unit}
                </>
              )}
            </dd>
          </div>
          {rp.inTransit > 0 && (
            <>
              <div>
                <dt>
                  {t('reorderView.inTransit')} <Tex math="m" />
                </dt>
                <dd>{rp.inTransit}</dd>
              </div>
              <div>
                <dt>
                  {t('reorderView.onHandAtOrder')} <Tex math="R - m\,Q^*" />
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
            {t('reorderView.reorderPoint')} <Tex math="R" />
          </dt>
          <dd className="muted">{t('reorderView.noLeadTime')}</dd>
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
        <strong>{t('reorderView.chartTitle')}</strong>
        <span className="muted">
          {[
            s.fullYear
              ? t('reorderView.captionFullYear', { days: fmt(params.yearDays, 0, 2), cycles: s.cycles })
              : t('reorderView.captionPartial', { orders: fmt(params.D / Q, 2, 2), cycles: s.cycles }),
            isEnb(params) ? t('reorderView.captionBasisEnb') : t('reorderView.captionBasisAvg'),
            ...(rp ? [t('reorderView.captionDots')] : []),
          ].join(t('reorderView.captionSep'))}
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
            label={{ value: t('reorderView.axisTime'), position: 'insideBottom', offset: -14, fill: MUTED, fontSize: 12 }}
          />
          <YAxis
            type="number"
            domain={[0, yMax]}
            ticks={yTicks}
            tickFormatter={(v: number) => fmt(v, 0, params.decimals ? 1 : 0)}
            tick={{ fill: MUTED, fontSize: 11 }}
            stroke={GRID}
            width={70}
            label={{ value: t('reorderView.axisStock', { unit }), angle: -90, position: 'insideLeft', offset: -4, fill: MUTED, fontSize: 12, style: { textAnchor: 'middle' } }}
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
          {rp ? reorderSentence(params, rp) : t('reorderView.noLeadTimeNote')}
        </p>
      </div>
      <StockChart params={params} Q={Q} printWidth={printWidth} height={printWidth ? 220 : 280} />
    </div>
  );
}
