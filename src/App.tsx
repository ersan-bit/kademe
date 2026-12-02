import { useEffect } from 'react';
import { Logo } from './components/common';
import { useStore, type ScreenId } from './state/store';
import { setTheme, useTheme } from './state/theme';
import { AnalysisScreen } from './screens/AnalysisScreen';
import { TiersScreen } from './screens/TiersScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { StepsScreen } from './screens/StepsScreen';
import { ScenariosScreen } from './screens/ScenariosScreen';
import { ReportButton } from './screens/ResultsScreen';
import { PrintReport } from './components/PrintReport';
import { exportReport } from './state/report';

const NAV: { id: ScreenId; label: string; hint: string }[] = [
  { id: 'analiz', label: 'Analiz oluştur', hint: 'Ürün, talep ve maliyetler' },
  { id: 'kademeler', label: 'Fiyat kademeleri', hint: 'Sınırlar ve birim fiyatlar' },
  { id: 'sonuclar', label: 'Sonuçlar', hint: 'Öneri, maliyet ve grafikler' },
  { id: 'adimlar', label: 'Hesap adımları', hint: 'Adaylar ve formüller' },
  { id: 'senaryolar', label: 'Senaryolar', hint: 'Kaydet ve karşılaştır' },
];

const TITLES: Record<ScreenId, string> = {
  analiz: 'Analiz oluştur',
  kademeler: 'Fiyat kademeleri',
  sonuclar: 'Sonuçlar',
  adimlar: 'Hesap adımları',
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

  // Masaüstü menüsündeki "Raporu PDF olarak kaydet" komutu buraya bağlanır.
  useEffect(() => {
    window.kademeExportPdf = () => {
      if (!s.analysis) {
        setNotice({ kind: 'error', text: 'Rapor için önce Hesapla’ya basın.' });
        return;
      }
      exportReport(s.calcDraft).then((r) => {
        if (r.ok && r.path) setNotice({ kind: 'ok', text: `Rapor kaydedildi: ${r.path}` });
        else if (r.error) setNotice({ kind: 'error', text: `Rapor kaydedilemedi: ${r.error}` });
      });
    };
  }, [s.analysis, s.calcDraft, setNotice]);

  const needsAttention = (id: ScreenId): boolean => {
    if (id === 'analiz') return s.showErrors && Object.keys(s.validation.fieldErrors).length > 0;
    if (id === 'kademeler') return s.showErrors && s.validation.tierErrors.some((e) => e.upper || e.price);
    if (id === 'sonuclar' || id === 'adimlar') return s.stale;
    return false;
  };

  const resultScreen = screen === 'sonuclar' || screen === 'adimlar' || screen === 'senaryolar';
  const calcIsPrimary = !s.analysis || s.stale || !resultScreen;

  return (
    <div className="app">
      <aside className="sidebar no-print">
        <div className="brand">
          <Logo />
          <div className="brand-text">
            <span className="brand-name">KADEME</span>
            <span className="brand-sub">Kademeli indirim analizi</span>
          </div>
        </div>
        <nav className="nav" aria-label="Ekranlar">
          <ol>
            {NAV.map((n, idx) => (
              <li key={n.id}>
                <button className={`nav-item ${screen === n.id ? 'active' : ''}`} onClick={() => go(n.id)} aria-current={screen === n.id ? 'page' : undefined}>
                  <span className="nav-num">{idx + 1}</span>
                  <span className="nav-text">
                    <span className="nav-label">{n.label}</span>
                    <span className="nav-hint">{n.hint}</span>
                  </span>
                  {needsAttention(n.id) && <span className="nav-flag" title="Dikkat gerektiriyor" aria-label="Dikkat gerektiriyor" />}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="sidebar-foot">
          <div className="foot-product">{s.draft.productName || 'Adsız ürün'}</div>
          {s.draft.productCode && <div className="foot-code">{s.draft.productCode}</div>}
          {s.scenarioId && s.scenarioName && <div className="foot-scn">Senaryo: {s.scenarioName}</div>}
          <p className="foot-note">Kayıtlar bu bilgisayarda tutulur.</p>
          <ThemeSwitch />
        </div>
      </aside>

      <div className={`main screen-${screen}`}>
        <header className="topbar no-print">
          <div className="topbar-title">
            <h1>{TITLES[screen]}</h1>
          </div>
          <div className="topbar-right">
            {s.stale && <span className="stale-note">Girdiler değişti</span>}
            {!s.analysis && !s.stale && <span className="quiet-note">Henüz hesaplanmadı</span>}
            <ReportButton />
            <button
              className={`btn ${calcIsPrimary ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                if (s.calculate() && (screen === 'analiz' || screen === 'kademeler')) go('sonuclar');
              }}
            >
              Hesapla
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
        <PrintReport />
      </div>
    </div>
  );
}

function ThemeSwitch() {
  const theme = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label="Görünüm">
      <span>Görünüm</span>
      <div className="segmented">
        <button className={theme === 'light' ? 'on' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
          Açık
        </button>
        <button className={theme === 'dark' ? 'on' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
          Koyu
        </button>
      </div>
    </div>
  );
}
