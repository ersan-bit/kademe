import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const KEY = 'kademe:tema';
const listeners = new Set<() => void>();

declare global {
  interface Window {
    kademeSetTheme?: (t: Theme) => void;
    kademeGetTheme?: () => Theme;
    kademeDesktop?: {
      themeChanged: (t: Theme) => void;
      setLanguage?: (strings: Record<string, string>) => void;
      savePdf?: (fileName: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
      saveFile?: (req: { fileName: string; data: Uint8Array; kind: 'xlsx' | 'json' }) => Promise<{ ok: boolean; path?: string; error?: string }>;
    };
    kademeExportPdf?: () => void;
    kademeExportExcel?: () => void;
    kademeGo?: (screen: string) => void;
  }
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* depolama kapalı */
  }
  window.kademeDesktop?.themeChanged(t);
  listeners.forEach((l) => l());
}

/** Kayıtlı temayı ilk çizimden önce uygular ve masaüstü menüsü için erişim noktası açar. */
export function initTheme() {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* depolama kapalı */
  }
  document.documentElement.dataset.theme = saved === 'dark' ? 'dark' : 'light';
  window.kademeSetTheme = setTheme;
  window.kademeGetTheme = getTheme;
  window.kademeDesktop?.themeChanged(getTheme());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme);
}
