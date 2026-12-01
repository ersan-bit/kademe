import { Fragment, useState } from 'react';
import { Card, COST_ITEMS, costSubst, cur as curOf, fmtQ, Formula, Qo, rangeText, unitL, vExpr, vSubst } from '../components/common';
import { fmt, fmtMoney, fmtNum, fmtPrice, sub } from '../engine/format';
import type { Candidate, CandidateSource, Params, TierAnalysis } from '../engine/types';
import { type Analysis, useStore } from '../state/store';
import { conclusionText, EmptyState, StaleBanner } from './ResultsScreen';

export const SOURCE_LABEL: Record<CandidateSource, string> = {
  asagi: 'Q° aşağı yuvarlandı',
  yukari: 'Q° yukarı yuvarlandı',
  'alt-sinir': 'alt sınıra çekildi',
  'ust-sinir': 'üst sınıra çekildi',
  kirilma: 'kırılma noktası',
};

export function StepsScreen() {
  const { analysis } = useStore();
  if (!analysis) return <EmptyState />;
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);

  return (
    <div className="stack">
      <StaleBanner />
      <Card title="1. Girdilerin hesaba hazırlanması">
        <div className="steps-grid">
          <Formula>
            i = %{fmtNum(params.iPercent)} = {fmtNum(params.iPercent)} / 100 = <b>{fmtNum(params.i, 6)}</b> /yıl
          </Formula>
          <Formula>
            {params.hPeriod === 'aylik' ? (
              <>
                h = {fmtNum(params.hEntered, 6)} {cur}/{unit}/ay × 12 = <b>{fmtNum(params.h, 6)}</b> {cur}/{unit}/yıl
              </>
            ) : (
              <>
                h = <b>{fmtNum(params.h, 6)}</b> {cur}/{unit}/yıl (yıllık girildi)
              </>
            )}
          </Formula>
          <Formula>
            A = A₁ + A₂ = {fmtNum(params.A1)} + {fmtNum(params.A2)} = <b>{fmtNum(params.A)}</b> {cur}/parti
          </Formula>
          <Formula>
            Sipariş adımı = <b>{fmt(params.step, 0, 2)}</b> {unit}; N₀ = 0; son kademe üst sınırı ∞
          </Formula>
        </div>
      </Card>

      <Card title="2. Kademe maliyet fonksiyonu ve Qⱼ° türetimi">
        <div className="derivation">
          <Formula>V(Q) = V(N{sub('j-1')}) + c{sub('j')} × (Q − N{sub('j-1')}), &nbsp; V(0) = 0</Formula>
          <Formula>
            K(Q) = A₁D/Q + A₂D/Q + D·V(Q)/Q + i·V(Q)/2 + h·Q/2
          </Formula>
          <p className="muted">
            Kademe j aralığında V(Q) = c{sub('j')}Q + F{sub('j')} yazılır; burada F{sub('j')} = V(N{sub('j-1')}) − c{sub('j')}N{sub('j-1')}. Yerine konunca:
          </p>
          <Formula>
            K{sub('j')}(Q) = D(A + F{sub('j')})/Q + Dc{sub('j')} + iF{sub('j')}/2 + (ic{sub('j')} + h)Q/2
          </Formula>
          <Formula>
            dK{sub('j')}/dQ = −D(A + F{sub('j')})/Q² + (ic{sub('j')} + h)/2 = 0 &nbsp;⇒&nbsp; Q{sub('j')}° = √[2D(A + F{sub('j')}) / (ic{sub('j')} + h)]
          </Formula>
          <p className="muted">
            İkinci türev 2D(A + F{sub('j')})/Q³ &gt; 0 olduğundan Q{sub('j')}° kademe fonksiyonunun minimumudur. Q{sub('j')}° kendi aralığında değilse, kademe aralığındaki en iyi
            nokta sınırdadır.
          </p>
        </div>
      </Card>

      <Card
        title="3. Aday tablosu"
        subtitle="Her kademede Qⱼ° iki yönde sipariş adımına yuvarlanır, geçerli aralığa [Nⱼ₋₁ + adım, Nⱼ] sınırlanır ve sonlu kırılma noktaları da maliyetlendirilir. Ayrıntı için bir satıra tıklayın."
      >
        <CandidateTable analysis={analysis} interactive />
      </Card>

      <Card title="4. Sonuç" className="conclusion-card">
        <p className="conclusion">{conclusionText(analysis)}</p>
      </Card>
    </div>
  );
}

