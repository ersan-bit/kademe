// Supabase bağlantısı: durum ve skor tablosu herkese açık okunur; bütün yazma işlemleri sunucu fonksiyonlarıyla yapılır.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Cevap, Soru } from './sorular';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const yapilandirildi = Boolean(URL && KEY);
export const sb: SupabaseClient | null = yapilandirildi ? createClient(URL!, KEY!, { auth: { persistSession: false } }) : null;

export type DurumAdi = 'kapali' | 'bekleme' | 'tur' | 'ara' | 'bitti';

export interface Durum {
  oyun_id: string;
  durum: DurumAdi;
  tur: number;
  tur_sayisi: number;
  sure_sn: number;
  soru: Soru | null;
  cevap: Cevap | null;
  tur_baslangic: string | null;
  tur_bitis: string | null;
}

export interface Oyuncu {
  id: string;
  oyun_id: string;
  ad: string;
  puan: number;
  dogru: number;
  seri: number;
  son_tur: number;
  son_dogru: boolean | null;
  son_puan: number;
  son_sure_ms: number | null;
  /** Sayfası açık mı; kapatan sıralamadan geçici düşer */
  aktif: boolean;
  /** Tur bitince açıklanır */
  son_cevap: number | null;
  /** Göreli sapma (0,05 = %5); tur bitince açıklanır */
  son_sapma: number | null;
}

export interface Sonuc {
  ok: boolean;
  hata?: string | null;
  [k: string]: unknown;
}

function baglanti(): SupabaseClient {
  if (!sb) throw new Error('Yarışma sunucusu ayarlanmamış.');
  return sb;
}

async function rpc<T extends Sonuc>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    const { data, error } = await baglanti().rpc(fn, args);
    if (error) return { ok: false, hata: `Sunucu hatası: ${error.message}` } as T;
    return (data ?? { ok: true }) as T;
  } catch (e) {
    return { ok: false, hata: `Bağlantı kurulamadı: ${String((e as Error)?.message ?? e)}` } as T;
  }
}

export async function durumGetir(): Promise<Durum | null> {
  const { data, error } = await baglanti().from('yarisma_durum').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data as Durum | null;
}

export async function oyunculariGetir(oyunId: string): Promise<Oyuncu[]> {
  const { data, error } = await baglanti()
    .from('yarisma_oyuncu')
    .select('id, oyun_id, ad, puan, dogru, seri, son_tur, son_dogru, son_puan, son_sure_ms, aktif, son_cevap, son_sapma')
    .eq('oyun_id', oyunId)
    .order('puan', { ascending: false })
    .order('katilim', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Oyuncu[];
}

/** Sunucu saati ile bu bilgisayarın saati arasındaki fark (ms); sayaç bütün yarışmacılarda aynı aksın diye */
export async function saatFarki(): Promise<number> {
  const t0 = Date.now();
  const { data, error } = await baglanti().rpc('yarisma_saat');
  const t1 = Date.now();
  if (error || !data) return 0;
  return new Date(data as string).getTime() - (t0 + t1) / 2;
}

export const katil = (ad: string) => rpc<Sonuc & { oyuncu_id?: string; anahtar?: string; oyun_id?: string }>('yarisma_katil', { p_ad: ad });
export type CevapSonucu = Sonuc & { tam?: boolean; sapma?: number; puan?: number };
export const cevapla = (oyuncu: string, anahtar: string, deger: number) =>
  rpc<CevapSonucu>('yarisma_cevapla', { p_oyuncu: oyuncu, p_anahtar: anahtar, p_deger: deger });
/** "Buradayım": sayfası açık yarışmacı birkaç saniyede bir çağırır */
export const nabiz = (oyuncu: string, anahtar: string) => rpc('yarisma_nabiz', { p_oyuncu: oyuncu, p_anahtar: anahtar });
export const sureDoldu = () => rpc('yarisma_sure_doldu');

export const yoneticiGiris = (sifre: string) => rpc('yarisma_yonetici_giris', { p_sifre: sifre });
export const yeniYarisma = (sifre: string, turSayisi: number, sureSn: number) => rpc('yarisma_yeni', { p_sifre: sifre, p_tur_sayisi: turSayisi, p_sure_sn: sureSn });
export const turBaslat = (sifre: string, soru: Soru, cevap: Cevap) => rpc('yarisma_tur_baslat', { p_sifre: sifre, p_soru: soru, p_cevap: cevap });
export const turBitir = (sifre: string) => rpc('yarisma_tur_bitir', { p_sifre: sifre });
export const yarismayiBitir = (sifre: string) => rpc('yarisma_bitir', { p_sifre: sifre });
export const yarismayiKapat = (sifre: string) => rpc('yarisma_kapat', { p_sifre: sifre });

export const EMOJILER = ['👏', '🔥', '😂', '😮', '🚀', '❤️'] as const;
export interface Tepki {
  e: string;
  ad: string;
}

/** Emoji tepkileri: herkesin ekranında uçar (veritabanına yazılmaz) */
export function tepkiKanali(geldi: (t: Tepki) => void): { gonder: (t: Tepki) => void; kapat: () => void } {
  const c = baglanti()
    .channel('kademe-yarisma-tepki', { config: { broadcast: { self: true } } })
    .on('broadcast', { event: 'tepki' }, (m) => {
      const t = m.payload as Partial<Tepki> | undefined;
      if (t && typeof t.e === 'string' && (EMOJILER as readonly string[]).includes(t.e) && typeof t.ad === 'string') geldi({ e: t.e, ad: t.ad.slice(0, 20) });
    })
    .subscribe();
  return {
    gonder: (t) => void c.send({ type: 'broadcast', event: 'tepki', payload: t }),
    kapat: () => void baglanti().removeChannel(c),
  };
}

/** Durum veya skor tablosu değişince çağrılır; aboneliği kapatan fonksiyonu döner */
export function abone(degisti: () => void): () => void {
  const c = baglanti()
    .channel('kademe-yarisma')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'yarisma_durum' }, degisti)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'yarisma_oyuncu' }, degisti)
    .subscribe();
  return () => {
    void baglanti().removeChannel(c);
  };
}
