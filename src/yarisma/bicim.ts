// Yarışma ekranlarında ortak biçimler
import { fmt } from '../engine/format';

export const puan = (n: number) => fmt(n, 0, 0);

/** 83500 ms → "1:24" */
export const saat = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Göreli sapma → "tam doğru" ya da "%4,8 sapma" */
export const sapmaYazi = (tam: boolean | null, sapma: number | null) => {
  if (tam) return 'tam doğru';
  if (sapma === null || sapma === undefined) return '—';
  const y = sapma * 100;
  return `%${fmt(y, y < 10 ? 1 : 0, y < 10 ? 1 : 0)} sapma`;
};

/** Cevap değeri: en çok 4 ondalık */
export const deger = (v: number) => fmt(v, 0, 4);

const RENKLER = ['#c10404', '#e8590c', '#d4a017', '#e64980', '#1c7ed6', '#7048e8', '#c2255c', '#0c8599'];

/** Ada göre sabit renk ve küçük bir gecikme (balonlar aynı anda sallanmasın) */
export function adRengi(ad: string): { renk: string; gecikme: number } {
  let h = 0;
  for (const c of ad) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { renk: RENKLER[h % RENKLER.length], gecikme: (h % 17) / 10 };
}
