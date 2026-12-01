# KADEME | Kademeli İndirim Analizi

KADEME, Üretim Planlaması dersi için geliştirilmiş Türkçe bir web uygulamasıdır. Tedarikçinin **kademeli (artımlı) fiyat teklifini** değerlendiren satın alma ve stok planlama uzmanının şu sorusunu yanıtlar:

> Yıllık ortalama toplam maliyeti en aza indirmek için her siparişte kaç birim alınmalı?

Uygulama React, TypeScript ve Vite ile yazılmıştır. Grafikler Recharts ile çizilir. Bütün hesaplar tarayıcıda yapılır, senaryolar `localStorage`'da saklanır. Yazı tipi (IBM Plex Sans) pakete gömülüdür. Bu nedenle `npm install` tamamlandıktan sonra uygulama internet bağlantısı olmadan çalışır.

## İndir (Windows programı)

**[KADEME 1.0.0 sürümünü indirin](https://github.com/ersan-bit/kademe/releases/tag/v1.0.0)**

1. Sayfanın altındaki **Assets** bölümünde `KADEME-1.0.0-tasinabilir.exe` dosyasına tıklayıp indirin.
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

- `KADEME-1.0.0-tasinabilir.exe`: kurulum gerektirmez, çift tıklayınca açılır.
- `KADEME-1.0.0-kurulum.exe`: Türkçe kurulum sihirbazıdır, masaüstü ve Başlat menüsü kısayolu oluşturur.

Program internet bağlantısı istemez. Senaryolar kullanıcının `%APPDATA%\KADEME` klasöründe saklanır. "Yazdır / PDF Kaydet" düğmesi Windows yazdırma penceresini açar; PDF olarak kaydetmek için yazıcı olarak "Microsoft Print to PDF" seçilir. Dosyalar imzasız olduğundan ilk açılışta Windows SmartScreen uyarı gösterebilir. Bu durumda "Ek bilgi → Yine de çalıştır" seçilir.

Node.js 20 veya üzeri önerilir. `dist/` klasörü göreli yollarla derlenir ve herhangi bir statik sunucudan yayınlanabilir.

## Model (Üretim Planlaması 2, s. 29–31 — Kademeli İndirim, Örnek 7)

Varsayımlar şunlardır: yıllık talep hızı sabittir, parti büyüklüğü sabittir, parti tek seferde teslim alınır ve stok dışı kalmaya izin verilmez. Her kademenin fiyatı yalnızca o kademeye düşen miktara uygulanır. Kademeler `Nⱼ₋₁ < Q ≤ Nⱼ` aralıklarıdır, `N₀ = 0` alınır ve son kademenin üst sınırı ∞'dur.

```
V(Q)  = V(Nⱼ₋₁) + cⱼ·(Q − Nⱼ₋₁),  V(0) = 0,  c̄(Q) = V(Q)/Q
K(Q)  = A₁D/Q + A₂D/Q + D·V(Q)/Q + i·V(Q)/2 + h·Q/2
Fⱼ    = V(Nⱼ₋₁) − cⱼNⱼ₋₁,  A = A₁ + A₂
Kⱼ(Q) = D(A + Fⱼ)/Q + Dcⱼ + iFⱼ/2 + (icⱼ + h)Q/2
Qⱼ°   = √[2D(A + Fⱼ) / (icⱼ + h)]
```

Her kademede `Qⱼ°` sipariş adımına iki yönde yuvarlanır (adet için 1, kg ve metre için 0,01). Elde edilen adaylar `[Nⱼ₋₁ + adım, Nⱼ]` aralığına sınırlanır ve sonlu kırılma noktaları da ayrıca maliyetlendirilir. Bütün adaylar aynı `K(Q)` fonksiyonuyla karşılaştırılır. En düşük (yuvarlanmamış) maliyeti veren miktar `Q*` olarak seçilir. Maliyetler tam eşitse küçük `Q` tercih edilir. Para tutarları yalnızca gösterimde yuvarlanır.

## Ekranlar

1. **Analiz Oluştur:** ürün adı ve kodu, birim, para birimi, D, A₁, A₂, i (%) ve aylık ya da yıllık h girilir. Hazır örnekler bu ekrandan yüklenir.
2. **Fiyat Kademeleri:** üst sınırlar ve birim fiyatlar düzenlenir. Alt sınırlar otomatik türetilir. Kademe eklenip kaldırılabilir, son kademe için "Üst sınır yok" seçeneği vardır. Hatalar ilgili satırda gösterilir. Sipariş önizlemesi her kademeye düşen miktarı ve V(Q) tutarını verir.
3. **Sonuçlar:** Q*, K(Q*) ve seçilen kademe, ortalama stok, yıllık sipariş sayısı, V(Q*), c̄(Q*), beş maliyet kalemi ile K(Q) ve V(Q) grafikleri bu ekrandadır. "Yazdır / PDF Kaydet" düğmesi de buradadır.
4. **Hesap Adımları:** girdi dönüşümlerini, Qⱼ° türetimini ve aday tablosunu gösterir. Bir satır açıldığında sayısal formül, sınır kontrolü ve beş maliyet kalemi görünür. Ekranın sonunda bir sonuç cümlesi yer alır.
5. **Senaryolar:** analiz kaydedilir, açılır, kopyası düzenlenir veya silinir. Aynı birim ve para birimindeki iki senaryo karşılaştırılır. Her senaryo, indirimsiz referansa (bütün miktarlara c₁ uygulanır ve yeniden optimize edilir) göre tasarruf ve yüzde fark ile birlikte gösterilir.

Girdi değiştirildiğinde üst çubukta "Girdiler değişti — yeniden hesaplayın" uyarısı belirir. Sonuçlar, grafikler, tablolar, senaryolar ve rapor aynı hesap motorunu (`src/engine/engine.ts`) kullanır.

## Kısa kullanım akışı: Ders Örneği 7

1. `npm run dev` komutunu çalıştırın ve tarayıcıda uygulamayı açın.
2. **Analiz Oluştur** ekranında **"Ders Örneği 7'yi Yükle"** düğmesine basın. Şu değerler dolar: Montaj Parçası / MNT-007, adet, USD, D = 300.000, A₁ = 80, A₂ = 20, i = %20, h = 0,10 USD/adet/ay. Alanın altında h'nin yıllığa çevrilmesi gösterilir: 0,10 × 12 = 1,2.
3. **Fiyat Kademeleri** ekranında 10.000 / 30.000 / 50.000 / ∞ üst sınırlarını ve 1,00 / 0,98 / 0,96 / 0,94 USD fiyatlarını görürsünüz. Sipariş önizlemesine `30.000` yazdığınızda V(30.000) = 29.600 USD, `50.000` yazdığınızda V(50.000) = 48.800 USD çıkar.
4. **Hesapla** düğmesine basın. Sonuçlar ekranında **Q\* = 6.547 adet/parti** ve **K(Q\*) ≈ 309.165,15 USD/yıl** (1. kademe) görünür.
5. **Hesap Adımları** ekranında Q₁° ≈ 6.546,54 ve Q₂° ≈ 11.355,17 değerleri "Aralıkta", üçüncü ve dördüncü teorik adaylar ise "Aralık dışında" olarak işaretlenir. Bir satıra tıkladığınızda o satırın formülleri açılır.
6. **Senaryolar** ekranında analizi adlandırıp kaydedin. "Kopyasını Düzenle" ile talebi veya i oranını değiştirin, yeni senaryo olarak kaydedin ve iki senaryoyu karşılaştırın.
7. Sonuçlar ekranındaki **"Yazdır / PDF Kaydet"** düğmesiyle raporu yazdırın veya PDF olarak kaydedin. Raporda girdiler, kademeler, aday tablosu, Q* ve maliyet dökümü yer alır.

Ambalaj Örneği (Sevkiyat Kolisi / AMB-001) şu sonuçları verir: Q* = 3.000 adet, K(Q*) = 378.850 TL/yıl. İndirimsiz referans 849 adet ve ≈ 408.485,28 TL/yıl olduğundan yıllık tasarruf ≈ 29.635,28 TL'dir.

## Testler

`src/engine/engine.test.ts` şunları doğrular:

- İki hazır örneğin bütün kabul değerleri
- Fiyat eşiğindeki ve eşiğin bir adım üzerindeki miktarlar
- Tek fiyatlı analiz (klasik EOQ)
- 0,01 kg adımlı analiz
- Eşitlikte küçük Q'nun seçilmesi
- Geçersiz girdiler (pozitiflik, kesin artan sınırlar, adım uyumu, artan fiyat, icⱼ + h > 0)
- Türkçe sayı ayrıştırma
- Grafik verileri

Ayrıca küçük örneklerde ve rastgele üretilen 40 örnekte sonuç, bütün geçerli sipariş miktarlarının taranmasıyla karşılaştırılır.

## Klasör yapısı

```
src/engine/    hesap motoru, doğrulama, Türkçe sayı biçimleri, hazır örnekler, testler
src/state/     uygulama durumu ve localStorage kaydı
src/screens/   beş ekran
src/components/ ortak bileşenler, grafikler, yazdırma raporu, logo
```
