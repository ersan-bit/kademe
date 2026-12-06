// Yarışmanın oyun ekranları: Talep ve maliyetler, Kademeler, Sonuç
import { useState, type ReactNode } from 'react';
import { ArrowRight, Calculator, ChevronDown, Minus, Plus, ScrollText, Send, Sparkles, TriangleAlert } from 'lucide-react';
import { fmt, fmtMoney, fmtPrice, parseTrNumber, toInputString } from '../engine/format';
import { negoSummary } from '../engine/negoReport';
import { reorderPoint } from '../engine/reorder';
import { UNITS, unitDef, type StockBasis } from '../engine/types';
import type { AnalysisDraft } from '../engine/validate';
import { useOyunVeri, yeniKademe } from './oyunVeri';
import { useKalan, useYarisma } from './YarismaContext';

/* ---------- ortak parçalar ---------- */

function SayiAlan({
  id,
  sembol,
  etiket,
  birim,
  onEk,
  deger,
  onChange,
  hata,
  ipucu,
}: {
  id: string;
  sembol: ReactNode;
  etiket: string;
  birim?: string;
  onEk?: string;
  deger: string;
  onChange: (v: string) => void;
  hata?: string | null;
  ipucu?: string;
}) {
  return (
    <div className={`oy-field ${hata ? 'oy-field-err' : ''}`}>
      <label htmlFor={id}>
        <span className="oy-sym">{sembol}</span>
        {etiket}
      </label>
      <div className="oy-input">
        {onEk && <span className="oy-pre">{onEk}</span>}
        <input id={id} inputMode="decimal" autoComplete="off" enterKeyHint="next" placeholder={ipucu} value={deger} onChange={(e) => onChange(e.target.value)} />
        {birim && <span className="oy-unit">{birim}</span>}
      </div>
      {hata && (
        <p className="oy-err" role="alert">
          {hata}
        </p>
      )}
    </div>
  );
}

