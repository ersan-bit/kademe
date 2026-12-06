import { Fragment, useState } from 'react';
import {
  Section,
  basisText,
  costItems,
  cur as curOf,
  fmtQ,
  texCostSubst,
  texRange,
  texStockLevel,
  texV,
  texVAt,
  tx,
  txMoney,
  txNum,
  txQ,
  txUnit,
  unitL,
} from '../components/common';
import { ModelDerivation, texTierQ0 } from '../components/ModelFormulas';
import { Decision, NOT_VALID } from '../components/Decision';
import { reorderSentence, reorderTex } from '../components/Reorder';
import { cycleDays, reorderPoint } from '../engine/reorder';
import { Tex } from '../components/Tex';
import { fmt, fmtMoney, fmtPrice } from '../engine/format';
import type { Candidate, CandidateSource, Params, TierAnalysis } from '../engine/types';
import { type Analysis, useStore } from '../state/store';
import { EmptyState, StaleBanner } from './ResultsScreen';

export const SOURCE_LABEL: Record<CandidateSource, string> = {
  asagi: 'aşağı yuvarlandı',
  yukari: 'yukarı yuvarlandı',
  teorik: 'teorik miktarın kendisi',
};

/** Aday tablosunun açıklaması (ekran ve PDF raporu) */
export const CANDIDATE_RULE =
  'Her kademenin teorik miktarı Qⱼ⁰ kendi aralığına düşüyorsa geçerli çözümdür; sayılabilir birimlerde aşağı ve yukarı tam sayıya yuvarlanır, ondalıklı birimlerde olduğu gibi kullanılır. Aralığına düşmeyen kademeler elenir; indirim sınırları ayrıca aday yapılmaz. Geçerli adaylar aynı K(Q) ile karşılaştırılır.';

/** Yeniden sipariş noktasının adım adım hesabı */
function ReorderSteps({ params, Q }: { params: Params; Q: number }) {
  const rp = reorderPoint(params, Q);
  if (!rp) {
    const T = cycleDays(params, Q);
    return (
      <div className="formula-list">
        <Tex
          block
          math={`T = \\dfrac{G\\,Q^*}{D} = \\dfrac{${txNum(params.yearDays)} \\times ${txQ(params, Q)}}{${txNum(params.D)}} = ${tx(T, 0, 1)}${txUnit('gün')}`}
        />
        <p className="muted">Teslim süresi (L) girilmediği için yeniden sipariş noktası hesaplanmadı. Analiz oluştur ekranında girebilirsiniz.</p>
      </div>
    );
  }
  return (
    <div className="formula-list">
      {reorderTex(params, Q, rp).map((m) => (
        <Tex key={m} block math={m} />
      ))}
      {rp.rounded && <p className="muted">Sayılabilir birimde R yukarı yuvarlanır: stoksuz kalmaya izin verilmediğinden sipariş, teslim süresindeki talebi karşılayacak düzeyde verilir.</p>}
      <p>{reorderSentence(params, rp)}</p>
    </div>
  );
}

export function StepsScreen() {
  const { analysis } = useStore();
  if (!analysis) return <EmptyState />;
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);

  return (
    <div className="stack">
      <StaleBanner />

      <Section
        title="1. Girdilerin hesaba hazırlanması"
        description={`Yüzde ondalığa çevrilir ve iki sipariş maliyeti toplanır. Stok bulundurma maliyeti ${basisText(params)} hesaplanır.`}
      >
        <div className="formula-list">
          <Tex block math={`i = \\frac{${txNum(params.iPercent)}}{100} = ${txNum(params.i, 6)}${txUnit('/yıl')}`} />
          <Tex block math={`A = A_1 + A_2 = ${txNum(params.A1)} + ${txNum(params.A2)} = ${txNum(params.A)}${txUnit(`${cur}/sipariş`)}`} />
          <Tex block math={`N_0 = 0, \\qquad V(N_0) = 0, \\qquad N_{\\text{son}} = \\infty`} />
          <Tex block math={`${texStockLevel(params)}, \\qquad h(Q) = \\frac{i\\,V(Q)}{Q}${txUnit(`${cur}/${unit}/yıl`)}`} />
        </div>
      </Section>

      <Section title="2. Maliyet fonksiyonu ve teorik sipariş miktarı">
        <div className="derivation">
          <ModelDerivation params={params} />
        </div>
      </Section>

      <Section
        title="3. Aday tablosu"
        description={`${CANDIDATE_RULE} Ayrıntı için satıra tıklayın.`}
      >
        <CandidateTable analysis={analysis} interactive />
      </Section>

      <Section
        title="4. Yeniden sipariş noktası"
        description="Talep yıl boyunca sabit hızla oluşur: günlük talep d = D/G. Sipariş, teslim süresi (L) boyunca oluşacak talep kadar stok kaldığında verilir."
      >
        <ReorderSteps params={params} Q={analysis.result.best.Q} />
      </Section>

      <Section title="5. Sonuç">
        <Decision analysis={analysis} compact />
      </Section>
    </div>
  );
}

