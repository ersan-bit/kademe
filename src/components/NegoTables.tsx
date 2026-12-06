import { fmt, fmtMoney, fmtPct, fmtPrice } from '../engine/format';
import type { NegoSummary } from '../engine/negoReport';
import type { Analysis } from '../state/store';
import { cur as curOf, fmtQ, rangeText, unitL } from './common';
import { Tex } from './Tex';

const signed = (n: number, f: (x: number) => string) => (Math.abs(n) < 1e-9 ? '0' : `${n > 0 ? '+' : '−'}${f(Math.abs(n))}`);

/** Hedef tasarruf için gereken fiyatlar */
export function PriceTargetTable({ analysis, summary }: { analysis: Analysis; summary: NegoSummary }) {
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th className="c">Kademe</th>
            <th>Aralık ({unit})</th>
            <th className="r">Mevcut fiyat ({cur}/{unit})</th>
            <th className="r">Gereken en yüksek fiyat</th>
            <th className="r">Gereken indirim</th>
            <th className="r">Yeni Q*</th>
            <th className="c">Yeni kademe</th>
            <th className="r">Yeni K(Q*) ({cur}/yıl)</th>
          </tr>
        </thead>
        <tbody>
          {summary.prices.map((p) => {
            const tier = params.tiers[p.j - 1];
            const next = params.tiers[p.j];
            return (
              <tr key={p.j}>
                <td className="c num">{p.j}</td>
                <td>{rangeText(params, tier)}</td>
                <td className="r num">{fmtPrice(p.current)}</td>
                {p.price !== null && p.solution ? (
                  <>
                    <td className="r num strong">{fmtPrice(p.price)}</td>
                    <td className="r num">
                      {fmtPrice(p.current - p.price)} ({fmtPct((p.current - p.price) / p.current, 2)})
                    </td>
                    <td className="r num">{fmtQ(params, p.solution.Q)}</td>
                    <td className="c num">{p.solution.tierJ}</td>
                    <td className="r num">{fmtMoney(p.solution.total)}</td>
                  </>
                ) : (
                  <td className="r muted" colSpan={5}>
                    Ulaşılamaz: fiyat {next ? `${p.j + 1}. kademenin fiyatına (${fmtPrice(next.price)} ${cur})` : 'sıfıra yakın bir değere'} inse bile yılda en fazla {fmtMoney(p.maxSaving)} {cur} kazanılır.
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Hedef tasarruf için gereken kademe sınırları */
export function BoundaryTargetTable({ analysis, summary }: { analysis: Analysis; summary: NegoSummary }) {
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  if (summary.boundaries.length === 0) return <p className="muted">Tek kademeli teklifte değiştirilebilecek kademe sınırı yok.</p>;
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th>Sınır</th>
            <th className="r">Mevcut ({unit})</th>
            <th className="r">Gereken en yüksek sınır ({unit})</th>
            <th className="r">Değişim</th>
            <th className="r">Yeni Q*</th>
            <th className="c">Yeni kademe</th>
            <th className="r">Yeni K(Q*) ({cur}/yıl)</th>
          </tr>
        </thead>
        <tbody>
          {summary.boundaries.map((b) => (
            <tr key={b.j}>
              <td>
                <Tex math={`N_{${b.j}}`} /> ({b.j + 1}. kademe fiyatı {fmtPrice(params.tiers[b.j].price)} {cur} buradan sonra başlar)
              </td>
              <td className="r num">{fmtQ(params, b.current)}</td>
              {b.upper !== null && b.solution ? (
                <>
                  <td className="r num strong">{fmtQ(params, b.upper)}</td>
                  <td className="r num">
                    {signed(b.upper - b.current, (n) => fmtQ(params, n))} ({fmtPct((b.upper - b.current) / b.current, 1)})
                  </td>
                  <td className="r num">{fmtQ(params, b.solution.Q)}</td>
                  <td className="c num">{b.solution.tierJ}</td>
                  <td className="r num">{fmtMoney(b.solution.total)}</td>
                </>
              ) : (
                <td className="r muted" colSpan={5}>
                  Ulaşılamaz: sınır {fmtQ(params, b.minUpper)} {unit} düzeyine inse bile yılda en fazla {fmtMoney(b.maxSaving)} {cur} kazanılır.
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Kademeyi seçilir kılan fiyat (hedeften bağımsız) */
export function SwitchTable({ analysis, summary }: { analysis: Analysis; summary: NegoSummary }) {
  const { params } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th className="c">Kademe</th>
            <th>Aralık ({unit})</th>
            <th className="r">Mevcut fiyat ({cur}/{unit})</th>
            <th className="r">Eşik fiyat</th>
            <th>Anlamı</th>
          </tr>
        </thead>
        <tbody>
          {summary.switches.map((s) => {
            const tier = params.tiers[s.j - 1];
            let price = '—';
            let text: string;
            if (s.kind === 'oneri') {
              if (s.price === null) text = 'Öneri bu kademede. İlk kademenin fiyatı için üst sınır yoktur.';
              else if (s.holdsToCap) {
                price = fmtPrice(s.price);
                text = `Öneri bu kademede. Fiyat önceki kademenin fiyatına (${fmtPrice(s.price)} ${cur}) kadar çıksa da öneri bu kademede kalır.`;
              } else {
                price = fmtPrice(s.price);
                text = `Öneri bu kademede. Fiyat ${fmtPrice(s.price)} ${cur} değerini aşarsa öneri başka kademeye geçer.`;
              }
            } else if (s.kind === 'gecis' && s.price !== null && s.solution) {
              price = fmtPrice(s.price);
              text = `Fiyat ${fmtPrice(s.price)} ${cur} veya altına inerse (${fmtPct((s.current - s.price) / s.current, 2)} indirim) öneri bu kademeye geçer: Q* = ${fmtQ(params, s.solution.Q)} ${unit}, K = ${fmtMoney(s.solution.total)} ${cur}/yıl.`;
            } else {
              text = `Fiyat sıralaması korunarak (${s.j < params.tiers.length ? `${s.j + 1}. kademenin fiyatının altına inmeden` : 'sıfırın üstünde'}) öneri bu kademeye geçmez.`;
            }
            return (
              <tr key={s.j} className={s.kind === 'oneri' ? 'best-row' : ''}>
                <td className="c num">{s.j}</td>
                <td>{rangeText(params, tier)}</td>
                <td className="r num">{fmtPrice(s.current)}</td>
                <td className="r num strong">{price}</td>
                <td className="nego-text">{text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Mevcut teklif ile "ya şöyle olursa?" teklifinin karşılaştırması */
export function WhatIfCompare({ base, alt }: { base: Analysis; alt: Analysis }) {
  const { params } = base;
  const cur = curOf(params);
  const unit = unitL(params);
  const a = base.result.best.cost;
  const b = alt.result.best.cost;
  const rows: { label: string; x: number; y: number; f: (n: number) => string }[] = [
    { label: `Önerilen sipariş miktarı Q* (${unit})`, x: a.Q, y: b.Q, f: (n) => fmtQ(params, n) },
    { label: 'Q*’ın düştüğü kademe', x: base.result.bestTier.j, y: alt.result.bestTier.j, f: (n) => fmt(n, 0, 0) },
    { label: 'Yıllık sipariş sayısı', x: a.ordersPerYear, y: b.ordersPerYear, f: (n) => fmt(n, 2, 2) },
    { label: `Bir siparişin tutarı (${cur})`, x: a.V, y: b.V, f: fmtMoney },
    { label: `Ortalama birim maliyet (${cur}/${unit})`, x: a.avgUnitCost, y: b.avgUnitCost, f: (n) => fmt(n, 2, 4) },
    { label: `Satın alma maliyeti (${cur}/yıl)`, x: a.purchase, y: b.purchase, f: fmtMoney },
    { label: `Stok bulundurma maliyeti (${cur}/yıl)`, x: a.holding, y: b.holding, f: fmtMoney },
  ];
  const d = b.total - a.total;
  return (
    <>
      <div className="table-wrap">
        <table className="table nego-table">
          <thead>
            <tr>
              <th />
              <th className="r">Mevcut teklif</th>
              <th className="r">Yeni teklif</th>
              <th className="r">Fark</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className="r num">{r.f(r.x)}</td>
                <td className="r num">{r.f(r.y)}</td>
                <td className="r num">{signed(r.y - r.x, r.f)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Yıllık toplam maliyet K(Q*) ({cur}/yıl)</td>
              <td className="r num">{fmtMoney(a.total)}</td>
              <td className="r num">{fmtMoney(b.total)}</td>
              <td className="r num">{signed(d, fmtMoney)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="nego-verdict">
        {Math.abs(d) < 0.005
          ? 'Yeni teklif yıllık maliyeti değiştirmiyor.'
          : d < 0
            ? `Yeni teklif yılda ${fmtMoney(-d)} ${cur} (${fmtPct(-d / a.total, 2)}) daha ucuz.`
            : `Yeni teklif yılda ${fmtMoney(d)} ${cur} (${fmtPct(d / a.total, 2)}) daha pahalı.`}
      </p>
    </>
  );
}

/** Kademe fiyat ve sınırlarının mevcut ve yeni hali (rapor için) */
export function WhatIfTiers({ base, alt }: { base: Analysis; alt: Analysis }) {
  const { params } = base;
  const cur = curOf(params);
  const unit = unitL(params);
  return (
    <div className="table-wrap">
      <table className="table nego-table">
        <thead>
          <tr>
            <th className="c">Kademe</th>
            <th>Mevcut aralık ({unit})</th>
            <th>Yeni aralık ({unit})</th>
            <th className="r">Mevcut fiyat ({cur}/{unit})</th>
            <th className="r">Yeni fiyat ({cur}/{unit})</th>
          </tr>
        </thead>
        <tbody>
          {params.tiers.map((t, k) => {
            const n = alt.params.tiers[k];
            return (
              <tr key={t.j}>
                <td className="c num">{t.j}</td>
                <td>{rangeText(params, t)}</td>
                <td>{n ? rangeText(alt.params, n) : '—'}</td>
                <td className="r num">{fmtPrice(t.price)}</td>
                <td className="r num">{n ? fmtPrice(n.price) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
