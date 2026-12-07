// Modelin matematiksel ifadeleri: ortak formüller ve seçilen stok maliyeti hesaplama
// yöntemine (ortalama stok Ī veya en büyük stok I_enb) göre maliyet fonksiyonu, türevler ve Qⱼ⁰.
// Çözüm adımları ekranı ile PDF raporu aynı ifadeleri buradan alır.

import type { Params, TierAnalysis } from '../engine/types';
import { rich, t } from '../i18n';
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
      { label: t('formulas.holdingCost'), tex: 'h(Q)\\,I_{enb} = h(Q)\\,Q = i\\,V(Q)' },
      { label: t('formulas.totalCost'), tex: 'K(Q) = \\frac{[A + V(Q)]\\,D}{Q} + i\\,V(Q)' },
      { label: t('formulas.withinTier'), tex: 'K_j(Q) = \\frac{D\\,[A + V(N_{j-1}) + c_j(Q - N_{j-1})]}{Q} + i\\,[V(N_{j-1}) + c_j(Q - N_{j-1})]' },
      { label: t('formulas.firstDerivative'), tex: `K_j'(Q) = -\\frac{D\\,[${BRACKET}]}{Q^2} + i\\,c_j` },
      { label: t('formulas.secondDerivative'), tex: `K_j''(Q) = \\frac{2D\\,[${BRACKET}]}{Q^3}` },
      { label: t('formulas.theoreticalEoq'), tex: `Q_j^{0} = \\sqrt{\\frac{D\\,[${BRACKET}]}{i\\,c_j}}` },
    ];
  }
  return [
    { label: t('formulas.holdingCost'), tex: 'h(Q)\\,\\bar I = \\frac{h(Q)\\,Q}{2} = \\frac{i\\,V(Q)}{2}' },
    { label: t('formulas.totalCost'), tex: 'K(Q) = \\frac{[A + V(Q)]\\,D}{Q} + \\frac{i\\,V(Q)}{2}' },
    { label: t('formulas.withinTier'), tex: 'K_j(Q) = \\frac{D\\,[A + V(N_{j-1}) + c_j(Q - N_{j-1})]}{Q} + \\frac{i\\,[V(N_{j-1}) + c_j(Q - N_{j-1})]}{2}' },
    { label: t('formulas.firstDerivative'), tex: `K_j'(Q) = -\\frac{D\\,[${BRACKET}]}{Q^2} + \\frac{i\\,c_j}{2}` },
    { label: t('formulas.secondDerivative'), tex: `K_j''(Q) = \\frac{2D\\,[${BRACKET}]}{Q^3}` },
    { label: t('formulas.theoreticalEoq'), tex: `Q_j^{0} = \\sqrt{\\frac{2D\\,[${BRACKET}]}{i\\,c_j}}` },
  ];
}

/** Yöntemin adı (başlıklar için) */
export const methodTitle = (p: Basis) => (isEnb(p) ? t('formulas.methodTitleEnb') : t('formulas.methodTitleAvg'));

/**
 * Bir kademenin teorik miktarının sayısal hesabı:
 *  [1] V(Nⱼ₋₁) − cⱼNⱼ₋₁ = … ,  [2] Qⱼ⁰ = √(…) = …
 */
export function texTierQ0(p: Params, ta: TierAnalysis): [string, string] {
  const tier = ta.tier;
  const j = tier.j;
  const diff = `V(N_{${j - 1}}) - c_{${j}} N_{${j - 1}} = ${txMoney(tier.Vlower)} - ${txPrice(tier.price)} \\times ${txQ(p, tier.lower)} = ${tx(tier.F, 0, 4)}`;
  const two = isEnb(p) ? '' : '2 \\times ';
  const q0 = `Q_{${j}}^{0} = \\sqrt{\\frac{${two}${txNum(p.D)} \\times (${txNum(p.A)} + ${tx(tier.F, 0, 4)})}{${txNum(p.i, 6)} \\times ${txPrice(tier.price)}}} = \\sqrt{\\frac{${tx(ta.numer, 0, 2)}}{${tx(ta.denom, 0, 6)}}} = ${tx(ta.Q0, 2, 2)}`;
  return [diff, q0];
}

/** Ortak formüller + seçilen yöntemin formülleri (çözüm adımları ve PDF raporu) */
export function ModelDerivation({ params }: { params: Params }) {
  return (
    <>
      <p>{rich('formulas.commonIntro')}</p>
      <div className="formula-list">
        {COMMON_FORMULAS.map((f) => (
          <Tex key={f} block math={f} />
        ))}
      </div>
      <p>{rich('formulas.methodIntro', { title: methodTitle(params) })}</p>
      <div className="formula-list">
        {methodFormulas(params).map((f) => (
          <div key={f.label} className="formula-row">
            <span className="formula-label">{f.label}</span>
            <Tex block math={f.tex} />
          </div>
        ))}
      </div>
      <p>
        {rich('formulas.convexity', {
          aPositive: <Tex math="A > 0" />,
          bracketPositive: <Tex math={BRACKET + ' > 0'} />,
          secondPositive: <Tex math="K_j''(Q) > 0" />,
          firstZero: <Tex math="K_j'(Q) = 0" />,
          q0: <Tex math="Q_j^{0}" />,
          range: (
            <span className="nowrap">
              (<Tex math="N_{j-1} < Q_j^{0} \le N_j" />)
            </span>
          ),
        })}
      </p>
    </>
  );
}
