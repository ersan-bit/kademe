import { Calculator, ClipboardList, Layers, Target, Trophy, type LucideIcon } from 'lucide-react';
import { saat } from './bicim';
import { useKalan, useYarisma, type OyunEkrani } from './YarismaContext';

/** Alttaki büyük düğmeli oyun çubuğu */
export function MobilBar() {
  const { durum, ekran, git, soruAcik, setSoruAcik, bitisMs, benimCevabim } = useYarisma();
  const kalan = useKalan(bitisMs);
  const soruVar = !!durum?.soru && durum.soru.tur === durum.tur && (durum.durum === 'tur' || durum.durum === 'ara' || durum.durum === 'bitti');
  const sekmeler: { id: OyunEkrani; label: string; icon: LucideIcon }[] = [
    { id: 'arena', label: 'Arena', icon: Trophy },
    { id: 'veriler', label: 'Veriler', icon: ClipboardList },
    { id: 'kademeler', label: 'Kademeler', icon: Layers },
    { id: 'sonuc', label: 'Sonuç', icon: Target },
  ];
  const turda = durum?.durum === 'tur' && !benimCevabim;
  const sekme = (s: (typeof sekmeler)[number]) => {
    const on = ekran === s.id && !soruAcik;
    const Icon = s.icon;
    return (
      <button key={s.id} className={`oy-tab ${on ? 'on' : ''}`} onClick={() => git(s.id)} aria-current={on ? 'page' : undefined}>
        <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
        <span>{s.label}</span>
      </button>
    );
  };
  return (
    <nav className="oy-tabbar" aria-label="Oyun gezinme">
      {sekmeler.slice(0, 2).map(sekme)}
      <button
        className={`oy-tab-soru ${soruAcik ? 'on' : ''} ${turda ? 'pulse' : ''}`}
        disabled={!soruVar}
        onClick={() => setSoruAcik(!soruAcik)}
        aria-label={soruAcik ? 'Soruyu kapat' : 'Soruyu aç'}
      >
        {turda && kalan !== null ? <strong>{saat(kalan)}</strong> : <Calculator size={26} strokeWidth={2.2} aria-hidden="true" />}
        <span>SORU</span>
      </button>
      {sekmeler.slice(2).map(sekme)}
    </nav>
  );
}
