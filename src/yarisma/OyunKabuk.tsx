// Yarışma sayfasının oyun çerçevesi: üstte skor/süre göstergesi, ortada ekran, altta oyun çubuğu
import { Star } from 'lucide-react';
import { Logo } from '../components/common';
import { puan, saat } from './bicim';
import { MobilBar } from './MobilBar';
import { KademelerEkrani, SonucEkrani, VerilerEkrani } from './OyunEkranlari';
import { SoruPanel } from './SoruPanel';
import { YarismaScreen } from './YarismaScreen';
import { useKalan, useYarisma } from './YarismaContext';

function Hud() {
  const { durum, benimSatir, ben, bitisMs } = useYarisma();
  const kalan = useKalan(bitisMs);
  const durumYazi = !durum
    ? 'Bağlanıyor'
    : durum.durum === 'kapali'
      ? 'Kapalı'
      : durum.durum === 'bekleme'
        ? 'Katılım açık'
        : durum.durum === 'bitti'
          ? 'Bitti'
          : `TUR ${durum.tur}/${durum.tur_sayisi}`;
  return (
    <header className="oy-hud">
      <div className="oy-brand">
        <Logo size={34} />
        <div>
          <strong>KADEME</strong>
          <span>Kapışması</span>
        </div>
      </div>
      <div className="oy-hud-right">
        <span className={`oy-hud-chip oy-st-${durum?.durum ?? 'yok'}`}>
          {durumYazi}
          {durum?.durum === 'tur' && kalan !== null && <b className={kalan < 15000 ? 'oy-timer-low' : ''}>{saat(kalan)}</b>}
        </span>
        {ben && (
          <span className="oy-hud-chip oy-hud-score" aria-label="Puanınız">
            <Star size={15} fill="currentColor" aria-hidden="true" />
            {puan(benimSatir?.puan ?? 0)}
          </span>
        )}
      </div>
    </header>
  );
}

export function OyunKabuk() {
  const { ekran } = useYarisma();
  return (
    <div className="oyun">
      <div className="oy-bg" aria-hidden="true" />
      <div className="oy-frame">
        <Hud />
        <main className="oy-main" key={ekran}>
          {ekran === 'arena' && <YarismaScreen />}
          {ekran === 'veriler' && <VerilerEkrani />}
          {ekran === 'kademeler' && <KademelerEkrani />}
          {ekran === 'sonuc' && <SonucEkrani />}
        </main>
        <SoruPanel />
        <MobilBar />
      </div>
    </div>
  );
}
