# KADEME | Kademeli İndirim Analizi

KADEME, Türkçe bir web ve masaüstü uygulamasıdır. Tedarikçinin **kademeli (artımlı) fiyat teklifini** değerlendiren satın alma ve stok planlama uzmanının şu sorusunu yanıtlar:

> Yıllık ortalama toplam maliyeti en aza indirmek için her siparişte kaç birim alınmalı?

Uygulama React, TypeScript ve Vite ile yazılmıştır. Grafikler Recharts ile, formüller KaTeX ile çizilir. Bütün hesaplar tarayıcıda yapılır, senaryolar `localStorage`'da saklanır. Yazı tipi (Archivo) pakete gömülüdür. Bu nedenle `npm install` tamamlandıktan sonra uygulama internet bağlantısı olmadan çalışır.

## İndir (Windows programı)

**[KADEME'nin son sürümünü indirin](https://github.com/ersan-bit/kademe/releases/latest)**

1. Sayfanın altındaki **Assets** bölümünde `KADEME-1.1.0-tasinabilir.exe` dosyasına tıklayıp indirin.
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

- `KADEME-1.1.0-tasinabilir.exe`: kurulum gerektirmez, çift tıklayınca açılır.
- `KADEME-1.1.0-kurulum.exe`: Türkçe kurulum sihirbazıdır, masaüstü ve Başlat menüsü kısayolu oluşturur.

Program internet bağlantısı istemez. Senaryolar kullanıcının `%APPDATA%\KADEME` klasöründe saklanır. Her ekranın sağ üstündeki "Raporu PDF olarak al" düğmesi (ya da Dosya menüsündeki Ctrl+S) bütün ekranları kapsayan raporu doğrudan PDF dosyası olarak kaydeder. Görünüm menüsünden açık veya koyu tema seçilir. Dosyalar imzasız olduğundan ilk açılışta Windows SmartScreen uyarı gösterebilir. Bu durumda "Ek bilgi → Yine de çalıştır" seçilir.

Node.js 20 veya üzeri önerilir. `dist/` klasörü göreli yollarla derlenir ve herhangi bir statik sunucudan yayınlanabilir.

## Model: kademeli (artımlı) indirim

Varsayımlar şunlardır: yıllık talep hızı sabittir, parti büyüklüğü sabittir, parti tek seferde teslim alınır ve stok dışı kalmaya izin verilmez. Her kademenin fiyatı yalnızca o kademeye düşen miktara uygulanır. Kademeler `Nⱼ₋₁ < Q ≤ Nⱼ` aralıklarıdır, `N₀ = 0` alınır ve son kademenin üst sınırı ∞'dur.

$$V(Q) = V(N_{j-1}) + c_j\,(Q - N_{j-1}), \qquad V(0) = 0, \qquad \bar c(Q) = \frac{V(Q)}{Q}$$

$$K(Q) = \frac{A_1 D}{Q} + \frac{A_2 D}{Q} + \frac{D\,V(Q)}{Q} + \frac{i\,V(Q)}{2} + \frac{h\,Q}{2}$$

$$F_j = V(N_{j-1}) - c_j N_{j-1}, \qquad A = A_1 + A_2$$

$$K_j(Q) = \frac{D\,(A + F_j)}{Q} + D\,c_j + \frac{i\,F_j}{2} + \frac{(i\,c_j + h)\,Q}{2}$$

$$Q_j^{\circ} = \sqrt{\frac{2D\,(A + F_j)}{i\,c_j + h}}$$

Her kademede `Qⱼ°` sipariş adımına iki yönde yuvarlanır (adet için 1, kg ve metre için 0,01). Elde edilen adaylar `[Nⱼ₋₁ + adım, Nⱼ]` aralığına sınırlanır ve sonlu kırılma noktaları da ayrıca maliyetlendirilir. Bütün adaylar aynı `K(Q)` fonksiyonuyla karşılaştırılır. En düşük (yuvarlanmamış) maliyeti veren miktar `Q*` olarak seçilir. Maliyetler tam eşitse küçük `Q` tercih edilir. Para tutarları yalnızca gösterimde yuvarlanır.

## Ekranlar

1. **Analiz Oluştur:** ürün adı ve kodu, birim, para birimi, D, A₁, A₂, i (%) ve aylık ya da yıllık h girilir.
2. **Fiyat Kademeleri:** üst sınırlar ve birim fiyatlar düzenlenir. Alt sınırlar otomatik türetilir. Kademe eklenip kaldırılabilir, son kademe için "Üst sınır yok" seçeneği vardır. Hatalar ilgili satırda gösterilir. Sipariş önizlemesi her kademeye düşen miktarı ve V(Q) tutarını verir.
3. **Sonuçlar:** Q*, K(Q*) ve seçilen kademe (kademe merdiveni üzerinde), ortalama stok, yıllık sipariş sayısı, V(Q*), c̄(Q*), beş maliyet kalemi ile K(Q) ve V(Q) grafikleri bu ekrandadır. Karar bölümü önerinin nedenlerini ve her kademenin en iyi seçeneğini sade bir dille açıklar.
4. **Hesap Adımları:** girdi dönüşümlerini, Qⱼ° türetimini ve aday tablosunu gösterir. Bir satır açıldığında sayısal formül, sınır kontrolü ve beş maliyet kalemi görünür. Ekranın sonunda kararın özeti yer alır.
5. **Senaryolar:** analiz kaydedilir, açılır, kopyası düzenlenir veya silinir. Aynı birim ve para birimindeki iki senaryo karşılaştırılır. Her senaryo, indirimsiz referansa (bütün miktarlara c₁ uygulanır ve yeniden optimize edilir) göre tasarruf ve yüzde fark ile birlikte gösterilir.

Girdi değiştirildiğinde üst çubukta "Girdiler değişti" uyarısı belirir. Sonuçlar, grafikler, tablolar, senaryolar ve rapor aynı hesap motorunu (`src/engine/engine.ts`) kullanır.

## Kısa kullanım akışı

1. `npm run dev` komutunu çalıştırın ve tarayıcıda uygulamayı açın.
2. **Analiz oluştur** ekranında örnek olarak şu değerleri girin: Sevkiyat Kolisi / AMB-001, adet, TL, D = 8.000, A₁ = 400, A₂ = 50, i = %20, h = 0. **Fiyat kademeleri** ekranında üst sınırları 500 / 1.000 / sınırsız, fiyatları 50 / 47 / 44 TL yapın.
3. Sipariş önizlemesine bir miktar yazdığınızda miktarın kademelere nasıl dağıldığını ve V(Q) tutarını görürsünüz.
4. **Hesapla** düğmesine basın. Sonuçlar ekranında **Q\* = 3.000 adet** ve **K(Q\*) = 378.850 TL/yıl** görünür. İndirimsiz alımda en iyi miktar 849 adet, yıllık maliyet ≈ 408.485,28 TL olduğundan yıllık tasarruf ≈ 29.635,28 TL'dir (%7,25).
5. **Hesap adımları** ekranında bir aday satırına tıkladığınızda o satırın formülleri açılır.
6. **Senaryolar** ekranında analizi adlandırıp kaydedin. "Kopyasını düzenle" ile talebi veya fiyatları değiştirin, yeni senaryo olarak kaydedin ve iki senaryoyu karşılaştırın.
7. Sağ üstteki **"Raporu PDF olarak al"** düğmesiyle tam raporu kaydedin. Rapor özet, girdiler, fiyat kademeleri, sonuçlar ve grafikler, model, aday tablosu, kademe kademe hesap, karar ve kayıtlı senaryolar bölümlerinden oluşur.

## Testler

`src/engine/engine.test.ts` şunları doğrular:

- İki örnek veri setinin (Montaj Parçası / MNT-007 ve Sevkiyat Kolisi / AMB-001) bütün kabul değerleri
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
src/engine/    hesap motoru, doğrulama, Türkçe sayı biçimleri, test verileri, testler
src/state/     uygulama durumu ve localStorage kaydı
src/screens/   beş ekran
src/components/ ortak bileşenler, grafikler, yazdırma raporu, logo
```
