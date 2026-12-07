// Masaüstü programında menü, pencere başlığı ve kaydetme pencerelerinin dilini eşitler.
import { onLanguageChange, t, TR_DICT } from '../i18n';

function send() {
  document.title = t('app.docTitle');
  const desktop = window.kademeDesktop;
  if (!desktop?.setLanguage) return;
  const strings: Record<string, string> = {};
  for (const key of Object.keys(TR_DICT)) {
    if (key.startsWith('desktop.')) strings[key.slice(8)] = t(key);
  }
  desktop.setLanguage(strings);
}

let started = false;
export function syncDesktopLanguage() {
  send();
  if (!started) {
    started = true;
    onLanguageChange(send);
  }
}
