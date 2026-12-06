import { useState, type FormEvent } from 'react';
import { Check, Crown, Flame, LogIn, Medal, Play, ShieldCheck, Square, Trophy, UserPlus, X } from 'lucide-react';
import { Section } from '../components/common';
import { EMOJILER } from './api';
import { adRengi, deger, puan, sapmaYazi } from './bicim';
import { TIP_ADI } from './sorular';
import { useYarisma } from './YarismaContext';

function Katilim() {
  const { durum, ben, benimSatir, sira, oyuncular, katil } = useYarisma();
  const [ad, setAd] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  if (!durum) return null;

  if (ben) {
    return (
      <div className="yr-me">
        <div>
          <span className="muted">Yarışmacı</span>
          <strong>{ben.ad}</strong>
        </div>
        <div>
          <span className="muted">Sıra</span>
          <strong>
            {sira ?? '—'} / {oyuncular.length}
          </strong>
        </div>
        <div>
          <span className="muted">Puan</span>
          <strong>{puan(benimSatir?.puan ?? 0)}</strong>
        </div>
        <div>
          <span className="muted">Tam doğru</span>
          <strong>{benimSatir?.dogru ?? 0}</strong>
        </div>
      </div>
    );
  }
  if (durum.durum === 'kapali') return <p className="yr-empty-note">Yarışma henüz açılmadı. Yönetici yarışmayı açınca burada adınızı yazıp katılabilirsiniz.</p>;
  if (durum.durum === 'bitti') return <p className="yr-empty-note">Yarışma bitti. Bir sonraki yarışmada görüşmek üzere!</p>;

  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    setMesgul(true);
    setHata(await katil(ad));
    setMesgul(false);
  };
  return (
    <form className="yr-join" onSubmit={gonder}>
      <div className={`field grow ${hata ? 'has-error' : ''}`}>
        <label className="field-label" htmlFor="yarismaAd">
          Adınız
        </label>
        <div className="input-wrap">
          <input id="yarismaAd" value={ad} maxLength={20} autoComplete="nickname" enterKeyHint="go" placeholder="Örneğin Ayşe K." onChange={(e) => setAd(e.target.value)} />
        </div>
        {hata && (
          <p className="field-error" role="alert">
            {hata}
          </p>
        )}
      </div>
      <button className="btn btn-primary" disabled={mesgul || ad.trim().length < 2}>
        <UserPlus size={18} strokeWidth={1.9} aria-hidden="true" />
        Katıl
      </button>
    </form>
  );
}

