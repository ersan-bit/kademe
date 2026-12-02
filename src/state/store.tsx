import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { analyze } from '../engine/engine';
import { emptyDraft, validateDraft, type AnalysisDraft, type ValidationResult } from '../engine/validate';

export type ScreenId = 'analiz' | 'kademeler' | 'sonuclar' | 'adimlar' | 'senaryolar';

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
  draft: emptyDraft(),
  calcDraft: null,
  calcAt: null,
  scenarioName: '',
  scenarioId: null,
});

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
  openScenario: (id: string) => void;
  copyScenario: (id: string) => void;
}

const Ctx = createContext<Store | null>(null);

const uid = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [work, setWork] = useState<WorkState>(() => ({ ...initialWork(), ...load<Partial<WorkState>>(WORK_KEY, {}) }));
  const [scenarios, setScenarios] = useState<Scenario[]>(() => load<Scenario[]>(SCEN_KEY, []));
  const [screen, setScreen] = useState<ScreenId>(() => (location.hash.slice(1) as ScreenId) || 'analiz');
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<Store['notice']>(null);

  useEffect(() => save(WORK_KEY, work), [work]);
  useEffect(() => save(SCEN_KEY, scenarios), [scenarios]);

  useEffect(() => {
    const onHash = () => {
      const s = location.hash.slice(1) as ScreenId;
      if (['analiz', 'kademeler', 'sonuclar', 'adimlar', 'senaryolar'].includes(s)) setScreen(s);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((s: ScreenId) => {
    setScreen(s);
    if (location.hash !== `#${s}`) history.replaceState(null, '', `#${s}`);
    window.scrollTo({ top: 0 });
  }, []);

  const validation = useMemo(() => validateDraft(work.draft), [work.draft]);
  const analysis = useMemo(() => (work.calcDraft ? analysisOf(work.calcDraft) : null), [work.calcDraft]);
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
      setNotice({ kind: 'error', text: 'Hesaplanamadı: işaretli alanları düzeltin.' });
      go(fieldErr ? 'analiz' : 'kademeler');
      return false;
    }
    setShowErrors(false);
    setWork((w) => ({ ...w, calcDraft: clone(w.draft), calcAt: new Date().toISOString() }));
    setNotice({ kind: 'ok', text: 'Hesaplama güncellendi.' });
    return true;
  }, [validation, go]);

  const saveScenario = useCallback(
    (asNew: boolean): Scenario | null => {
      const name = work.scenarioName.trim() || [work.draft.productName, work.draft.productCode].filter(Boolean).join(' / ') || 'Adsız senaryo';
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

  const openScenario = useCallback(
    (id: string) => {
      const sc = scenarios.find((s) => s.id === id);
      if (!sc) return;
      setWork((w) => ({ ...w, draft: clone(sc.draft), scenarioName: sc.name, scenarioId: sc.id, calcDraft: clone(sc.draft), calcAt: new Date().toISOString() }));
      setShowErrors(false);
      setNotice({ kind: 'info', text: `“${sc.name}” açıldı ve hesaplandı.` });
      go('sonuclar');
    },
    [scenarios, go],
  );

  const copyScenario = useCallback(
    (id: string) => {
      const sc = scenarios.find((s) => s.id === id);
      if (!sc) return;
      setWork((w) => ({ ...w, draft: clone(sc.draft), scenarioName: `${sc.name} (kopya)`, scenarioId: null }));
      setShowErrors(false);
      setNotice({ kind: 'info', text: `“${sc.name}” kopyalandı. Değişiklikleri yapın ve Senaryolar ekranından yeni senaryo olarak kaydedin.` });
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
    openScenario,
    copyScenario,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider eksik');
  return s;
}
