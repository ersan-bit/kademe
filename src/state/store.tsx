import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { analyze } from '../engine/engine';
import { examplePackaging } from '../engine/examples';
import { emptyDraft, normalizeDraft, validateDraft, type AnalysisDraft, type TierDraft, type ValidationResult } from '../engine/validate';
import type { TargetMode } from '../engine/negotiation';
import { STORAGE_KEYS, draftDefaults } from './settings';
import { convertNumberString, decimalSep, type DecimalSep } from '../engine/format';
import { onLanguageChange, t, useLang } from '../i18n';

export type ScreenId = 'analiz' | 'kademeler' | 'sonuclar' | 'adimlar' | 'pazarlik' | 'senaryolar' | 'ayarlar' | 'yardim';
export const SCREEN_IDS: ScreenId[] = ['analiz', 'kademeler', 'sonuclar', 'adimlar', 'pazarlik', 'senaryolar', 'ayarlar', 'yardim'];

/** Pazarlık asistanının girdileri (analiz girdilerinden ayrı saklanır; Hesapla gerektirmez) */
export interface NegoState {
  targetMode: TargetMode;
  target: string;
  /** "Ya şöyle olursa?" kademeleri; base, hangi hesaplanmış kademelere göre hazırlandığını gösterir */
  whatIf: { base: string; tiers: TierDraft[] } | null;
}
export const NEGO_DEFAULT: NegoState = { targetMode: 'yuzde', target: '1', whatIf: null };
const NEGO_KEY = 'kademe:pazarlik:v1';

export interface Scenario {
  id: string;
  name: string;
  savedAt: string;
  draft: AnalysisDraft;
}

interface WorkState {
  draft: AnalysisDraft;
  calcDraft: AnalysisDraft | null; // son hesaplanan taslak
  calcAt: string | null;
  scenarioName: string;
  scenarioId: string | null;
}

const WORK_KEY = 'kademe:calisma:v2';
const SCEN_KEY = 'kademe:senaryolar:v1';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* depolama dolu veya kapalı: sessizce geç */
  }
}

const initialWork = (): WorkState => ({
  draft: emptyDraft(draftDefaults()),
  calcDraft: null,
  calcAt: null,
  scenarioName: '',
  scenarioId: null,
});

/** Depodaki çalışma durumunu bugünkü yapıya getirir (eski sürüm kayıtları dahil). */
function loadWork(): WorkState {
  const raw = load<Partial<WorkState> | null>(WORK_KEY, null);
  if (!raw) return initialWork();
  return {
    draft: raw.draft ? normalizeDraft(raw.draft) : initialWork().draft,
    calcDraft: raw.calcDraft ? normalizeDraft(raw.calcDraft) : null,
    calcAt: typeof raw.calcAt === 'string' ? raw.calcAt : null,
    scenarioName: typeof raw.scenarioName === 'string' ? raw.scenarioName : '',
    scenarioId: typeof raw.scenarioId === 'string' ? raw.scenarioId : null,
  };
}

/** Depodan veya yedek dosyasından gelen senaryo listesini doğrular. */
export function sanitizeScenarios(raw: unknown): Scenario[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === 'object' && (x as Scenario).draft)
    .map((x) => {
      const sc = x as Partial<Scenario>;
      return {
        id: typeof sc.id === 'string' && sc.id ? sc.id : uid(),
        name: typeof sc.name === 'string' && sc.name.trim() ? sc.name : t('store.untitled'),
        savedAt: typeof sc.savedAt === 'string' && !Number.isNaN(Date.parse(sc.savedAt)) ? sc.savedAt : new Date().toISOString(),
        draft: normalizeDraft(sc.draft),
      };
    });
}

const convertTier = (tr: TierDraft, from: DecimalSep, to: DecimalSep): TierDraft => ({
  ...tr,
  upper: convertNumberString(tr.upper, from, to),
  price: convertNumberString(tr.price, from, to),
});

