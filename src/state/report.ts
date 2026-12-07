import type { AnalysisDraft } from '../engine/validate';
import type { Analysis, NegoState, Scenario } from './store';
import { t } from '../i18n';

type SaveResult = { ok: boolean; path?: string; error?: string; printed?: boolean };

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Windows'ta geçersiz karakterleri tireye çevirir. */
function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '-');
}

/** Rapor dosyası için Windows'ta geçerli bir ad üretir. */
export function reportFileName(draft: AnalysisDraft | null, ext: 'pdf' | 'xlsx' = 'pdf'): string {
  const title = [draft?.productName, draft?.productCode].filter(Boolean).join(' ') || t('report.fallbackTitle');
  return safeFileName(`${t('report.fileReport', { title, date: today() })}.${ext}`);
}

/**
 * Analiz raporunu PDF olarak verir. Masaüstü programında doğrudan
 * dosyaya kaydeder; tarayıcıda yazdırma penceresini açar (hedef: PDF olarak kaydet).
 */
export async function exportReport(draft: AnalysisDraft | null): Promise<SaveResult> {
  const save = window.kademeDesktop?.savePdf;
  if (save) return save(reportFileName(draft));
  window.print();
  return { ok: true, printed: true };
}

/**
 * Bir dosyayı kaydeder: masaüstü programında kaydetme penceresiyle, tarayıcıda
 * indirme olarak. Tarayıcıda yol bilinmediğinden path boş döner.
 */
export async function saveBytes(fileName: string, data: Uint8Array, kind: 'xlsx' | 'json'): Promise<SaveResult> {
  const save = window.kademeDesktop?.saveFile;
  if (save) return save({ fileName, data, kind });
  const type = kind === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/json';
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { ok: true };
}

/** Canlı formüllü Excel çalışma kitabını üretip kaydeder. Excel kütüphanesi ilk kullanımda yüklenir. */
export async function exportExcel(analysis: Analysis, draft: AnalysisDraft, scenarios: Scenario[], nego?: NegoState): Promise<SaveResult> {
  try {
    const { buildWorkbook } = await import('../excel/workbook');
    const bytes = await buildWorkbook(analysis, draft, scenarios, nego);
    return await saveBytes(reportFileName(draft, 'xlsx'), bytes, 'xlsx');
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message ?? err) };
  }
}

/** Yedek dosyasının adı */
export function backupFileName(): string {
  return safeFileName(`${t('report.fileBackup', { date: today() })}.json`);
}
