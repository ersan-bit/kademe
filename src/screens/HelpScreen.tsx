import { type ReactNode } from 'react';
import {
  BookOpen,
  ChartNoAxesColumnDecreasing,
  CircleHelp,
  ClipboardPen,
  FileSpreadsheet,
  Handshake,
  Keyboard,
  Layers,
  PlayCircle,
  Settings as SettingsIcon,
  Sigma,
  Target,
  Calculator,
  type LucideIcon,
} from 'lucide-react';
import { Tex } from '../components/Tex';
import { useStore } from '../state/store';

interface HelpSection {
  id: string;
  title: string;
  icon: LucideIcon;
  body: ReactNode;
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="help-steps">{children}</ol>;
}

function Tip({ children, kind = 'tip' }: { children: ReactNode; kind?: 'tip' | 'warn' }) {
  return <p className={`help-tip ${kind}`}>{children}</p>;
}

const GLOSSARY: { term: string; sym?: string; meaning: string; unit: string; example: string }[] = [
  { term: 'Yıllık gereksinim', sym: 'D', meaning: 'Ürünün bir yılda kullanılacak (veya satılacak) toplam miktarı. Sıfırdan büyük olmalı.', unit: 'birim/yıl', example: 'Yılda 8.000 koli: D = 8.000 adet/yıl' },
  { term: 'Sipariş verme maliyeti', sym: 'A_1', meaning: 'Kaç birim alınırsa alınsın, her sipariş için bir kez ödenen sabit tutar: yazışma, sipariş formu, nakliye çağırma vb. Negatif olamaz.', unit: 'para birimi/sipariş', example: 'Her sipariş 400 TL: A₁ = 400 TL/sipariş' },
  { term: 'İlave parti maliyeti', sym: 'A_2', meaning: 'Her siparişte ek olarak ödenen sabit tutar: teslim alma, kalite kontrol, kabul işlemleri. Yoksa 0; negatif olamaz.', unit: 'para birimi/sipariş', example: 'Her teslimatta kalite kontrol 50 TL: A₂ = 50 TL/sipariş' },
  { term: 'Toplam sipariş maliyeti', sym: 'A', meaning: 'Sipariş başına toplam sabit maliyet: A = A₁ + A₂. Sıfırdan büyük olmalı (A₁ ve A₂ aynı anda sıfır olamaz).', unit: 'para birimi/sipariş', example: 'A = 400 + 50 = 450 TL/sipariş' },
  { term: 'Yıllık stok bulundurma maliyeti oranı', sym: 'i', meaning: 'Stokta bekleyen malın değerinin yılda yüzde kaçı kadar stok bulundurma maliyeti oluştuğu. Sermaye (bağlanan paranın faizi), depolama, sigorta, eskime ve diğer bütün stok bulundurma maliyetlerini kapsar. Sıfırdan büyük olmalı.', unit: '1/yıl (yüzde olarak girilir)', example: '%20: 100 TL’lik mal bir yıl stokta beklerse 20 TL maliyet doğurur' },
  { term: 'Sipariş miktarı', sym: 'Q', meaning: 'Bir siparişte alınan miktar. Programın bulmaya çalıştığı büyüklüktür.', unit: 'birim/sipariş', example: 'Her seferinde 3.000 koli' },
  { term: 'Fiyat kademesi', sym: 'j', meaning: 'Tedarikçinin teklifindeki her miktar aralığı ve o aralığa uyguladığı birim fiyat; j kademe numarasıdır (1, 2, …).', unit: 'birimsiz', example: '0–500 adet: 50 TL; 500–1.000 adet: 47 TL; 1.000 üzeri: 44 TL' },
  { term: 'Kademe üst sınırı (fiyat kırılma noktası)', sym: 'N_j', meaning: 'j. kademenin bittiği ve fiyatın değiştiği kümülatif miktar. N₀ = 0; son kademenin üst sınırı yoktur (∞).', unit: 'birim', example: 'N₀ = 0, N₁ = 500, N₂ = 1.000, N₃ = ∞' },
  { term: 'Kademe birim fiyatı', sym: 'c_j', meaning: 'Yalnız j. kademe aralığına düşen birimlere uygulanan fiyat. Sıfırdan büyük olmalı; sonraki kademede yükselmez.', unit: 'para birimi/birim', example: 'c₂ = 47 TL/adet' },
  { term: 'Siparişin toplam tutarı', sym: 'V(Q)', meaning: 'Q birimlik bir siparişte tedarikçiye ödenen para: V(Q) = V(Nⱼ₋₁) + cⱼ(Q − Nⱼ₋₁); her aralığa düşen miktar kendi fiyatıyla çarpılıp toplanır.', unit: 'para birimi/sipariş', example: 'V(1.200) = 57.300 TL (aşağıdaki örneğe bakın)' },
  { term: 'Önceki sınıra kadar tutar', sym: 'V(N_{j-1})', meaning: 'j. kademenin alt sınırına kadar olan miktarın tutarı: V(Nⱼ₋₁) = Σₖ₌₁ʲ⁻¹ cₖ(Nₖ − Nₖ₋₁); V(N₀) = 0.', unit: 'para birimi', example: 'V(N₂) = 50 × 500 + 47 × 500 = 48.500 TL' },
  { term: 'Kademeye özgü sabit kısım', sym: 'V(N_{j-1}) - c_j N_{j-1}', meaning: 'j. kademe aralığında V(Q) = cⱼQ + [V(Nⱼ₋₁) − cⱼNⱼ₋₁] yazılır; köşeli parantezdeki terim A ile birlikte Qⱼ⁰ formülüne girer. Fiyatlar artmadığından sıfır veya pozitiftir.', unit: 'para birimi', example: '3. kademe: 48.500 − 44 × 1.000 = 4.500 TL' },
  { term: 'Ortalama birim maliyet', sym: '\\bar{c}(Q)', meaning: 'Siparişin toplam tutarının miktara bölümü: c̄(Q) = V(Q)/Q; bir birimin ortalamada kaça geldiği.', unit: 'para birimi/birim', example: '57.300 / 1.200 = 47,75 TL/adet' },
  { term: 'Yıllık birim stok bulundurma maliyeti', sym: 'h(Q)', meaning: 'Bir birimi bir yıl stokta tutmanın maliyeti. Girdi değildir; program h(Q) = i·c̄(Q) = i·V(Q)/Q ile hesaplar. Bu yüzden depolama gibi maliyetler ayrıca girilmez, i oranının içindedir.', unit: 'para birimi/birim/yıl', example: 'h(1.200) = 0,20 × 47,75 = 9,55 TL/adet/yıl' },
  { term: 'Ortalama stok', sym: '\\bar I', meaning: 'Stok, sipariş gelince Q’ya çıkar ve sıfıra kadar düzenli azalır; ortalaması Ī = Q/2’dir. İşletme stok maliyetini ortalama stok üzerinden hesaplıyorsa kullanılır.', unit: 'birim', example: 'Q = 3.000 için Ī = 1.500 adet' },
  { term: 'En büyük stok', sym: 'I_{enb}', meaning: 'Sipariş teslim alındığı anda ulaşılan en yüksek stok: I_enb = Q. İşletme stok maliyetini en büyük stok üzerinden hesaplıyorsa kullanılır.', unit: 'birim', example: 'Q = 3.000 için I_enb = 3.000 adet' },
  { term: 'Yıllık stok bulundurma maliyeti', sym: 'h(Q)\\,\\bar I \\text{ veya } h(Q)\\,I_{enb}', meaning: 'Seçilen yönteme göre: ortalama stok üzerinden h(Q)·Ī = i·V(Q)/2, en büyük stok üzerinden h(Q)·I_enb = i·V(Q).', unit: 'para birimi/yıl', example: 'Ī ile: 0,20 × 136.500 / 2 = 13.650 TL/yıl' },
  { term: 'Yıllık sipariş sayısı', sym: 'D/Q', meaning: 'Bir yılda verilen sipariş sayısı.', unit: 'sipariş/yıl', example: '8.000 / 3.000 = 2,67 sipariş/yıl' },
  { term: 'Yıllık toplam maliyet', sym: 'K(Q)', meaning: 'Q birimlik siparişlerle bir yıl çalışmanın toplam maliyeti; dört bağımsız kalemin toplamı: sipariş verme A₁D/Q, ilave parti A₂D/Q, satın alma D·V(Q)/Q ve stok bulundurma (i·V(Q)/2 veya i·V(Q)).', unit: 'para birimi/yıl', example: 'K(3.000) = 378.850 TL/yıl (ortalama stok ile)' },
  { term: 'Kademeye özgü maliyet fonksiyonu', sym: 'K_j(Q)', meaning: 'K(Q)’nun j. kademe aralığındaki (Nⱼ₋₁ < Q ≤ Nⱼ) yazılışı; V(Q) yerine V(Nⱼ₋₁) + cⱼ(Q − Nⱼ₋₁) konur.', unit: 'para birimi/yıl', example: 'Çözüm adımları ekranının 2. bölümüne bakın' },
  { term: 'Birinci türev', sym: "K_j'(Q)", meaning: 'Kⱼ(Q)’nun Q’ya göre türevi; sıfıra eşitlendiği nokta Qⱼ⁰’dır.', unit: 'para birimi/yıl/birim', example: '' },
  { term: 'İkinci türev', sym: "K_j''(Q)", meaning: 'Kⱼ(Q)’nun ikinci türevi: 2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/Q³. Pozitif olduğundan Qⱼ⁰ kademe içinde en düşük maliyeti verir.', unit: 'para birimi/yıl/birim²', example: '' },
  { term: 'Teorik ekonomik sipariş miktarı', sym: 'Q_j^{0}', meaning: 'j. kademenin fiyat yapısıyla maliyeti en düşük yapan miktar; ortalama stokta √{2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(icⱼ)}, en büyük stokta √{D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(icⱼ)}. Yalnız kendi aralığına düşerse geçerli çözümdür.', unit: 'birim', example: 'Örnek analizde Q₃⁰ = 3.000' },
  { term: 'Önerilen sipariş miktarı', sym: 'Q^*', meaning: 'Yıllık toplam maliyeti en düşük yapan sipariş miktarı. Programın ana sonucudur.', unit: 'birim/sipariş', example: 'Q* = 3.000 adet' },
  { term: 'Teslim süresi', sym: 'L', meaning: 'Siparişin verilmesinden malın teslim alınmasına kadar geçen süre. İsteğe bağlıdır; girilmezse yeniden sipariş noktası hesaplanmaz. Sıfır veya pozitif olmalı.', unit: 'gün', example: 'L = 10 gün' },
  { term: 'Yıllık çalışma günü', sym: 'G', meaning: 'Talebin oluştuğu yıllık gün sayısı. Siparişler arası süre ve yeniden sipariş noktası bu gün sayısıyla hesaplanır; sipariş miktarını etkilemez. Varsayılan 365; en çok 366.', unit: 'gün/yıl', example: 'G = 365 veya 250 iş günü' },
  { term: 'Günlük talep', sym: 'd', meaning: 'Bir günde kullanılan miktar: d = D/G.', unit: 'birim/gün', example: '8.000 / 365 = 21,92 adet/gün' },
  { term: 'Siparişler arası süre', sym: 'T', meaning: 'Bir siparişin stoğu karşıladığı süre: T = Q/d = G·Q/D.', unit: 'gün', example: '365 × 3.000 / 8.000 = 136,9 gün' },
  { term: 'Yeniden sipariş noktası', sym: 'R', meaning: 'Yeni siparişin verileceği stok düzeyi: R = d·L = D·L/G. Stok pozisyonu (eldeki + yoldaki) olarak verilir; sayılabilir birimde yukarı yuvarlanır, çünkü stoksuz kalmaya izin verilmez.', unit: 'birim', example: 'L = 10 gün: R = 8.000 × 10 / 365 = 219,2 → 220 adet' },
  { term: 'Yoldaki sipariş sayısı', sym: 'm', meaning: 'Teslim süresi siparişler arası süreden uzunsa (L > T) sipariş verildiği anda henüz gelmemiş sipariş sayısı: m = ⌊R/Q*⌋. Eldeki stok R − m·Q* düzeyine indiğinde sipariş verilir.', unit: 'sipariş', example: 'L = 200 gün: R = 4.384, m = 1, eldeki 1.384 adet' },
  { term: 'İndirimsiz alım', sym: 'K_{\\text{ref}}', meaning: 'Karşılaştırma için: tedarikçi hiç indirim yapmasa ve her birime ilk kademe fiyatını uygulasa en iyi sonuç ne olurdu?', unit: 'para birimi/yıl', example: 'Bütün birimler 50 TL olsaydı en iyi miktar 849 adet olurdu' },
];