/** Sorudaki teklif metni ve tablosu (veri girerken bakmak için) */
function TeklifKarti() {
  const { durum } = useYarisma();
  const soru = durum?.soru && durum.soru.tur === durum.tur ? durum.soru : null;
  if (!soru) return null;
  return (
    <details className="oy-offer">
      <summary>
        <ScrollText size={18} aria-hidden="true" />
        <span>Teklifi göster</span>
        <ChevronDown size={18} className="oy-chev" aria-hidden="true" />
      </summary>
      <div className="oy-offer-body">
        {soru.metin.map((p, k) => (
          <p key={k}>{p}</p>
        ))}
        <ul className="oy-offer-list">
          {soru.teklif.map((t) => (
            <li key={t.aralik}>
              <span>{t.aralik}</span>
              <strong>{t.fiyat}</strong>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

function EkranBasligi({ no, baslik, alt }: { no: string; baslik: string; alt: string }) {
  return (
    <header className="oy-title">
      <span className="oy-title-no">{no}</span>
      <div>
        <h1>{baslik}</h1>
        <p>{alt}</p>
      </div>
    </header>
  );
}

const birimAdi = (d: AnalysisDraft) => unitDef(d.unit)?.label ?? d.unit;

/* ---------- 1. Talep ve maliyetler ---------- */

export function VerilerEkrani() {
  const { draft, set, validation, hatalariGoster, eksikL, ortam } = useOyunVeri();
  const { git } = useYarisma();
  const err = (k: keyof typeof validation.fieldErrors) => (hatalariGoster ? validation.fieldErrors[k] : null);
  const b = birimAdi(draft);
  const a2Goster = !ortam || ortam.a2;
  const teslimGoster = !ortam || ortam.teslim;
  const taban: { id: StockBasis; ad: string; alt: string }[] = [
    { id: 'ortalama', ad: 'Ortalama stok', alt: 'Ī' },
    { id: 'enb', ad: 'En büyük stok', alt: 'I_enb' },
  ];
  return (
    <div className="oy-screen">
      <EkranBasligi no="1" baslik="Talep ve maliyetler" alt="Sorudaki sayıları kutulara yazın." />
      <TeklifKarti />
      <div className="oy-chips">
        {ortam ? (
          <>
            <span className="oy-chip">{ortam.urun}</span>
            <span className="oy-chip">Birim: {b}</span>
            <span className="oy-chip">Para: TL</span>
          </>
        ) : (
          <label className="oy-chip oy-chip-select">
            Birim:
            <select value={draft.unit} onChange={(e) => set('unit', e.target.value as AnalysisDraft['unit'])}>
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="oy-card oy-fields">
        <SayiAlan id="oyD" sembol="D" etiket="Yıllık talep" birim={`${b}/yıl`} deger={draft.D} onChange={(v) => set('D', v)} hata={err('D')} ipucu="ör. 36.000" />
        <SayiAlan id="oyA1" sembol={<>A<sub>1</sub></>} etiket="Sipariş verme maliyeti" birim="TL/sipariş" deger={draft.A1} onChange={(v) => set('A1', v)} hata={err('A1')} />
        {a2Goster && (
          <SayiAlan id="oyA2" sembol={<>A<sub>2</sub></>} etiket="İlave parti maliyeti" birim="TL/teslimat" deger={draft.A2} onChange={(v) => set('A2', v)} hata={err('A2')} />
        )}
        <SayiAlan id="oyI" sembol="i" etiket="Stok bulundurma oranı" onEk="%" birim="yıllık" deger={draft.i} onChange={(v) => set('i', v)} hata={err('i')} ipucu="ör. 20" />
        <div className="oy-field">
          <span className="oy-label">Stok maliyeti hangi stok üzerinden?</span>
          <div className="oy-seg" role="radiogroup" aria-label="Stok düzeyi">
            {taban.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={draft.stockBasis === t.id} className={draft.stockBasis === t.id ? 'on' : ''} onClick={() => set('stockBasis', t.id)}>
                <strong>{t.ad}</strong>
                <span>{t.alt}</span>
              </button>
            ))}
          </div>
        </div>
        {teslimGoster && (
          <>
            <SayiAlan
              id="oyL"
              sembol="L"
              etiket="Teslim süresi"
              birim="gün"
              deger={draft.L}
              onChange={(v) => set('L', v)}
              hata={err('L') ?? (hatalariGoster && eksikL ? 'Bu soruda teslim süresi gerekli.' : null)}
            />
            <SayiAlan id="oyG" sembol="G" etiket="Yıllık çalışma günü" birim="gün/yıl" deger={draft.G} onChange={(v) => set('G', v)} hata={err('G')} />
          </>
        )}
      </div>
      <button className="oy-btn oy-btn-blue oy-btn-wide" onClick={() => git('kademeler')}>
        Kademelere geç
        <ArrowRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

/* ---------- 2. Kademeler ---------- */

export function KademelerEkrani() {
  const { draft, setTiers, validation, hatalariGoster, hesapla } = useOyunVeri();
  const { git } = useYarisma();
  const b = birimAdi(draft);
  const tiers = draft.tiers;
  const fiyatlar = tiers.map((t) => parseTrNumber(t.price));
  const enBuyuk = Math.max(0, ...fiyatlar.map((p) => (p && p > 0 ? p : 0)));

  const ekle = () =>
    setTiers((ts) => {
      const son = ts[ts.length - 1];
      return [...ts.slice(0, -1), { ...son, unlimited: false }, yeniKademe(true)];
    });
  const sil = (id: string) =>
    setTiers((ts) => {
      const kalan = ts.filter((t) => t.id !== id);
      return kalan.map((t, k) => (k === kalan.length - 1 ? { ...t, unlimited: true, upper: '' } : t));
    });
  const degis = (id: string, alan: 'upper' | 'price', v: string) => setTiers((ts) => ts.map((t) => (t.id === id ? { ...t, [alan]: v } : t)));

  return (
    <div className="oy-screen">
      <EkranBasligi no="2" baslik="Fiyat kademeleri" alt="Teklifteki her satır bir basamak: üst sınırı ve birim fiyatı yazın." />
      <TeklifKarti />

      {enBuyuk > 0 && (
        <div className="oy-stairs" aria-hidden="true">
          {fiyatlar.map((p, k) => (
            <div key={tiers[k].id} className="oy-stair" style={{ height: `${p && p > 0 ? 28 + (72 * p) / enBuyuk : 18}%` }}>
              <span>{p && p > 0 ? fmtPrice(p) : '?'}</span>
              <em>{k + 1}</em>
            </div>
          ))}
        </div>
      )}

      <ol className="oy-tiers">
        {tiers.map((t, k) => {
          const alt = k === 0 ? '0' : tiers[k - 1].upper.trim() || '…';
          const te = hatalariGoster ? validation.tierErrors[k] : undefined;
          return (
            <li key={t.id} className="oy-tier" style={{ animationDelay: `${k * 60}ms` }}>
              <div className="oy-tier-head">
                <span className="oy-tier-no">{k + 1}</span>
                <span className="oy-tier-range">{t.unlimited ? `${alt} ${b} ve üzeri` : `${alt} – ${t.upper.trim() || '…'} ${b}`}</span>
                {tiers.length > 1 && (
                  <button className="oy-icon-btn" onClick={() => sil(t.id)} aria-label={`${k + 1}. kademeyi sil`}>
                    <Minus size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="oy-tier-inputs">
                {!t.unlimited && (
                  <div className={`oy-mini ${te?.upper ? 'oy-field-err' : ''}`}>
                    <label htmlFor={`ub${t.id}`}>Üst sınır</label>
                    <div className="oy-input">
                      <input id={`ub${t.id}`} inputMode="decimal" autoComplete="off" value={t.upper} onChange={(e) => degis(t.id, 'upper', e.target.value)} />
                      <span className="oy-unit">{b}</span>
                    </div>
                  </div>
                )}
                <div className={`oy-mini ${te?.price ? 'oy-field-err' : ''}`}>
                  <label htmlFor={`pr${t.id}`}>Birim fiyat</label>
                  <div className="oy-input">
                    <input id={`pr${t.id}`} inputMode="decimal" autoComplete="off" value={t.price} onChange={(e) => degis(t.id, 'price', e.target.value)} />
                    <span className="oy-unit">TL/{b}</span>
                  </div>
                </div>
              </div>
              {(te?.upper || te?.price) && (
                <p className="oy-err" role="alert">
                  {te.upper ?? te.price}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <button className="oy-btn oy-btn-ghost oy-btn-wide" onClick={ekle}>
        <Plus size={20} aria-hidden="true" />
        Kademe ekle
      </button>
      {hatalariGoster &&
        validation.generalErrors.map((g) => (
          <p key={g} className="oy-err" role="alert">
            {g}
          </p>
        ))}
      <button className="oy-btn oy-btn-gold oy-btn-wide oy-btn-big" onClick={() => hesapla() && git('sonuc')}>
        <Calculator size={22} aria-hidden="true" />
        HESAPLA
      </button>
    </div>
  );
}

/* ---------- 3. Sonuç ---------- */

function SonucKutusu({ baslik, deger, alt, sorulan, cevapla }: { baslik: string; deger: string; alt?: string; sorulan: boolean; cevapla?: () => void }) {
  return (
    <div className={`oy-res ${sorulan ? 'oy-res-hot' : ''}`}>
      {sorulan && (
        <span className="oy-res-tag">
          <Sparkles size={14} aria-hidden="true" />
          Sorulan
        </span>
      )}
      <span className="oy-res-label">{baslik}</span>
      <strong className="oy-res-val">{deger}</strong>
      {alt && <span className="oy-res-sub">{alt}</span>}
      {sorulan && cevapla && (
        <button className="oy-btn oy-btn-green oy-btn-wide" onClick={cevapla}>
          <Send size={18} aria-hidden="true" />
          Cevap olarak kullan
        </button>
      )}
    </div>
  );
}

export function SonucEkrani() {
  const v = useOyunVeri();
  const y = useYarisma();
  const kalan = useKalan(y.bitisMs);
  const [hesaplandi, setHesaplandi] = useState(false);
  const { analiz, draft, ortam } = v;
  const soru = y.durum?.soru && y.durum.soru.tur === y.durum.tur ? y.durum.soru : null;
  const cevapVerebilir = !!y.ben && y.durum?.durum === 'tur' && (kalan ?? 0) > 0 && !y.benimCevabim;
  const cevapla = (x: number) => () => {
    y.setTaslak(toInputString(x));
    y.setSoruAcik(true);
  };
  const hatalar: { metin: string; ekran: 'veriler' | 'kademeler' }[] = v.hatalariGoster
    ? [
        ...Object.values(v.validation.fieldErrors).map((m) => ({ metin: m as string, ekran: 'veriler' as const })),
        ...(v.eksikL ? [{ metin: 'Bu soruda teslim süresi (L) gerekli.', ekran: 'veriler' as const }] : []),
        ...v.validation.tierErrors.flatMap((t, k) => [t.upper, t.price].filter(Boolean).map((m) => ({ metin: `${k + 1}. kademe: ${m}`, ekran: 'kademeler' as const }))),
        ...v.validation.generalErrors.map((m) => ({ metin: m, ekran: 'kademeler' as const })),
      ]
    : [];

  const hesaplaBas = () => {
    setHesaplandi(false);
    if (v.hesapla()) requestAnimationFrame(() => setHesaplandi(true));
  };

  let icerik: ReactNode = null;
  if (analiz) {
    const unit = unitDef(draft.unit);
    const b = unit?.label ?? draft.unit;
    const best = analiz.result.best;
    const j = analiz.result.bestTier.j;
    const miktar = (q: number) => (unit?.integer ? fmt(q, 0, 0) : fmt(q, 0, 3));
    const rp = reorderPoint(analiz.params, best.Q);
    const K = Math.round(best.cost.total * 100) / 100;
    const kademe = ortam?.kademe ?? (soru?.tip === 'fiyat' ? Number(/(\d+)\. kademenin/.exec(soru.soru)?.[1] ?? 0) : 0);
    const ns = soru?.tip === 'fiyat' ? negoSummary(analiz.params, 'yuzde', v.hedef) : null;
    const pt = ns?.prices.find((p) => p.j === kademe) ?? null;
    const kutular: { tip: string; dugum: ReactNode }[] = [
      {
        tip: 'q',
        dugum: (
          <SonucKutusu
            key="q"
            baslik="Önerilen sipariş miktarı (Q*)"
            deger={`${miktar(best.Q)} ${b}`}
            alt={`${j}. kademe aralığında · yılda ${fmt(analiz.params.D / best.Q, 0, 1)} sipariş`}
            sorulan={soru?.tip === 'q'}
            cevapla={cevapVerebilir ? cevapla(best.Q) : undefined}
          />
        ),
      },
      {
        tip: 'k',
        dugum: <SonucKutusu key="k" baslik="Yıllık toplam maliyet K(Q*)" deger={`${fmtMoney(best.cost.total)} TL`} sorulan={soru?.tip === 'k'} cevapla={cevapVerebilir ? cevapla(K) : undefined} />,
      },
    ];
    if (rp || soru?.tip === 'r')
      kutular.push({
        tip: 'r',
        dugum: (
          <SonucKutusu
            key="r"
            baslik="Yeniden sipariş noktası (R)"
            deger={rp ? `${miktar(rp.R)} ${b}` : 'Teslim süresi yok'}
            alt={rp ? `Stok ${miktar(rp.R)} ${b} düzeyine inince sipariş verin${rp.rounded ? ' (yukarı yuvarlandı)' : ''}` : 'Talep ve maliyetler ekranına L girin.'}
            sorulan={soru?.tip === 'r'}
            cevapla={cevapVerebilir && rp ? cevapla(rp.R) : undefined}
          />
        ),
      });
    if (soru?.tip === 'fiyat')
      kutular.push({
        tip: 'fiyat',
        dugum:
          pt && pt.price !== null ? (
            <SonucKutusu
              key="fiyat"
              baslik={`Pazarlık: ${kademe}. kademenin birim fiyatı en fazla`}
              deger={`${fmtPrice(pt.price)} TL/${b}`}
              alt={`Hedef (sorudan): yıllık toplam maliyeti en az %${v.hedef} düşürmek, yani ${ns?.Kt != null ? `${fmtMoney(ns.Kt)} TL` : '—'} veya altı. Şu anki fiyat ${fmtPrice(pt.current)} TL.`}
              sorulan
              cevapla={cevapVerebilir ? cevapla(pt.price) : undefined}
            />
          ) : (
            <SonucKutusu
              key="fiyat"
              baslik={`Pazarlık: ${kademe}. kademenin birim fiyatı en fazla`}
              deger="Hesaplanamadı"
              alt={
                ns?.targetError
                  ? 'Sorudaki hedef yüzde okunamadı.'
                  : pt
                    ? 'Bu hedefe bu kademenin fiyatıyla ulaşılamıyor; girdileri kontrol edin.'
                    : 'Sorulan kademe girdilerde yok; kademeleri kontrol edin.'
              }
              sorulan
            />
          ),
      });
    // Sorulan değer her zaman en üstte
    kutular.sort((x, z) => Number(z.tip === soru?.tip) - Number(x.tip === soru?.tip));
    icerik = <div className={`oy-results ${hesaplandi ? 'oy-results-in' : ''}`}>{kutular.map((k) => k.dugum)}</div>;
  }

  return (
    <div className="oy-screen">
      <EkranBasligi no="3" baslik="Sonuç" alt={soru ? 'Hesaplayın; sorulan değeri tek dokunuşla cevaba aktarın.' : 'Girdileri hesaplayın.'} />
      {(!analiz || v.eski) && (
        <button className="oy-btn oy-btn-gold oy-btn-wide oy-btn-big" onClick={hesaplaBas}>
          <Calculator size={22} aria-hidden="true" />
          {analiz ? 'YENİDEN HESAPLA' : 'HESAPLA'}
        </button>
      )}
      {v.eski && analiz && (
        <p className="oy-warn">
          <TriangleAlert size={16} aria-hidden="true" />
          Girdiler değişti; aşağıdaki sonuç eski girdilere göre.
        </p>
      )}
      {hatalar.length > 0 && (
        <div className="oy-card oy-errors" role="alert">
          <strong>Hesaplanamadı, şunları düzeltin:</strong>
          <ul>
            {hatalar.map((h, k) => (
              <li key={k}>
                <button className="oy-link" onClick={() => y.git(h.ekran)}>
                  {h.metin}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {icerik}
      {!analiz && hatalar.length === 0 && <p className="oy-empty">Önce Talep ve maliyetler ile Kademeler ekranlarını doldurun.</p>}
    </div>
  );
}
