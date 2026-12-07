// Maliyet grafikleri: eksen adları, ipuçları, açıklamalar (src/components/Charts.tsx)
export default {
  millions: '{n} Mn',
  perYear: '{cur}/yıl',
  perLot: '{cur}/parti',
  kTitle: 'Yıllık toplam maliyet',
  kCaptionEnb: 'Pozitif sipariş miktarları için, {cur}/yıl; stok bulundurma maliyeti en büyük stok (I_enb = Q) üzerinden',
  kCaptionAvg: 'Pozitif sipariş miktarları için, {cur}/yıl; stok bulundurma maliyeti ortalama stok (Ī = Q/2) üzerinden',
  kAxis: 'K(Q), {cur}/yıl',
  vTitle: 'Siparişin toplam tutarı',
  vCaption: '{cur}/sipariş; her kırılma noktasında eğim bir sonraki kademenin fiyatına iner',
};