export function CandidateTable({ analysis, interactive = false }: { analysis: Analysis; interactive?: boolean }) {
  const { params, result } = analysis;
  const [open, setOpen] = useState<number | null>(null);
  const cur = curOf(params);
  const cols = interactive ? 10 : 9;

  return (
    <div className="table-wrap">
      <table className="table cand-table">
        <thead>
          <tr>
            <th className="c">Kademe</th>
            <th>Aralık</th>
            <th className="r">
              <Tex math="c_j" />
            </th>
            <th className="r">
              <Tex math="V(N_{j-1})" />
            </th>
            <th>
              <Tex math="V(Q)" />
            </th>
            <th className="r">
              <Tex math="Q_j^{0}" />
            </th>
            <th>Aralıkta mı?</th>
            <th className="r">Aday miktar</th>
            <th className="r">
              <Tex math="K(Q)" /> ({cur}/yıl)
            </th>
            {interactive && (
              <th className="c no-print">
                <span className="sr-only">Ayrıntı</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {result.tiers.map((ta) =>
            ta.candidates.length === 0 ? (
              <tr key={`j${ta.tier.j}`} className="group-start excluded-row">
                <td className="c num tier-no">{ta.tier.j}</td>
                <td className="nowrap">
                  <Tex math={texRange(params, ta.tier)} />
                </td>
                <td className="r num">{fmtPrice(ta.tier.price)}</td>
                <td className="r num">{fmtMoney(ta.tier.Vlower)}</td>
                <td className="nowrap">
                  <Tex math={texV(params, ta.tier)} />
                </td>
                <td className="r num">{fmt(ta.Q0, 2, 2)}</td>
                <td>
                  <span className="status status-out">Aralık dışında</span>
                </td>
                <td colSpan={interactive ? 3 : 2} className="r muted">
                  {NOT_VALID}
                </td>
              </tr>
            ) : (
            ta.candidates.map((c, k) => {
              const first = k === 0;
              const isOpen = interactive && open === c.Q;
              const toggle = () => setOpen(isOpen ? null : c.Q);
              return (
                <Fragment key={c.Q}>
                  <tr
                    className={`${first ? 'group-start' : 'group-cont'} ${c.isBest ? 'best-row' : ''} ${interactive ? 'clickable' : ''} ${isOpen ? 'open' : ''}`}
                    onClick={interactive ? toggle : undefined}
                    tabIndex={interactive ? 0 : undefined}
                    aria-expanded={interactive ? isOpen : undefined}
                    onKeyDown={
                      interactive
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggle();
                            }
                          }
                        : undefined
                    }
                  >
                    {first ? (
                      <>
                        <td className="c num tier-no">{ta.tier.j}</td>
                        <td className="nowrap">
                          <Tex math={texRange(params, ta.tier)} />
                        </td>
                        <td className="r num">{fmtPrice(ta.tier.price)}</td>
                        <td className="r num">{fmtMoney(ta.tier.Vlower)}</td>
                        <td className="nowrap">
                          <Tex math={texV(params, ta.tier)} />
                        </td>
                        <td className="r num">{fmt(ta.Q0, 2, 2)}</td>
                        <td>
                          <span className={`status ${ta.inRange ? 'status-in' : 'status-out'}`}>{ta.inRange ? 'Aralıkta' : 'Aralık dışında'}</span>
                        </td>
                      </>
                    ) : (
                      <td colSpan={7} className="cont-cell" aria-label={`${ta.tier.j}. kademenin diğer adayı`} />
                    )}
                    <td className="r num">
                      <strong>{fmtQ(params, c.Q)}</strong>
                      <div className="src">{c.sources.map((s) => SOURCE_LABEL[s]).join(', ')}</div>
                    </td>
                    <td className="r num">
                      {fmtMoney(c.cost.total)}
                      {c.isBest && <div className="best-tag">Önerilen</div>}
                    </td>
                    {interactive && (
                      <td className="c no-print">
                        <span className={`chev ${isOpen ? 'up' : ''}`} aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 12 12">
                            <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </td>
                    )}
                  </tr>
                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={cols}>
                        <CandidateDetail params={params} ta={ta} c={c} cur={cur} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function CandidateDetail({ params, ta, c, cur }: { params: Params; ta: TierAnalysis; c: Candidate; cur: string }) {
  const t = ta.tier;
  const j = t.j;
  const q0 = tx(ta.Q0, 2, 2);
  const rangeCheck = t.upper === null ? `${q0} > ${txQ(params, t.lower)}` : `${txQ(params, t.lower)} < ${q0} \\le ${txQ(params, t.upper)}`;
  const [diff, q0Tex] = texTierQ0(params, ta);
  return (
    <div className="detail">
      <div className="detail-col">
        <h4>Teorik miktar</h4>
        <Tex block math={diff} />
        <Tex block math={q0Tex} />
        <h4>Aralık kontrolü{params.integer ? ' ve yuvarlama' : ''}</h4>
        <Tex block math={`${rangeCheck} \\;\\Rightarrow\\; \\text{kendi aralığında, geçerli çözüm}`} />
        {params.integer && ta.floorQ !== null && ta.ceilQ !== null && (
          <Tex block math={`\\lfloor Q_{${j}}^{0} \\rfloor = ${txQ(params, ta.floorQ)}, \\qquad \\lceil Q_{${j}}^{0} \\rceil = ${txQ(params, ta.ceilQ)}`} />
        )}
        <p className="detail-note">
          {params.integer
            ? 'Birim sayılabilir olduğundan teorik miktarın aşağı ve yukarı tam sayıları aday; ikisi aynı K(Q) ile karşılaştırılır.'
            : 'Birim ondalıklı olabildiğinden teorik miktar olduğu gibi aday.'}{' '}
          Bu satırdaki miktar: {c.sources.map((s) => SOURCE_LABEL[s]).join(', ')}.
        </p>
      </div>
      <div className="detail-col">
        <h4>
          <Tex math={`Q = ${txQ(params, c.Q)}`} /> için maliyet kalemleri
        </h4>
        <Tex block math={`V(Q) = ${texVAt(params, t, c.Q)} = ${txMoney(c.cost.V)}${txUnit(cur)}`} />
        <Tex block math={`h(Q) = \\frac{i\\,V(Q)}{Q} = \\frac{${txNum(params.i, 6)} \\times ${txMoney(c.cost.V)}}{${txQ(params, c.Q)}} = ${tx(c.cost.hQ, 2, 4)}${txUnit(`${cur}/${params.unitLabel}/yıl`)}`} />
        <table className="table mini">
          <tbody>
            {costItems(params).map((it) => (
              <tr key={it.key}>
                <td>{it.label}</td>
                <td className="nowrap">
                  <Tex math={`${it.tex} = ${texCostSubst(params, c.cost, it.key)}`} />
                </td>
                <td className="r num">
                  {fmtMoney(c.cost[it.key] as number)} {cur}/yıl
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>
                Toplam <Tex math="K(Q)" /> ({cur}/yıl)
              </td>
              <td className="r num strong">{fmtMoney(c.cost.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
