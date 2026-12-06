// Yönetici raporu için ek hesap: talep duyarlılığı.
// Bütün hesaplar aynı K(Q) fonksiyonunu (costAt) ve aynı çözüm yöntemini (optimize) kullanır.

import { costAt, optimize, tierFor } from './engine';
import type { Params } from './types';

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
