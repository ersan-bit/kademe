// Program ayarları: bu bilgisayarda (yerel depoda) saklanır. Tema ayrıca theme.ts'tedir.
import { useSyncExternalStore } from 'react';
import type { Currency, HPeriod, Unit } from '../engine/types';
import { CURRENCY_LABEL, unitDef } from '../engine/types';
import { setMoneyDigits } from '../engine/format';
import type { DraftDefaults } from '../engine/validate';

export type SidebarStart = 'son' | 'acik' | 'kapali';

export interface Settings {
  /** Geçiş ve açılma animasyonlarını kapatır */
  reduceMotion: boolean;
  /** Program açılışında yan menünün durumu */
  sidebarStart: SidebarStart;
  /** Yeni analiz varsayılanları */
  defaultUnit: Unit;
  defaultCustomUnitLabel: string;
  defaultCustomUnitStep: string;
  defaultCurrency: Currency;
  defaultHPeriod: HPeriod;
  /** Rapor bilgileri (PDF ve Excel) */
  preparedBy: string;
  organization: string;
  /** Para tutarlarının ondalık hane sayısı (ekran, PDF ve Excel) */
  moneyDigits: 0 | 2;
}

export const DEFAULT_SETTINGS: Settings = {
  reduceMotion: false,
  sidebarStart: 'son',
  defaultUnit: 'adet',
  defaultCustomUnitLabel: '',
  defaultCustomUnitStep: '1',
  defaultCurrency: 'TRY',
  defaultHPeriod: 'yillik',
  preparedBy: '',
  organization: '',
  moneyDigits: 2,
};

const KEY = 'kademe:ayarlar:v1';
const MENU_KEY = 'kademe:menu';
const listeners = new Set<() => void>();
let current: Settings = DEFAULT_SETTINGS;

/** Depodan veya yedek dosyasından gelen değeri güvenli ayarlara çevirir. */
export function sanitizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  const str = (v: unknown, fb: string, max = 120) => (typeof v === 'string' ? v.slice(0, max) : fb);
  const d = DEFAULT_SETTINGS;
  return {
    reduceMotion: typeof r.reduceMotion === 'boolean' ? r.reduceMotion : d.reduceMotion,
    sidebarStart: r.sidebarStart === 'acik' || r.sidebarStart === 'kapali' || r.sidebarStart === 'son' ? r.sidebarStart : d.sidebarStart,
    defaultUnit: r.defaultUnit === 'ozel' || unitDef(String(r.defaultUnit)) ? (r.defaultUnit as Unit) : d.defaultUnit,
    defaultCustomUnitLabel: str(r.defaultCustomUnitLabel, d.defaultCustomUnitLabel, 16),
    defaultCustomUnitStep: str(r.defaultCustomUnitStep, d.defaultCustomUnitStep, 12),
    defaultCurrency: typeof r.defaultCurrency === 'string' && r.defaultCurrency in CURRENCY_LABEL ? (r.defaultCurrency as Currency) : d.defaultCurrency,
    defaultHPeriod: r.defaultHPeriod === 'aylik' ? 'aylik' : 'yillik',
    preparedBy: str(r.preparedBy, d.preparedBy),
    organization: str(r.organization, d.organization),
    moneyDigits: r.moneyDigits === 0 ? 0 : 2,
  };
}

function apply(s: Settings) {
  document.documentElement.dataset.motion = s.reduceMotion ? 'reduced' : 'full';
  setMoneyDigits(s.moneyDigits);
}

export function initSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    current = sanitizeSettings(raw ? JSON.parse(raw) : {});
  } catch {
    current = DEFAULT_SETTINGS;
  }
  apply(current);
}

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = sanitizeSettings({ ...current, ...patch });
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* depolama kapalı */
  }
  apply(current);
  listeners.forEach((l) => l());
}

export function resetSettings() {
  updateSettings(DEFAULT_SETTINGS);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings);
}

export function draftDefaults(s: Settings = current): DraftDefaults {
  return {
    unit: s.defaultUnit,
    customUnitLabel: s.defaultCustomUnitLabel,
    customUnitStep: s.defaultCustomUnitStep,
    currency: s.defaultCurrency,
    hPeriod: s.defaultHPeriod,
  };
}

// ---------------------------------------------------------------------------
// Yan menünün açık/kapalı durumu

export function initialSidebarCollapsed(): boolean {
  if (current.sidebarStart === 'acik') return false;
  if (current.sidebarStart === 'kapali') return true;
  try {
    return localStorage.getItem(MENU_KEY) === 'kapali';
  } catch {
    return false;
  }
}

export function rememberSidebar(collapsed: boolean) {
  try {
    localStorage.setItem(MENU_KEY, collapsed ? 'kapali' : 'acik');
  } catch {
    /* depolama kapalı */
  }
}

/** Bütün yerel kayıtlar (Ayarlar > Veri yönetimi > Sıfırla) */
export const STORAGE_KEYS = ['kademe:calisma:v2', 'kademe:senaryolar:v1', KEY, MENU_KEY, 'kademe:tema'];
