// İki senaryonun karşılaştırması için yönetici yorumu (src/engine/commentary.ts)
export default {
  compPurchase: 'satın alma bedeli',
  compOrdering: 'sipariş maliyetleri (A₁ + A₂)',
  compHolding: 'stok bulundurma maliyeti',
  diffD: 'yıllık gereksinim (D)',
  diffA1: 'sipariş verme maliyeti (A₁)',
  diffA2: 'ilave parti maliyeti (A₂)',
  diffI: 'yıllık stok bulundurma maliyeti oranı (i)',
  diffOffer: 'fiyat teklifi (kademe sınırları veya fiyatlar)',
  sideLabel: '{tag} (“{name}”)',
  reasonSameInputs: 'İki senaryonun bütün girdileri aynı; sonuçlar da aynıdır.',
  reasonOnlyOffer:
    'İki senaryo yalnız fiyat teklifinde farklı. Talep ve maliyet girdileri aynı olduğundan aradaki bütün fark teklifin kademe yapısından kaynaklanıyor.',
  reasonInputDiffs: 'Senaryolar şu girdilerde farklı: {list}. Aşağıdaki fark bu girdilerin birlikte etkisidir.',
  headlineTieOffer: 'İki teklif yıllık maliyet açısından eşdeğer',
  headlineTieScenario: 'İki senaryo yıllık maliyet açısından eşdeğer',
  summaryTieTotal: 'Yıllık toplam maliyet iki tarafta da {total} {cur}. Seçim maliyet dışındaki koşullara (depo, nakit, tedarikçi) göre yapılmalı.',
  summaryTiePerUnit: 'Birim talep başına yıllık maliyet iki tarafta da {value} {cur}/{unit}. Seçim maliyet dışındaki koşullara göre yapılmalı.',
  headlineWinner: '{side} tercih edilmeli',
  summaryTotal:
    'Yıllık toplam maliyet {w} seçeneğinde {wTotal} {cur}, {l} seçeneğinde {lTotal} {cur}. {w}, yılda {gap} {cur} ({gapPct}) daha ucuz.',
  summaryPerUnit:
    'Talepler farklı olduğundan toplam maliyetler doğrudan karşılaştırılamaz; birim talep başına yıllık maliyet (K/D) kullanıldı. Bu ölçüt {w} seçeneğinde {wValue} {cur}/{unit}, {l} seçeneğinde {lValue} {cur}/{unit}; {w} {gapPct} daha ucuz.',
  advantageMain: 'Avantajın en büyük kaynağı {component}: {side} bu kalemde yılda {amount} {cur} daha az ödüyor.',
  whyPurchase: 'Siparişin ortalama birim maliyeti {from} → {to} {cur}/{unit}.',
  whyOrdering: 'Yıllık sipariş sayısı {from} → {to}.',
  whyHoldingAvg: 'Ortalama stok değeri V(Q*)/2 {from} → {to} {cur}.',
  whyHoldingMax: 'En büyük stok değeri V(Q*) {from} → {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'Ayrıca {list} da {w} lehine.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: 'Buna karşılık {list} {w} tarafında daha yüksek; bu artışlar avantajın bir kısmını götürse de toplamda {w} yine daha ucuz.',
  priceOnly:
    'Yalnız fiyat tekliflerine bakıldığında: aynı {qty} {unit} siparişi A teklifiyle {valueA} {cur}, B teklifiyle {valueB} {cur} tutar; bu miktarda {cheaper} teklifi sipariş başına {diff} {cur} daha ucuz.',
  priceRange:
    'Fiyat aralığı: A teklifinde ilk kademe {firstA}, son kademe {lastA} {cur}/{unit}; B teklifinde ilk kademe {firstB}, son kademe {lastB} {cur}/{unit}.',
  opsQtyMore:
    '{x} ile her siparişte {qx} {unit} alınır ({y}: {qy} {unit}, {dq} {unit}). En yüksek stok seviyesi sipariş miktarı kadar olduğundan depoda daha fazla yer gerekir.',
  opsQtyLess:
    '{x} ile her siparişte {qx} {unit} alınır ({y}: {qy} {unit}, {dq} {unit}). En yüksek stok seviyesi sipariş miktarı kadar olduğundan depoda daha az yer gerekir.',
  opsQtySame: 'İki tarafta da her siparişte {qty} {unit} alınır; depo ihtiyacı değişmez.',
  opsFrequency: 'Yılda {ordersX} sipariş, yaklaşık {daysX} günde bir ({y}: {ordersY} sipariş, {daysY} günde bir).',
  opsPayment:
    'Bir siparişte ödenen tutar {from} → {to} {cur} ({diff} {cur}); stok maliyetinin hesaplandığı stok değeri {stockFrom} → {stockTo} {cur}.',
  opsSavings: 'İndirimsiz alıma göre tasarruf: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/yıl ({pct})',
  savingsNone: 'yok',
  cautionStockAndCash:
    '{w} daha ucuz ama daha büyük sipariş ve stok ile sipariş başına daha fazla nakit gerektiriyor. Depo kapasitesi veya bütçe sınırı varsa önce bunun karşılanabildiğini doğrulayın.',
  cautionStock:
    '{w} daha ucuz ama daha büyük sipariş ve stok gerektiriyor. Depo kapasitesi veya bütçe sınırı varsa önce bunun karşılanabildiğini doğrulayın.',
  cautionCash:
    '{w} daha ucuz ama sipariş başına daha fazla nakit gerektiriyor. Depo kapasitesi veya bütçe sınırı varsa önce bunun karşılanabildiğini doğrulayın.',
  cautionAligned: '{w} hem daha ucuz hem de daha az stok ve sipariş başına daha az nakit gerektiriyor; maliyet ve operasyon açısından aynı yönde avantajlı.',
  cautionNetSavings:
    'Maliyet farkına stokta bağlanan sermayenin maliyeti (i oranı) zaten dahildir; gösterilen tasarruf bu maliyet düşüldükten sonraki net tutardır.',
  cautionDemandDiffers: 'Yıllık gereksinimler farklı: toplam maliyetler değil, birim talep başına maliyetler karşılaştırıldı.',
  cautionModelScope:
    'Model yalnız maliyetleri karşılaştırır. Tedarikçinin teslim süresi, kalitesi, ödeme vadesi ve güvenilirliği gibi etkenler ayrıca değerlendirilmelidir.',
  recTieOffer: 'İki teklif maliyet açısından aynı.',
  recTieScenario: 'İki senaryo maliyet açısından aynı.',
  recTieLessStock: '{side} daha az stok gerektirdiği için operasyonel olarak daha rahat olabilir.',
  recTieChoose: 'Seçimi maliyet dışındaki koşullara göre yapın.',
  recWinner: '{side} ile çalışın ve her siparişte {qty} {unit} sipariş verin (yılda {orders} sipariş).',
  recSaving: 'Bu seçim {l} seçeneğine göre yılda {amount} {cur} tasarruf sağlar.',
};
