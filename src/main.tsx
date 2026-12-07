import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './styles.css';
import App from './App';
import { StoreProvider } from './state/store';
import { initTheme } from './state/theme';
import { initSettings } from './state/settings';
import { t, useLang } from './i18n';
import { syncDesktopLanguage } from './state/desktopLang';

/** Dil değişince bütün ekranlar yeni dilde yeniden kurulur; çalışma durumu (store) korunur. */
function Root() {
  const lang = useLang();
  return <App key={lang} />;
}

initTheme();
void initSettings().then(() => {
  document.title = t('app.docTitle');
  syncDesktopLanguage();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </StrictMode>,
  );
});
