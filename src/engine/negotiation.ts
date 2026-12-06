// Pazarlık asistanı: tek bir kademenin fiyatı veya sınırı değişirse en iyi çözüm nasıl değişir?
//
// Artımlı indirimde V(Q) her Q için cⱼ'de artan, Nⱼ'de (cⱼ₊₁ ≤ cⱼ iken) artandır. Bu yüzden
// en düşük yıllık maliyet K* = min K(Q) de cⱼ ve Nⱼ'de azalmayan, sürekli bir fonksiyondur;
// hedef değerler ikiye bölme ile bulunur. Bütün hesaplar programın aynı çözüm yöntemini
// (optimize) kullanır; fiyat sıralaması (cⱼ₊₁ ≤ cⱼ) ve sınır sıralaması (Nⱼ₋₁ < Nⱼ) korunur.

import { buildParams, optimize, tierFor } from './engine';
import type { Params, TierInput } from './types';

/** Parametrelerin kademelerini değiştirip yeniden kurar (Vⱼ, F yeniden hesaplanır). */
export function withTiers(params: Params, tiers: TierInput[]): Params {
  return buildParams({
    unit: params.unit,
    unitLabel: params.unitLabel,
    integer: params.integer,
    currency: params.currency,
    D: params.D,
    A1: params.A1,
    A2: params.A2,
    iPercent: params.iPercent,
    stockBasis: params.stockBasis,
    tiers,
    leadDays: params.leadDays,
    yearDays: params.yearDays,
  });
}

const tierInputs = (p: Params): TierInput[] => p.tiers.map((t) => ({ upper: t.upper, price: t.price }));

export interface Solution {
  Q: number;
  tierJ: number;
  total: number;
}

function solve(p: Params): Solution {
  const r = optimize(p);
  return { Q: r.best.Q, tierJ: tierFor(p, r.best.Q).j, total: r.best.cost.total };
}

/** j. kademenin fiyatı c olunca (diğerleri aynı) en iyi çözüm */
export function solveWithPrice(params: Params, j: number, c: number): Solution {
  const t = tierInputs(params);
  t[j - 1] = { ...t[j - 1], price: c };
  return solve(withTiers(params, t));
}

/** j. kademenin üst sınırı N olunca (diğerleri aynı) en iyi çözüm */
export function solveWithUpper(params: Params, j: number, N: number): Solution {
  const t = tierInputs(params);
  t[j - 1] = { ...t[j - 1], upper: N };
  return solve(withTiers(params, t));
}

/** Fiyat gösterimdeki hassasiyet (4 ondalık); hedef fiyat aşağı yuvarlanır ki hedef kesin tutsun */
const PRICE_STEP = 1e-4;
const floorPrice = (c: number) => Math.floor(c / PRICE_STEP + 1e-9) * PRICE_STEP;

/** j. kademe fiyatının inebileceği en düşük değer: sonraki kademenin fiyatı (son kademede sıfıra yakın) */
function priceFloor(params: Params, j: number): number {
  const next = params.tiers[j];
  return next ? next.price : PRICE_STEP;
}

export interface PriceTarget {
  j: number;
  current: number;
  /** Hedefe ulaşmak için j. kademenin fiyatı en fazla bu olmalı; ulaşılamıyorsa null */
  price: number | null;
  /** Fiyat en alt sınırına (sonraki kademenin fiyatına) inerse elde edilebilecek en yüksek yıllık kazanç */
  maxSaving: number;
  /** Hedef fiyatta yeni çözüm */
  solution: Solution | null;
}

/**
 * Yıllık maliyeti en fazla Kt'ye indirmek için j. kademenin fiyatı en fazla ne olmalı?
 * Diğer kademeler değişmez; fiyat sonraki kademenin fiyatının altına inemez.
 */
export function targetPrice(params: Params, j: number, Kt: number): PriceTarget {
  const current = params.tiers[j - 1].price;
  const K0 = solve(params).total;
  const lo0 = priceFloor(params, j);
  const atFloor = solveWithPrice(params, j, lo0);
  const maxSaving = Math.max(0, K0 - atFloor.total);
  if (atFloor.total > Kt + 1e-9) return { j, current, price: null, maxSaving, solution: null };
  if (K0 <= Kt + 1e-9) return { j, current, price: current, maxSaving, solution: solve(params) };
  let lo = lo0; // K ≤ Kt
  let hi = current; // K > Kt
  for (let n = 0; n < 70; n++) {
    const mid = (lo + hi) / 2;
    if (solveWithPrice(params, j, mid).total <= Kt) lo = mid;
    else hi = mid;
  }
  let price = Math.max(lo0, floorPrice(lo));
  let sol = solveWithPrice(params, j, price);
  // Yuvarlamadan sonra hedef tutmazsa bir adım daha in
  while (sol.total > Kt + 1e-9 && price - PRICE_STEP >= lo0 - 1e-12) {
    price = floorPrice(price - PRICE_STEP);
    sol = solveWithPrice(params, j, price);
  }
  return { j, current, price, maxSaving, solution: sol };
}

export interface TierSwitch {
  j: number;
  current: number;
  /** 'oneri': öneri bu kademede; 'gecis': fiyat eşiğe inerse öneri bu kademeye geçer; 'yok': fiyat sıralaması korunarak geçilmez */
  kind: 'oneri' | 'gecis' | 'yok';
  /** gecis: öneriyi bu kademeye taşıyan en yüksek fiyat; oneri: önerinin bu kademede kaldığı en yüksek fiyat (üst sınır önceki kademenin fiyatı) */
  price: number | null;
  /** oneri: fiyat önceki kademenin fiyatına kadar çıksa da öneri bu kademede kalıyor mu */
  holdsToCap: boolean;
  solution: Solution | null;
}