export function CandidateTable({ analysis, interactive = false }: { analysis: Analysis; interactive?: boolean }) {
  const { params, result } = analysis;
  const [open, setOpen] = useState<number | null>(null);
  const cur = curOf(params);
  const unit = unitL(params);
  const cols = 10;

  return (
    <div className="table-wrap">
      <table className="table cand-table">
        <thead>
          <tr>
            <th className="c">Kademe j</th>
            <th>Parti büyüklüğü aralığı</th>
            <th className="r">
              c{sub('j')} ({cur}/{unit})
            </th>
            <th className="r">
              V(N{sub('j-1')}) ({cur})
            </th>
            <th>V(Q) ifadesi</th>
            <th className="r">
              Teorik Q{sub('j')}°
            </th>
            <th>Aralık uygunluğu</th>
            <th className="r">Geçerli aday Q</th>
            <th className="r">K(Q) ({cur}/yıl)</th>
            {interactive && <th className="c no-print"><span className="sr-only">Ayrıntı</span></th>}
          </tr>
        </thead>
        <tbody>
          {result.tiers.map((ta) =>
            ta.candidates.map((c, k) => {
              const first = k === 0;
              const isOpen = interactive && open === c.Q;
              return (
                <Fragment key={c.Q}>
                  <tr
                    className={`${first ? 'group-start' : 'group-cont'} ${c.isBest ? 'best-row' : ''} ${interactive ? 'clickable' : ''} ${isOpen ? 'open' : ''}`}
                    onClick={interactive ? () => setOpen(isOpen ? null : c.Q) : undefined}
                    tabIndex={interactive ? 0 : undefined}
                    aria-expanded={interactive ? isOpen : undefined}
                    onKeyDown={
                      interactive
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setOpen(isOpen ? null : c.Q);
                            }
                          }
                        : undefined
                    }
                  >
                    <td className="c">{first ? <span className="tier-badge">{ta.tier.j}</span> : <span className="rep">{ta.tier.j}</span>}</td>
                    <td className="num nowrap">{rangeText(params, ta.tier)}</td>
                    <td className="r num">{fmtPrice(ta.tier.price)}</td>
                    <td className="r num">{fmtMoney(ta.tier.Vlower)}</td>
                    <td className="num nowrap">{vExpr(params, ta.tier)}</td>
                    <td className="r num">{fmt(ta.Q0, 2, 2)}</td>
                    <td>
                      <span className={`pill ${ta.inRange ? 'pill-ok' : 'pill-out'}`}>{ta.inRange ? 'Aralıkta' : 'Aralık dışında'}</span>
                    </td>
                    <td className="r num">
                      <strong>{fmtQ(params, c.Q)}</strong>
                      <div className="src">{c.sources.map((s) => SOURCE_LABEL[s]).join(', ')}</div>
                    </td>
                    <td className="r num">
                      {fmtMoney(c.cost.total)}
                      {c.isBest && <div className="best-tag">Q* — en düşük</div>}
                    </td>
                    {interactive && (
                      <td className="c no-print">
                        <span className={`chev ${isOpen ? 'up' : ''}`} aria-hidden="true">
                          ▾
                        </span>
                      </td>
                    )}
                  </tr>
                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={cols}>
                        <CandidateDetail params={params} ta={ta} c={c} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}

function CandidateDetail({ params, ta, c }: { params: Params; ta: TierAnalysis; c: Candidate }) {
  const t = ta.tier;
  const cur = curOf(params);
  const unit = unitL(params);
  const j = t.j;
  const lowerOk = c.Q > t.lower;
  const upperOk = t.upper === null || c.Q <= t.upper;
  return (
    <div className="detail">
      <div className="detail-col">
        <h4>Teorik Q° hesabı</h4>
        <Formula>
          F{sub(j)} = V(N{sub(j - 1)}) − c{sub(j)}N{sub(j - 1)} = {fmtMoney(t.Vlower)} − {fmtPrice(t.price)} × {fmtQ(params, t.lower)} = <b>{fmt(t.F, 2, 4)}</b>
        </Formula>
        <Formula>
          {Qo(j)} = √[2D(A + F{sub(j)}) / (ic{sub(j)} + h)]
          <br />= √[2 × {fmtNum(params.D)} × ({fmtNum(params.A)} + {fmt(t.F, 0, 4)}) / ({fmtNum(params.i, 6)} × {fmtPrice(t.price)} + {fmtNum(params.h, 6)})]
          <br />= √[{fmt(ta.numer, 0, 2)} / {fmt(ta.denom, 0, 6)}] = <b>{fmt(ta.Q0, 2, 2)}</b> {unit}
        </Formula>
        <h4>Yuvarlama ve sınır kontrolü</h4>
        <Formula>
          Aşağı: {fmtQ(params, ta.floorQ)} · Yukarı: {fmtQ(params, ta.ceilQ)} · Geçerli aralık: [{fmtQ(params, ta.validLow)}, {ta.validHigh === null ? '∞' : fmtQ(params, ta.validHigh)}]
        </Formula>
        <Formula>
          N{sub(j - 1)} &lt; Q ≤ N{sub(j)}: {fmtQ(params, t.lower)} &lt; {fmtQ(params, c.Q)} ≤ {t.upper === null ? '∞' : fmtQ(params, t.upper)} →{' '}
          <b className={lowerOk && upperOk ? 'ok-text' : 'warn-text'}>{lowerOk && upperOk ? 'geçerli' : 'geçersiz'}</b>
        </Formula>
        <p className="muted small">
          Q{sub(j)}° {ta.inRange ? 'kendi aralığında olduğundan iki yöndeki yuvarlama adayları geçerlidir.' : 'aralık dışında olduğundan adaylar kademenin en yakın geçerli sınırına çekilmiştir.'}{' '}
          Bu aday: {c.sources.map((s) => SOURCE_LABEL[s]).join(', ')}.
        </p>
      </div>
      <div className="detail-col">
        <h4>Q = {fmtQ(params, c.Q)} için maliyet kalemleri</h4>
        <Formula>
          V(Q) = {vSubst(params, t, c.Q)} = <b>{fmtMoney(c.cost.V)}</b> {cur}
        </Formula>
        <table className="table mini">
          <tbody>
            {COST_ITEMS.map((it) => (
              <tr key={it.key}>
                <td>
                  {it.label} <span className="muted">({it.formula})</span>
                </td>
                <td className="num muted nowrap">{costSubst(params, c.cost, it.key)}</td>
                <td className="r num">{fmtMoney(c.cost[it.key] as number)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>K(Q) toplam ({cur}/yıl)</td>
              <td className="r num strong">{fmtMoney(c.cost.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