/** Ortadaki sahne: katılanların isim balonları ve uçan emojiler */
function Sahne() {
  const { durum, oyuncular, ben, tepkiler, tepkiGonder, yonetici } = useYarisma();
  if (!durum || durum.durum === 'kapali') return null;
  const turda = durum.durum === 'tur';
  const cevaplayan = turda ? oyuncular.filter((o) => o.son_tur === durum.tur).length : 0;
  const baslik =
    durum.durum === 'bekleme'
      ? `${oyuncular.length} kişi hazır`
      : turda
        ? `${cevaplayan} / ${oyuncular.length} kişi cevapladı`
        : durum.durum === 'ara'
          ? 'Sıradaki tur bekleniyor'
          : 'Yarışma bitti';
  const alt =
    durum.durum === 'bekleme'
      ? 'Yönetici başlatınca ilk soru gelir'
      : turda
        ? 'Herkes cevaplayınca tur hemen biter'
        : durum.durum === 'ara'
          ? 'Yönetici başlatınca yeni soru gelir'
          : 'Tebrikler!';
  const tepkiVerebilir = !!ben || yonetici.girdi;
  return (
    <section className={`yr-stage yr-stage-${durum.durum}`} aria-label="Katılanlar">
      <div className="yr-stage-head">
        <strong>{baslik}</strong>
        <span>{alt}</span>
      </div>
      <div className="yr-bubbles">
        {oyuncular.length === 0 && <p className="yr-stage-empty">İlk katılan sen ol!</p>}
        {oyuncular.map((o) => {
          const { renk, gecikme } = adRengi(o.ad);
          const cevapladi = turda && o.son_tur === durum.tur;
          return (
            <span
              key={o.id}
              className={`yr-bubble ${o.id === ben?.oyuncu_id ? 'yr-bubble-me' : ''} ${cevapladi ? 'yr-bubble-done' : ''}`}
              style={{ background: renk, animationDelay: `0s, ${gecikme}s` }}
            >
              {cevapladi && <Check size={14} strokeWidth={3} aria-label="Cevapladı" />}
              {o.ad}
            </span>
          );
        })}
      </div>
      <div className="yr-flyers" aria-hidden="true">
        {tepkiler.map((t) => (
          <span key={t.id} className="yr-flyer" style={{ left: `${t.x}%` }}>
            <span className="yr-flyer-e">{t.e}</span>
            <span className="yr-flyer-ad">{t.ad}</span>
          </span>
        ))}
      </div>
      {tepkiVerebilir && (
        <div className="yr-emoji-bar" role="group" aria-label="Tepki gönder">
          {EMOJILER.map((e) => (
            <button key={e} type="button" onClick={() => tepkiGonder(e)} aria-label={`${e} gönder`}>
              {e}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function TurSonucu() {
  const { durum, benimSatir, oyuncular } = useYarisma();
  if (!durum || !durum.cevap || !durum.soru || (durum.durum !== 'ara' && durum.durum !== 'bitti')) return null;
  const birim = durum.soru.birim;
  const cevaplayan = oyuncular.filter((o) => o.son_tur === durum.tur && o.son_cevap !== null);
  const enYakin = [...cevaplayan].sort((a, b) => b.son_puan - a.son_puan).slice(0, 5);
  const benim = benimSatir && benimSatir.son_tur === durum.tur && benimSatir.son_cevap !== null ? benimSatir : null;
  return (
    <Section title={`Tur ${durum.tur} sonucu: ${TIP_ADI[durum.soru.tip]}`} className="yr-result">
      <p className="yr-answer">
        Doğru cevap: <strong>{durum.cevap.gosterim}</strong>
      </p>
      <p className="muted yr-explain">{durum.cevap.aciklama}</p>
      {benimSatir && (
        <p className="yr-mine">
          {benim ? (
            <>
              Sizin cevabınız {deger(Number(benim.son_cevap))} {birim} ({sapmaYazi(benim.son_dogru, benim.son_sapma)}): <strong>+{puan(benim.son_puan)} puan</strong>
            </>
          ) : (
            'Bu turda cevap vermediniz.'
          )}
        </p>
      )}
      {enYakin.length > 0 && (
        <ol className="yr-closest">
          {enYakin.map((o) => (
            <li key={o.id} className={o.id === benimSatir?.id ? 'yr-closest-me' : ''}>
              <span className="yr-closest-ad">{o.ad}</span>
              <span className="yr-closest-val num">
                {deger(Number(o.son_cevap))} · {sapmaYazi(o.son_dogru, o.son_sapma)}
              </span>
              <strong className="num">+{puan(o.son_puan)}</strong>
            </li>
          ))}
        </ol>
      )}
      <p className="muted">
        {cevaplayan.length} kişi cevap verdi, {cevaplayan.filter((o) => o.son_dogru).length} kişi tam doğru bildi.
      </p>
    </Section>
  );
}

function Podyum() {
  const { durum, oyuncular } = useYarisma();
  if (durum?.durum !== 'bitti' || oyuncular.length === 0) return null;
  const ilk = oyuncular.slice(0, 3);
  const sira = [ilk[1], ilk[0], ilk[2]];
  return (
    <div className="yr-podium" aria-label="İlk üç">
      {sira.map((o, k) =>
        o ? (
          <div key={o.id} className={`yr-podium-col yr-p${k === 1 ? 1 : k === 0 ? 2 : 3}`}>
            {k === 1 && <Crown size={28} strokeWidth={1.8} aria-hidden="true" className="yr-crown" />}
            <strong>{o.ad}</strong>
            <span>{puan(o.puan)} puan</span>
            <div className="yr-step">{k === 1 ? 1 : k === 0 ? 2 : 3}</div>
          </div>
        ) : (
          <div key={`bos${k}`} className="yr-podium-col yr-empty" />
        ),
      )}
    </div>
  );
}

function SkorTablosu() {
  const { durum, oyuncular, ben, ayrilanSayisi } = useYarisma();
  if (!durum || durum.durum === 'kapali') return null;
  return (
    <Section
      title="Skor tablosu"
      description={`Puan: cevaba yakınlık (en çok 600) + hız (en çok 400) + art arda tam doğru bonusu. Puanlar her tur bitince işlenir.${ayrilanSayisi > 0 ? ` Sayfasını kapatan ${ayrilanSayisi} kişi sıralamada görünmüyor; dönünce puanıyla geri gelir.` : ''}`}
    >
      {oyuncular.length === 0 ? (
        <p className="muted">Henüz kimse katılmadı.</p>
      ) : (
        <ol className="yr-board">
          {oyuncular.map((o, k) => {
            const buTur = durum.tur > 0 && o.son_tur === durum.tur;
            return (
              <li key={o.id} className={o.id === ben?.oyuncu_id ? 'yr-me-row' : ''}>
                <span className="yr-rank num">
                  {o.puan <= 0 ? (
                    k + 1
                  ) : k === 0 ? (
                    <Trophy size={18} className="yr-gold" aria-label="1" />
                  ) : k < 3 ? (
                    <Medal size={18} className={k === 1 ? 'yr-silver' : 'yr-bronze'} aria-label={String(k + 1)} />
                  ) : (
                    k + 1
                  )}
                </span>
                <span className="yr-board-ad">
                  {o.ad}
                  {o.seri >= 2 && (
                    <span className="yr-streak" title={`${o.seri} tur art arda tam doğru`}>
                      <Flame size={14} aria-hidden="true" />
                      {o.seri}
                    </span>
                  )}
                </span>
                <span className="yr-board-last">
                  {!buTur ? (
                    <span className="muted">—</span>
                  ) : durum.durum === 'tur' ? (
                    <span className="muted">cevapladı</span>
                  ) : (
                    <span className={o.son_dogru ? 'yr-ok' : 'yr-plus'}>+{puan(o.son_puan)}</span>
                  )}
                </span>
                <strong className="yr-board-puan num">{puan(o.puan)}</strong>
              </li>
            );
          })}
        </ol>
      )}
    </Section>
  );
}

function YoneticiGiris({ kapat }: { kapat: () => void }) {
  const { yonetici } = useYarisma();
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    setMesgul(true);
    const h = await yonetici.giris(sifre);
    setMesgul(false);
    setHata(h);
    if (!h) setSifre('');
  };
  return (
    <form className="yr-admin-login" onSubmit={gonder}>
      <div className={`field grow ${hata ? 'has-error' : ''}`}>
        <label className="field-label" htmlFor="yoneticiSifre">
          Yönetici şifresi
        </label>
        <div className="input-wrap">
          <input id="yoneticiSifre" type="password" autoComplete="current-password" value={sifre} onChange={(e) => setSifre(e.target.value)} />
        </div>
        {hata && (
          <p className="field-error" role="alert">
            {hata}
          </p>
        )}
      </div>
      <button className="btn btn-primary" disabled={mesgul || !sifre}>
        <LogIn size={16} strokeWidth={1.9} aria-hidden="true" />
        Giriş
      </button>
      <button type="button" className="btn btn-ghost" onClick={kapat}>
        Vazgeç
      </button>
    </form>
  );
}

function YoneticiPaneli() {
  const { durum, oyuncular, yonetici } = useYarisma();
  const [turSayisi, setTurSayisi] = useState('3');
  const [sure, setSure] = useState('120');
  const [mesaj, setMesaj] = useState<{ tur: 'ok' | 'hata'; metin: string } | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [onay, setOnay] = useState<'yeni' | 'kapat' | null>(null);
  if (!durum) return null;

  const yap = async (f: () => Promise<string | null>, basari: string) => {
    setMesgul(true);
    setOnay(null);
    const h = await f();
    setMesgul(false);
    setMesaj(h ? { tur: 'hata', metin: h } : { tur: 'ok', metin: basari });
  };
  const ts = Math.round(Number(turSayisi));
  const sn = Math.round(Number(sure));
  const ayarHata = !(ts >= 1 && ts <= 10) ? 'Tur sayısı 1 ile 10 arasında olmalı.' : !(sn >= 30 && sn <= 600) ? 'Tur süresi 30 ile 600 saniye arasında olmalı.' : null;
  const cevaplayan = oyuncular.filter((o) => o.son_tur === durum.tur).length;
  const yeniAc = () => yap(() => yonetici.yeni(ts, sn), `Yeni yarışma açıldı: ${ts} tur, turu ${sn} saniye. Yarışmacılar şimdi katılabilir.`);

  return (
    <Section
      title="Yönetici paneli"
      className="yr-admin"
      actions={
        <button className="btn btn-sm btn-ghost" onClick={yonetici.cikis}>
          Çıkış
        </button>
      }
    >
      <dl className="facts yr-admin-facts">
        <div>
          <dt>Durum</dt>
          <dd>
            {durum.durum === 'kapali' ? 'Kapalı' : durum.durum === 'bekleme' ? 'Katılım açık' : durum.durum === 'tur' ? 'Tur sürüyor' : durum.durum === 'ara' ? 'Tur arası' : 'Bitti'}
            {durum.durum !== 'kapali' && ` (tur ${durum.tur}/${durum.tur_sayisi}, ${durum.sure_sn} sn)`}
          </dd>
        </div>
        <div>
          <dt>Sayfası açık yarışmacı</dt>
          <dd>{oyuncular.length}</dd>
        </div>
        {durum.durum === 'tur' && (
          <div>
            <dt>Bu turda cevaplayan</dt>
            <dd>
              {cevaplayan} / {oyuncular.length}
            </dd>
          </div>
        )}
      </dl>
      {durum.durum === 'tur' && yonetici.sonSoru && yonetici.sonSoru.soru.tur === durum.tur && (
        <p className="yr-admin-answer">
          Bu turun cevabı (yalnız siz görüyorsunuz): <strong>{yonetici.sonSoru.cevap.gosterim}</strong>
        </p>
      )}

      {(durum.durum === 'kapali' || durum.durum === 'bitti' || onay === 'yeni') && (
        <div className="yr-admin-settings">
          <div className="field">
            <label className="field-label" htmlFor="yrTur">
              Tur sayısı
            </label>
            <div className="input-wrap">
              <input id="yrTur" className="num" inputMode="numeric" value={turSayisi} onChange={(e) => setTurSayisi(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="yrSure">
              Tur süresi
            </label>
            <div className="input-wrap">
              <input id="yrSure" className="num" inputMode="numeric" value={sure} onChange={(e) => setSure(e.target.value)} />
              <span className="input-unit">saniye</span>
            </div>
          </div>
          {ayarHata && <p className="field-error">{ayarHata}</p>}
        </div>
      )}

      <div className="btn-row">
        {(durum.durum === 'kapali' || durum.durum === 'bitti') && (
          <button className="btn btn-primary" disabled={mesgul || !!ayarHata} onClick={yeniAc}>
            <Play size={16} strokeWidth={1.9} aria-hidden="true" />
            Yeni yarışma aç
          </button>
        )}
        {(durum.durum === 'bekleme' || durum.durum === 'ara') && (
          <button
            className="btn btn-primary"
            disabled={mesgul || (durum.durum === 'bekleme' && oyuncular.length === 0)}
            onClick={() => yap(yonetici.turBaslat, `Tur ${durum.tur + 1} başladı.`)}
          >
            <Play size={16} strokeWidth={1.9} aria-hidden="true" />
            {durum.tur === 0 ? 'Yarışmayı başlat (1. tur)' : `Sonraki turu başlat (${durum.tur + 1}/${durum.tur_sayisi})`}
          </button>
        )}
        {durum.durum === 'tur' && (
          <button className="btn btn-secondary" disabled={mesgul} onClick={() => yap(yonetici.turBitir, 'Tur bitirildi; doğru cevap açıklandı.')}>
            <Square size={15} strokeWidth={1.9} aria-hidden="true" />
            Turu şimdi bitir
          </button>
        )}
        {(durum.durum === 'bekleme' || durum.durum === 'tur' || durum.durum === 'ara') && (
          <button className="btn btn-secondary" disabled={mesgul} onClick={() => yap(yonetici.bitir, 'Yarışma bitirildi.')}>
            Yarışmayı bitir
          </button>
        )}
        {durum.durum !== 'kapali' && durum.durum !== 'bitti' && onay !== 'yeni' && (
          <button className="btn btn-ghost" disabled={mesgul} onClick={() => setOnay('yeni')}>
            Baştan başlat…
          </button>
        )}
        {durum.durum !== 'kapali' && onay !== 'kapat' && (
          <button className="btn btn-ghost" disabled={mesgul} onClick={() => setOnay('kapat')}>
            Yarışmayı kapat…
          </button>
        )}
      </div>
      {onay && (
        <div className="yr-confirm" role="alert">
          <p>
            {onay === 'yeni'
              ? 'Yeni yarışma açılınca mevcut skor tablosu silinir ve herkes yeniden katılır. Emin misiniz?'
              : 'Yarışma kapatılınca skor tablosu silinir ve kimse katılamaz. Emin misiniz?'}
          </p>
          <div className="btn-row">
            <button
              className="btn btn-danger"
              disabled={mesgul || (onay === 'yeni' && !!ayarHata)}
              onClick={() => (onay === 'yeni' ? yeniAc() : yap(yonetici.kapat, 'Yarışma kapatıldı.'))}
            >
              Evet, {onay === 'yeni' ? 'baştan başlat' : 'kapat'}
            </button>
            <button className="btn btn-ghost" onClick={() => setOnay(null)}>
              <X size={15} aria-hidden="true" />
              Vazgeç
            </button>
          </div>
        </div>
      )}
      {mesaj && (
        <p className={mesaj.tur === 'hata' ? 'field-error' : 'yr-ok'} role="status">
          {mesaj.metin}
        </p>
      )}
    </Section>
  );
}

function YoneticiAlani() {
  const { yonetici } = useYarisma();
  const [acik, setAcik] = useState(false);
  if (yonetici.girdi) return <YoneticiPaneli />;
  return (
    <footer className="yr-footer">
      {acik ? (
        <YoneticiGiris kapat={() => setAcik(false)} />
      ) : (
        <button className="btn btn-sm btn-ghost yr-admin-btn" onClick={() => setAcik(true)}>
          <ShieldCheck size={14} strokeWidth={1.9} aria-hidden="true" />
          Yönetici
        </button>
      )}
    </footer>
  );
}

function Kurallar() {
  const { ben } = useYarisma();
  const [acik, setAcik] = useState(!ben);
  return (
    <details className="yr-rules-box" open={acik} onToggle={(e) => setAcik((e.target as HTMLDetailsElement).open)}>
      <summary>Nasıl oynanır?</summary>
      <ol className="yr-rules">
        <li>Adınızı yazıp katılın.</li>
        <li>Yönetici turu başlatınca soru gelir: bir tedarikçi teklifi ve tek bir soru.</li>
        <li>
          Sayıları <strong>Veriler</strong> ve <strong>Kademeler</strong> ekranlarına girip <strong>HESAPLA</strong>’ya basın; Sonuç ekranında{' '}
          <strong>Cevap olarak kullan</strong>, sonra <strong>GÖNDER</strong>.
        </li>
        <li>Her turda tek hakkınız var. Cevabınız doğruya ne kadar yakın ve ne kadar hızlıysa o kadar çok puan alırsınız; uzak cevap da az da olsa puan alır.</li>
        <li>Herkes cevaplayınca tur hemen biter. Sayfayı kapatan sıralamadan düşer; dönünce puanıyla geri gelir.</li>
      </ol>
    </details>
  );
}

export function YarismaScreen() {
  const y = useYarisma();
  if (!y.yapilandirildi) {
    return (
      <Section title="Yarışma sunucusu ayarlanmadı">
        <p>Bu sayfa çevrimiçi yarışma için Supabase bağlantı bilgileriyle derlenmelidir (VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY).</p>
      </Section>
    );
  }
  if (!y.yuklendi) return <p className="muted">Yarışma sunucusuna bağlanılıyor…</p>;
  return (
    <div className="stack yarisma">
      <section className="yr-hero">
        <h2>Teklifi çöz, en yakın cevabı en hızlı sen ver!</h2>
      </section>
      {y.baglantiHatasi && (
        <p className="field-error" role="alert">
          Sunucuya ulaşılamıyor: {y.baglantiHatasi}. Bağlantı yeniden deneniyor…
        </p>
      )}
      <div className="yr-join-box">
        <Katilim />
      </div>
      <Sahne />
      <Podyum />
      <TurSonucu />
      <SkorTablosu />
      <Kurallar />
      <YoneticiAlani />
    </div>
  );
}
