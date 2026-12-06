// Yönetici raporu için ek hesaplar: esneklik aralığı ve talep duyarlılığı.
// Bütün hesaplar aynı K(Q) fonksiyonunu (costAt) ve aynı çözüm yöntemini (optimize) kullanır.

import { costAt, optimize, tierFor } from './engine';
import type { Params } from './types';

export interface FlexRange {
  /** İzin verilen artış oranı (ör. 0,005 = %0,5) */
  pct: number;
  /** İzin verilen en yüksek yıllık maliyet K(Q*)·(1 + pct) */
  limit: number;
  /** Yıllık maliyetin limit içinde kaldığı, Q*'ı içeren sipariş miktarı aralığı */
  lo: number;
  hi: number;
  Klo: number;
  Khi: number;
}

/**
 * K(Q) ≤ K(Q*)·(1 + pct) koşulunu sağlayan ve Q*'ı içeren kesintisiz aralığı bulur.
 * Artımlı indirimde V(Q) sürekli olduğundan K(Q) da süreklidir; Q*'dan iki yöne
 * küçük adımlarla ilerlenir, sınır ikiye bölme ile daraltılır. Sayılabilir birimlerde
 * sınırlar aralığın içindeki tam sayılara yuvarlanır.
 */
export function flexRange(params: Params, Qstar: number, pct: number): FlexRange {
  const K = (q: number) => costAt(params, q).total;
  const limit = K(Qstar) * (1 + pct);
  const inside = (q: number) => K(q) <= limit;

  const edge = (dir: 1 | -1): number => {
    const ratio = 1.001;
    let inQ = Qstar;
    let outQ: number | null = null;
    for (let k = 1; k <= 25000; k++) {
      const q = dir === 1 ? Qstar * ratio ** k : Qstar / ratio ** k;
      if (!inside(q)) {
        outQ = q;
        break;
      }
      inQ = q;
    }
    if (outQ === null) return inQ;
    let out: number = outQ;
    for (let n = 0; n < 80; n++) {
      const mid: number = (inQ + out) / 2;
      if (inside(mid)) inQ = mid;
      else out = mid;
    }
    return inQ;
  };

  let lo = edge(-1);
  let hi = edge(1);
  if (params.integer) {
    lo = Math.max(1, Math.ceil(lo - 1e-9));
    hi = Math.floor(hi + 1e-9);
    while (lo < Qstar && !inside(lo)) lo++;
    while (hi > Qstar && !inside(hi)) hi--;
  }
  return { pct, limit, lo, hi, Klo: K(lo), Khi: K(hi) };
}

export interface DemandRow {
  /** Talep çarpanı (ör. 0,9 = %10 azalış) */
  factor: number;
  D: number;
  Q: number;
  tierJ: number;
  ordersPerYear: number;
  total: number;
  /** Önerilen miktar değiştirilmeden sipariş verilmeye devam edilirse yıllık maliyet */
  keepTotal: number;
  /** Önerilen miktarı yeni talebe göre güncellemenin yıllık kazancı */
  gain: number;
}

/** Diğer bütün girdiler aynıyken talep çarpanlarına göre yeni Q*, kademe ve K(Q*). */
export function demandSensitivity(params: Params, Qstar: number, factors = [0.8, 0.9, 1, 1.1, 1.2]): DemandRow[] {
  return factors.map((factor) => {
    const p: Params = { ...params, D: params.D * factor };
    const r = optimize(p);
    const keepTotal = costAt(p, Qstar).total;
    return {
      factor,
      D: p.D,
      Q: r.best.Q,
      tierJ: tierFor(p, r.best.Q).j,
      ordersPerYear: r.best.cost.ordersPerYear,
      total: r.best.cost.total,
      keepTotal,
      gain: keepTotal - r.best.cost.total,
    };
  });
}
