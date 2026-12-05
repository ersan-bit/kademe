import type { ReactNode } from 'react';
import type { CostBreakdown, Params, Tier } from '../engine/types';
import { CURRENCY_LABEL } from '../engine/types';
import { allocation } from '../engine/engine';
import { fmt, fmtPrice, getMoneyDigits } from '../engine/format';
import type { AnalysisDraft } from '../engine/validate';

/** KADEME logosu: azalan fiyat basamakları, seçilen kademe vurgulu */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="logo-mark">
      <rect width="40" height="40" rx="7" fill="#1D2430" />
      <rect x="7" y="9" width="8.5" height="23" fill="#E6E9EE" />
      <rect x="15.5" y="16" width="8.5" height="16" fill="#9AA4B2" />
      <rect x="24" y="23" width="9" height="9" fill="#C99412" />
    </svg>
  );
}

export const cur = (p: { currency: Params['currency'] }) => CURRENCY_LABEL[p.currency];
export const unitL = (p: { unitLabel: string }) => p.unitLabel;

/** Q miktarını birimin adım hassasiyetinde biçimlendirir */
export const fmtQ = (p: Params, q: number) => fmt(q, p.decimals, p.decimals);

export function rangeText(p: Params | { decimals: number }, t: Tier): string {
  const d = p.decimals;
  return t.upper === null ? `${fmt(t.lower, 0, d)} üzeri` : `${fmt(t.lower, 0, d)} – ${fmt(t.upper, 0, d)}`;
}

// ---------------------------------------------------------------------------
// LaTeX yardımcıları. Türkçe sayılar ondalık virgülüyle yazılır; KaTeX'te
// virgülün noktalama boşluğu almaması için {,} kullanılır.

export const tx = (n: number, min = 0, max = min) => fmt(n, min, max).replace(/−/g, '-').replace(/,/g, '{,}');
export const txQ = (p: Params, q: number) => tx(q, p.decimals, p.decimals);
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

export const COST_ITEMS: { key: keyof CostBreakdown; label: string; tex: string }[] = [
  { key: 'ordering', label: 'Sipariş verme maliyeti', tex: '\\dfrac{A_1 D}{Q}' },
  { key: 'extraLot', label: 'İlave parti maliyeti', tex: '\\dfrac{A_2 D}{Q}' },
  { key: 'purchase', label: 'Satın alma maliyeti', tex: '\\dfrac{D\\,V(Q)}{Q}' },
  { key: 'holding', label: 'Stokta bulundurma maliyeti', tex: '\\dfrac{i\\,V(Q)}{2}' },
  { key: 'storage', label: 'Depolama maliyeti', tex: '\\dfrac{h\\,Q}{2}' },
];

export const K_FORMULA = 'K(Q) = \\frac{A_1 D}{Q} + \\frac{A_2 D}{Q} + \\frac{D\\,V(Q)}{Q} + \\frac{i\\,V(Q)}{2} + \\frac{h\\,Q}{2}';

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
      return `\\dfrac{${txNum(p.i, 6)} \\times ${V}}{2}`;
    case 'storage':
      return `\\dfrac{${txNum(p.h, 6)} \\times ${q}}{2}`;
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
          <span className="alloc-j">{r.tier.j}. aralık:</span> {fmtQ(params, r.qty)} {u} × {fmtPrice(r.tier.price)} {c}
        </span>
      ))}
    </span>
  );
}

export function draftTitle(d: AnalysisDraft): string {
  return d.productName || 'Adsız ürün';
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
