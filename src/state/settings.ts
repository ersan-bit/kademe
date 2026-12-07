// Program ayarları: bu bilgisayarda (yerel depoda) saklanır. Tema ayrıca theme.ts'tedir.
import { useSyncExternalStore } from 'react';
import type { Currency, Unit } from '../engine/types';
import { CURRENCY_LABEL, unitDef } from '../engine/types';
import { setMoneyDigits } from '../engine/format';
import type { DraftDefaults } from '../engine/validate';
import { isLang, setLanguage, type Lang } from '../i18n';

export type SidebarStart = 'son' | 'acik' | 'kapali';

export interface Settings {
  /** Arayüz dili (ekranlar, raporlar, Excel ve menüler) */
  language: Lang;
  /** Geçiş ve açılma animasyonlarını kapatır */
  reduceMotion: boolean;
  /** Yan menüde "Hesap adımları" sekmesi gösterilsin mi? */
  showSteps: boolean;
  /** Program açılışında yan menünün durumu */
  sidebarStart: SidebarStart;
  /** Yeni analiz varsayılanları */
  defaultUnit: Unit;
  defaultCustomUnitLabel: string;
  defaultCurrency: Currency;
  /** Rapor bilgileri (PDF ve Excel) */
  preparedBy: string;
  organization: string;
  /** Para tutarlarının ondalık hane sayısı (ekran, PDF ve Excel) */
  moneyDigits: 0 | 2;
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'tr',
  reduceMotion: false,
  showSteps: true,
  sidebarStart: 'son',
  defaultUnit: 'adet',
  defaultCustomUnitLabel: '',
  defaultCurrency: 'TRY',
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
    language: isLang(r.language) ? r.language : d.language,
    reduceMotion: typeof r.reduceMotion === 'boolean' ? r.reduceMotion : d.reduceMotion,
    showSteps: typeof r.showSteps === 'boolean' ? r.showSteps : d.showSteps,
    sidebarStart: r.sidebarStart === 'acik' || r.sidebarStart === 'kapali' || r.sidebarStart === 'son' ? r.sidebarStart : d.sidebarStart,
    defaultUnit: r.defaultUnit === 'ozel' || unitDef(String(r.defaultUnit)) ? (r.defaultUnit as Unit) : d.defaultUnit,
    defaultCustomUnitLabel: str(r.defaultCustomUnitLabel, d.defaultCustomUnitLabel, 16),
    defaultCurrency: typeof r.defaultCurrency === 'string' && r.defaultCurrency in CURRENCY_LABEL ? (r.defaultCurrency as Currency) : d.defaultCurrency,
    preparedBy: str(r.preparedBy, d.preparedBy),
    organization: str(r.organization, d.organization),
    moneyDigits: r.moneyDigits === 0 ? 0 : 2,
  };
}

function apply(s: Settings) {
  document.documentElement.dataset.motion = s.reduceMotion ? 'reduced' : 'full';
  setMoneyDigits(s.moneyDigits);
}

/** Ayarları yükler ve kayıtlı dili etkinleştirir (dil dosyası yüklenene kadar bekler). */
export async function initSettings(): Promise<void> {
  try {
    const raw = localStorage.getItem(KEY);
    current = sanitizeSettings(raw ? JSON.parse(raw) : {});
  } catch {
    current = DEFAULT_SETTINGS;
  }
  apply(current);
  await setLanguage(current.language).catch(() => setLanguage('tr'));
}

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  const before = current.language;
  current = sanitizeSettings({ ...current, ...patch });
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* depolama kapalı */
  }
  apply(current);
  listeners.forEach((l) => l());
  if (current.language !== before) void setLanguage(current.language);
}

export function resetSettings() {
  updateSettings({ ...DEFAULT_SETTINGS, language: current.language });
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
    currency: s.defaultCurrency,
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
export const STORAGE_KEYS = ['kademe:calisma:v2', 'kademe:senaryolar:v1', 'kademe:pazarlik:v1', KEY, MENU_KEY, 'kademe:tema'];