/**
 * Kademeyi seçilir kılan fiyat. Öneri dışındaki kademeler için: fiyat en fazla ne olursa
 * öneri bu kademe aralığına geçer? Önerinin kademesi için: fiyat en fazla ne olursa öneri
 * bu kademede kalır?
 */
export function tierSwitchPrice(params: Params, j: number): TierSwitch {
  const base = solve(params);
  const current = params.tiers[j - 1].price;
  if (base.tierJ === j) {
    const prev = params.tiers[j - 2];
    if (!prev) return { j, current, kind: 'oneri', price: null, holdsToCap: false, solution: base };
    const cap = prev.price;
    const atCap = solveWithPrice(params, j, cap);
    if (atCap.tierJ === j) return { j, current, kind: 'oneri', price: cap, holdsToCap: true, solution: atCap };
    let lo = current; // öneri j'de
    let hi = cap; // öneri j'de değil
    for (let n = 0; n < 70; n++) {
      const mid = (lo + hi) / 2;
      if (solveWithPrice(params, j, mid).tierJ === j) lo = mid;
      else hi = mid;
    }
    const price = floorPrice(lo);
    return { j, current, kind: 'oneri', price, holdsToCap: false, solution: solveWithPrice(params, j, price) };
  }

  // Fiyatı mevcut değerden alt sınıra kadar tarayıp önerinin bu kademeye geçtiği ilk fiyatı bul
  const floor = priceFloor(params, j);
  const STEPS = 200;
  let prevC = current;
  for (let s = 1; s <= STEPS; s++) {
    const c = current - ((current - floor) * s) / STEPS;
    if (solveWithPrice(params, j, c).tierJ === j) {
      let lo = c; // geçiş var
      let hi = prevC; // geçiş yok
      for (let n = 0; n < 70; n++) {
        const mid = (lo + hi) / 2;
        if (solveWithPrice(params, j, mid).tierJ === j) lo = mid;
        else hi = mid;
      }
      let price = Math.max(floor, floorPrice(lo));
      let sol = solveWithPrice(params, j, price);
      while (sol.tierJ !== j && price - PRICE_STEP >= floor - 1e-12) {
        price = floorPrice(price - PRICE_STEP);
        sol = solveWithPrice(params, j, price);
      }
      if (sol.tierJ === j) return { j, current, kind: 'gecis', price, holdsToCap: false, solution: sol };
      break;
    }
    prevC = c;
  }
  return { j, current, kind: 'yok', price: null, holdsToCap: false, solution: null };
}

export interface BoundaryTarget {
  /** Değişen sınır: Nⱼ (j. kademenin üst sınırı, j + 1. kademenin başladığı miktar) */
  j: number;
  current: number;
  /** Hedefe ulaşmak için Nⱼ en fazla bu olmalı; ulaşılamıyorsa null */
  upper: number | null;
  /** Sınır en alt değerine inerse elde edilebilecek en yüksek yıllık kazanç */
  maxSaving: number;
  /** Sınırın inebileceği en düşük değer (Nⱼ₋₁'in hemen üstü) */
  minUpper: number;
  solution: Solution | null;
}

/**
 * Yıllık maliyeti en fazla Kt'ye indirmek için Nⱼ sınırı en fazla ne olmalı?
 * Yalnız son kademe dışındaki (üst sınırı olan) kademeler için; Nⱼ, Nⱼ₋₁'in üstünde kalır.
 */
export function targetBoundary(params: Params, j: number, Kt: number): BoundaryTarget | null {
  const t = params.tiers[j - 1];
  if (t.upper === null) return null;
  const current = t.upper;
  const K0 = solve(params).total;
  const minUpper = params.integer ? t.lower + 1 : t.lower + Math.max(1e-3, (current - t.lower) * 1e-6);
  if (minUpper > current) return { j, current, upper: null, maxSaving: 0, minUpper: current, solution: null };
  const atMin = solveWithUpper(params, j, minUpper);
  const maxSaving = Math.max(0, K0 - atMin.total);
  if (atMin.total > Kt + 1e-9) return { j, current, upper: null, maxSaving, minUpper, solution: null };
  if (K0 <= Kt + 1e-9) return { j, current, upper: current, maxSaving, minUpper, solution: solve(params) };
  let lo = minUpper; // K ≤ Kt
  let hi = current; // K > Kt
  if (params.integer) {
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (solveWithUpper(params, j, mid).total <= Kt) lo = mid;
      else hi = mid;
    }
  } else {
    for (let n = 0; n < 70; n++) {
      const mid = (lo + hi) / 2;
      if (solveWithUpper(params, j, mid).total <= Kt) lo = mid;
      else hi = mid;
    }
    // gösterim hassasiyetine (3 ondalık) aşağı yuvarla
    lo = Math.max(minUpper, Math.floor(lo * 1000) / 1000);
  }
  return { j, current, upper: lo, maxSaving, minUpper, solution: solveWithUpper(params, j, lo) };
}

/** Hedef: yıllık tutar (para/yıl) veya mevcut K(Q*)'ın yüzdesi */
export type TargetMode = 'tutar' | 'yuzde';

/** Hedef tasarruftan hedef yıllık maliyeti Kt hesaplar; geçersiz hedefte null */
export function targetCost(K0: number, mode: TargetMode, value: number): number | null {
  if (!(value > 0)) return null;
  const saving = mode === 'yuzde' ? (K0 * value) / 100 : value;
  if (!(saving < K0)) return null;
  return K0 - saving;
}
