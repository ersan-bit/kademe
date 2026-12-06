// Yarışma sayfasının kendi girdileri ve hesabı.
// Ana programın (index.html) kayıtlarından ayrı tutulur; aynı sitede açık olan analiz ezilmez.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { analyze } from '../engine/engine';
import { emptyDraft, newTierId, normalizeDraft, validateDraft, type AnalysisDraft, type TierDraft, type ValidationResult } from '../engine/validate';
import { useYarisma } from './YarismaContext';
import type { SoruOrtami } from './sorular';

const KEY = 'kademe:yarisma:girdi:v1';

interface Kayit {
  /** Girdilerin ait olduğu tur ("oyun_id:tur"); yeni turda girdiler sıfırlanır */
  anahtar: string;
  draft: AnalysisDraft;
  calc: AnalysisDraft | null;
}

export type Analiz = ReturnType<typeof analyze>;

interface OyunVeri {
  draft: AnalysisDraft;
  set: <K extends keyof AnalysisDraft>(k: K, v: AnalysisDraft[K]) => void;
  setTiers: (f: (t: TierDraft[]) => TierDraft[]) => void;
  validation: ValidationResult;
  /** Hesapla'ya basılıp hata çıktıysa alan hataları gösterilir */
  hatalariGoster: boolean;
  /** Teslim süresi sorusunda L boşsa ayrıca uyarılır */
  eksikL: boolean;
  hesapla: () => boolean;
  analiz: Analiz | null;
  /** Hesaplamadan sonra girdiler değişti mi */
  eski: boolean;
  /** Pazarlık sorusu: yıllık maliyette hedeflenen düşüş yüzdesi; sorudan alınır */
  hedef: string;
  ortam: SoruOrtami | null;
}

const Ctx = createContext<OyunVeri | null>(null);

function bos(ortam: SoruOrtami | null): AnalysisDraft {
  const d = emptyDraft({ unit: ortam?.unit ?? 'adet', customUnitLabel: '', currency: 'TRY' });
  d.productName = ortam?.urun ?? '';
  return d;
}

function oku(): Kayit | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const k = JSON.parse(raw) as Partial<Kayit>;
    if (typeof k.anahtar !== 'string' || !k.draft) return null;
    return {
      anahtar: k.anahtar,
      draft: normalizeDraft(k.draft),
      calc: k.calc ? normalizeDraft(k.calc) : null,
    };
  } catch {
    return null;
  }
}

export function OyunVeriProvider({ children }: { children: ReactNode }) {
  const { durum } = useYarisma();
  const [kayit, setKayit] = useState<Kayit>(() => oku() ?? { anahtar: '', draft: bos(null), calc: null });
  const [hatalariGoster, setHatalariGoster] = useState(false);

  const soru = durum?.soru && durum.soru.tur === durum.tur ? durum.soru : null;
  const ortam = soru?.ortam ?? null;
  const turAnahtari = soru && durum ? `${durum.oyun_id}:${durum.tur}` : null;

  // Yeni tur başlayınca girdiler o sorunun ürünü ve birimiyle sıfırlanır (sayfa yenilenince korunur)
  useEffect(() => {
    if (!turAnahtari || durum?.durum !== 'tur') return;
    setKayit((k) => (k.anahtar === turAnahtari ? k : { anahtar: turAnahtari, draft: bos(ortam), calc: null }));
    setHatalariGoster(false);
  }, [turAnahtari, durum?.durum, ortam]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(kayit));
    } catch {
      /* depolama kapalı: sessizce geç */
    }
  }, [kayit]);

  const set = useCallback(<K extends keyof AnalysisDraft>(k: K, v: AnalysisDraft[K]) => setKayit((x) => ({ ...x, draft: { ...x.draft, [k]: v } })), []);
  const setTiers = useCallback((f: (t: TierDraft[]) => TierDraft[]) => setKayit((x) => ({ ...x, draft: { ...x.draft, tiers: f(x.draft.tiers) } })), []);
  // Pazarlık hedefi sorudan gelir (eski sürümle üretilmiş sorularda metinden okunur)
  const hedef =
    soru?.tip === 'fiyat' ? (ortam?.hedefYuzde !== undefined ? String(ortam.hedefYuzde) : (/en az %(\d+(?:,\d+)?)/.exec(soru.soru)?.[1] ?? '')) : '';

  const validation = useMemo(() => validateDraft(kayit.draft), [kayit.draft]);
  const eksikL = !!ortam?.teslim && !kayit.draft.L.trim();

  const hesapla = useCallback(() => {
    if (!validation.ok || eksikL) {
      setHatalariGoster(true);
      return false;
    }
    setHatalariGoster(false);
    setKayit((x) => ({ ...x, calc: JSON.parse(JSON.stringify(x.draft)) as AnalysisDraft }));
    return true;
  }, [validation.ok, eksikL]);

  const analiz = useMemo(() => {
    if (!kayit.calc) return null;
    const v = validateDraft(kayit.calc);
    return v.ok && v.input ? analyze(v.input) : null;
  }, [kayit.calc]);
  const eski = !!kayit.calc && JSON.stringify(kayit.calc) !== JSON.stringify(kayit.draft);

  const deger: OyunVeri = {
    draft: kayit.draft,
    set,
    setTiers,
    validation,
    hatalariGoster,
    eksikL,
    hesapla,
    analiz,
    eski,
    hedef,
    ortam,
  };
  return <Ctx.Provider value={deger}>{children}</Ctx.Provider>;
}

export function useOyunVeri(): OyunVeri {
  const c = useContext(Ctx);
  if (!c) throw new Error('OyunVeriProvider eksik');
  return c;
}

export const yeniKademe = (unlimited = false): TierDraft => ({ id: newTierId(), upper: '', unlimited, price: '' });
