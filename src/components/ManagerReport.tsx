import { flexRange, demandSensitivity } from '../engine/management';
import { fmt, fmtMoney, fmtNum, fmtPct, fmtPrice } from '../engine/format';
import type { CostBreakdown } from '../engine/types';
import type { Analysis } from '../state/store';
import { basisText, costItems, cur as curOf, fmtQ, stockName, unitL } from './common';
import { ReorderPanel } from './Reorder';
import { Tex } from './Tex';

/** Fark hücresi: işaretli tutar (öneri − indirimsiz). */
function diff(n: number, f: (x: number) => string): string {
  if (Math.abs(n) < 0.005) return '0';
  return `${n > 0 ? '+' : '−'}${f(Math.abs(n))}`;
}

/**
 * PDF raporundaki Karar bölümünün yönetici odaklı eki: indirimsiz alımla karşılaştırma,
 * nakit ve stok etkisi, esneklik aralığı ve talep değişirse ne olacağı.
 */
export function ManagerReport({ analysis }: { analysis: Analysis }) {
  const { params, result, comparison } = analysis;
  const cur = curOf(params);
  const unit = unitL(params);
  const c = result.best.cost;
  const r = comparison.reference.best.cost;
  const Qs = result.best.Q;
  const c1 = params.tiers[0].price;
  const q = (x: number) => fmtQ(params, x);
  const qs = (x: number) => fmt(x, 0, Math.max(params.decimals, 1));

  type Row = {
    label: string;
    get: (x: CostBreakdown) => number;
    show: (n: number) => string;
    diffShow: (n: number) => string;
  };
  const rows: Row[] = [
    {
      label: `Sipariş miktarı (${unit})`,
      get: (x) => x.Q,
      show: q,
      diffShow: q,
    },
    {
      label: 'Yıllık sipariş sayısı',
      get: (x) => x.ordersPerYear,
      show: (n) => fmt(n, 2, 2),
      diffShow: (n) => fmt(n, 2, 2),
    },
    // Ī = Q/2 sayılabilir birimde de buçuklu olabilir; yuvarlanmadan gösterilir
    {
      label: `${stockName(params)} (${unit})`,
      get: (x) => x.stock,
      show: qs,
      diffShow: qs,
    },
    {
      label: `Bir siparişin tutarı (${cur})`,
      get: (x) => x.V,
      show: fmtMoney,
      diffShow: fmtMoney,
    },
    {
      label: `Ortalama birim maliyet (${cur}/${unit})`,
      get: (x) => x.avgUnitCost,
      show: (n) => fmt(n, 2, 4),
      diffShow: (n) => fmt(n, 2, 4),
    },
    ...costItems(params).map((it) => ({
      label: `${it.label} (${cur}/yıl)`,
      get: (x: CostBreakdown) => x[it.key] as number,
      show: fmtMoney,
      diffShow: fmtMoney,
    })),
  ];

  // Tasarrufun kaynağı: hangi kalemler azalıyor, hangileri artıyor
  const items = costItems(params).map((it) => ({
    label: it.label.toLocaleLowerCase('tr-TR'),
    d: (c[it.key] as number) - (r[it.key] as number),
  }));
  const down = items.filter((x) => x.d <= -0.005);
  const up = items.filter((x) => x.d >= 0.005);
  const list = (xs: typeof items) => xs.map((x) => `${x.label} ${fmtMoney(Math.abs(x.d))} ${cur}`).join(', ');

  const flex = [0.005, 0.01].map((p) => flexRange(params, Qs, p));
  const demand = demandSensitivity(params, Qs);
  const nextDays = params.yearDays / c.ordersPerYear;

  return (
    <div className="pr-manager">
      <section className="pr-block">
        <p className="pr-sub-h">İndirimsiz alımla karşılaştırma</p>
        <p className="pr-text">
          İndirimsiz alımda bütün miktara 1. kademenin fiyatı ({fmtPrice(c1)} {cur}/{unit}) uygulanır ve sipariş miktarı aynı yöntemle yeniden en iyi hale getirilir. Fark
          sütunu “kademeli teklif − indirimsiz alım” olarak verilmiştir.
        </p>
        <table className="table pr-table">
          <thead>
            <tr>
              <th />
              <th className="r">İndirimsiz alım</th>
              <th className="r">Kademeli teklif (öneri)</th>
              <th className="r">Fark</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td className="r num">{row.show(row.get(r))}</td>
                <td className="r num">{row.show(row.get(c))}</td>
                <td className="r num">{diff(row.get(c) - row.get(r), row.diffShow)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Yıllık toplam maliyet ({cur}/yıl)</td>
              <td className="r num">{fmtMoney(r.total)}</td>
              <td className="r num">{fmtMoney(c.total)}</td>
              <td className="r num">{diff(c.total - r.total, fmtMoney)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="pr-text">
          {comparison.savings >= 0.005 ? (
            <>
              Kademeli teklif yılda{' '}
              <strong>
                {fmtMoney(comparison.savings)} {cur}
              </strong>{' '}
              ({fmtPct(comparison.savingsPct)}) tasarruf sağlar.
              {down.length > 0 && <> Azalan kalemler: {list(down)}.</>}
              {up.length > 0 && <> Artan kalemler: {list(up)}.</>}
            </>
          ) : (
            <>Önerilen miktar ilk kademede kaldığı için kademeli teklif bu koşullarda indirimsiz alıma göre ek tasarruf sağlamaz.</>
          )}
        </p>
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">Nakit ve stok etkisi</p>
        <dl className="pr-facts pr-facts-wide">
          <div>
            <dt>
              Bir siparişin tutarı <Tex math="V(Q^*)" />
            </dt>
            <dd>
              {fmtMoney(c.V)} {cur}; yılda {fmt(c.ordersPerYear, 2, 2)} kez, yaklaşık {fmt(nextDays, 0, 0)} günde bir
            </dd>
          </div>
          <div>
            <dt>
              Yıllık satın alma bedeli <Tex math="D\,V(Q^*)/Q^*" />
            </dt>
            <dd>
              {fmtMoney(c.purchase)} {cur}/yıl
            </dd>
          </div>
          <div>
            <dt>
              Depoda en fazla bulunacak miktar <Tex math="Q^*" /> ve değeri <Tex math="V(Q^*)" />
            </dt>
            <dd>
              {q(Qs)} {unit}; {fmtMoney(c.V)} {cur}
            </dd>
          </div>
          {params.stockBasis === 'ortalama' && (
            <div>
              <dt>
                Ortalama stok <Tex math="\bar I = Q^*/2" /> ve değeri <Tex math="\bar c(Q^*)\,\bar I = V(Q^*)/2" />
              </dt>
              <dd>
                {qs(c.stock)} {unit}; {fmtMoney(c.V / 2)} {cur}
              </dd>
            </div>
          )}
          <div>
            <dt>Yıllık stok bulundurma maliyeti ({basisText(params)})</dt>
            <dd>
              {fmtMoney(c.holding)} {cur}/yıl
            </dd>
          </div>
        </dl>
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">Stok seviyesi ve yeniden sipariş noktası</p>
        <ReorderPanel params={params} Q={Qs} printWidth={700} />
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">Esneklik aralığı</p>
        <p className="pr-text">
          Sipariş miktarı koli, palet, araç kapasitesi veya tedarikçinin parti büyüklüğü nedeniyle tam olarak{' '}
          <strong>
            {q(Qs)} {unit}
          </strong>{' '}
          verilemiyorsa, aşağıdaki aralıkta kalmak yıllık toplam maliyeti en fazla belirtilen oranda artırır.
        </p>
        <table className="table pr-table">
          <thead>
            <tr>
              <th>Yıllık maliyetteki en fazla artış</th>
              <th className="r">Tutar ({cur}/yıl)</th>
              <th className="r">Sipariş miktarı aralığı ({unit})</th>
              <th className="r">
                <Tex math="Q^*" /> değerine göre
              </th>
            </tr>
          </thead>
          <tbody>
            {flex.map((f) => (
              <tr key={f.pct}>
                <td>{fmtPct(f.pct, 1)}</td>
                <td className="r num">{fmtMoney(f.limit - c.total)}</td>
                <td className="r num">
                  {q(f.lo)} – {q(f.hi)}
                </td>
                <td className="r num">
                  {diff(((f.lo - Qs) / Qs) * 100, (n) => `%${fmt(n, 1, 1)}`)} / {diff(((f.hi - Qs) / Qs) * 100, (n) => `%${fmt(n, 1, 1)}`)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pr-block">
        <p className="pr-sub-h">Talep değişirse</p>
        <p className="pr-text">
          Diğer bütün girdiler aynı kalırken yıllık gereksinim değişirse önerilen miktar ve yıllık maliyet aşağıdaki gibi olur. Son iki sütun, sipariş miktarı {q(Qs)}{' '}
          {unit} olarak bırakılırsa oluşacak yıllık maliyeti ve miktarı yeni talebe göre güncellemenin kazancını gösterir.
        </p>
        <table className="table pr-table">
          <thead>
            <tr>
              <th>Talep değişimi</th>
              <th className="r">
                <Tex math="D" /> ({unit}/yıl)
              </th>
              <th className="r">
                Yeni <Tex math="Q^*" /> ({unit})
              </th>
              <th className="c">Kademe</th>
              <th className="r">Sipariş/yıl</th>
              <th className="r">
                <Tex math="K(Q^*)" /> ({cur}/yıl)
              </th>
              <th className="r">
                Miktar {q(Qs)} kalırsa ({cur}/yıl)
              </th>
              <th className="r">Güncellemenin kazancı ({cur}/yıl)</th>
            </tr>
          </thead>
          <tbody>
            {demand.map((d) => {
              const base = Math.abs(d.factor - 1) < 1e-9;
              return (
                <tr key={d.factor} className={base ? 'best-row' : ''}>
                  <td>{base ? 'Mevcut talep' : diff((d.factor - 1) * 100, (n) => `%${fmt(n, 0, 0)}`)}</td>
                  <td className="r num">{fmtNum(d.D)}</td>
                  <td className="r num">{q(d.Q)}</td>
                  <td className="c num">{d.tierJ}</td>
                  <td className="r num">{fmt(d.ordersPerYear, 2, 2)}</td>
                  <td className="r num">{fmtMoney(d.total)}</td>
                  <td className="r num">{fmtMoney(d.keepTotal)}</td>
                  <td className="r num">{base ? '—' : fmtMoney(d.gain)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
