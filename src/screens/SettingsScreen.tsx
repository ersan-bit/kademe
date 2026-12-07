import { useRef, useState, type ReactNode } from 'react';
import { Database, Download, FileText, Languages, Palette, RotateCcw, SlidersHorizontal, Upload } from 'lucide-react';
import { CurrencySelect, Segmented, UnitSelect } from '../components/Field';
import { CUSTOM_UNIT_MAX } from '../engine/validate';
import { decimalSep, fmt, type DecimalSep } from '../engine/format';
import { getLocale, LANGUAGES, rich, t, type Lang } from '../i18n';
import { backupFileName, saveBytes } from '../state/report';
import { resetSettings, sanitizeSettings, updateSettings, useSettings, type SidebarStart } from '../state/settings';
import { convertDraftNumbers, sanitizeScenarios, useStore, type Scenario } from '../state/store';
import { setTheme, useTheme } from '../state/theme';

function SettingsGroup({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="form-section settings-group">
      <div className="form-section-intro">
        <h2>
          <span className="settings-icon" aria-hidden="true">
            {icon}
          </span>
          {title}
        </h2>
        <p>{description}</p>
      </div>
      <div className="form-section-fields">{children}</div>
    </section>
  );
}

function Toggle({ id, checked, onChange, label, hint }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="field">
      <label className="toggle" htmlFor={id}>
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="toggle-track" aria-hidden="true">
          <span className="toggle-thumb" />
        </span>
        <span className="toggle-label">{label}</span>
      </label>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

interface Backup {
  app: 'KADEME';
  format: 1;
  exportedAt: string;
  /** Senaryolardaki sayıların ondalık ayırıcısı (eski yedeklerde yok: Türkçe, virgül) */
  decimal?: DecimalSep;
  scenarios: Scenario[];
  settings: unknown;
}

/** Dil seçimi: her dil kendi adıyla ve etkin dildeki adıyla gösterilir. */
function LanguagePicker({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([getLocale()], { type: 'language' });
  } catch {
    names = null;
  }
  return (
    <div className="lang-grid" role="radiogroup" aria-label={t('settings.language')}>
      {LANGUAGES.map((l) => {
        const local = names?.of(l.code === 'zh' ? 'zh-Hans' : l.code);
        return (
          <button
            type="button"
            key={l.code}
            role="radio"
            aria-checked={value === l.code}
            className={`lang-option${value === l.code ? ' on' : ''}`}
            onClick={() => onChange(l.code)}
            lang={l.code}
          >
            <span className="lang-native" dir={l.dir}>
              {l.native}
            </span>
            {local && local !== l.native && <span className="lang-local">{local}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsScreen() {
  const settings = useSettings();
  const theme = useTheme();
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ scenarios: Scenario[]; settings: unknown; fileName: string } | null>(null);
  const [withSettings, setWithSettings] = useState(true);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(0);

  const doBackup = async () => {
    const data: Backup = { app: 'KADEME', format: 1, exportedAt: new Date().toISOString(), decimal: decimalSep(), scenarios: store.scenarios, settings };
    const bytes = new TextEncoder().encode(JSON.stringify(data, null, 2));
    const r = await saveBytes(backupFileName(), bytes, 'json');
    if (r.ok && r.path) store.setNotice({ kind: 'ok', text: t('settings.backupSaved', { path: r.path }) });
    else if (r.ok) store.setNotice({ kind: 'ok', text: t('settings.backupDownloaded') });
    else if (r.error) store.setNotice({ kind: 'error', text: t('settings.backupFailed', { error: r.error }) });
  };

  const onFile = async (file: File | undefined) => {
    setImportError(null);
    setPending(null);
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as Partial<Backup>;
      if (raw.app !== 'KADEME' || !Array.isArray(raw.scenarios)) throw new Error(t('settings.notBackup'));
      // Yedekteki sayılar başka bir dilin biçimindeyse şimdiki dile çevrilir.
      const from: DecimalSep = raw.decimal === '.' ? '.' : ',';
      const to = decimalSep();
      const list = sanitizeScenarios(raw.scenarios).map((sc) => ({ ...sc, draft: convertDraftNumbers(sc.draft, from, to) }));
      setPending({ scenarios: list, settings: raw.settings ?? null, fileName: file.name });
      setWithSettings(raw.settings != null);
    } catch (e) {
      setImportError(e instanceof SyntaxError ? t('settings.badJson') : String((e as Error).message ?? e));
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = (mode: 'ekle' | 'degistir') => {
    if (!pending) return;
    const r = store.importScenarios(pending.scenarios, mode);
    if (withSettings && pending.settings) updateSettings(sanitizeSettings(pending.settings));
    store.setNotice({
      kind: 'ok',
      text:
        mode === 'degistir'
          ? t('settings.replaced', { n: r.added })
          : r.skipped
            ? t('settings.addedSkipped', { n: r.added, skipped: r.skipped })
            : t('settings.added', { n: r.added }),
    });
    setPending(null);
  };

  return (
    <div className="stack">
      <div className="form-sheet">
        <SettingsGroup icon={<Languages size={18} strokeWidth={1.8} />} title={t('settings.languageTitle')} description={t('settings.languageDesc')}>
          <div className="field">
            <span className="field-label">{t('settings.language')}</span>
            <LanguagePicker value={settings.language} onChange={(language) => updateSettings({ language })} />
            <p className="field-hint">{t('settings.languageHint')}</p>
          </div>
        </SettingsGroup>

        <SettingsGroup icon={<Palette size={18} strokeWidth={1.8} />} title={t('settings.appearanceTitle')} description={t('settings.appearanceDesc')}>
          <div className="grid-2">
            <div className="field">
              <span className="field-label">{t('settings.theme')}</span>
              <Segmented
                label={t('settings.theme')}
                value={theme}
                onChange={(v) => setTheme(v)}
                options={[
                  { value: 'light', label: t('settings.themeLight') },
                  { value: 'dark', label: t('settings.themeDark') },
                ]}
              />
              <p className="field-hint">{t('settings.themeHint')}</p>
            </div>
            <div className="field">
              <span className="field-label">{t('settings.sidebarStart')}</span>
              <Segmented<SidebarStart>
                label={t('settings.sidebarStart')}
                value={settings.sidebarStart}
                onChange={(v) => updateSettings({ sidebarStart: v })}
                options={[
                  { value: 'son', label: t('settings.sidebarLast') },
                  { value: 'acik', label: t('settings.sidebarOpen') },
                  { value: 'kapali', label: t('settings.sidebarClosed') },
                ]}
              />
              <p className="field-hint">{t('settings.sidebarHint')}</p>
            </div>
          </div>
          <Toggle
            id="showSteps"
            checked={settings.showSteps}
            onChange={(v) => updateSettings({ showSteps: v })}
            label={t('settings.showSteps')}
            hint={t('settings.showStepsHint')}
          />
          <Toggle
            id="reduceMotion"
            checked={settings.reduceMotion}
            onChange={(v) => updateSettings({ reduceMotion: v })}
            label={t('settings.reduceMotion')}
            hint={t('settings.reduceMotionHint')}
          />
        </SettingsGroup>

        <SettingsGroup
          icon={<SlidersHorizontal size={18} strokeWidth={1.8} />}
          title={t('settings.defaultsTitle')}
          description={t('settings.defaultsDesc')}
        >
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="defUnit">
                {t('settings.unit')}
              </label>
              <UnitSelect id="defUnit" value={settings.defaultUnit} onChange={(v) => updateSettings({ defaultUnit: v })} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="defCur">
                {t('settings.currency')}
              </label>
              <CurrencySelect id="defCur" value={settings.defaultCurrency} onChange={(v) => updateSettings({ defaultCurrency: v })} />
            </div>
          </div>
          {settings.defaultUnit === 'ozel' && (
            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="defCustomLabel">
                  {t('settings.customUnitName')}
                </label>
                <div className="input-wrap">
                  <input
                    id="defCustomLabel"
                    value={settings.defaultCustomUnitLabel}
                    maxLength={CUSTOM_UNIT_MAX}
                    placeholder={t('settings.customUnitPlaceholder')}
                    onChange={(e) => updateSettings({ defaultCustomUnitLabel: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}
        </SettingsGroup>

        <SettingsGroup
          icon={<FileText size={18} strokeWidth={1.8} />}
          title={t('settings.reportTitle')}
          description={t('settings.reportDesc')}
        >
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="preparedBy">
                {t('settings.preparedBy')}
              </label>
              <div className="input-wrap">
                <input id="preparedBy" value={settings.preparedBy} maxLength={120} placeholder={t('settings.preparedByPlaceholder')} onChange={(e) => updateSettings({ preparedBy: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="organization">
                {t('settings.organization')}
              </label>
              <div className="input-wrap">
                <input
                  id="organization"
                  value={settings.organization}
                  maxLength={120}
                  placeholder={t('settings.organizationPlaceholder')}
                  onChange={(e) => updateSettings({ organization: e.target.value })}
                />
              </div>
            </div>
          </div>
          <div className="field">
            <span className="field-label">{t('settings.moneyDigits')}</span>
            <Segmented
              label={t('settings.moneyDigits')}
              value={String(settings.moneyDigits) as '0' | '2'}
              onChange={(v) => updateSettings({ moneyDigits: v === '0' ? 0 : 2 })}
              options={[
                { value: '2', label: t('settings.digits2', { example: fmt(1234.5, 2, 2) }) },
                { value: '0', label: t('settings.digits0', { example: fmt(1234.5, 0, 0) }) },
              ]}
            />
            <p className="field-hint">{t('settings.moneyDigitsHint')}</p>
          </div>
        </SettingsGroup>

        <SettingsGroup
          icon={<Database size={18} strokeWidth={1.8} />}
          title={t('settings.dataTitle')}
          description={t('settings.dataDesc')}
        >
          <div className="data-actions">
            <div className="data-action">
              <div>
                <h3>{t('settings.backup')}</h3>
                <p className="field-hint">
                  {t('settings.backupHint', { n: store.scenarios.length })}
                </p>
              </div>
              <button className="btn btn-secondary" onClick={doBackup}>
                <Download size={16} strokeWidth={1.9} aria-hidden="true" />
                {t('settings.backupButton')}
              </button>
            </div>

            <div className="data-action">
              <div>
                <h3>{t('settings.restore')}</h3>
                <p className="field-hint">{t('settings.restoreHint')}</p>
              </div>
              <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" id="backupFile" onChange={(e) => onFile(e.target.files?.[0])} />
              <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
                <Upload size={16} strokeWidth={1.9} aria-hidden="true" />
                {t('settings.restoreButton')}
              </button>
            </div>
            {importError && (
              <p className="field-error" role="alert">
                {importError}
              </p>
            )}
            {pending && (
              <div className="import-confirm" role="group" aria-label={t('settings.restoreOptions')}>
                <p>
                  {rich('settings.restoreFound', { file: <strong>{pending.fileName}</strong>, n: pending.scenarios.length })}
                </p>
                {pending.settings != null && (
                  <label className="check">
                    <input type="checkbox" checked={withSettings} onChange={(e) => setWithSettings(e.target.checked)} />
                    {t('settings.restoreWithSettings')}
                  </label>
                )}
                <div className="btn-row">
                  <button className="btn btn-sm btn-primary" onClick={() => doImport('ekle')}>
                    {t('settings.restoreAdd')}
                  </button>
                  <button className="btn btn-sm btn-danger-outline" onClick={() => doImport('degistir')}>
                    {t('settings.restoreReplace')}
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => setPending(null)}>
                    {t('settings.cancel')}
                  </button>
                </div>
                <p className="field-hint">{t('settings.restoreModesHint')}</p>
              </div>
            )}

            <div className="data-action danger-zone">
              <div>
                <h3>{t('settings.resetTitle')}</h3>
                <p className="field-hint">{t('settings.resetHint')}</p>
              </div>
              {confirmReset === 0 ? (
                <button className="btn btn-danger-outline" onClick={() => setConfirmReset(1)}>
                  <RotateCcw size={16} strokeWidth={1.9} aria-hidden="true" />
                  {t('settings.resetButton')}
                </button>
              ) : (
                <div className="btn-row">
                  <button className="btn btn-danger" onClick={() => store.resetAll()}>
                    {t('settings.resetConfirm')}
                  </button>
                  <button className="btn btn-ghost" onClick={() => setConfirmReset(0)}>
                    {t('settings.cancel')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </SettingsGroup>
      </div>

      <div className="screen-actions">
        <button
          className="btn btn-ghost"
          onClick={() => {
            resetSettings();
            store.setNotice({ kind: 'info', text: t('settings.defaultsRestored') });
          }}
        >
          {t('settings.restoreDefaults')}
        </button>
        <span className="muted small">{t('settings.autoSaved')}</span>
      </div>
    </div>
  );
}