/** Taslaktaki sayı metinlerini bir dilin biçiminden diğerininkine çevirir. */
export function convertDraftNumbers(d: AnalysisDraft, from: DecimalSep, to: DecimalSep): AnalysisDraft {
  if (from === to) return d;
  const c = (v: string) => convertNumberString(v, from, to);
  return { ...d, D: c(d.D), A1: c(d.A1), A2: c(d.A2), i: c(d.i), L: c(d.L), G: c(d.G), tiers: d.tiers.map((tr) => convertTier(tr, from, to)) };
}

export function analysisOf(draft: AnalysisDraft) {
  const v = validateDraft(draft);
  return v.ok && v.input ? analyze(v.input) : null;
}

export type Analysis = NonNullable<ReturnType<typeof analysisOf>>;

interface Store {
  screen: ScreenId;
  go: (s: ScreenId) => void;
  draft: AnalysisDraft;
  setDraft: (updater: (d: AnalysisDraft) => AnalysisDraft) => void;
  replaceDraft: (d: AnalysisDraft, name?: string, scenarioId?: string | null) => void;
  validation: ValidationResult;
  showErrors: boolean;
  calculate: () => boolean;
  calcDraft: AnalysisDraft | null;
  calcAt: string | null;
  analysis: Analysis | null;
  stale: boolean;
  notice: { kind: 'ok' | 'error' | 'info'; text: string } | null;
  setNotice: (n: Store['notice']) => void;
  scenarioName: string;
  setScenarioName: (n: string) => void;
  scenarioId: string | null;
  scenarios: Scenario[];
  saveScenario: (asNew: boolean) => Scenario | null;
  deleteScenario: (id: string) => void;
  deleteScenarios: (ids: string[]) => void;
  /** Yedekten gelen senaryoları ekler ("ekle") veya mevcutların yerine koyar ("degistir"); eklenen sayısını döner */
  importScenarios: (list: Scenario[], mode: 'ekle' | 'degistir') => { added: number; skipped: number };
  /** Çalışılan analizi boşaltır (Ayarlar'daki varsayılanlarla) */
  newAnalysis: () => void;
  /** Hazır örneği (Sevkiyat Kolisi) yükler ve hesaplar */
  loadExample: () => void;
  /** Bütün yerel kayıtları siler ve programı yeniden yükler */
  resetAll: () => void;
  openScenario: (id: string) => void;
  copyScenario: (id: string) => void;
  nego: NegoState;
  setNego: (updater: (n: NegoState) => NegoState) => void;
  /** Hesaplanmış analizin kademeleri yerine verilen kademelerle yeni senaryo kaydeder */
  saveAsScenario: (draft: AnalysisDraft, name: string) => Scenario;
}

const Ctx = createContext<Store | null>(null);

