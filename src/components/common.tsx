import type { ReactNode } from 'react';
import type { CostBreakdown, Params, Tier } from '../engine/types';
import { CURRENCY_LABEL } from '../engine/types';
import { allocation } from '../engine/engine';
import { fmt, fmtPrice, getMoneyDigits } from '../engine/format';
import type { AnalysisDraft } from '../engine/validate';
import { rich, t } from '../i18n';

/** KADEME logosu (şeffaf zeminli): program içinde ve PDF raporunda kullanılır */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="78 68 368 368" aria-hidden="true" className="logo-mark">
      <g strokeWidth="1.5" strokeLinejoin="round">
        <polygon points="116.5,168 165,196 165,252 213.5,280 213.5,336 262,364 262,420 116.5,336" fill="#C10404" stroke="#C10404" />
        <g fill="#7D0202" stroke="#7D0202">
          <polygon points="310.5,112 310.5,168 165,252 165,196" />
          <polygon points="359,196 359,252 213.5,336 213.5,280" />
          <polygon points="407.5,280 407.5,336 262,420 262,364" />
        </g>
        <g fill="#E81E1E" stroke="#E81E1E">
          <polygon points="262,84 310.5,112 165,196 116.5,168" />
          <polygon points="310.5,168 359,196 213.5,280 165,252" />
          <polygon points="359,252 407.5,280 262,364 213.5,336" />
        </g>
      </g>
    </svg>
  );
}

export const cur = (p: { currency: Params['currency'] }) => CURRENCY_LABEL[p.currency];
export const unitL = (p: { unitLabel: string }) => p.unitLabel;

/** Q miktarını biçimlendirir: sayılabilir birimde tam sayı, ondalıklı birimde en çok 3 hane */
export const fmtQ = (p: Params, q: number) => fmt(q, 0, p.decimals);

export function rangeText(p: Params | { decimals: number }, tier: Tier): string {
  const d = p.decimals;
  return tier.upper === null ? t('common.rangeAbove', { lower: fmt(tier.lower, 0, d) }) : `${fmt(tier.lower, 0, d)} – ${fmt(tier.upper, 0, d)}`;
}

// ---------------------------------------------------------------------------
// LaTeX yardımcıları. Türkçe sayılar ondalık virgülüyle yazılır; KaTeX'te
// virgülün noktalama boşluğu almaması için {,} kullanılır.

export const tx = (n: number, min = 0, max = min) => fmt(n, min, max).replace(/−/g, '-').replace(/,/g, '{,}');
export const txQ = (p: Params, q: number) => tx(q, 0, p.decimals);
export const txMoney = (n: number) => tx(n, getMoneyDigits(), getMoneyDigits());
export const txPrice = (n: number) => tx(n, 2, 4);
export const txNum = (n: number, max = 4) => tx(n, 0, max);
/** Metin birimini matematik içinde yazar: \,\text{TL/adet} */
export const txUnit = (s: string) => `\\,\\text{${texText(s)}}`;

/** \text{} içinde özel anlamı olan karakterleri kaçırır (kullanıcının yazdığı birim adları için). */
export function texText(s: string): string {
  return s.replace(/[\\{}$&#^_%~]/g, (ch) => {
    if (ch === '\\') return '\\textbackslash{}';
    if (ch === '^') return '\\textasciicircum{}';
    if (ch === '~') return '\\textasciitilde{}';
    return `\\${ch}`;
  });
}

/** Nⱼ₋₁ < Q ≤ Nⱼ aralığı */
export function texRange(p: Params, t: Tier): string {
  return t.upper === null ? `Q > ${txQ(p, t.lower)}` : `${txQ(p, t.lower)} < Q \\le ${txQ(p, t.upper)}`;
}

/** V(Q) = V(Nⱼ₋₁) + cⱼ (Q − Nⱼ₋₁) ifadesinin sayısal biçimi */
export function texV(p: Params, t: Tier): string {
  if (t.lower === 0) return `${txPrice(t.price)}\\,Q`;
  return `${tx(t.Vlower, 0, 4)} + ${txPrice(t.price)}\\,(Q - ${txQ(p, t.lower)})`;
}

/** V(Q) ifadesine sayısal Q yerleştirir */
export function texVAt(p: Params, t: Tier, Q: number): string {
  const q = txQ(p, Q);
  if (t.lower === 0) return `${txPrice(t.price)} \\times ${q}`;
  return `${tx(t.Vlower, 0, 4)} + ${txPrice(t.price)} \\times (${q} - ${txQ(p, t.lower)})`;
}

// ---------------------------------------------------------------------------
// Stok maliyeti hesaplama yöntemi: ortalama stok Ī = Q/2 veya en büyük stok I_enb = Q

