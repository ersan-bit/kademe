// Yeniden sipariş noktası ve stok seviyesi (testere dişi) verileri.
//
//   d = D/G             günlük talep (G: yıllık çalışma günü)
//   T = Q/d = G·Q/D     siparişler arası süre (gün)
//   R = d·L = D·L/G     yeniden sipariş noktası (stok pozisyonu = eldeki + yoldaki)
//
// Sayılabilir birimlerde R yukarı yuvarlanır (⌈R⌉): stoksuz kalmaya izin verilmediğinden
// sipariş, teslim süresindeki talebi karşılayacak düzeyde verilir. L > T ise teslim süresi
// boyunca birden çok sipariş yoldadır: m = ⌊R/Q⌋ sipariş yolda, eldeki stok R − m·Q olur.

import type { Params } from './types';

export interface ReorderInfo {
  /** G: yıllık çalışma günü */
  yearDays: number;
  /** d = D/G (birim/gün) */
  daily: number;
  /** T = G·Q/D (gün) */
  cycleDays: number;
  /** L (gün) */
  leadDays: number;
  /** D·L/G: teslim süresindeki talep (yuvarlanmamış) */
  leadDemand: number;
  /** R: yeniden sipariş noktası, stok pozisyonu olarak (sayılabilir birimde ⌈D·L/G⌉) */
  R: number;
  /** R yukarı yuvarlandı mı */
  rounded: boolean;
  /** m = ⌊R/Q⌋: sipariş verildiği anda yoldaki sipariş sayısı */
  inTransit: number;
  /** R − m·Q: sipariş verildiği andaki eldeki stok */
  onHand: number;
}

/** Siparişler arası süre T = G·Q/D (gün) */
export function cycleDays(params: Params, Q: number): number {
  return (params.yearDays * Q) / params.D;
}

/** Teslim süresi girilmediyse null döner. */
export function reorderPoint(params: Params, Q: number): ReorderInfo | null {
  if (params.leadDays === null) return null;
  const G = params.yearDays;
  const L = params.leadDays;
  const leadDemand = (params.D * L) / G;
  const R = params.integer ? Math.ceil(leadDemand - 1e-9) : leadDemand;
  const inTransit = Math.floor(R / Q + 1e-9);
  const onHand = Math.max(0, R - inTransit * Q);
  return {
    yearDays: G,
    daily: params.D / G,
    cycleDays: cycleDays(params, Q),
    leadDays: L,
    leadDemand,
    R,
    rounded: params.integer && Math.abs(R - leadDemand) > 1e-9,
    inTransit,
    onHand,
  };
}

export interface StockSeries {
  /** Testere dişi: (gün, stok) noktaları; teslim anında dikey sıçrama aynı günde iki noktadır */
  points: { t: number; stock: number }[];
  /** Gösterilen süre (gün) */
  horizon: number;
  /** Gösterilen sipariş dönemi sayısı */
  cycles: number;
  /** Bir yılın tamamı mı gösteriliyor */
  fullYear: boolean;
  /** Sipariş verme anları (eldeki stok R − m·Q düzeyine indiğinde) */
  orders: { t: number; stock: number }[];
}

/** Bir yıldaki sipariş sayısı bunu aşarsa grafik ilk MAX_SHOWN dönemi gösterir */
export const FULL_YEAR_MAX_ORDERS = 24;
export const MAX_SHOWN = 12;

/**
 * Stok seviyesi grafiği: başlangıçta Q, günlük d hızıyla azalır, sıfıra inince yeni parti gelir.
 * Yılda en çok 24 sipariş varsa bir yıl, daha fazlaysa ilk 12 sipariş dönemi gösterilir.
 */
export function stockSeries(params: Params, Q: number): StockSeries {
  const T = cycleDays(params, Q);
  const perYear = params.D / Q;
  const fullYear = perYear <= FULL_YEAR_MAX_ORDERS;
  const horizon = fullYear ? params.yearDays : MAX_SHOWN * T;
  const points: StockSeries['points'] = [{ t: 0, stock: Q }];
  let k = 1;
  for (; k * T < horizon - 1e-9; k++) {
    points.push({ t: k * T, stock: 0 }, { t: k * T, stock: Q });
  }
  // son dönem: ufuk sonundaki stok
  const lastStart = (k - 1) * T;
  points.push({ t: horizon, stock: Math.max(0, Q - (horizon - lastStart) * (params.D / params.yearDays)) });

  const orders: StockSeries['orders'] = [];
  const rp = reorderPoint(params, Q);
  if (rp) {
    const d = rp.daily;
    // Her dönemde eldeki stok R − m·Q düzeyine indiğinde sipariş verilir.
    for (let n = 0; n * T < horizon + 1e-9; n++) {
      const t = n * T + (Q - rp.onHand) / d;
      if (t <= horizon + 1e-9 && rp.onHand < Q - 1e-9) orders.push({ t, stock: rp.onHand });
    }
  }
  return { points, horizon, cycles: Math.ceil(horizon / T - 1e-9), fullYear, orders };
}
