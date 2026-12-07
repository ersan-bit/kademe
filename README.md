# KADEME | Kademeli İndirim Analizi

KADEME, 15 dilde kullanılabilen bir web ve masaüstü uygulamasıdır. Tedarikçinin **kademeli (artımlı) fiyat teklifini** değerlendiren satın alma ve stok planlama uzmanının şu sorusunu yanıtlar:

> Yıllık ortalama toplam maliyeti en aza indirmek için her siparişte kaç birim alınmalı?

Uygulama React, TypeScript ve Vite ile yazılmıştır. Grafikler Recharts ile, formüller KaTeX ile çizilir; ikonlar Lucide'den, Excel raporu ExcelJS ile üretilir. Bütün hesaplar tarayıcıda yapılır, senaryolar ve ayarlar `localStorage`'da saklanır. Yazı tipi (Archivo) pakete gömülüdür. Bu nedenle `npm install` tamamlandıktan sonra uygulama internet bağlantısı olmadan çalışır.

## İndir (Windows programı)

**[KADEME'nin son sürümünü indirin](https://github.com/ersan-bit/kademe/releases/latest)**

1. Sayfanın altındaki **Assets** bölümünde `KADEME-1.5.0-tasinabilir.exe` dosyasına tıklayıp indirin.
2. İnen dosyaya çift tıklayın.
3. Mavi "Windows bilgisayarınızı korudu" uyarısı çıkarsa **Ek bilgi**, ardından **Yine de çalıştır** seçeneğine tıklayın.

## Çalıştırma

```bash
npm install        # bağımlılıkları kurar (yalnız ilk sefer, internet gerekir)
npm run dev        # geliştirme sunucusu → http://localhost:5173
npm run test       # hesap motoru ve kabul testleri (Vitest)
npm run build      # tip denetimi + üretim derlemesi → dist/
npm run preview    # derlenmiş sürümü yerelde sunar
```

### Masaüstü programı (Windows)

```bash
npm run app        # derleyip masaüstü penceresinde açar (Electron)
npm run dist:win   # Windows programlarını üretir → release/
npm run icon       # build/icon.png simgesini logodan yeniden üretir
```

`release/` klasöründe iki dosya oluşur:

- `KADEME-1.5.0-tasinabilir.exe`: kurulum gerektirmez, çift tıklayınca açılır.
- `KADEME-1.5.0-kurulum.exe`: Türkçe kurulum sihirbazıdır, masaüstü ve Başlat menüsü kısayolu oluşturur.

Program internet bağlantısı istemez. Senaryolar ve ayarlar kullanıcının `%APPDATA%\KADEME` klasöründe saklanır. Sağ üstteki **PDF rapor** düğmesi (Ctrl+S) analiz raporunu PDF olarak, **Excel rapor** düğmesi (Ctrl+E) canlı formüllü çalışma kitabını `.xlsx` olarak kaydeder. Tema Ayarlar ekranından ya da Görünüm menüsünden seçilir. Kullanım kılavuzu F1 tuşuyla veya Yardım menüsünden açılır. Dosyalar imzasız olduğundan ilk açılışta Windows SmartScreen uyarı gösterebilir. Bu durumda "Ek bilgi → Yine de çalıştır" seçilir.

## Diller

Program dili **Ayarlar > Dil** bölümünden seçilir: Türkçe, İngilizce, Çince (basitleştirilmiş), Hintçe, İspanyolca, Fransızca, Arapça, Bengalce, Portekizce, Rusça, Urduca, Endonezce, Almanca, Japonca ve Korece. Seçim ekranlara, PDF ve Excel raporlarına, uyarılara ve masaüstü menülerine hemen uygulanır. Sayılar seçilen dilin biçimiyle gösterilir ve yazılır (Türkçe `1.234,5`, İngilizce `1,234.5`); dil değişince girilmiş değerler ve kayıtlı senaryolar yeni biçime çevrilir. Ekran düzeni Arapça ve Urducada da soldan sağadır.

Metinler `src/i18n/locales/<dil>/` klasörlerindedir; kaynak dil Türkçedir (`src/i18n/locales/tr/`). Yeni bir metin eklenirken anahtar bütün dillere eklenmelidir: `src/i18n/i18n.test.ts` her dilin Türkçe ile aynı anahtarlara, değişkenlere ve etiketlere sahip olduğunu denetler.

Node.js 20 veya üzeri önerilir. `dist/` klasörü göreli yollarla derlenir ve herhangi bir statik sunucudan yayınlanabilir.

## Model: kademeli (artımlı) indirim

Varsayımlar şunlardır: yıllık talep hızı sabittir, parti büyüklüğü sabittir, parti tek seferde teslim alınır ve stok dışı kalmaya izin verilmez. Her kademenin fiyatı yalnızca o kademeye düşen miktara uygulanır. Kademeler `Nⱼ₋₁ < Q ≤ Nⱼ` aralıklarıdır, `N₀ = 0` alınır ve son kademenin üst sınırı ∞'dur.

Yıllık stok bulundurma maliyeti oranı `i`; sermaye, depolama, sigorta, eskime ve diğer stok bulundurma maliyetlerini kapsar. Ayrı bir birim depolama maliyeti girilmez; yıllık birim stok bulundurma maliyeti `h` girdi değildir, hesaplanır.

$$A = A_1 + A_2, \qquad N_0 = 0, \qquad V(N_0) = 0, \qquad V(N_{j-1}) = \sum_{k=1}^{j-1} c_k\,(N_k - N_{k-1})$$

$$V(Q) = V(N_{j-1}) + c_j\,(Q - N_{j-1}), \qquad \bar c(Q) = \frac{V(Q)}{Q}, \qquad h(Q) = i\,\bar c(Q) = \frac{i\,V(Q)}{Q}, \qquad \bar I = \frac{Q}{2}, \qquad I_{enb} = Q$$

İşletme stok maliyetini **ortalama stok** üzerinden hesaplıyorsa (yıllık stok bulundurma maliyeti `h(Q)Ī = iV(Q)/2`):

$$K(Q) = \frac{[A + V(Q)]\,D}{Q} + \frac{i\,V(Q)}{2}, \qquad K_j'(Q) = -\frac{D\,[A + V(N_{j-1}) - c_j N_{j-1}]}{Q^2} + \frac{i\,c_j}{2}, \qquad Q_j^0 = \sqrt{\frac{2D\,[A + V(N_{j-1}) - c_j N_{j-1}]}{i\,c_j}}$$

**En büyük stok** üzerinden hesaplıyorsa (yıllık stok bulundurma maliyeti `h(Q)I_enb = iV(Q)`):

$$K(Q) = \frac{[A + V(Q)]\,D}{Q} + i\,V(Q), \qquad K_j'(Q) = -\frac{D\,[A + V(N_{j-1}) - c_j N_{j-1}]}{Q^2} + i\,c_j, \qquad Q_j^0 = \sqrt{\frac{D\,[A + V(N_{j-1}) - c_j N_{j-1}]}{i\,c_j}}$$

İki yöntemde de `Kⱼ''(Q) = 2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/Q³ > 0` olur. Yıllık maliyet dört bağımsız kalemden oluşur: sipariş verme `A₁D/Q`, ilave parti `A₂D/Q`, satın alma `DV(Q)/Q` ve stok bulundurma. Girdi kuralları: `D > 0`, `A₁, A₂ ≥ 0`, `A = A₁ + A₂ > 0`, `i > 0`, `cⱼ > 0`.

Her kademenin `Qⱼ⁰` değeri yalnız kendi aralığına düşüyorsa (`Nⱼ₋₁ < Qⱼ⁰ ≤ Nⱼ`) geçerli çözümdür. Aralığına düşmeyen kademeler "Uygun çözüm aralığında olmadığı için geçerli çözüm değil." olarak elenir; indirim sınırları (kırılma noktaları) ayrıca aday yapılmaz, çünkü artımlı indirimde `K(Q)` kırılma noktalarında aşağı doğru kırılır ve orada en küçük değerini alamaz. Sayılabilir birimlerde (adet, koli, paket, kutu, palet, rulo, çift, takım, top, gram ve özel birim) geçerli `Qⱼ⁰` aşağı ve yukarı tam sayıya yuvarlanır; ölçülebilir birimlerde (kg, ton, metre, m², litre, m³) olduğu gibi kullanılır. Bütün adaylar aynı `K(Q)` fonksiyonuyla karşılaştırılır. En düşük (yuvarlanmamış) maliyeti veren miktar `Q*` olarak seçilir. Maliyetler tam eşitse küçük `Q` tercih edilir. Para tutarları yalnızca gösterimde yuvarlanır.

## Ekranlar

1. **Analiz Oluştur:** ürün adı ve kodu, birim (16 hazır birim ya da adı kullanıcıca girilen özel birim), para birimi (TL, USD, EUR, GBP, CHF, JPY, CNY), D, A₁, A₂, i (%) girilir ve işletmenin stok maliyetini ortalama stok (Ī) mı, en büyük stok (I_enb) üzerinden mi hesapladığı seçilir. Yeniden sipariş noktası için teslim süresi L (gün, isteğe bağlı) ve yıllık çalışma günü G (varsayılan 365) girilir. "Yeni analiz" düğmesi formu Ayarlar'daki varsayılanlarla sıfırlar.
2. **Fiyat Kademeleri:** üst sınırlar ve birim fiyatlar düzenlenir. Alt sınırlar otomatik türetilir. Kademe eklenip kaldırılabilir, son kademe için "Üst sınır yok" seçeneği vardır. Hatalar ilgili satırda gösterilir. Sipariş önizlemesi her kademeye düşen miktarı ve V(Q) tutarını verir.
3. **Sonuçlar:** Q*, K(Q*), siparişin kademe aralıklarına dağılımı (her parça kendi aralığının fiyatıyla; kademe merdiveni üzerinde), seçilen yönteme göre ortalama stok (Ī) veya en büyük stok (I_enb), yıllık sipariş sayısı, V(Q*), c̄(Q*), formülü, yerine konmuş değerleri, sonucu ve birimiyle dört maliyet kalemi, h(Q*), K(Q) ve V(Q) grafikleri ile stok seviyesi grafiği (testere dişi; Ī veya I_enb düzeyi ve sipariş anları), siparişler arası süre T = G·Q*/D ve yeniden sipariş noktası R = D·L/G bu ekrandadır. L > T ise R stok pozisyonu olarak verilir; yoldaki sipariş sayısı m = ⌊R/Q*⌋ ve eldeki stok R − m·Q* ayrıca gösterilir. Sayılabilir birimde R yukarı yuvarlanır. Karar bölümü önerinin nedenlerini ve her kademenin en iyi seçeneğini sade bir dille açıklar.
4. **Hesap Adımları:** girdi dönüşümlerini, Qⱼ⁰ türetimini ve aday tablosunu gösterir. Bir satır açıldığında sayısal formül, sınır kontrolü, h(Q) ve dört maliyet kalemi görünür. R'nin hesabı değerler yerine yazılarak gösterilir. Ekranın sonunda kararın özeti yer alır.
5. **Pazarlık asistanı:** son hesaplanan analize göre (diğer girdiler sabit) dört soruyu cevaplar: (1) ya şöyle olursa? kademe fiyatları veya sınırları değiştirilip yeni Q* ve K(Q*) mevcut teklifle yan yana görülür ve senaryo olarak kaydedilebilir; (2) yüzde veya tutar olarak verilen hedef tasarruf için her kademenin fiyatı en fazla ne olmalı; (3) öneriyi bir kademeye taşıyan eşik fiyat ve önerinin kademesinde fiyat ne kadar artarsa öneri değişir; (4) hedef tasarruf için kademe sınırı Nⱼ en fazla ne olmalı. Fiyat sıralaması (cⱼ₊₁ ≤ cⱼ) ve sınır sıralaması korunur; K* fiyatta ve sınırda azalmayan olduğundan değerler ikiye bölmeyle bulunur.
6. **Senaryolar:** analiz kaydedilir, açılır, kopyası düzenlenir veya silinir; birden çok senaryo seçilip birlikte silinebilir. Yalnız aynı ürüne ait (ürün kodu aynı), aynı birim ile para birimindeki ve stok maliyeti aynı yöntemle hesaplanan iki senaryo karşılaştırılır; ürün kodları farklıysa, girilmemişse veya yöntemler farklıysa kırmızı uyarı çıkar ve karşılaştırma yapılmaz. Aynı ürün seçildiğinde **yönetici yorumu** hangi teklifin neden tercih edilmesi gerektiğini (maliyet kalemlerine göre fark, saf fiyat etkisi, stok, nakit ve sipariş sıklığına etkisi, dikkat edilecekler) açıklar. Her senaryo, indirimsiz referansa (bütün miktarlara c₁ uygulanır ve yeniden optimize edilir) göre tasarruf ve yüzde fark ile birlikte gösterilir.

**Ayarlar** ekranında tema, animasyonları azaltma, yan menünün açılıştaki durumu, yeni analiz varsayılanları, raporda görünecek hazırlayan ve kurum bilgisi, para tutarlarının ondalık hanesi ile senaryo yedekleme, yedekten geri yükleme ve sıfırlama bulunur. **Yardım** ekranı (F1) artımlı indirimi örnekle anlatan, kavram sözlüğü ve adım adım kullanım içeren kılavuzdur. Sol menü Ctrl+B ile daraltılıp genişletilir.

Girdi değiştirildiğinde üst çubukta "Girdiler değişti" uyarısı belirir. Sonuçlar, grafikler, tablolar, senaryolar ve rapor aynı hesap motorunu (`src/engine/engine.ts`) kullanır.

## Kısa kullanım akışı

1. `npm run dev` komutunu çalıştırın ve tarayıcıda uygulamayı açın.
2. **Analiz oluştur** ekranında örnek olarak şu değerleri girin: Sevkiyat Kolisi / AMB-001, adet, TL, D = 8.000, A₁ = 400, A₂ = 50, i = %20, stok maliyeti ortalama stok üzerinden; isterseniz teslim süresi L = 10 gün. **Fiyat kademeleri** ekranında üst sınırları 500 / 1.000 / sınırsız, fiyatları 50 / 47 / 44 TL yapın.
3. Sipariş önizlemesine bir miktar yazdığınızda miktarın kademelere nasıl dağıldığını ve V(Q) tutarını görürsünüz.
4. **Hesapla** düğmesine basın. Sonuçlar ekranında **Q\* = 3.000 adet** ve **K(Q\*) = 378.850 TL/yıl** görünür. İndirimsiz alımda en iyi miktar 849 adet, yıllık maliyet ≈ 408.485,28 TL olduğundan yıllık tasarruf ≈ 29.635,28 TL'dir (%7,25). L = 10 gün girildiyse yeniden sipariş noktası R = ⌈8.000 × 10 / 365⌉ = 220 adettir.
5. **Hesap adımları** ekranında bir aday satırına tıkladığınızda o satırın formülleri açılır.
6. **Pazarlık asistanı** ekranında hedef tasarrufu (ör. %1) yazın; her kademe için gereken en yüksek fiyatı ve sınırı görün, fiyatları değiştirip yeni teklifi senaryo olarak kaydedin.
7. **Senaryolar** ekranında analizi adlandırıp kaydedin. "Kopyasını düzenle" ile talebi veya fiyatları değiştirin, yeni senaryo olarak kaydedin ve iki senaryoyu karşılaştırın.
8. Sağ üstteki **PDF rapor** düğmesiyle tam raporu kaydedin. Rapor özet, girdiler, fiyat kademeleri, sonuçlar ve grafikler, aday tablosu, karar, pazarlık analizi ve kayıtlı senaryolar bölümlerinden oluşur. Karar bölümü yönetici odaklıdır: önerinin nedenleri, indirimsiz alımla karşılaştırma, nakit ve stok etkisi, stok seviyesi ve yeniden sipariş noktası ve talep %10 ile %20 değişirse ne olacağı. Formüllerin türetilmesi ve kademe kademe hesap programdaki Hesap adımları ekranında yer alır.
9. **Excel rapor** düğmesi Özet, Girdiler, Adaylar, Maliyet eğrisi, Pazarlık ve Senaryolar sayfalarından oluşan bir çalışma kitabı üretir. Girdiler sayfasındaki sarı hücreler (L ve G dahil) değiştirildiğinde Q*, K(Q*), aday tablosu ve yeniden sipariş noktası Excel formülleriyle yeniden hesaplanır; Pazarlık sayfası rapor anındaki değerleri içerir.

## Testler

`src/engine/engine.test.ts` şunları doğrular:

- İki örnek veri setinin (Montaj Parçası / MNT-007 ve Sevkiyat Kolisi / AMB-001) iki stok maliyeti yönteminde (Ī ve I_enb) bağımsız hesapla bulunmuş kabul değerleri
- Kⱼ(Q), Kⱼ'(Qⱼ⁰) = 0 ve Kⱼ''(Q) > 0 (iki yöntemde)
- Fiyat eşiğindeki ve eşiğin bir birim üzerindeki miktarlar
- Aralık dışındaki kademelerin elenmesi ve indirim sınırlarının aday olmaması
- Tek fiyatlı analiz (klasik EOQ: √(2DA/ic) ve √(DA/ic))
- Ölçülebilir birimde (kg) yuvarlanmamış Q* ve ince taramayla karşılaştırma
- Eşitlikte küçük Q'nun seçilmesi
- Geçersiz girdiler (D > 0, A₁, A₂ ≥ 0, A = A₁ + A₂ > 0, i > 0, cⱼ > 0, kesin artan sınırlar, sayılabilir birimde tam sayı sınır, artan fiyat)
- Türkçe sayı ayrıştırma
- Grafik verileri

Ayrıca küçük örneklerde ve iki yöntemin karışık olduğu rastgele üretilen 400 örnekte sonuç, 1 ile 20.000 arasındaki bütün tam sayı sipariş miktarlarının taranmasıyla karşılaştırılır.

`src/engine/features.test.ts` şunları doğrular:

- Kaynak kodda kontrol karakterine dönüşen LaTeX komutu (`'\bar'` gibi) kalmaması
- Eski sürümde kaydedilmiş analizlerin yeni yapıya uyarlanması (h > 0 girilmişse kaldırılıp bildirilmesi)
- İki yöntemin bütün formüllerinin KaTeX ile hatasız çizilmesi; gösterilen formüllerde F_j notasyonu olmaması
- Özel birim (yalnız ad, tam sayı) ve ton (yuvarlanmamış Q*) doğrulaması
- Yönetici yorumunun kararı, eşitlik durumu ve farklı taleplerde K/D karşılaştırması
- Excel çalışma kitabının sayfaları, Q* formülünün sonucu ve en büyük stok yönteminin Excel'e taşınması

`src/engine/reorderNego.test.ts`; L ve G doğrulamasını, R = ⌈D·L/G⌉, yoldaki sipariş ve eldeki stok hesabını, stok grafiğinin testere dişi verisini ve pazarlık asistanının hedef fiyat, hedef sınır ve eşik fiyat sonuçlarını 1 ile 20.000 arasındaki tam sayıların taranmasıyla bağımsız olarak doğrular.

`src/yarisma/sorular.test.ts`, yarışma sorularını doğrular: her soru tipinde (Q*, K(Q*), R, pazarlık fiyatı) 60 rastgele soruda cevap hesap motoruyla aynıdır, soru metni gereken bütün verileri içerir, ekranda gösterilen yuvarlanmış cevap kabul edilir, belirgin biçimde yanlış cevap reddedilir; sayılabilir birimde Q* tam sayıların taranmasıyla bulunan en iyi miktardır.

`src/engine/management.test.ts`, PDF raporundaki yönetici ekini doğrular: talep değiştiğinde her satırdaki yeni Q* ve K(Q*) yeniden çözülmüş modelle ve 1 ile 20.000 arasındaki tam sayıların taranmasıyla aynıdır.

## Klasör yapısı

```
src/engine/    hesap motoru, doğrulama, Türkçe sayı biçimleri, test verileri, testler
src/engine/commentary.ts  senaryo karşılaştırmasındaki yönetici yorumu
src/engine/management.ts  PDF raporundaki talep duyarlılığı
src/engine/reorder.ts     yeniden sipariş noktası ve stok seviyesi grafiği verisi
src/engine/negotiation.ts pazarlık asistanı (hedef fiyat, eşik fiyat, hedef sınır)
src/excel/     canlı formüllü Excel çalışma kitabı
src/state/     uygulama durumu, ayarlar ve localStorage kaydı
src/screens/   beş ekran, Ayarlar ve Yardım
src/components/ ortak bileşenler, grafikler, yazdırma raporu, logo
src/yarisma/   çevrimiçi yarışma (KADEME Kapışması): soru üretici, Supabase bağlantısı, ekran ve soru kartı
supabase/yarisma.sql  yarışmanın sunucu tarafı (tablolar, güvenlik kuralları, fonksiyonlar)
yarisma.html   yarışma sayfasının giriş dosyası
```

## Çevrimiçi yarışma: KADEME Kapışması

`yarisma.html` sayfası telefona göre tasarlanmış, ana programdan bağımsız bir oyun ekranıdır (masaüstünde ortada telefon genişliğinde açılır). Yarışmacılar adlarını yazıp katılır; katılanların adları ortadaki sahnede balon olarak belirir ve herkes emoji tepkisi gönderebilir. Yönetici turu başlatınca herkese aynı, rastgele üretilmiş bir tedarikçi teklifi gelir. Yarışmacı sayıları **Veriler** (talep ve maliyetler) ve **Kademeler** ekranlarına girer, **HESAPLA**'ya basar ve **Sonuç** ekranında sorulan değeri tek dokunuşla cevaba aktarıp gönderir (her turda tek hak). Ürün, birim ve para birimi sorudan kendiliğinden gelir; Veriler ekranında yalnız o sorunun gerektirdiği kutular görünür (ilave parti maliyeti A₂ yalnız soruda varsa, teslim süresi ve çalışma günü yalnız yeniden sipariş noktası sorusunda). Sonuç ekranında sorulan değer her zaman en üstte gösterilir; pazarlık sorusunda yıllık maliyetteki hedef düşüş yüzdesi sorudan alınır. Soru kartı her turun başında bir kez kendiliğinden açılır; kapatma düğmesi, alttaki SORU düğmesi, Esc tuşu veya aşağı sürükleyerek kapatılır. Yeni tur başlayınca girdiler o sorunun ürünüyle sıfırlanır. Yarışma sayfasının girdileri ana programın kayıtlarından ayrı saklanır. Sayfası açık olan herkes cevaplayınca tur hemen biter; yoksa süre dolunca biter.

Puan: cevaba yakınlık en çok 600 puan (tam doğru 600; sapma arttıkça azalır ama sıfır olmaz: 600 × 1/(1 + sapma/%5), yani %5 sapma 300, %10 sapma 200, %20 sapma 120), hız en çok 400 puan (kalan süre oranı × yakınlık) ve art arda tam doğru cevaplara seri bonusu (100, en çok 300). Tur sürerken kimse başkasının cevabını ve puanını göremez; puanlar tur bitince skor tablosuna işlenir ve en yakın cevaplar gösterilir. Sayfasını kapatan yarışmacı 30 saniye sonra sıralamadan geçici olarak düşer; aynı cihazdan dönünce puanıyla geri gelir. Son turdan sonra ilk üç podyumda gösterilir. Tur tipleri sırayla: sipariş miktarı Q*, yeniden sipariş noktası R, pazarlık (hedef tasarruf için gereken fiyat), yıllık toplam maliyet K(Q*). Alttaki oyun çubuğuyla Arena, Veriler, Kademeler, Sonuç ekranları ve soru kartı arasında tek dokunuşla geçilir.

Sayfanın altındaki **Yönetici** düğmesiyle giriş yapılır. Yönetici yeni yarışma açar (tur sayısı ve tur süresi), turları başlatır veya erken bitirir, yarışmayı bitirir ya da kapatır. Doğru cevaplar, yarışmacıların tur içindeki cevapları ve yönetici şifresi sunucuda yalnız dışarıya kapalı bir şemada tutulur; şifre bcrypt ile şifrelenir ve sayfanın kodunda yer almaz. 5 hatalı denemede giriş 10 dakika kilitlenir. Süre dolan tur, yönetici sayfası kapalı olsa da kendiliğinden kapanır.

Kurulum:

1. Supabase'de bir proje açın. **SQL Editor**'de `supabase/yarisma.sql` dosyasının içeriğini çalıştırın. Dosya yeniden çalıştırılabilir; güncellemede de aynı dosya çalıştırılır.
2. Yönetici şifresini SQL Editor'de şu komutla ayarlayın (şifreyi hiçbir dosyaya yazmayın):
   ```sql
   update gizli.ayar set sifre_hash = extensions.crypt('ŞİFRENİZ', extensions.gen_salt('bf')), hatali = 0, kilit = null where id = 1;
   ```
3. `.env.example` dosyasını `.env.local` adıyla kopyalayın ve Supabase'deki **Project URL** ile **anon public** anahtarını girin.
4. `npm run build` komutunu çalıştırın. `dist` klasörünün içindekileri sitenizde bir klasöre (ör. cPanel'de `public_html/kademe/`) yükleyin. Yarışma adresi `…/kademe/yarisma.html`, KADEME'nin web sürümü `…/kademe/index.html` olur.
