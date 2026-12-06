import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as api from './api';
import { soruUret, turTipi, type UretilenSoru } from './sorular';

interface Ben {
  oyuncu_id: string;
  anahtar: string;
  oyun_id: string;
  ad: string;
}

const BEN_KEY = 'kademe:yarisma:ben';
const SONUC_KEY = 'kademe:yarisma:sonuc';

/** Bu yarışmacının son cevabı (yalnız kendisi görür; skor tablosuna tur bitince işlenir) */
export interface BenimCevabim {
  oyun_id: string;
  tur: number;
  deger: number;
  tam: boolean;
  sapma: number;
  puan: number;
}

/** Oyun ekranları */
export type OyunEkrani = 'arena' | 'veriler' | 'kademeler' | 'sonuc';

/** Ekranda uçan emoji */
export interface UcanTepki extends api.Tepki {
  id: number;
  x: number;
}

function sonucOku(): BenimCevabim | null {
  try {
    const s = JSON.parse(localStorage.getItem(SONUC_KEY) ?? 'null') as BenimCevabim | null;
    return s && typeof s.tur === 'number' ? s : null;
  } catch {
    return null;
  }
}

function benOku(): Ben | null {
  try {
    const b = JSON.parse(localStorage.getItem(BEN_KEY) ?? 'null') as Ben | null;
    return b && typeof b.oyuncu_id === 'string' && typeof b.anahtar === 'string' ? b : null;
  } catch {
    return null;
  }
}
function benYaz(b: Ben | null) {
  if (b) localStorage.setItem(BEN_KEY, JSON.stringify(b));
  else localStorage.removeItem(BEN_KEY);
}

interface Yonetici {
  girdi: boolean;
  giris: (sifre: string) => Promise<string | null>;
  cikis: () => void;
  yeni: (turSayisi: number, sureSn: number) => Promise<string | null>;
  turBaslat: () => Promise<string | null>;
  turBitir: () => Promise<string | null>;
  bitir: () => Promise<string | null>;
  kapat: () => Promise<string | null>;
  /** Yöneticinin bu oturumda başlattığı son turun sorusu ve cevabı */
  sonSoru: UretilenSoru | null;
}

interface YarismaCtx {
  yapilandirildi: boolean;
  yuklendi: boolean;
  baglantiHatasi: string | null;
  durum: api.Durum | null;
  /** Sıralamadaki (sayfası açık) yarışmacılar, puana göre */
  oyuncular: api.Oyuncu[];
  /** Sayfasını kapattığı için sıralamadan düşenlerin sayısı */
  ayrilanSayisi: number;
  ben: Ben | null;
  /** Bu turdaki kendi cevabım */
  benimCevabim: BenimCevabim | null;
  /** Soru kartı açık mı (mobilde alt çubuktan açılır) */
  soruAcik: boolean;
  setSoruAcik: (v: boolean) => void;
  tepkiler: UcanTepki[];
  tepkiGonder: (e: string) => void;
  ekran: OyunEkrani;
  git: (e: OyunEkrani) => void;
  /** Soru kartındaki cevap kutusunun içeriği (Sonuç ekranından aktarılabilir) */
  taslak: string;
  setTaslak: (v: string) => void;
  benimSatir: api.Oyuncu | null;
  sira: number | null;
  /** Turun bitiş anı (bu bilgisayarın saatine göre, ms) */
  bitisMs: number | null;
  katil: (ad: string) => Promise<string | null>;
  ayril: () => void;
  cevapla: (deger: number) => Promise<api.CevapSonucu>;
  yonetici: Yonetici;
}

const Ctx = createContext<YarismaCtx | null>(null);

export function useYarisma(): YarismaCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('YarismaProvider eksik');
  return c;
}

/** Turun kalan süresi (ms); her çeyrek saniyede güncellenir */
export function useKalan(bitisMs: number | null): number | null {
  const [simdi, setSimdi] = useState(() => Date.now());
  useEffect(() => {
    if (bitisMs === null) return;
    const t = setInterval(() => setSimdi(Date.now()), 250);
    return () => clearInterval(t);
  }, [bitisMs]);
  return bitisMs === null ? null : Math.max(0, bitisMs - simdi);
}

