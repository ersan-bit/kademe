// Modelin matematiksel ifadeleri: ortak formüller ve seçilen stok maliyeti hesaplama
// yöntemine (ortalama stok Ī veya en büyük stok I_enb) göre maliyet fonksiyonu, türevler ve Qⱼ⁰.
// Çözüm adımları ekranı ile PDF raporu aynı ifadeleri buradan alır.

import type { Params, TierAnalysis } from '../engine/types';
import { Tex } from './Tex';
import { isEnb, tx, txMoney, txNum, txPrice, txQ } from './common';

type Basis = Pick<Params, 'stockBasis'>;

/** Kademeye özgü sabit kısım: A + V(Nⱼ₋₁) − cⱼNⱼ₋₁ */
const BRACKET = 'A + V(N_{j-1}) - c_j N_{j-1}';

export const COMMON_FORMULAS: string[] = [
  'A = A_1 + A_2',
  'N_0 = 0, \\qquad V(N_0) = 0',
  'V(N_{j-1}) = \\sum_{k=1}^{j-1} c_k\\,(N_k - N_{k-1})',
  'V(Q) = V(N_{j-1}) + c_j\\,(Q - N_{j-1})',
  '\\bar c(Q) = \\frac{V(Q)}{Q}',
  'h(Q) = i\\,\\bar c(Q) = \\frac{i\\,V(Q)}{Q}',
  '\\bar I = \\frac{Q}{2}, \\qquad I_{enb} = Q',
];

/** Seçilen yönteme göre stok bulundurma maliyeti, K(Q), Kⱼ(Q), Kⱼ'(Q), Kⱼ''(Q) ve Qⱼ⁰ */
export function methodFormulas(p: Basis): { label: string; tex: string }[] {
  if (isEnb(p)) {
    return [
      { label: 'Yıllık stok bulundurma maliyeti', tex: 'h(Q)\\,I_{enb} = h(Q)\\,Q = i\\,V(Q)' },
      { label: 'Yıllık toplam maliyet', tex: 'K(Q) = \\frac{[A + V(Q)]\\,D}{Q} + i\\,V(Q)' },
      { label: 'Kademe j içinde', tex: 'K_j(Q) = \\frac{D\\,[A + V(N_{j-1}) + c_j(Q - N_{j-1})]}{Q} + i\\,[V(N_{j-1}) + c_j(Q - N_{j-1})]' },
      { label: 'Birinci türev', tex: `K_j'(Q) = -\\frac{D\\,[${BRACKET}]}{Q^2} + i\\,c_j` },
      { label: 'İkinci türev', tex: `K_j''(Q) = \\frac{2D\\,[${BRACKET}]}{Q^3}` },
      { label: 'Teorik ekonomik sipariş miktarı', tex: `Q_j^{0} = \\sqrt{\\frac{D\\,[${BRACKET}]}{i\\,c_j}}` },
    ];
  }
  return [
    { label: 'Yıllık stok bulundurma maliyeti', tex: 'h(Q)\\,\\bar I = \\frac{h(Q)\\,Q}{2} = \\frac{i\\,V(Q)}{2}' },
    { label: 'Yıllık toplam maliyet', tex: 'K(Q) = \\frac{[A + V(Q)]\\,D}{Q} + \\frac{i\\,V(Q)}{2}' },
    { label: 'Kademe j içinde', tex: 'K_j(Q) = \\frac{D\\,[A + V(N_{j-1}) + c_j(Q - N_{j-1})]}{Q} + \\frac{i\\,[V(N_{j-1}) + c_j(Q - N_{j-1})]}{2}' },
    { label: 'Birinci türev', tex: `K_j'(Q) = -\\frac{D\\,[${BRACKET}]}{Q^2} + \\frac{i\\,c_j}{2}` },
    { label: 'İkinci türev', tex: `K_j''(Q) = \\frac{2D\\,[${BRACKET}]}{Q^3}` },
    { label: 'Teorik ekonomik sipariş miktarı', tex: `Q_j^{0} = \\sqrt{\\frac{2D\\,[${BRACKET}]}{i\\,c_j}}` },
  ];
}

/** Yöntemin adı (başlıklar için) */
export const methodTitle = (p: Basis) => (isEnb(p) ? 'En büyük stok (I_enb) üzerinden maliyet hesabı' : 'Ortalama stok (Ī) üzerinden maliyet hesabı');

/**
 * Bir kademenin teorik miktarının sayısal hesabı:
 *  [1] V(Nⱼ₋₁) − cⱼNⱼ₋₁ = … ,  [2] Qⱼ⁰ = √(…) = …
 */
export function texTierQ0(p: Params, ta: TierAnalysis): [string, string] {
  const t = ta.tier;
  const j = t.j;
  const diff = `V(N_{${j - 1}}) - c_{${j}} N_{${j - 1}} = ${txMoney(t.Vlower)} - ${txPrice(t.price)} \\times ${txQ(p, t.lower)} = ${tx(t.F, 0, 4)}`;
  const two = isEnb(p) ? '' : '2 \\times ';
  const q0 = `Q_{${j}}^{0} = \\sqrt{\\frac{${two}${txNum(p.D)} \\times (${txNum(p.A)} + ${tx(t.F, 0, 4)})}{${txNum(p.i, 6)} \\times ${txPrice(t.price)}}} = \\sqrt{\\frac{${tx(ta.numer, 0, 2)}}{${tx(ta.denom, 0, 6)}}} = ${tx(ta.Q0, 2, 2)}`;
  return [diff, q0];
}

/** Ortak formüller + seçilen yöntemin formülleri (çözüm adımları ve PDF raporu) */
export function ModelDerivation({ params }: { params: Params }) {
  return (
    <>
      <p>
        <strong>Ortak formüller.</strong> Siparişin toplam tutarı, her kademeye düşen miktarın kendi fiyatıyla çarpılıp toplanmasıyla bulunur:
      </p>
      <div className="formula-list">
        {COMMON_FORMULAS.map((f) => (
          <Tex key={f} block math={f} />
        ))}
      </div>
      <p>
        <strong>{methodTitle(params)}.</strong> İşletmenin seçtiği yönteme göre:
      </p>
      <div className="formula-list">
        {methodFormulas(params).map((f) => (
          <div key={f.label} className="formula-row">
            <span className="formula-label">{f.label}</span>
            <Tex block math={f.tex} />
          </div>
        ))}
      </div>
      <p>
        <Tex math="A > 0" /> ve fiyatlar kademeler boyunca artmadığından <Tex math={BRACKET + ' > 0'} />; bu yüzden <Tex math="K_j''(Q) > 0" /> ve{' '}
        <Tex math="K_j'(Q) = 0" /> noktası <Tex math="Q_j^{0}" /> kademe içindeki en düşük maliyeti verir. Değer kendi aralığına{' '}
        <span className="nowrap">
          (<Tex math="N_{j-1} < Q_j^{0} \le N_j" />)
        </span>{' '}
        düşmüyorsa o kademe için geçerli çözüm yoktur ve kademe karşılaştırmaya alınmaz. Artımlı indirimde fiyat kırılma noktaları en düşük maliyeti veremeyeceğinden
        indirim sınırları ayrıca aday yapılmaz.
      </p>
    </>
  );
}
