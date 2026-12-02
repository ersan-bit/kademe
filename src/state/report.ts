import type { AnalysisDraft } from '../engine/validate';

/** Rapor dosyası için Windows'ta geçerli bir ad üretir. */
export function reportFileName(draft: AnalysisDraft | null): string {
  const title = [draft?.productName, draft?.productCode].filter(Boolean).join(' ') || 'analiz';
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `KADEME raporu - ${title} - ${date}.pdf`.replace(/[\\/:*?"<>|]+/g, '-');
}

/**
 * Bütün ekranları kapsayan raporu PDF olarak verir. Masaüstü programında doğrudan
 * dosyaya kaydeder; tarayıcıda yazdırma penceresini açar (hedef: PDF olarak kaydet).
 */
export async function exportReport(draft: AnalysisDraft | null): Promise<{ ok: boolean; path?: string; error?: string; printed?: boolean }> {
  const save = window.kademeDesktop?.savePdf;
  if (save) return save(reportFileName(draft));
  window.print();
  return { ok: true, printed: true };
}
