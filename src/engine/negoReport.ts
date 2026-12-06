// Pazarlık asistanının ekran, PDF ve Excel için ortak sonuçları.

import { analyze, optimize } from './engine';
import { parseTrNumber } from './format';
import {
  targetBoundary,
  targetCost,
  targetPrice,
  tierSwitchPrice,
  type BoundaryTarget,
  type PriceTarget,
  type TargetMode,
  type TierSwitch,
} from './negotiation';
import type { Params } from './types';
import { validateDraft, type AnalysisDraft, type TierDraft } from './validate';

export interface NegoSummary {
  K0: number;
  /** Hedef geçerliyse hedef yıllık maliyet, değilse null */
  Kt: number | null;
  /** Hedef tasarruf (para/yıl) */
  saving: number | null;
  targetError: string | null;
  prices: PriceTarget[];
  boundaries: BoundaryTarget[];
  switches: TierSwitch[];
}

export function negoSummary(params: Params, targetMode: TargetMode, target: string): NegoSummary {
  const K0 = optimize(params).best.cost.total;
  const v = parseTrNumber(target);
  let Kt: number | null = null;
  let targetError: string | null = null;
  if (v === null) targetError = 'Hedef tasarrufu giriniz.';
  else if (Number.isNaN(v)) targetError = 'Geçerli bir sayı giriniz (ör. 1,5).';
  else {
    Kt = targetCost(K0, targetMode, v);
    if (Kt === null) targetError = targetMode === 'yuzde' ? 'Hedef %0 ile %100 arasında olmalı.' : 'Hedef sıfırdan büyük ve yıllık toplam maliyetten küçük olmalı.';
  }
  return {
    K0,
    Kt,
    saving: Kt === null ? null : K0 - Kt,
    targetError,
    prices: Kt === null ? [] : params.tiers.map((t) => targetPrice(params, t.j, Kt as number)),
    boundaries:
      Kt === null
        ? []
        : params.tiers
            .filter((t) => t.upper !== null)
            .map((t) => targetBoundary(params, t.j, Kt as number))
            .filter((b): b is BoundaryTarget => b !== null),
    switches: params.tiers.map((t) => tierSwitchPrice(params, t.j)),
  };
}

/** "Ya şöyle olursa?": hesaplanmış taslağın kademeleri yerine verilen kademelerle çözüm */
export function whatIfOf(calcDraft: AnalysisDraft, tiers: TierDraft[]) {
  const draft: AnalysisDraft = { ...calcDraft, tiers };
  const validation = validateDraft(draft);
  const analysis = validation.ok && validation.input ? analyze(validation.input) : null;
  return { draft, validation, analysis };
}

/** Kademe taslaklarının karşılaştırma anahtarı (yalnız sınır ve fiyat) */
export const tiersKey = (tiers: TierDraft[]) => JSON.stringify(tiers.map((t) => [t.upper.trim(), t.unlimited, t.price.trim()]));