type Basis = Pick<Params, 'stockBasis'>;
export const isEnb = (p: Basis) => p.stockBasis === 'enb';
/** Stok düzeyinin sembolü: \bar I veya I_{enb} */
export const stockSym = (p: Basis) => (isEnb(p) ? 'I_{enb}' : '\\bar I');
/** Stok düzeyinin adı */
export const stockName = (p: Basis) => (isEnb(p) ? t('common.stockEnb') : t('common.stockAvg'));
/** Yöntemin adı (düz metin) */
export const basisText = (p: Basis) => (isEnb(p) ? t('common.basisEnb') : t('common.basisAvg'));
/** Stok düzeyinin tanımı: \bar I = Q/2 veya I_{enb} = Q */
export const texStockLevel = (p: Basis, q = 'Q') => (isEnb(p) ? `I_{enb} = ${q}` : `\\bar I = \\dfrac{${q}}{2}`);
/** Yıllık stok bulundurma maliyeti: h(Q)Ī = iV(Q)/2 veya h(Q)I_enb = iV(Q) */
export const texHolding = (p: Basis) => (isEnb(p) ? 'h(Q)\\,I_{enb} = i\\,V(Q)' : 'h(Q)\\,\\bar I = \\dfrac{i\\,V(Q)}{2}');
/** Stok bulundurma teriminin kısa biçimi: iV(Q)/2 veya iV(Q) */
export const texHoldingShort = (p: Basis, V = 'V(Q)') => (isEnb(p) ? `i\\,${V}` : `\\dfrac{i\\,${V}}{2}`);

/** Yıllık maliyetin dört bağımsız kalemi (hiçbir gider iki kez toplanmaz) */
export function costItems(p: Basis): { key: 'ordering' | 'extraLot' | 'purchase' | 'holding'; label: string; tex: string }[] {
  return [
    { key: 'ordering', label: t('common.costOrdering'), tex: '\\dfrac{A_1 D}{Q}' },
    { key: 'extraLot', label: t('common.costExtraLot'), tex: '\\dfrac{A_2 D}{Q}' },
    { key: 'purchase', label: t('common.costPurchase'), tex: '\\dfrac{D\\,V(Q)}{Q}' },
    { key: 'holding', label: t('common.costHolding'), tex: texHolding(p) },
  ];
}

/** K(Q): önce [A + V(Q)]D/Q + stok terimi, sonra dört kalemli açılımı */
export function kFormula(p: Basis): string {
  const hold = texHoldingShort(p);
  return `\\begin{aligned} K(Q) &= \\frac{[A + V(Q)]\\,D}{Q} + ${hold} \\\\ &= \\frac{A_1 D}{Q} + \\frac{A_2 D}{Q} + \\frac{D\\,V(Q)}{Q} + ${hold} \\end{aligned}`;
}

/** Bir maliyet kaleminin sayısal yerine koyma ifadesi (LaTeX) */
export function texCostSubst(p: Params, c: CostBreakdown, key: keyof CostBreakdown): string {
  const q = txQ(p, c.Q);
  const D = txNum(p.D);
  const V = txMoney(c.V);
  switch (key) {
    case 'ordering':
      return `\\dfrac{${txNum(p.A1)} \\times ${D}}{${q}}`;
    case 'extraLot':
      return `\\dfrac{${txNum(p.A2)} \\times ${D}}{${q}}`;
    case 'purchase':
      return `\\dfrac{${D} \\times ${V}}{${q}}`;
    case 'holding':
      return isEnb(p) ? `${txNum(p.i, 6)} \\times ${V}` : `\\dfrac{${txNum(p.i, 6)} \\times ${V}}{2}`;
    default:
      return '';
  }
}

/**
 * Artımlı indirimde Q miktarının fiyatlandırılması: miktar tek bir kademenin fiyatıyla
 * değil, her parçası kendi kademe aralığının fiyatıyla ödenir.
 */
export function AllocationList({ params, Q }: { params: Params; Q: number }) {
  const rows = allocation(params, Q).filter((r) => r.qty > 0);
  const u = unitL(params);
  const c = cur(params);
  return (
    <span className="alloc-list">
      {rows.map((r) => (
        <span key={r.tier.j} className="alloc-item">
          {rich(
            'common.allocItem',
            { j: r.tier.j, qty: fmtQ(params, r.qty), unit: u, price: fmtPrice(r.tier.price), cur: c },
            { tier: (ch) => <span className="alloc-j">{ch}</span> },
          )}
        </span>
      ))}
    </span>
  );
}

export function draftTitle(d: AnalysisDraft): string {
  return d.productName || t('common.untitledProduct');
}

export function Section({
  title,
  description,
  actions,
  children,
  className = '',
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel-head">
          <div className="panel-titles">
            {title && <h2>{title}</h2>}
            {description && <p className="panel-desc">{description}</p>}
          </div>
          {actions && <div className="panel-actions">{actions}</div>}
        </header>
      )}
      <div className="panel-body">{children}</div>
    </section>
  );
}
