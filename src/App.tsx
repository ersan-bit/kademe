import { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  ChartNoAxesColumnDecreasing,
  ClipboardPen,
  Handshake,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Settings as SettingsIcon,
  Sigma,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from './components/common';
import { useStore, type ScreenId } from './state/store';
import { initialSidebarCollapsed, rememberSidebar, useSettings } from './state/settings';
import { AnalysisScreen } from './screens/AnalysisScreen';
import { TiersScreen } from './screens/TiersScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { StepsScreen } from './screens/StepsScreen';
import { NegotiationScreen } from './screens/NegotiationScreen';
import { ScenariosScreen } from './screens/ScenariosScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { HelpScreen } from './screens/HelpScreen';
import { ExcelButton, ReportButton } from './screens/ResultsScreen';
import { PrintReport } from './components/PrintReport';
import { exportExcel, exportReport } from './state/report';
import { t } from './i18n';

type NavItem = { id: ScreenId; readonly label: string; readonly hint: string; icon: LucideIcon };

// Metinler çizim anında okunur (dil değişince yeni dilde gelsin diye).
const NAV: NavItem[] = [
  { id: 'analiz', get label() { return t('app.screenAnalysis'); }, get hint() { return t('app.hintAnalysis'); }, icon: ClipboardPen },
  { id: 'kademeler', get label() { return t('app.screenTiers'); }, get hint() { return t('app.hintTiers'); }, icon: ChartNoAxesColumnDecreasing },
  { id: 'sonuclar', get label() { return t('app.screenResults'); }, get hint() { return t('app.hintResults'); }, icon: Target },
  { id: 'adimlar', get label() { return t('app.screenSteps'); }, get hint() { return t('app.hintSteps'); }, icon: Sigma },
  { id: 'pazarlik', get label() { return t('app.screenNegotiation'); }, get hint() { return t('app.hintNegotiation'); }, icon: Handshake },
  { id: 'senaryolar', get label() { return t('app.screenScenarios'); }, get hint() { return t('app.hintScenarios'); }, icon: Layers },
];

const NAV_BOTTOM: NavItem[] = [
  { id: 'ayarlar', get label() { return t('app.screenSettings'); }, get hint() { return t('app.hintSettings'); }, icon: SettingsIcon },
];

function screenTitle(id: ScreenId): string {
  switch (id) {
    case 'analiz':
      return t('app.screenAnalysis');
    case 'kademeler':
      return t('app.screenTiers');
    case 'sonuclar':
      return t('app.screenResults');
    case 'adimlar':
      return t('app.screenSteps');
    case 'pazarlik':
      return t('app.screenNegotiation');
    case 'senaryolar':
      return t('app.screenScenarios');
    case 'ayarlar':
      return t('app.screenSettings');
    case 'yardim':
      return t('app.screenHelp');
  }
}

export default function App() {
  const s = useStore();
  const settings = useSettings(); // ayar değişince (ör. tutar ondalığı) bütün ekran yeniden çizilir
  const { go, notice, setNotice } = s;
  // "Hesap adımları" sekmesi Ayarlar'dan kapatılabilir; kapalıyken o ekrana gidilmişse Sonuçlar gösterilir.
  const screen: ScreenId = s.screen === 'adimlar' && !settings.showSteps ? 'sonuclar' : s.screen;
  const nav = settings.showSteps ? NAV : NAV.filter((n) => n.id !== 'adimlar');
  const [collapsed, setCollapsed] = useState(initialSidebarCollapsed);

  const toggleSidebar = useCallback(() => {
    setCollapsed((c) => {
      rememberSidebar(!c);
      return !c;
    });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  // Ctrl+B: yan menüyü aç/kapat
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar]);

  // Masaüstü menüsündeki komutlar buraya bağlanır.
  useEffect(() => {
    window.kademeExportPdf = () => {
      if (!s.analysis) {
        setNotice({ kind: 'error', text: t('app.reportNeedsCalc') });
        return;
      }
      exportReport(s.calcDraft).then((r) => {
        if (r.ok && r.path) setNotice({ kind: 'ok', text: t('app.reportSaved', { path: r.path }) });
        else if (r.error) setNotice({ kind: 'error', text: t('app.reportFailed', { error: r.error }) });
      });
    };
    window.kademeExportExcel = () => {
      if (!s.analysis || !s.calcDraft) {
        setNotice({ kind: 'error', text: t('app.excelNeedsCalc') });
        return;
      }
      exportExcel(s.analysis, s.calcDraft, s.scenarios, s.nego).then((r) => {
        if (r.ok && r.path) setNotice({ kind: 'ok', text: t('app.excelSaved', { path: r.path }) });
        else if (r.ok) setNotice({ kind: 'ok', text: t('app.excelDownloaded') });
        else if (r.error) setNotice({ kind: 'error', text: t('app.excelFailed', { error: r.error }) });
      });
    };
    window.kademeGo = (id: string) => {
      if ((['ayarlar', 'yardim'] as string[]).includes(id)) go(id as ScreenId);
    };
  }, [s.analysis, s.calcDraft, s.scenarios, s.nego, setNotice, go]);

  const needsAttention = (id: ScreenId): boolean => {
    if (id === 'analiz') return s.showErrors && Object.keys(s.validation.fieldErrors).length > 0;
    if (id === 'kademeler') return s.showErrors && s.validation.tierErrors.some((e) => e.upper || e.price);
    if (id === 'sonuclar' || id === 'adimlar' || id === 'pazarlik') return s.stale;
    return false;
  };

  const resultScreen = screen === 'sonuclar' || screen === 'adimlar' || screen === 'pazarlik' || screen === 'senaryolar';
  const utilityScreen = screen === 'ayarlar' || screen === 'yardim';
  const calcIsPrimary = !s.analysis || s.stale || !resultScreen;

  const navButton = (n: (typeof NAV)[number]) => {
    const Icon = n.icon;
    const on = screen === n.id;
    return (
      <li key={n.id}>
        <button
          className={`nav-item ${on ? 'active' : ''}`}
          onClick={() => go(n.id)}
          aria-current={on ? 'page' : undefined}
          title={collapsed ? `${n.label}: ${n.hint}` : undefined}
          aria-label={collapsed ? n.label : undefined}
        >
          <span className="nav-icon">
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="nav-text">
            <span className="nav-label">{n.label}</span>
            <span className="nav-hint">{n.hint}</span>
          </span>
          {needsAttention(n.id) && <span className="nav-flag" title={t('app.needsAttention')} aria-label={t('app.needsAttention')} />}
        </button>
      </li>
    );
  };

  return (
    <div className={`app ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="sidebar no-print" aria-label={t('app.sidebarAria')}>
        <div className="brand">
          <Logo />
          <div className="brand-text">
            <span className="brand-name">KADEME</span>
            <span className="brand-sub">{t('app.brandSub')}</span>
          </div>
          <button
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t('app.openSidebar') : t('app.closeSidebar')}
            title={`${collapsed ? t('app.openSidebar') : t('app.closeSidebar')} (Ctrl+B)`}
          >
            {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.8} aria-hidden="true" /> : <PanelLeftClose size={18} strokeWidth={1.8} aria-hidden="true" />}
          </button>
        </div>
        <nav className="nav" aria-label={t('app.navScreensAria')}>
          <ol>{nav.map(navButton)}</ol>
        </nav>
        <nav className="nav nav-bottom" aria-label={t('app.navBottomAria')}>
          <ul>{NAV_BOTTOM.map(navButton)}</ul>
        </nav>
      </aside>

      <div className={`main screen-${screen}`}>
        <header className="topbar no-print">
          <div className="topbar-title">
            <h1>{screenTitle(screen)}</h1>
          </div>
          <div className="topbar-right">
            {!utilityScreen && s.stale && <span className="stale-note">{t('app.inputsChanged')}</span>}
            {!utilityScreen && !s.analysis && !s.stale && <span className="quiet-note">{t('app.notCalculated')}</span>}
            <ReportButton />
            <ExcelButton />
            {!utilityScreen && (
              <button
                className={`btn ${calcIsPrimary ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  if (s.calculate() && (screen === 'analiz' || screen === 'kademeler')) go('sonuclar');
                }}
              >
                <Calculator size={16} strokeWidth={1.9} aria-hidden="true" />
                {t('app.calculate')}
              </button>
            )}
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
          {screen === 'pazarlik' && <NegotiationScreen />}
          {screen === 'senaryolar' && <ScenariosScreen />}
          {screen === 'ayarlar' && <SettingsScreen />}
          {screen === 'yardim' && <HelpScreen />}
        </main>
        <PrintReport />
      </div>
    </div>
  );
}
