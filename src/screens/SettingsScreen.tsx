import { useRef, useState, type ReactNode } from 'react';
import { Database, Download, FileText, Palette, RotateCcw, SlidersHorizontal, Upload } from 'lucide-react';
import { CurrencySelect, Segmented, UnitSelect } from '../components/Field';
import { CUSTOM_UNIT_MAX, draftStep } from '../engine/validate';
import { fmt } from '../engine/format';
import { backupFileName, saveBytes } from '../state/report';
import { resetSettings, sanitizeSettings, updateSettings, useSettings, type SidebarStart } from '../state/settings';
import { sanitizeScenarios, useStore, type Scenario } from '../state/store';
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
  scenarios: Scenario[];
  settings: unknown;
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

  const customStepOk = settings.defaultUnit !== 'ozel' || draftStep({ unit: 'ozel', customUnitStep: settings.defaultCustomUnitStep }) !== null;

  const doBackup = async () => {
    const data: Backup = { app: 'KADEME', format: 1, exportedAt: new Date().toISOString(), scenarios: store.scenarios, settings };
    const bytes = new TextEncoder().encode(JSON.stringify(data, null, 2));
    const r = await saveBytes(backupFileName(), bytes, 'json');
    if (r.ok && r.path) store.setNotice({ kind: 'ok', text: `Yedek kaydedildi: ${r.path}` });
    else if (r.ok) store.setNotice({ kind: 'ok', text: 'Yedek dosyası indirildi.' });
    else if (r.error) store.setNotice({ kind: 'error', text: `Yedek kaydedilemedi: ${r.error}` });
  };

  const onFile = async (file: File | undefined) => {
    setImportError(null);
    setPending(null);
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as Partial<Backup>;
      if (raw.app !== 'KADEME' || !Array.isArray(raw.scenarios)) throw new Error('Bu dosya bir KADEME yedeği değil.');
      setPending({ scenarios: sanitizeScenarios(raw.scenarios), settings: raw.settings ?? null, fileName: file.name });
      setWithSettings(raw.settings != null);
    } catch (e) {
      setImportError(e instanceof SyntaxError ? 'Dosya okunamadı: geçerli bir JSON dosyası değil.' : String((e as Error).message ?? e));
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
          ? `Senaryolar yedekteki ${r.added} senaryo ile değiştirildi.`
          : `${r.added} senaryo eklendi${r.skipped ? `; ${r.skipped} senaryo zaten kayıtlı olduğu için atlandı` : ''}.`,
    });
    setPending(null);
  };

  return (
    <div className="stack">
      <div className="form-sheet">
        <SettingsGroup icon={<Palette size={18} strokeWidth={1.8} />} title="Görünüm ve menü" description="Programın görünümü ve yan menünün davranışı. Değişiklikler hemen uygulanır ve bu bilgisayarda saklanır.">
          <div className="grid-2">
            <div className="field">
              <span className="field-label">Tema</span>
              <Segmented
                label="Tema"
                value={theme}
                onChange={(v) => setTheme(v)}
                options={[
                  { value: 'light', label: 'Açık' },
                  { value: 'dark', label: 'Koyu' },
                ]}
              />
              <p className="field-hint">Raporlar her zaman açık temayla hazırlanır.</p>
            </div>
            <div className="field">
              <span className="field-label">Program açılışında yan menü</span>
              <Segmented<SidebarStart>
                label="Program açılışında yan menü"
                value={settings.sidebarStart}
                onChange={(v) => updateSettings({ sidebarStart: v })}
                options={[
                  { value: 'son', label: 'Son bırakıldığı gibi' },
                  { value: 'acik', label: 'Açık' },
                  { value: 'kapali', label: 'Kapalı' },
                ]}
              />
              <p className="field-hint">Menüyü istediğiniz an sol üstteki düğmeyle veya Ctrl+B ile açıp kapatabilirsiniz.</p>
            </div>
          </div>
          <Toggle
            id="reduceMotion"
            checked={settings.reduceMotion}
            onChange={(v) => updateSettings({ reduceMotion: v })}
            label="Animasyonları azalt"
            hint="Yan menünün kayarak açılması gibi geçişler kapanır; ekran değişiklikleri anında olur."
          />
        </SettingsGroup>

        <SettingsGroup
          icon={<SlidersHorizontal size={18} strokeWidth={1.8} />}
          title="Yeni analiz varsayılanları"
          description="“Yeni analiz” ile başlatılan her analizde seçili gelecek değerler. Açık olan analizi değiştirmez."
        >
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="defUnit">
                Birim
              </label>
              <UnitSelect id="defUnit" value={settings.defaultUnit} onChange={(v) => updateSettings({ defaultUnit: v })} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="defCur">
                Para birimi
              </label>
              <CurrencySelect id="defCur" value={settings.defaultCurrency} onChange={(v) => updateSettings({ defaultCurrency: v })} />
            </div>
          </div>
          {settings.defaultUnit === 'ozel' && (
            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="defCustomLabel">
                  Özel birimin adı
                </label>
                <div className="input-wrap">
                  <input
                    id="defCustomLabel"
                    value={settings.defaultCustomUnitLabel}
                    maxLength={CUSTOM_UNIT_MAX}
                    placeholder="Örneğin bidon"
                    onChange={(e) => updateSettings({ defaultCustomUnitLabel: e.target.value })}
                  />
                </div>
              </div>
              <div className={`field ${customStepOk ? '' : 'has-error'}`}>
                <label className="field-label" htmlFor="defCustomStep">
                  Sipariş adımı
                </label>
                <div className="input-wrap">
                  <input
                    id="defCustomStep"
                    className="num"
                    inputMode="decimal"
                    value={settings.defaultCustomUnitStep}
                    placeholder="1"
                    onChange={(e) => updateSettings({ defaultCustomUnitStep: e.target.value })}
                  />
                </div>
                {!customStepOk && <p className="field-error">Sıfırdan büyük, en çok 4 ondalık haneli bir sayı giriniz (ör. 1 veya 0,5).</p>}
              </div>
            </div>
          )}
          <div className="field">
            <span className="field-label">Birim depolama maliyetinin (h) dönemi</span>
            <Segmented
              label="h dönemi"
              value={settings.defaultHPeriod}
              onChange={(v) => updateSettings({ defaultHPeriod: v })}
              options={[
                { value: 'aylik', label: 'Aylık' },
                { value: 'yillik', label: 'Yıllık' },
              ]}
            />
          </div>
        </SettingsGroup>

        <SettingsGroup
          icon={<FileText size={18} strokeWidth={1.8} />}
          title="Rapor bilgileri"
          description="PDF ve Excel raporlarının başlığında görünür. Boş bırakılan bilgi rapora yazılmaz."
        >
          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="preparedBy">
                Hazırlayan
              </label>
              <div className="input-wrap">
                <input id="preparedBy" value={settings.preparedBy} maxLength={120} placeholder="Ad Soyad" onChange={(e) => updateSettings({ preparedBy: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="organization">
                Kurum / ders
              </label>
              <div className="input-wrap">
                <input
                  id="organization"
                  value={settings.organization}
                  maxLength={120}
                  placeholder="Örneğin Üretim Planlama dersi"
                  onChange={(e) => updateSettings({ organization: e.target.value })}
                />
              </div>
            </div>
          </div>
          <div className="field">
            <span className="field-label">Para tutarlarının ondalık hanesi</span>
            <Segmented
              label="Para tutarlarının ondalık hanesi"
              value={String(settings.moneyDigits) as '0' | '2'}
              onChange={(v) => updateSettings({ moneyDigits: v === '0' ? 0 : 2 })}
              options={[
                { value: '2', label: `2 hane (${fmt(1234.5, 2, 2)})` },
                { value: '0', label: `Tam sayı (${fmt(1234.5, 0, 0)})` },
              ]}
            />
            <p className="field-hint">Ekranlarda, PDF ve Excel raporlarında para tutarlarının gösterimini değiştirir. Hesaplar her zaman tam hassasiyetle yapılır; birim fiyatlar etkilenmez.</p>
          </div>
        </SettingsGroup>

        <SettingsGroup
          icon={<Database size={18} strokeWidth={1.8} />}
          title="Veri yönetimi"
          description="Kayıtlı senaryolar ve ayarlar yalnız bu bilgisayarda tutulur. Başka bir bilgisayara taşımak veya güvenceye almak için yedek alın."
        >
          <div className="data-actions">
            <div className="data-action">
              <div>
                <h3>Yedekle</h3>
                <p className="field-hint">
                  {store.scenarios.length} kayıtlı senaryo ve ayarlar tek bir dosyaya (.json) kaydedilir.
                </p>
              </div>
              <button className="btn btn-secondary" onClick={doBackup}>
                <Download size={16} strokeWidth={1.9} aria-hidden="true" />
                Yedek dosyası oluştur
              </button>
            </div>

            <div className="data-action">
              <div>
                <h3>Yedekten geri yükle</h3>
                <p className="field-hint">Daha önce KADEME ile alınmış bir yedek dosyasını seçin. Yüklemeden önce nasıl yükleneceğini soracağız.</p>
              </div>
              <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" id="backupFile" onChange={(e) => onFile(e.target.files?.[0])} />
              <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
                <Upload size={16} strokeWidth={1.9} aria-hidden="true" />
                Yedek dosyası seç
              </button>
            </div>
            {importError && (
              <p className="field-error" role="alert">
                {importError}
              </p>
            )}
            {pending && (
              <div className="import-confirm" role="group" aria-label="Geri yükleme seçenekleri">
                <p>
                  <strong>{pending.fileName}</strong>: {pending.scenarios.length} senaryo bulundu. Nasıl yüklensin?
                </p>
                {pending.settings != null && (
                  <label className="check">
                    <input type="checkbox" checked={withSettings} onChange={(e) => setWithSettings(e.target.checked)} />
                    Yedekteki ayarları da yükle
                  </label>
                )}
                <div className="btn-row">
                  <button className="btn btn-sm btn-primary" onClick={() => doImport('ekle')}>
                    Mevcut senaryolara ekle
                  </button>
                  <button className="btn btn-sm btn-danger-outline" onClick={() => doImport('degistir')}>
                    Mevcut senaryoların yerine koy
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => setPending(null)}>
                    Vazgeç
                  </button>
                </div>
                <p className="field-hint">“Ekle”: aynı kimlikli senaryolar atlanır, diğerleri eklenir. “Yerine koy”: şu anki kayıtlı senaryolar silinip yedektekiler yüklenir.</p>
              </div>
            )}

            <div className="data-action danger-zone">
              <div>
                <h3>Bütün verileri sıfırla</h3>
                <p className="field-hint">Kayıtlı senaryolar, çalışılan analiz, ayarlar ve tema silinir; program ilk kurulduğu haline döner. Önce yedek almanızı öneririz.</p>
              </div>
              {confirmReset === 0 ? (
                <button className="btn btn-danger-outline" onClick={() => setConfirmReset(1)}>
                  <RotateCcw size={16} strokeWidth={1.9} aria-hidden="true" />
                  Sıfırla…
                </button>
              ) : (
                <div className="btn-row">
                  <button className="btn btn-danger" onClick={() => store.resetAll()}>
                    Evet, her şeyi sil
                  </button>
                  <button className="btn btn-ghost" onClick={() => setConfirmReset(0)}>
                    Vazgeç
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
            store.setNotice({ kind: 'info', text: 'Ayarlar varsayılana döndü. Tema ve kayıtlı senaryolar değişmedi.' });
          }}
        >
          Ayarları varsayılana döndür
        </button>
        <span className="muted small">Ayarlar otomatik kaydedilir.</span>
      </div>
    </div>
  );
}
