import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Download, PartyPopper, Send, Trophy, X } from 'lucide-react';
import { parseTrNumber, toInputString } from '../engine/format';
import { negoSummary } from '../engine/negoReport';
import { reorderPoint } from '../engine/reorder';
import { deger as degerYaz, puan, saat, sapmaYazi } from './bicim';
import { useOyunVeri } from './oyunVeri';
import { TIP_ADI } from './sorular';
import { useKalan, useYarisma } from './YarismaContext';

/** Alttan açılan soru kartı */
export function SoruPanel() {
  const y = useYarisma();
  const v = useOyunVeri();
  const { durum, ben, benimSatir, benimCevabim, bitisMs, soruAcik: acik, setSoruAcik: setAcik, taslak, setTaslak } = y;
  const kalan = useKalan(bitisMs);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const tur = durum?.tur ?? 0;
  const kart = useRef<HTMLElement | null>(null);
  const surukle = useRef<{ y0: number; dy: number; tutamak: boolean } | null>(null);

  // Esc ile kapanır
  useEffect(() => {
    if (!acik) return;
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAcik(false);
    };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, [acik, setAcik]);

  if (!acik || !durum || !durum.soru || durum.soru.tur !== tur || !(durum.durum === 'tur' || durum.durum === 'ara' || durum.durum === 'bitti')) return null;
  const soru = durum.soru;
  const turSuruyor = durum.durum === 'tur' && (kalan ?? 0) > 0;
  const acikla = benimSatir && benimSatir.son_tur === tur && benimSatir.son_cevap !== null ? benimSatir : null;

  const programdanAl = () => {
    setMesaj(null);
    const a = v.analiz;
    if (!a) return setMesaj('Önce verileri girip HESAPLA’ya basın.');
    if (v.eski) return setMesaj('Girdiler değişti; önce yeniden hesaplayın.');
    let x: number | null = null;
    if (soru.tip === 'q') x = a.result.best.Q;
    else if (soru.tip === 'k') x = Math.round(a.result.best.cost.total * 100) / 100;
    else if (soru.tip === 'r') {
      const rp = reorderPoint(a.params, a.result.best.Q);
      if (!rp) return setMesaj('Teslim süresi (L) girilmemiş; Talep ve maliyetler ekranında girip yeniden hesaplayın.');
      x = rp.R;
    } else {
      const j = soru.ortam?.kademe ?? Number(/(\d+)\. kademenin/.exec(soru.soru)?.[1] ?? 0);
      const sm = negoSummary(a.params, 'yuzde', v.hedef);
      const p = sm.prices.find((t) => t.j === j);
      if (sm.targetError || !p) return setMesaj('Sorulan kademe girdilerde yok; kademeleri kontrol edin.');
      if (p.price === null) return setMesaj('Bu hedefe bu kademenin fiyatıyla ulaşılamıyor; girdileri kontrol edin.');
      x = p.price;
    }
    setTaslak(toInputString(x));
  };

  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    const x = parseTrNumber(taslak);
    if (x === null || Number.isNaN(x)) return setMesaj('Geçerli bir sayı girin (ör. 1.250,5).');
    setMesgul(true);
    const r = await y.cevapla(x);
    setMesgul(false);
    setMesaj(r.ok ? null : (r.hata ?? 'Cevap gönderilemedi.'));
  };

  const oran = bitisMs !== null && kalan !== null ? kalan / (durum.sure_sn * 1000) : 0;

  // Başlıktan aşağı sürükleyince kapanır
  const basla = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    surukle.current = { y0: e.clientY, dy: 0, tutamak: !!(e.target as HTMLElement).closest('.oy-sheet-grip') };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const kaydir = (e: PointerEvent) => {
    const s = surukle.current;
    if (!s || !kart.current) return;
    s.dy = Math.max(0, e.clientY - s.y0);
    kart.current.style.transition = 'none';
    kart.current.style.transform = `translate(-50%, ${s.dy}px)`;
  };
  const birak = () => {
    const s = surukle.current;
    surukle.current = null;
    if (!s || !kart.current) return;
    kart.current.style.transition = '';
    kart.current.style.transform = '';
    if (s.dy > 70 || (s.tutamak && s.dy < 4)) setAcik(false);
  };

  return (
    <>
      <div className="oy-scrim" onClick={() => setAcik(false)} aria-hidden="true" />
      <aside className="oy-sheet" aria-label="Yarışma sorusu" ref={kart}>
        <div className="oy-sheet-top" onPointerDown={basla} onPointerMove={kaydir} onPointerUp={birak} onPointerCancel={birak}>
          <span className="oy-sheet-grip" aria-hidden="true" />
          <header className="oy-sheet-head">
            <span className="oy-badge">
              TUR {tur}/{durum.tur_sayisi}
            </span>
            <strong>{TIP_ADI[soru.tip]}</strong>
            {turSuruyor && kalan !== null && <span className={`oy-timer ${kalan < 15000 ? 'oy-timer-low' : ''}`}>{saat(kalan)}</span>}
            <button className="oy-icon-btn oy-sheet-close" onClick={() => setAcik(false)} aria-label="Soruyu kapat" title="Kapat (Esc)">
              <X size={20} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </header>
          {durum.durum === 'tur' && (
            <div className="oy-fuse" aria-hidden="true">
              <span style={{ width: `${Math.max(0, Math.min(1, oran)) * 100}%` }} />
            </div>
          )}
        </div>
        <div className="oy-sheet-body">
          <p className="oy-q">{soru.soru}</p>
          <div className="oy-story">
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

          {durum.cevap ? (
            <div className="oy-reveal oy-pop">
              <span className="oy-res-label">Doğru cevap</span>
              <strong className="oy-res-val">{durum.cevap.gosterim}</strong>
              {acikla ? (
                <p className={acikla.son_dogru ? 'oy-good' : ''}>
                  Cevabınız {degerYaz(Number(acikla.son_cevap))} {soru.birim} ({sapmaYazi(acikla.son_dogru, acikla.son_sapma)}): <strong>+{puan(acikla.son_puan)} puan</strong>
                </p>
              ) : (
                ben && <p>Bu turda cevap vermediniz.</p>
              )}
              <button className="oy-btn oy-btn-blue oy-btn-wide" onClick={() => y.git('arena')}>
                <Trophy size={18} aria-hidden="true" />
                Sıralamayı gör
              </button>
            </div>
          ) : benimCevabim ? (
            <div className={`oy-sent oy-pop ${benimCevabim.tam ? 'oy-sent-ok' : ''}`}>
              <PartyPopper size={30} aria-hidden="true" />
              <strong className="oy-points">+{puan(benimCevabim.puan)}</strong>
              <span className="oy-sent-title">{benimCevabim.tam ? 'TAM İSABET!' : sapmaYazi(false, benimCevabim.sapma)}</span>
              <span>
                Cevabınız: {degerYaz(benimCevabim.deger)} {soru.birim}. Doğru cevap tur bitince açıklanır.
              </span>
            </div>
          ) : !ben ? (
            <button className="oy-btn oy-btn-blue oy-btn-wide" onClick={() => y.git('arena')}>
              Cevap vermek için yarışmaya katılın
            </button>
          ) : !turSuruyor ? (
            <p className="oy-empty">Süre doldu; doğru cevap birazdan açıklanacak.</p>
          ) : (
            <form className="oy-answer" onSubmit={gonder}>
              <label htmlFor="yrCevap">Cevabınız (tek hak)</label>
              <div className="oy-input oy-input-big">
                <input id="yrCevap" inputMode="decimal" autoComplete="off" enterKeyHint="send" value={taslak} onChange={(e) => setTaslak(e.target.value)} placeholder="0" />
                <span className="oy-unit">{soru.birim}</span>
              </div>
              <div className="oy-answer-btns">
                <button type="button" className="oy-btn oy-btn-ghost" onClick={programdanAl}>
                  <Download size={18} aria-hidden="true" />
                  Hesaptan al
                </button>
                <button className="oy-btn oy-btn-green" disabled={mesgul || !taslak.trim()}>
                  <Send size={18} aria-hidden="true" />
                  GÖNDER
                </button>
              </div>
            </form>
          )}
          {mesaj && (
            <p className="oy-err" role="alert">
              {mesaj}
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
