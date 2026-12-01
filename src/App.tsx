import { useEffect } from 'react';
import { Logo, draftTitle } from './components/common';
import { useStore, type ScreenId } from './state/store';
import { AnalysisScreen } from './screens/AnalysisScreen';
import { TiersScreen } from './screens/TiersScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { StepsScreen } from './screens/StepsScreen';
import { ScenariosScreen } from './screens/ScenariosScreen';

const NAV: { id: ScreenId; label: string; hint: string }[] = [
  { id: 'analiz', label: 'Analiz Oluştur', hint: 'Ürün ve maliyet girdileri' },
  { id: 'kademeler', label: 'Fiyat Kademeleri', hint: 'Nⱼ ve cⱼ tablosu' },
  { id: 'sonuclar', label: 'Sonuçlar', hint: 'Q*, K(Q*) ve grafikler' },
  { id: 'adimlar', label: 'Hesap Adımları', hint: 'Adaylar ve formüller' },
  { id: 'senaryolar', label: 'Senaryolar', hint: 'Kaydet ve karşılaştır' },
];

const TITLES: Record<ScreenId, string> = {
  analiz: 'Analiz Oluştur',
  kademeler: 'Fiyat Kademeleri',
  sonuclar: 'Sonuçlar',
  adimlar: 'Hesap Adımları',
  senaryolar: 'Senaryolar',
};

export default function App() {
  const s = useStore();
  const { screen, go, notice, setNotice } = s;

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  const navState = (id: ScreenId): 'done' | 'warn' | '' => {
    if (id === 'analiz') return Object.keys(s.validation.fieldErrors).length ? 'warn' : 'done';
    if (id === 'kademeler') return s.validation.tierErrors.some((e) => e.upper || e.price) ? 'warn' : 'done';
    if (id === 'sonuclar' || id === 'adimlar') return s.analysis ? (s.stale ? 'warn' : 'done') : '';
    if (id === 'senaryolar') return s.scenarios.length ? 'done' : '';
    return '';
  };

  return (
    <div className="app">
      <aside className="sidebar no-print">
        <div className="brand">
          <Logo />
          <div>
            <div className="brand-name">KADEME</div>
            <div className="brand-sub">Kademeli İndirim Analizi</div>
          </div>
        </div>
        <nav className="nav" aria-label="Ekranlar">
          {NAV.map((n, idx) => {
            const st = navState(n.id);
            return (
              <button
                key={n.id}
                className={`nav-item ${screen === n.id ? 'active' : ''}`}
                onClick={() => go(n.id)}
                aria-current={screen === n.id ? 'page' : undefined}
              >
                <span className={`nav-num ${st}`}>{idx + 1}</span>
                <span className="nav-text">
                  <span className="nav-label">{n.label}</span>
                  <span className="nav-hint">{n.hint}</span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="foot-label">Çalışılan analiz</div>
          <div className="foot-value">{draftTitle(s.draft)}</div>
          {s.scenarioId && s.scenarioName && <div className="foot-scn">Senaryo: {s.scenarioName}</div>}
          <div className="foot-note">Veriler yalnız bu bilgisayarda saklanır.</div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar no-print">
          <div className="topbar-title">
            <h1>{TITLES[screen]}</h1>
            <span className="crumb">{draftTitle(s.draft)}</span>
          </div>
          <div className="topbar-right">
            {s.stale && (
              <span className="stale-pill" role="status">
                Girdiler değişti — yeniden hesaplayın
              </span>
            )}
            {!s.analysis && !s.stale && <span className="stale-pill neutral">Henüz hesaplanmadı</span>}
            <button
              className={`btn ${s.analysis && !s.stale && (screen === 'sonuclar' || screen === 'adimlar' || screen === 'senaryolar') ? 'btn-outline' : 'btn-primary'}`}
              onClick={() => {
                if (s.calculate() && (screen === 'analiz' || screen === 'kademeler')) go('sonuclar');
              }}
            >
              <CalcIcon /> Hesapla
            </button>
          </div>
        </header>

        {notice && (
          <div className={`toast toast-${notice.kind} no-print`} role="status" onClick={() => setNotice(null)}>
            {notice.text}
          </div>
        )}

        <main className="content">
          {screen === 'analiz' && <AnalysisScreen />}
          {screen === 'kademeler' && <TiersScreen />}
          {screen === 'sonuclar' && <ResultsScreen />}
          {screen === 'adimlar' && <StepsScreen />}
          {screen === 'senaryolar' && <ScenariosScreen />}
        </main>
      </div>
    </div>
  );
}

export function CalcIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2.5" y="1.5" width="11" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 4.5h6M5 8h1.5M9.5 8H11M5 11h1.5M9.5 11H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
