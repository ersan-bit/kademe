import type { ReactNode } from 'react';
import type { CostBreakdown, Params, Tier } from '../engine/types';
import { CURRENCY_LABEL, UNIT_LABEL } from '../engine/types';
import { fmt, fmtNum, fmtPrice, sub } from '../engine/format';
import type { AnalysisDraft } from '../engine/validate';

/** KADEME logosu: azalan fiyat basamakları */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="logo-mark">
      <rect width="40" height="40" rx="9" fill="#ffffff" fillOpacity="0.08" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="8.25" fill="none" stroke="#2bb3a3" strokeOpacity="0.55" strokeWidth="1.5" />
      <path d="M8 9h8v8h8v8h8v6H8z" fill="#2bb3a3" />
      <path d="M8 9h8v8h8v8h8" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="32" cy="25" r="2.6" fill="#ffffff" />
    </svg>
  );
}

export const cur = (p: { currency: Params['currency'] }) => CURRENCY_LABEL[p.currency];
export const unitL = (p: { unit: Params['unit'] }) => UNIT_LABEL[p.unit];

/** Q miktarını birimin adım hassasiyetinde biçimlendirir */
export const fmtQ = (p: Params, q: number) => fmt(q, p.decimals, p.decimals);

export function rangeText(p: Params | { decimals: number }, t: Tier): string {
  const d = p.decimals;
  return `${fmt(t.lower, 0, d)} < Q ≤ ${t.upper === null ? '∞' : fmt(t.upper, 0, d)}`;
}

/** V(Q) ifadesi: V(Nⱼ₋₁) + cⱼ × (Q − Nⱼ₋₁) */
export function vExpr(p: Params, t: Tier): string {
  if (t.lower === 0) return `${fmtPrice(t.price)} × Q`;
  return `${fmt(t.Vlower, 0, 4)} + ${fmtPrice(t.price)} × (Q − ${fmtQ(p, t.lower)})`;
}

/** V(Q) ifadesine sayısal Q yerleştirir */
export function vSubst(p: Params, t: Tier, Q: number): string {
  const q = fmtQ(p, Q);
  if (t.lower === 0) return `${fmtPrice(t.price)} × ${q}`;
  return `${fmt(t.Vlower, 0, 4)} + ${fmtPrice(t.price)} × (${q} − ${fmtQ(p, t.lower)})`;
}

export const COST_ITEMS: { key: keyof CostBreakdown; label: string; formula: string }[] = [
  { key: 'ordering', label: 'Sipariş verme maliyeti', formula: 'A₁D/Q' },
  { key: 'extraLot', label: 'İlave parti maliyeti', formula: 'A₂D/Q' },
  { key: 'purchase', label: 'Satın alma maliyeti', formula: 'D·V(Q)/Q' },
  { key: 'holding', label: 'Stokta bulundurma maliyeti', formula: 'i·V(Q)/2' },
  { key: 'storage', label: 'Depolama maliyeti', formula: 'h·Q/2' },
];

/** Bir maliyet kaleminin sayısal yerine koyma ifadesi */
export function costSubst(p: Params, c: CostBreakdown, key: keyof CostBreakdown): string {
  const q = fmtQ(p, c.Q);
  const D = fmtNum(p.D);
  const V = fmt(c.V, 2, 2);
  switch (key) {
    case 'ordering':
      return `${fmtNum(p.A1)} × ${D} / ${q}`;
    case 'extraLot':
      return `${fmtNum(p.A2)} × ${D} / ${q}`;
    case 'purchase':
      return `${D} × ${V} / ${q}`;
    case 'holding':
      return `${fmtNum(p.i, 6)} × ${V} / 2`;
    case 'storage':
      return `${fmtNum(p.h, 6)} × ${q} / 2`;
    default:
      return '';
  }
}

export function draftTitle(d: AnalysisDraft): string {
  return [d.productName, d.productCode].filter(Boolean).join(' · ') || 'Adsız ürün';
}

export const tierName = (j: number) => `${j}. kademe`;
export const Qo = (j: number) => `Q${sub(j)}°`;

export function Card({ title, subtitle, actions, children, className = '' }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Formula({ children }: { children: ReactNode }) {
  return <div className="formula">{children}</div>;
}
