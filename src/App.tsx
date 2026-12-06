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

const NAV: { id: ScreenId; label: string; hint: string; icon: LucideIcon }[] = [
  { id: 'analiz', label: 'Analiz oluştur', hint: 'Ürün, talep ve maliyetler', icon: ClipboardPen },
  { id: 'kademeler', label: 'Fiyat kademeleri', hint: 'Sınırlar ve birim fiyatlar', icon: ChartNoAxesColumnDecreasing },
  { id: 'sonuclar', label: 'Sonuçlar', hint: 'Öneri, maliyet ve grafikler', icon: Target },
  { id: 'adimlar', label: 'Hesap adımları', hint: 'Adaylar ve formüller', icon: Sigma },
  { id: 'pazarlik', label: 'Pazarlık asistanı', hint: 'Fiyat ve sınır hedefleri', icon: Handshake },
  { id: 'senaryolar', label: 'Senaryolar', hint: 'Kaydet ve karşılaştır', icon: Layers },
];

const NAV_BOTTOM: { id: ScreenId; label: string; hint: string; icon: LucideIcon }[] = [
  { id: 'ayarlar', label: 'Ayarlar', hint: 'Görünüm ve veri yönetimi', icon: SettingsIcon },
];

const TITLES: Record<ScreenId, string> = {
  analiz: 'Analiz oluştur',
  kademeler: 'Fiyat kademeleri',
  sonuclar: 'Sonuçlar',
  adimlar: 'Hesap adımları',
  pazarlik: 'Pazarlık asistanı',
  senaryolar: 'Senaryolar',
  ayarlar: 'Ayarlar',
  yardim: 'Yardım',
};

export default function App() {
  const s = useStore();
  useSettings(); // ayar değişince (ör. tutar ondalığı) bütün ekran yeniden çizilir
  const { screen, go, notice, setNotice } = s;
  const [collapsed, setCollapsed] = useState(initialSidebarCollapsed);

  const toggleSidebar = useCallback(() => {
    setCollapsed((c) => {
      rememberSidebar(!c);
      return !c;
    });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(t);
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
        setNotice({ kind: 'error', text: 'Rapor için önce Hesapla’ya basın.' });
        return;
      }
      exportReport(s.calcDraft).then((r) => {
        if (r.ok && r.path) setNotice({ kind: 'ok', text: `Rapor kaydedildi: ${r.path}` });
        else if (r.error) setNotice({ kind: 'error', text: `Rapor kaydedilemedi: ${r.error}` });
      });
    };
    window.kademeExportExcel = () => {
      if (!s.analysis || !s.calcDraft) {
        setNotice({ kind: 'error', text: 'Excel raporu için önce Hesapla’ya basın.' });
        return;
      }
      exportExcel(s.analysis, s.calcDraft, s.scenarios, s.nego).then((r) => {
        if (r.ok && r.path) setNotice({ kind: 'ok', text: `Excel raporu kaydedildi: ${r.path}` });
        else if (r.ok) setNotice({ kind: 'ok', text: 'Excel raporu indirildi.' });
        else if (r.error) setNotice({ kind: 'error', text: `Excel raporu kaydedilemedi: ${r.error}` });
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
          {needsAttention(n.id) && <span className="nav-flag" title="Dikkat gerektiriyor" aria-label="Dikkat gerektiriyor" />}
        </button>
      </li>
    );
  };

  return (
    <div className={`app ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="sidebar no-print" aria-label="Yan menü">
        <div className="brand">
          <Logo />
          <div className="brand-text">
            <span className="brand-name">KADEME</span>
            <span className="brand-sub">Kademeli indirim analizi</span>
          </div>
          <button
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Yan menüyü aç' : 'Yan menüyü kapat'}
            title={`${collapsed ? 'Yan menüyü aç' : 'Yan menüyü kapat'} (Ctrl+B)`}
          >
            {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.8} aria-hidden="true" /> : <PanelLeftClose size={18} strokeWidth={1.8} aria-hidden="true" />}
          </button>
        </div>
        <nav className="nav" aria-label="Ekranlar">
          <ol>{NAV.map(navButton)}</ol>
        </nav>
        <nav className="nav nav-bottom" aria-label="Ayarlar">
          <ul>{NAV_BOTTOM.map(navButton)}</ul>
        </nav>
      </aside>

      <div className={`main screen-${screen}`}>
        <header className="topbar no-print">
          <div className="topbar-title">
            <h1>{TITLES[screen]}</h1>
          </div>
          <div className="topbar-right">
            {!utilityScreen && s.stale && <span className="stale-note">Girdiler değişti</span>}
            {!utilityScreen && !s.analysis && !s.stale && <span className="quiet-note">Henüz hesaplanmadı</span>}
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
                Hesapla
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
