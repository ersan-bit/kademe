// Modelin matematiksel ifadeleri ve açıklamaları (src/components/ModelFormulas.tsx)
export default {
  holdingCost: 'Yıllık stok bulundurma maliyeti',
  totalCost: 'Yıllık toplam maliyet',
  withinTier: 'Kademe j içinde',
  firstDerivative: 'Birinci türev',
  secondDerivative: 'İkinci türev',
  theoreticalEoq: 'Teorik ekonomik sipariş miktarı',
  methodTitleEnb: 'En büyük stok (I_enb) üzerinden maliyet hesabı',
  methodTitleAvg: 'Ortalama stok (Ī) üzerinden maliyet hesabı',
  commonIntro: '<strong>Ortak formüller.</strong> Siparişin toplam tutarı, her kademeye düşen miktarın kendi fiyatıyla çarpılıp toplanmasıyla bulunur:',
  methodIntro: '<strong>{title}.</strong> İşletmenin seçtiği yönteme göre:',
  convexity:
    '{aPositive} ve fiyatlar kademeler boyunca artmadığından {bracketPositive}; bu yüzden {secondPositive} ve {firstZero} noktası {q0} kademe içindeki en düşük maliyeti verir. Değer kendi aralığına {range} düşmüyorsa o kademe için geçerli çözüm yoktur ve kademe karşılaştırmaya alınmaz. Artımlı indirimde fiyat kırılma noktaları en düşük maliyeti veremeyeceğinden indirim sınırları ayrıca aday yapılmaz.',
};