export const uid = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [work, setWork] = useState<WorkState>(loadWork);
  const [scenarios, setScenarios] = useState<Scenario[]>(() => sanitizeScenarios(load<unknown>(SCEN_KEY, [])));
  const [screen, setScreen] = useState<ScreenId>(() => {
    const h = location.hash.slice(1) as ScreenId;
    return SCREEN_IDS.includes(h) ? h : 'analiz';
  });
  const resetting = useRef(false);
  const [showErrors, setShowErrors] = useState(false);
  const [nego, setNegoState] = useState<NegoState>(() => {
    const raw = load<Partial<NegoState> | null>(NEGO_KEY, null);
    if (!raw) return NEGO_DEFAULT;
    return {
      targetMode: raw.targetMode === 'tutar' ? 'tutar' : 'yuzde',
      target: typeof raw.target === 'string' ? raw.target : NEGO_DEFAULT.target,
      whatIf:
        raw.whatIf && typeof raw.whatIf.base === 'string' && Array.isArray(raw.whatIf.tiers)
          ? { base: raw.whatIf.base, tiers: normalizeDraft({ tiers: raw.whatIf.tiers }).tiers }
          : null,
    };
  });
  useEffect(() => {
    if (!resetting.current) save(NEGO_KEY, nego);
  }, [nego]);
  const setNego = useCallback((updater: (n: NegoState) => NegoState) => setNegoState(updater), []);

  const saveAsScenario = useCallback((draft: AnalysisDraft, name: string): Scenario => {
    const sc: Scenario = { id: uid(), name: name.trim() || t('store.negoScenario'), savedAt: new Date().toISOString(), draft: clone(draft) };
    setScenarios((list) => [sc, ...list]);
    return sc;
  }, []);
  const [notice, setNotice] = useState<Store['notice']>(null);

  useEffect(() => {
    if (!resetting.current) save(WORK_KEY, work);
  }, [work]);
  useEffect(() => {
    if (!resetting.current) save(SCEN_KEY, scenarios);
  }, [scenarios]);

  useEffect(() => {
    const onHash = () => {
      const s = location.hash.slice(1) as ScreenId;
      if (SCREEN_IDS.includes(s)) setScreen(s);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((s: ScreenId) => {
    setScreen(s);
    if (location.hash !== `#${s}`) history.replaceState(null, '', `#${s}`);
    window.scrollTo({ top: 0 });
  }, []);

  // Dil değişince sonuçlar (birim adları, uyarılar) yeni dilde yeniden üretilir.
  const lang = useLang();
  const validation = useMemo(() => validateDraft(work.draft), [work.draft, lang]);
  const analysis = useMemo(() => (work.calcDraft ? analysisOf(work.calcDraft) : null), [work.calcDraft, lang]);

  // Dil değişince girişlere yazılmış sayılar yeni dilin biçimine çevrilir (ör. "0,1" → "0.1").
  const sepRef = useRef<DecimalSep>(decimalSep());
  useEffect(
    () =>
      onLanguageChange(() => {
        setNotice(null); // önceki dildeki bildirim kapanır
        const from = sepRef.current;
        const to = decimalSep();
        sepRef.current = to;
        if (from === to) return;
        setWork((w) => ({ ...w, draft: convertDraftNumbers(w.draft, from, to), calcDraft: w.calcDraft && convertDraftNumbers(w.calcDraft, from, to) }));
        setScenarios((list) => list.map((sc) => ({ ...sc, draft: convertDraftNumbers(sc.draft, from, to) })));
        setNegoState((n) => ({
          ...n,
          target: convertNumberString(n.target, from, to),
          whatIf: n.whatIf && { ...n.whatIf, tiers: n.whatIf.tiers.map((tr) => convertTier(tr, from, to)) },
        }));
      }),
    [],
  );
  const stale = work.calcDraft !== null && JSON.stringify(work.calcDraft) !== JSON.stringify(work.draft);

  const setDraft = useCallback((updater: (d: AnalysisDraft) => AnalysisDraft) => {
    setWork((w) => ({ ...w, draft: updater(w.draft) }));
  }, []);

  const replaceDraft = useCallback((d: AnalysisDraft, name = '', scenarioId: string | null = null) => {
    setWork((w) => ({ ...w, draft: d, scenarioName: name, scenarioId }));
    setShowErrors(false);
  }, []);

  const calculate = useCallback(() => {
    if (!validation.ok) {
      setShowErrors(true);
      const fieldErr = Object.keys(validation.fieldErrors).length > 0;
      setNotice({ kind: 'error', text: t('store.calcFailed') });
      go(fieldErr ? 'analiz' : 'kademeler');
      return false;
    }
    setShowErrors(false);
    setWork((w) => ({ ...w, calcDraft: clone(w.draft), calcAt: new Date().toISOString() }));
    setNotice({ kind: 'ok', text: t('store.calcUpdated') });
    return true;
  }, [validation, go]);

  const saveScenario = useCallback(
    (asNew: boolean): Scenario | null => {
      const name = work.scenarioName.trim() || [work.draft.productName, work.draft.productCode].filter(Boolean).join(' / ') || t('store.untitled');
      const existing = !asNew && work.scenarioId ? scenarios.find((s) => s.id === work.scenarioId) : undefined;
      const sc: Scenario = {
        id: existing ? existing.id : uid(),
        name,
        savedAt: new Date().toISOString(),
        draft: clone(work.draft),
      };
      setScenarios((list) => (existing ? list.map((s) => (s.id === sc.id ? sc : s)) : [sc, ...list]));
      setWork((w) => ({ ...w, scenarioId: sc.id, scenarioName: name }));
      return sc;
    },
    [work, scenarios],
  );

  const deleteScenario = useCallback((id: string) => {
    setScenarios((list) => list.filter((s) => s.id !== id));
    setWork((w) => (w.scenarioId === id ? { ...w, scenarioId: null } : w));
  }, []);

  const deleteScenarios = useCallback((ids: string[]) => {
    const set = new Set(ids);
    setScenarios((list) => list.filter((s) => !set.has(s.id)));
    setWork((w) => (w.scenarioId && set.has(w.scenarioId) ? { ...w, scenarioId: null } : w));
  }, []);

  const importScenarios = useCallback(
    (list: Scenario[], mode: 'ekle' | 'degistir') => {
      if (mode === 'degistir') {
        setScenarios(list.map(clone));
        setWork((w) => (w.scenarioId && !list.some((x) => x.id === w.scenarioId) ? { ...w, scenarioId: null } : w));
        return { added: list.length, skipped: 0 };
      }
      const have = new Set(scenarios.map((x) => x.id));
      const fresh = list.filter((x) => !have.has(x.id));
      setScenarios((cur) => [...fresh.map(clone), ...cur]);
      return { added: fresh.length, skipped: list.length - fresh.length };
    },
    [scenarios],
  );

  const newAnalysis = useCallback(() => {
    setWork({ ...initialWork(), draft: emptyDraft(draftDefaults()) });
    setShowErrors(false);
    setNotice({ kind: 'info', text: t('store.newAnalysis') });
    go('analiz');
  }, [go]);

  const loadExample = useCallback(() => {
    const d = examplePackaging();
    setWork({ draft: d, calcDraft: clone(d), calcAt: new Date().toISOString(), scenarioName: t('store.exampleName'), scenarioId: null });
    setShowErrors(false);
    setNotice({ kind: 'info', text: t('store.exampleLoaded') });
    go('sonuclar');
  }, [go]);

  const resetAll = useCallback(() => {
    resetting.current = true;
    try {
      STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* depolama kapalı */
    }
    location.hash = '';
    location.reload();
  }, []);

  const openScenario = useCallback(
    (id: string) => {
      const sc = scenarios.find((s) => s.id === id);
      if (!sc) return;
      setWork((w) => ({ ...w, draft: clone(sc.draft), scenarioName: sc.name, scenarioId: sc.id, calcDraft: clone(sc.draft), calcAt: new Date().toISOString() }));
      setShowErrors(false);
      setNotice({ kind: 'info', text: t('store.opened', { name: sc.name }) });
      go('sonuclar');
    },
    [scenarios, go],
  );

  const copyScenario = useCallback(
    (id: string) => {
      const sc = scenarios.find((s) => s.id === id);
      if (!sc) return;
      setWork((w) => ({ ...w, draft: clone(sc.draft), scenarioName: t('store.copyName', { name: sc.name }), scenarioId: null }));
      setShowErrors(false);
      setNotice({ kind: 'info', text: t('store.copied', { name: sc.name }) });
      go('analiz');
    },
    [scenarios, go],
  );

  const value: Store = {
    screen,
    go,
    draft: work.draft,
    setDraft,
    replaceDraft,
    validation,
    showErrors,
    calculate,
    calcDraft: work.calcDraft,
    calcAt: work.calcAt,
    analysis,
    stale,
    notice,
    setNotice,
    scenarioName: work.scenarioName,
    setScenarioName: (n) => setWork((w) => ({ ...w, scenarioName: n })),
    scenarioId: work.scenarioId,
    scenarios,
    saveScenario,
    deleteScenario,
    deleteScenarios,
    importScenarios,
    newAnalysis,
    loadExample,
    resetAll,
    openScenario,
    copyScenario,
    nego,
    setNego,
    saveAsScenario,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