export function HelpScreen() {
  const { loadExample, go } = useStore();

  const sections: HelpSection[] = [
    {
      id: 'baslarken',
      title: 'Başlarken: KADEME ne işe yarar?',
      icon: BookOpen,
      body: (
        <>
          <p>
            Bir tedarikçi size “ne kadar çok alırsanız birim fiyat o kadar düşer” diye kademeli bir fiyat teklifi verdiğinde şu soruyu yanıtlar: <strong>Her siparişte kaç birim almalıyım?</strong>
          </p>
          <p>
            Az alırsanız sık sık sipariş verirsiniz ve indirimden yararlanamazsınız. Çok alırsanız birim fiyat düşer ama depoda çok mal bekler: hem yer kaplar hem de mala bağlanan para
            maliyet doğurur. KADEME bu dengeyi hesaplar ve <strong>yıllık toplam maliyeti en düşük yapan sipariş miktarını</strong> bulur.
          </p>
          <p>Programı kullanmak için üretim planlama bilgisi gerekmez. Aşağıdaki adımları sırayla izlemeniz yeterlidir:</p>
          <Steps>
            <li>
              <strong>Analiz oluştur</strong> ekranında ürünü, yıllık ihtiyacı ve maliyetleri girin.
            </li>
            <li>
              <strong>Fiyat kademeleri</strong> ekranında tedarikçinin fiyat tablosunu girin.
            </li>
            <li>
              Sağ üstteki <strong>Hesapla</strong> düğmesine basın.
            </li>
            <li>
              <strong>Sonuçlar</strong> ekranında önerilen sipariş miktarını ve nedenini okuyun.
            </li>
            <li>
              Tedarikçiyle görüşmeden önce <strong>Pazarlık asistanı</strong> ekranında hangi fiyat veya sınırla ne kadar kazanılacağını görün.
            </li>
            <li>
              İsterseniz <strong>Senaryolar</strong> ekranında farklı teklifleri kaydedip karşılaştırın, <strong>PDF</strong> veya <strong>Excel</strong> rapor alın.
            </li>
          </Steps>
          <div className="help-cta">
            <div>
              <strong>İlk kez mi kullanıyorsunuz?</strong>
              <p className="field-hint">Hazır bir örnekle (Sevkiyat Kolisi) başlayıp bütün ekranları dolu halde görebilirsiniz. Mevcut girdileriniz örnekle değiştirilir; kayıtlı senaryolar korunur.</p>
            </div>
            <button className="btn btn-primary" onClick={loadExample}>
              <PlayCircle size={16} strokeWidth={1.9} aria-hidden="true" />
              Örnek analizi yükle
            </button>
          </div>
        </>
      ),
    },
    {
      id: 'artimli',
      title: 'Kademeli (artımlı) indirim nasıl işler?',
      icon: ChartNoAxesColumnDecreasing,
      body: (
        <>
          <p>
            KADEME, <strong>artımlı (kademeli) miktar indirimi</strong> modelini kullanır: her fiyat <em>yalnız kendi aralığına düşen birimlere</em> uygulanır. Sipariş tek bir kademe
            “seçmez”; miktarın bir kısmı birinci, bir kısmı ikinci kademenin fiyatından ödenir ve böyle devam eder.
          </p>
          <p>Örnek teklif: 0–500 adet 50 TL, 500–1.000 adet 47 TL, 1.000 adetin üzeri 44 TL. 1.200 adetlik bir sipariş şöyle ödenir:</p>
          <div className="table-wrap">
            <table className="table help-table">
              <thead>
                <tr>
                  <th>Kademe aralığı</th>
                  <th className="r">Bu aralığa düşen miktar</th>
                  <th className="r">Birim fiyat</th>
                  <th className="r">Tutar</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>1. aralık (0 – 500)</td>
                  <td className="r num">500 adet</td>
                  <td className="r num">50 TL</td>
                  <td className="r num">25.000 TL</td>
                </tr>
                <tr>
                  <td>2. aralık (500 – 1.000)</td>
                  <td className="r num">500 adet</td>
                  <td className="r num">47 TL</td>
                  <td className="r num">23.500 TL</td>
                </tr>
                <tr>
                  <td>3. aralık (1.000 üzeri)</td>
                  <td className="r num">200 adet</td>
                  <td className="r num">44 TL</td>
                  <td className="r num">8.800 TL</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>Toplam</td>
                  <td className="r num">1.200 adet</td>
                  <td className="r num">ort. 47,75 TL</td>
                  <td className="r num strong">57.300 TL</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <Tip>
            Bu sipariş “3. kademe aralığına düşer” denir, ama bütün birimler 44 TL’den ödenmez. 44 TL yalnız 1.000’i aşan 200 adede uygulanır. Bütün birimlere tek fiyat uygulanan
            modele <em>tüm birimlere indirim</em> denir ve KADEME’nin konusu değildir.
          </Tip>
          <p>Programdaki formüller bu hesabı yazar:</p>
          <Tex block math="V(Q) = V(N_{j-1}) + c_j\,(Q - N_{j-1}), \qquad N_0 = 0,\; V(N_0) = 0" />
          <Tex block math="\bar c(Q) = \frac{V(Q)}{Q}, \qquad h(Q) = i\,\bar c(Q) = \frac{i\,V(Q)}{Q}" />
          <p>İşletme stok maliyetini ortalama stok (<Tex math="\bar I = Q/2" />) üzerinden hesaplıyorsa:</p>
          <Tex block math="K(Q) = \frac{[A + V(Q)]\,D}{Q} + \frac{i\,V(Q)}{2} = \frac{A_1 D}{Q} + \frac{A_2 D}{Q} + \frac{D\,V(Q)}{Q} + \frac{i\,V(Q)}{2}" />
          <p>En büyük stok (<Tex math="I_{enb} = Q" />) üzerinden hesaplıyorsa:</p>
          <Tex block math="K(Q) = \frac{[A + V(Q)]\,D}{Q} + i\,V(Q) = \frac{A_1 D}{Q} + \frac{A_2 D}{Q} + \frac{D\,V(Q)}{Q} + i\,V(Q)" />
          <p>
            Yıllık toplam maliyet dört bağımsız kalemden oluşur: sipariş verme, ilave parti, satın alma ve stok bulundurma maliyeti; hiçbir gider iki kez toplanmaz. Q büyüdükçe ilk ikisi
            azalır (daha az sipariş), stok bulundurma maliyeti artar (daha çok stok); satın alma maliyeti ise indirimle azalır. Program bütün bu etkileri birlikte hesaba katar.
          </p>
          <p className="muted small">
            Modelin varsayımları: talep yıl boyunca sabit hızla oluşur, her sipariş tek seferde teslim alınır, stoksuz kalmaya izin verilmez, fiyatlar bir sonraki kademede yükselmez.
          </p>
        </>
      ),
    },
    {
      id: 'kavramlar',
      title: 'Kavramlar sözlüğü',
      icon: CircleHelp,
      body: (
        <div className="table-wrap">
          <table className="table help-table glossary">
            <thead>
              <tr>
                <th>Kavram</th>
                <th>Anlamı</th>
                <th>Birimi</th>
                <th>Örnek</th>
              </tr>
            </thead>
            <tbody>
              {GLOSSARY.map((g) => (
                <tr key={g.term}>
                  <td className="nowrap">
                    <strong>{g.term}</strong> {g.sym && <Tex math={g.sym} className="row-sym" />}
                  </td>
                  <td>{g.meaning}</td>
                  <td className="nowrap">{g.unit}</td>
                  <td className="muted">{g.example || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'adim1',
      title: 'Adım 1: Analiz oluştur',
      icon: ClipboardPen,
      body: (
        <>
          <p>Bu ekranda ürünü ve maliyetleri tanımlarsınız. Sayıları Türkçe yazabilirsiniz: binlik için nokta, ondalık için virgül (ör. 1.250,50). Alandan çıkınca sayı otomatik biçimlenir.</p>
          <Steps>
            <li>
              <strong>Ürün adı ve kodu</strong>: raporlarda ve senaryo listesinde görünür; hesabı etkilemez. Senaryoları karşılaştırmak istiyorsanız ürün kodunu mutlaka
              girin: karşılaştırma yalnız ürün kodu aynı olan senaryolar arasında yapılır.
            </li>
            <li>
              <strong>Birim</strong>: ürünü hangi birimle sipariş ettiğiniz (adet, koli, kg, ton, litre, m² …). Listede yoksa “Diğer”i seçip birimin adını yazın. Adet, koli,
              paket gibi sayılabilir birimlerde ve “Diğer”de sipariş miktarı tam sayıdır; kg, ton, metre, m², litre ve m³ gibi ölçülebilir birimlerde ondalıklı olabilir.
            </li>
            <li>
              <strong>Para birimi</strong>: bütün tutar ve fiyatlar bu para biriminde girilir. Program kur çevirmez.
            </li>
            <li>
              <strong>Yıllık gereksinim (D)</strong>: bir yılda kullanılacak toplam miktar. Aylık kullanımı biliyorsanız 12 ile çarpın.
            </li>
            <li>
              <strong>Sipariş verme maliyeti (A₁)</strong>: miktardan bağımsız olarak her sipariş için ödenen tutar.
            </li>
            <li>
              <strong>İlave parti maliyeti (A₂)</strong>: her teslimatta ek olarak oluşan sabit tutar (kalite kontrol, kabul). Yoksa 0 bırakın.
            </li>
            <li>
              <strong>Yıllık stok bulundurma maliyeti oranı (i)</strong>: yüzde olarak yazın; %20 için 20 yazmanız yeterli. Program 0,20’ye çevirir. Bu oran sermaye, depolama,
              sigorta, eskime ve diğer bütün stok bulundurma maliyetlerini kapsar; sıfırdan büyük olmalıdır. Yıllık birim stok bulundurma maliyeti ayrıca girilmez, program{' '}
              <Tex math="h(Q) = i\,\bar c(Q) = i\,V(Q)/Q" /> ile hesaplar.
            </li>
            <li>
              <strong>İşletme stok maliyetlerini nasıl hesaplıyor?</strong>: <em>Ortalama stok (<Tex math="\bar I" />) üzerinden</em> seçilirse yıllık stok bulundurma maliyeti{' '}
              <Tex math="h(Q)\,\bar I = i\,V(Q)/2" />, <em>en büyük stok (<Tex math="I_{enb}" />) üzerinden</em> seçilirse <Tex math="h(Q)\,I_{enb} = i\,V(Q)" /> olur. Bütün formüller,
              çözüm adımları, grafikler ve raporlar seçime göre hesaplanır.
            </li>
            <li>
              <strong>Teslim süresi (L)</strong> ve <strong>yıllık çalışma günü (G)</strong>: yeniden sipariş noktası <Tex math="R = D\,L/G" /> ve siparişler arası süre{' '}
              <Tex math="T = G\,Q^*/D" /> için. Teslim süresi isteğe bağlıdır; boş bırakılırsa sipariş miktarı yine hesaplanır, yalnız R hesaplanmaz. G varsayılan olarak 365’tir; iş
              günüyle çalışıyorsanız (ör. 250) değiştirin.
            </li>
          </Steps>
          <Tip>
            Baştan başlamak için ekranın üstündeki <strong>Yeni analiz</strong> düğmesini kullanın. Yeni analiz, Ayarlar’daki varsayılan birim ve para birimiyle açılır; kayıtlı senaryolar
            silinmez.
          </Tip>
        </>
      ),
    },
    {
      id: 'adim2',
      title: 'Adım 2: Fiyat kademeleri',
      icon: ChartNoAxesColumnDecreasing,
      body: (
        <>
          <p>Tedarikçinin fiyat tablosunu satır satır girersiniz. Her satır bir kademedir.</p>
          <Steps>
            <li>
              Her satıra kademenin <strong>üst sınırını</strong> ve <strong>birim fiyatını</strong> yazın. Alt sınırı yazmanıza gerek yok: bir önceki satırın üst sınırıdır, program kendisi
              doldurur.
            </li>
            <li>
              Yeni satır için <strong>Kademe ekle</strong>’ye basın. Son kademede “<strong>Üst sınır yok</strong>” kutusu işaretli kalmalıdır; bu, “şu miktarın üzeri” anlamına gelir.
            </li>
            <li>Tek fiyatlı (indirimsiz) bir teklifi denemek için yalnız bir satır bırakın ve “Üst sınır yok”u işaretleyin.</li>
          </Steps>
          <p>
            Teklifi tabloya çevirme örneği: “500 adede kadar 50 TL, 1.000 adede kadar 47 TL, daha fazlası 44 TL” → 1. satır üst sınır 500, fiyat 50; 2. satır üst sınır 1.000, fiyat 47; 3. satır
            “Üst sınır yok”, fiyat 44.
          </p>
          <Tip kind="warn">
            Kurallar: sınırlar her satırda büyümeli (sayılabilir birimlerde tam sayı olmalı); bir kademenin fiyatı bir öncekinden yüksek olamaz. Kural bozulursa satır kırmızı olur ve altında nedeni yazar.
          </Tip>
          <p>
            Ekranın altındaki <strong>Sipariş önizlemesi</strong>’ne bir miktar yazarak bu miktarın kademelere nasıl dağıldığını, siparişin toplam tutarını ve yıllık toplam maliyetini
            hesaplamadan önce görebilirsiniz.
          </p>
        </>
      ),
    },
    {
      id: 'adim3',
      title: 'Adım 3: Hesapla',
      icon: Calculator,
      body: (
        <>
          <p>
            Sağ üstteki <strong>Hesapla</strong> düğmesi bütün girdileri denetler ve sonucu hesaplar. Bir alanda hata varsa program sizi o ekrana götürür, hatalı alanı kırmızıyla
            işaretler ve yan menüde turuncu bir nokta gösterir.
          </p>
          <p>
            Hesapladıktan sonra bir girdiyi değiştirirseniz sonuç ekranlarında “<strong>Girdiler değişti</strong>” uyarısı çıkar: gördüğünüz sonuçlar eski girdilere aittir. Yeniden
            hesaplamak için uyarıdaki düğmeye veya Hesapla’ya basın.
          </p>
        </>
      ),
    },
    {
      id: 'adim4',
      title: 'Adım 4: Sonuçları okumak',
      icon: Target,
      body: (
        <>
          <Steps>
            <li>
              <strong>Önerilen sipariş miktarı (Q*)</strong>: her siparişte alınması gereken miktar. Yanında yıllık toplam maliyet, siparişin kademelere nasıl fiyatlandığı ve indirimsiz alıma
              göre tasarruf yer alır. Sağdaki basamak grafiğinde vurgulu alan, siparişin her kademe aralığından alınan kısmıdır.
            </li>
            <li>
              <strong>Göstergeler</strong>: seçilen yönteme göre ortalama stok (Ī) veya en büyük stok (I<sub>enb</sub>), yıllık sipariş sayısı, bir siparişin tutarı ve ortalama birim maliyet.
            </li>
            <li>
              <strong>Yıllık maliyet dökümü</strong>: toplam maliyetin dört bağımsız kaleme (sipariş verme, ilave parti, satın alma, stok bulundurma) dağılımı; her kalemde formül, değerlerin yerine yazılması, sonuç, birim ve pay. Altında önerilen miktardaki yıllık birim stok bulundurma maliyeti h(Q*) gösterilir.
            </li>
            <li>
              <strong>Maliyet eğrileri</strong>: farklı sipariş miktarlarında yıllık toplam maliyetin ve sipariş tutarının nasıl değiştiği. Kesikli çizgiler fiyat kırılma noktalarıdır;
              grafiğin üzerine gelince o noktadaki değerler görünür.
            </li>
            <li>
              <strong>Stok seviyesi ve yeniden sipariş noktası</strong>: stokun zaman içinde nasıl değiştiği (testere dişi grafik), stok maliyetinin hesaplandığı düzey (Ī veya
              I<sub>enb</sub>), siparişler arası süre ve teslim süresi girildiyse yeniden sipariş noktası ile sipariş verme anları. Yılda 24’ten fazla sipariş varsa grafik ilk 12
              sipariş dönemini gösterir.
            </li>
            <li>
              <strong>Karar</strong>: önerinin nedeni sade bir dille, en yakın alternatif ve her kademe aralığındaki en iyi miktar.
            </li>
          </Steps>
        </>
      ),
    },
    {
      id: 'adim5',
      title: 'Adım 5: Hesap adımları (elle doğrulama)',
      icon: Sigma,
      body: (
        <>
          <p>Bu ekran, sonucun nasıl bulunduğunu formüllerle adım adım gösterir. Ödev veya sınav için elle yaptığınız hesabı kontrol etmekte kullanabilirsiniz.</p>
          <Steps>
            <li>Girdiler hesaba hazırlanır (yüzde ondalığa çevrilir, A = A₁ + A₂ bulunur) ve seçilen stok maliyeti yöntemi yazılır.</li>
            <li>
              Her kademe için teorik miktar <Tex math="Q_j^{0}" /> bulunur. Bu değer o kademenin fiyat yapısıyla maliyeti en düşük yapan miktardır.
            </li>
            <li>
              <strong>Aday tablosu</strong>: her kademenin teorik miktarı <Tex math="Q_j^{0}" /> önce kendi aralığına düşüyor mu diye kontrol edilir. Düşmüyorsa o kademe
              için “Uygun çözüm aralığında olmadığı için geçerli çözüm değil.” yazar ve kademe elenir; indirim sınırları ayrıca aday yapılmaz. Aralığa düşen teorik miktar
              sayılabilir birimlerde ondalıklı çıkabilir (ör. 734,6); sipariş tam sayı olacağından bir alt ve bir üst tam sayı (734 ve 735) aday olur. Ölçülebilir birimlerde
              (kg, ton, litre …) teorik miktar olduğu gibi kullanılır. Bütün adaylar aynı <Tex math="K(Q)" /> formülüyle karşılaştırılır; en düşüğü önerilir.
            </li>
            <li>Bir satıra tıklayınca o adayın bütün ara hesapları açılır.</li>
            <li>
              <strong>Yeniden sipariş noktası</strong>: <Tex math="d = D/G" />, <Tex math="T = G\,Q^*/D" /> ve <Tex math="R = D\,L/G" /> değerler yerine yazılarak hesaplanır. Teslim
              süresi siparişler arası süreden uzunsa yoldaki sipariş sayısı <Tex math="m" /> ve eldeki stok <Tex math="R - m\,Q^*" /> da gösterilir.
            </li>
          </Steps>
        </>
      ),
    },
    {
      id: 'pazarlik',
      title: 'Pazarlık asistanı',
      icon: Handshake,
      body: (
        <>
          <p>
            Tedarikçiyle görüşmeye hazırlanırken kullanılır. Bütün hesaplar son hesaplanan analize göre yapılır; D, A₁, A₂, i ve stok yöntemi aynı kalır. Pazarlık ekranındaki
            girişler analizi değiştirmez ve Hesapla gerektirmez.
          </p>
          <Steps>
            <li>
              <strong>Ya şöyle olursa?</strong>: kademe fiyatlarını veya sınırlarını tedarikçiyle konuştuğunuz değerlere değiştirin. Yeni en iyi sipariş miktarı, kademe ve yıllık maliyet
              mevcut teklifle yan yana gösterilir. Beğendiğiniz teklifi <em>senaryo olarak kaydedip</em> Senaryolar ekranında karşılaştırabilirsiniz.
            </li>
            <li>
              <strong>Hedef tasarruf</strong>: yıllık maliyetin yüzde veya tutar olarak ne kadar düşmesini istediğinizi yazın.
            </li>
            <li>
              <strong>Hedef tasarruf için gereken fiyat</strong>: diğer kademeler aynı kalırken yalnız o kademenin fiyatı en fazla ne olmalı? Fiyat bir sonraki kademenin fiyatının
              altına inemez; inse bile hedefe ulaşılamıyorsa elde edilebilecek en yüksek kazanç yazılır.
            </li>
            <li>
              <strong>Kademeyi seçilir kılan fiyat</strong>: öneri dışındaki her kademe için, fiyat hangi değere inerse önerilen miktarın o kademeye geçeceği; önerinin kademesi için,
              fiyat ne kadar artarsa önerinin değişeceği.
            </li>
            <li>
              <strong>Kademe sınırı değişirse</strong>: bir sınır (ör. N₂) en fazla kaça inerse hedefe ulaşılır? Sınır inince sonraki kademenin indirimli fiyatı daha erken başlar.
            </li>
          </Steps>
          <Tip>Pazarlık sonuçları PDF raporunun “Pazarlık analizi” bölümünde ve Excel raporunun “Pazarlık” sayfasında, ekrandaki hedef ve girişlerle yer alır.</Tip>
        </>
      ),
    },
    {
      id: 'adim6',
      title: 'Adım 6: Senaryolar ve karşılaştırma',
      icon: Layers,
      body: (
        <>
          <Steps>
            <li>
              <strong>Kaydet</strong>: çalıştığınız analize bir ad verip senaryo olarak kaydedin (ör. “Tedarikçi A teklifi”).
            </li>
            <li>
              <strong>Kopyasını düzenle</strong>: bir senaryonun girdileriyle yeni bir analiz açar. Fiyatları değiştirip “Yeni senaryo olarak kaydet” derseniz ikinci teklifi elde edersiniz.
            </li>
            <li>
              <strong>Aç</strong>: senaryoyu yükler ve hesaplar.
            </li>
            <li>
              <strong>Silme</strong>: tek bir senaryoyu satırındaki “Sil” ile, birden çoğunu soldaki kutuları işaretleyip “Seçilenleri sil” ile silebilirsiniz. Başlıktaki kutu hepsini seçer.
              Silme geri alınamaz; önemli senaryolar için önce Ayarlar’dan yedek alın.
            </li>
            <li>
              <strong>Karşılaştır</strong>: aynı ürüne ait (ürün kodu aynı), aynı birim ve para birimindeki iki senaryoyu seçin. Farklı ürünler karşılaştırılamaz: ürün kodları
              farklıysa veya girilmemişse kırmızı bir uyarı çıkar ve karşılaştırma yapılmaz. Stok maliyeti farklı yöntemle (biri ortalama stok, diğeri en büyük stok üzerinden)
              hesaplanan senaryolar da aynı şekilde karşılaştırılmaz. Aynı ürün seçildiğinde önce <strong>yönetici yorumu</strong> çıkar: hangi seçeneğin neden tercih edilmesi
              gerektiğini, farkın hangi maliyet kaleminden geldiğini, sipariş, stok ve nakde etkisini ve dikkat edilmesi gerekenleri anlatır. Altındaki tablo bütün göstergeleri ve
              değişimleri verir: yeşil iyileşme, kırmızı kötüleşmedir.
            </li>
          </Steps>
          <Tip>Yönetici yorumu yalnız programın hesapladığı sayılardan üretilir. Tedarikçinin teslim süresi, kalitesi veya ödeme vadesi gibi etkenleri ayrıca değerlendirmeniz gerekir.</Tip>
        </>
      ),
    },
    {
      id: 'raporlar',
      title: 'Raporlar: PDF ve Excel',
      icon: FileSpreadsheet,
      body: (
        <>
          <p>Hesapladıktan sonra sağ üstteki düğmelerle iki farklı rapor alabilirsiniz:</p>
          <div className="table-wrap">
            <table className="table help-table">
              <thead>
                <tr>
                  <th />
                  <th>PDF rapor</th>
                  <th>Excel rapor</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Amaç</strong>
                  </td>
                  <td>Okumak, yazdırmak, teslim etmek</td>
                  <td>Üzerinde çalışmak, “ya şöyle olsaydı?” denemek</td>
                </tr>
                <tr>
                  <td>
                    <strong>İçerik</strong>
                  </td>
                  <td>Özet, girdiler, fiyat kademeleri, sonuçlar (maliyet dökümü ve grafikler), aday tablosu, yönetici odaklı karar (indirimsiz alımla karşılaştırma, nakit ve stok etkisi, stok seviyesi ve yeniden sipariş noktası, esneklik aralığı, talep değişirse), pazarlık analizi ve kayıtlı senaryolar</td>
                  <td>Özet (yeniden sipariş noktası dahil), Girdiler, Adaylar, Maliyet eğrisi verisi, Pazarlık ve Senaryolar sayfaları</td>
                </tr>
                <tr>
                  <td>
                    <strong>Hesap</strong>
                  </td>
                  <td>Sabit (rapor anındaki sonuçlar)</td>
                  <td>
                    Canlı Excel formülleri: <em>Girdiler</em> sayfasındaki <span className="help-yellow">sarı hücreleri</span> değiştirince Q*, K(Q*) ve bütün adaylar Excel’de yeniden
                    hesaplanır
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <Tip>
            Excel’in <em>Özet</em> sayfasında her sonucun yanında programın rapor anındaki değeri ve bir “Durum” sütunu vardır. Girdileri değiştirmediyseniz “Aynı” yazar; bu, Excel
            formüllerinin programla aynı sonucu verdiğini gösterir. Kademe sayısını değiştirmek için programda düzenleyip raporu yeniden alın.
          </Tip>
          <p>
            Rapor başlığına adınızın ve kurum veya ders adının yazılması için <button className="link-btn" onClick={() => go('ayarlar')}>Ayarlar</button> ekranındaki “Rapor bilgileri”ni
            doldurun.
          </p>
        </>
      ),
    },
    {
      id: 'ayarlar',
      title: 'Ayarlar',
      icon: SettingsIcon,
      body: (
        <Steps>
          <li>
            <strong>Görünüm ve menü</strong>: açık/koyu tema, animasyonları azaltma, program açılışında yan menünün açık mı kapalı mı geleceği.
          </li>
          <li>
            <strong>Yeni analiz varsayılanları</strong>: “Yeni analiz”de seçili gelecek birim ve para birimi.
          </li>
          <li>
            <strong>Rapor bilgileri</strong>: raporlarda görünecek hazırlayan ve kurum/ders adı; para tutarlarının ondalık hanesi.
          </li>
          <li>
            <strong>Veri yönetimi</strong>: senaryoları ve ayarları dosyaya yedekleme, yedekten geri yükleme, bütün verileri sıfırlama.
          </li>
        </Steps>
      ),
    },
    {
      id: 'sss',
      title: 'Sık sorulan sorular',
      icon: CircleHelp,
      body: (
        <dl className="faq">
          <div>
            <dt>Önerilen miktar neden en ucuz kademeye kadar çıkmıyor?</dt>
            <dd>
              Daha büyük sipariş, birim fiyatı yalnız sınırı aşan birimler için düşürür; buna karşılık stokta bekleyen malın maliyeti bütün siparişe yansır. Ek indirimin getirisi stok
              maliyetinin artışını karşılamıyorsa daha büyük sipariş vermek pahalıya gelir.
            </dd>
          </div>
          <div>
            <dt>“İndirimsiz alıma göre tasarruf yok” ne demek?</dt>
            <dd>Bu koşullarda en iyi miktar ilk kademede kalıyor; tedarikçinin indirimleri yıllık maliyeti düşürmüyor.</dd>
          </div>
          <div>
            <dt>“Yıllık stok bulundurma maliyeti oranı (i) sıfırdan büyük olmalı” hatası</dt>
            <dd>Stok tutmanın hiçbir maliyeti olmazsa en iyi çözüm sonsuz büyük sipariştir ve model anlamını yitirir. Depolama dahil bütün stok bulundurma maliyetlerini kapsayan oranı girin.</dd>
          </div>
          <div>
            <dt>“A₁ ve A₂ aynı anda sıfır olamaz” hatası</dt>
            <dd>Sipariş başına hiçbir sabit maliyet olmazsa en iyi çözüm çok küçük ve sık siparişe gider; model anlamını yitirir. A = A₁ + A₂ sıfırdan büyük olmalıdır.</dd>
          </div>
          <div>
            <dt>Eski kayıtta girdiğim birim depolama maliyeti (h) nereye gitti?</dt>
            <dd>
              h artık ayrı bir girdi değildir; depolama maliyeti <em>i</em> oranının içinde yer alır ve yıllık birim stok bulundurma maliyeti <Tex math="h(Q) = i\,V(Q)/Q" /> ile
              hesaplanır. Eski kayıtta h &gt; 0 girilmişse kaldırılmıştır; Analiz oluştur ekranında ve senaryo listesinde bunu bildiren bir not görünür.
            </dd>
          </div>
          <div>
            <dt>Yeniden sipariş noktası neden görünmüyor?</dt>
            <dd>Teslim süresi (L) girilmemiştir. Analiz oluştur ekranındaki “Teslim süresi ve çalışma günleri” bölümünden girip yeniden hesaplayın.</dd>
          </div>
          <div>
            <dt>Teslim süresi siparişler arası süreden uzunsa ne olur?</dt>
            <dd>
              Sipariş verildiği anda önceki siparişlerden biri veya birkaçı henüz yoldadır. Program R’yi stok pozisyonu (eldeki + yoldaki) olarak verir; ayrıca yoldaki sipariş sayısını{' '}
              <Tex math="m = \lfloor R/Q^* \rfloor" /> ve siparişin verileceği eldeki stok düzeyini <Tex math="R - m\,Q^*" /> gösterir.
            </dd>
          </div>
          <div>
            <dt>“Üst sınır tam sayı olmalı” hatası</dt>
            <dd>Adet, koli gibi sayılabilir birimlerde 500,5 gibi ondalıklı bir sınır girilemez. Sınırı tam sayı yapın veya ölçülebilir bir birim (kg, litre …) seçin.</dd>
          </div>
          <div>
            <dt>Verilerim nerede saklanıyor?</dt>
            <dd>Yalnız bu bilgisayarda. Program internete bağlanmaz. Başka bilgisayara taşımak için Ayarlar &gt; Veri yönetimi &gt; Yedekle’yi kullanın.</dd>
          </div>
          <div>
            <dt>İki senaryo neden karşılaştırma listesinde çıkmıyor?</dt>
            <dd>
              Karşılaştırma yalnız aynı birim ve para birimindeki, hesaplanabilen (hatasız) senaryolar arasında yapılır. Ayrıca iki senaryonun ürün kodu ve stok maliyeti hesaplama
              yöntemi (ortalama stok veya en büyük stok) aynı olmalıdır; farklı
              ürünlerin teklifleri karşılaştırılmaz.
            </dd>
          </div>
        </dl>
      ),
    },
    {
      id: 'kisayollar',
      title: 'Klavye kısayolları',
      icon: Keyboard,
      body: (
        <div className="table-wrap">
          <table className="table help-table">
            <tbody>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>B</kbd>
                </td>
                <td>Yan menüyü aç/kapat</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>S</kbd>
                </td>
                <td>Raporu PDF olarak kaydet (masaüstü programı)</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>E</kbd>
                </td>
                <td>Raporu Excel olarak kaydet (masaüstü programı)</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>P</kbd>
                </td>
                <td>Raporu yazdır (masaüstü programı)</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>,</kbd>
                </td>
                <td>Ayarlar (masaüstü programı)</td>
              </tr>
              <tr>
                <td>
                  <kbd>F1</kbd>
                </td>
                <td>Yardım (masaüstü programı)</td>
              </tr>
            </tbody>
          </table>
        </div>
      ),
    },
  ];

  return (
    <div className="help-layout">
      <nav className="help-toc no-print" aria-label="Yardım konuları">
        <p className="help-toc-title">Konular</p>
        <ol>
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <li key={s.id}>
                <a
                  href={`#yardim-${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`yardim-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                  {s.title}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="help-content stack">
        {sections.map((s) => {
          const Icon = s.icon;
          return (
            <section key={s.id} id={`yardim-${s.id}`} className="panel help-section">
              <header className="panel-head">
                <div className="panel-titles">
                  <h2 className="help-h2">
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    {s.title}
                  </h2>
                </div>
              </header>
              <div className="panel-body help-body">{s.body}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