export function YarismaProvider({ children }: { children: ReactNode }) {
  const [durum, setDurum] = useState<api.Durum | null>(null);
  const [oyuncular, setOyuncular] = useState<api.Oyuncu[]>([]);
  const [yuklendi, setYuklendi] = useState(false);
  const [baglantiHatasi, setBaglantiHatasi] = useState<string | null>(null);
  const [ben, setBenState] = useState<Ben | null>(benOku);
  const [fark, setFark] = useState(0);
  const [sifre, setSifre] = useState<string | null>(null);
  const [sonSoru, setSonSoru] = useState<UretilenSoru | null>(null);
  const [sonuc, setSonuc] = useState<BenimCevabim | null>(sonucOku);
  const [soruAcik, setSoruAcik] = useState(true);
  const [ekran, setEkran] = useState<OyunEkrani>('arena');
  const [taslak, setTaslak] = useState('');
  const git = useCallback((e: OyunEkrani) => {
    setEkran(e);
    setSoruAcik(false);
    window.scrollTo(0, 0);
  }, []);
  const [tepkiler, setTepkiler] = useState<UcanTepki[]>([]);
  const tepkiKanal = useRef<ReturnType<typeof api.tepkiKanali> | null>(null);
  const sonTepki = useRef(0);
  const calisiyor = useRef(false);
  const tekrar = useRef(false);

  const setBen = useCallback((b: Ben | null) => {
    benYaz(b);
    setBenState(b);
  }, []);

  const yenile = useCallback(async () => {
    if (!api.yapilandirildi) return;
    if (calisiyor.current) {
      tekrar.current = true;
      return;
    }
    calisiyor.current = true;
    try {
      do {
        tekrar.current = false;
        const d = await api.durumGetir();
        const o = d ? await api.oyunculariGetir(d.oyun_id) : [];
        setDurum(d);
        setOyuncular(o);
        setBaglantiHatasi(null);
        setYuklendi(true);
      } while (tekrar.current);
    } catch (e) {
      setBaglantiHatasi(String((e as Error)?.message ?? e));
      setYuklendi(true);
    } finally {
      calisiyor.current = false;
    }
  }, []);

  // İlk yükleme, canlı abonelik ve yedek olarak 5 saniyede bir yenileme
  useEffect(() => {
    if (!api.yapilandirildi) return;
    void yenile();
    void api.saatFarki().then(setFark);
    let zaman: ReturnType<typeof setTimeout> | undefined;
    const kapat = api.abone(() => {
      clearTimeout(zaman);
      zaman = setTimeout(() => void yenile(), 150);
    });
    const t = setInterval(() => void yenile(), 5000);
    return () => {
      kapat();
      clearInterval(t);
      clearTimeout(zaman);
    };
  }, [yenile]);

  // Başka yarışmaya ait oyuncu kaydı unutulur (oyuncular yalnız yeni yarışma açılınca veya yarışma kapatılınca silinir)
  useEffect(() => {
    if (!ben || !durum) return;
    if (ben.oyun_id !== durum.oyun_id || durum.durum === 'kapali') setBen(null);
  }, [ben, durum, setBen]);

  // "Buradayım": sayfa açıkken 5 saniyede bir; sayfayı kapatan 30 saniye sonra sıralamadan düşer, dönünce geri gelir
  useEffect(() => {
    if (!ben || !api.yapilandirildi) return;
    const vur = () => void api.nabiz(ben.oyuncu_id, ben.anahtar);
    vur();
    const t = setInterval(vur, 5000);
    const gorunur = () => {
      if (document.visibilityState === 'visible') vur();
    };
    document.addEventListener('visibilitychange', gorunur);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', gorunur);
    };
  }, [ben]);

  // Emoji tepkileri
  useEffect(() => {
    if (!api.yapilandirildi) return;
    let sayac = 0;
    const k = api.tepkiKanali((t) => {
      const id = ++sayac;
      setTepkiler((l) => [...l.slice(-24), { ...t, id, x: 8 + Math.random() * 84 }]);
      setTimeout(() => setTepkiler((l) => l.filter((x) => x.id !== id)), 2600);
    });
    tepkiKanal.current = k;
    return () => {
      k.kapat();
      tepkiKanal.current = null;
    };
  }, []);

  // Yeni tur başlayınca soru kartı bir kez kendiliğinden açılır (kapatılınca o turda yeniden açılmaz) ve cevap kutusu boşalır
  const acilanTur = useRef<string | null>(null);
  useEffect(() => {
    if (durum?.durum !== 'tur') return;
    const k = `${durum.oyun_id}:${durum.tur}`;
    if (acilanTur.current === k) return;
    acilanTur.current = k;
    setSoruAcik(true);
  }, [durum?.durum, durum?.tur, durum?.oyun_id]);
  useEffect(() => {
    setTaslak('');
  }, [durum?.tur, durum?.oyun_id]);

  const bitisMs = durum?.durum === 'tur' && durum.tur_bitis ? new Date(durum.tur_bitis).getTime() - fark : null;

  // Süre dolunca turu kapat (yönetici sayfası kapalı olsa da yarışma ilerler)
  useEffect(() => {
    if (bitisMs === null) return;
    const t = setTimeout(
      () => {
        void api.sureDoldu().then(() => yenile());
      },
      Math.max(0, bitisMs - Date.now()) + 2500,
    );
    return () => clearTimeout(t);
  }, [bitisMs, yenile]);

  const katil = useCallback(
    async (ad: string) => {
      const r = await api.katil(ad);
      if (!r.ok || !r.oyuncu_id || !r.anahtar || !r.oyun_id) return r.hata ?? 'Katılınamadı.';
      setBen({ oyuncu_id: r.oyuncu_id, anahtar: r.anahtar, oyun_id: r.oyun_id, ad: ad.trim().replace(/\s+/g, ' ') });
      await yenile();
      return null;
    },
    [setBen, yenile],
  );

  const ayril = useCallback(() => setBen(null), [setBen]);

  const cevapla = useCallback(
    async (deger: number) => {
      if (!ben) return { ok: false, hata: 'Önce yarışmaya katılın.' };
      const tur = durum?.tur ?? 0;
      const r = await api.cevapla(ben.oyuncu_id, ben.anahtar, deger);
      if (r.ok) {
        const s: BenimCevabim = { oyun_id: ben.oyun_id, tur, deger, tam: !!r.tam, sapma: Number(r.sapma ?? 0), puan: Number(r.puan ?? 0) };
        localStorage.setItem(SONUC_KEY, JSON.stringify(s));
        setSonuc(s);
      }
      await yenile();
      return r;
    },
    [ben, durum?.tur, yenile],
  );

  const tepkiGonder = useCallback(
    (e: string) => {
      const ad = ben?.ad ?? (sifre !== null ? 'Yönetici' : null);
      if (!ad || !tepkiKanal.current) return;
      const simdi = Date.now();
      if (simdi - sonTepki.current < 600) return;
      sonTepki.current = simdi;
      tepkiKanal.current.gonder({ e, ad });
    },
    [ben, sifre],
  );

  const yonetici = useMemo<Yonetici>(() => {
    const calistir = async (f: (s: string) => Promise<api.Sonuc>) => {
      if (!sifre) return 'Önce yönetici girişi yapın.';
      const r = await f(sifre);
      await yenile();
      return r.ok ? null : (r.hata ?? 'İşlem yapılamadı.');
    };
    return {
      girdi: sifre !== null,
      sonSoru,
      giris: async (s: string) => {
        const r = await api.yoneticiGiris(s);
        if (r.ok) setSifre(s);
        return r.ok ? null : (r.hata ?? 'Giriş yapılamadı.');
      },
      cikis: () => {
        setSifre(null);
        setSonSoru(null);
      },
      yeni: (turSayisi, sureSn) =>
        calistir((s) => api.yeniYarisma(s, turSayisi, sureSn)).then((h) => {
          if (!h) setSonSoru(null);
          return h;
        }),
      turBaslat: () =>
        calistir(async (s) => {
          const tur = (durum?.tur ?? 0) + 1;
          const u = soruUret(tur, turTipi(tur));
          const r = await api.turBaslat(s, u.soru, u.cevap);
          if (r.ok) setSonSoru(u);
          return r;
        }),
      turBitir: () => calistir(api.turBitir),
      bitir: () => calistir(api.yarismayiBitir),
      kapat: () => calistir(api.yarismayiKapat),
    };
  }, [sifre, sonSoru, durum?.tur, yenile]);

  const benimSatir = ben ? (oyuncular.find((o) => o.id === ben.oyuncu_id) ?? null) : null;
  const siradakiler = oyuncular.filter((o) => o.aktif || o.id === ben?.oyuncu_id);
  const sira = benimSatir ? siradakiler.findIndex((o) => o.id === benimSatir.id) + 1 : null;
  const gecerliBen = ben && durum && ben.oyun_id === durum.oyun_id ? ben : null;
  const benimCevabim = gecerliBen && sonuc && sonuc.oyun_id === gecerliBen.oyun_id && sonuc.tur === durum?.tur ? sonuc : null;

  const value: YarismaCtx = {
    yapilandirildi: api.yapilandirildi,
    yuklendi,
    baglantiHatasi,
    durum,
    oyuncular: siradakiler,
    ayrilanSayisi: oyuncular.length - siradakiler.length,
    ben: gecerliBen,
    benimCevabim,
    soruAcik,
    setSoruAcik,
    tepkiler,
    tepkiGonder,
    ekran,
    git,
    taslak,
    setTaslak,
    benimSatir,
    sira,
    bitisMs,
    katil,
    ayril,
    cevapla,
    yonetici,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
