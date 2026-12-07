// commentary — Bahasa Indonesia
export default {
  compPurchase: 'biaya pembelian',
  compOrdering: 'biaya pemesanan (A₁ + A₂)',
  compHolding: 'biaya penyimpanan',
  diffD: 'kebutuhan tahunan (D)',
  diffA1: 'biaya pemesanan (A₁)',
  diffA2: 'biaya lot tambahan (A₂)',
  diffI: 'tingkat biaya penyimpanan tahunan (i)',
  diffOffer: 'penawaran harga (batas tingkat atau harga)',
  sideLabel: '{tag} (“{name}”)',
  reasonSameInputs: 'Semua input kedua skenario sama; hasilnya pun sama.',
  reasonOnlyOffer:
    'Kedua skenario hanya berbeda pada penawaran harga. Karena input permintaan dan biaya sama, seluruh selisih berasal dari struktur tingkat pada penawaran.',
  reasonInputDiffs: 'Skenario berbeda pada input berikut: {list}. Selisih di bawah ini merupakan pengaruh gabungan dari input tersebut.',
  headlineTieOffer: 'Kedua penawaran setara dari segi biaya tahunan',
  headlineTieScenario: 'Kedua skenario setara dari segi biaya tahunan',
  summaryTieTotal: 'Total biaya tahunan di kedua sisi adalah {total} {cur}. Pilihan sebaiknya didasarkan pada kondisi di luar biaya (gudang, kas, pemasok).',
  summaryTiePerUnit: 'Biaya tahunan per unit permintaan di kedua sisi adalah {value} {cur}/{unit}. Pilihan sebaiknya didasarkan pada kondisi di luar biaya.',
  headlineWinner: '{side} lebih direkomendasikan',
  summaryTotal:
    'Total biaya tahunan pada opsi {w} adalah {wTotal} {cur}, pada opsi {l} adalah {lTotal} {cur}. {w} lebih murah {gap} {cur} per tahun ({gapPct}).',
  summaryPerUnit:
    'Karena permintaannya berbeda, total biaya tidak dapat dibandingkan secara langsung; digunakan biaya tahunan per unit permintaan (K/D). Ukuran ini pada opsi {w} adalah {wValue} {cur}/{unit}, pada opsi {l} adalah {lValue} {cur}/{unit}; {w} lebih murah {gapPct}.',
  advantageMain: 'Sumber keunggulan terbesar adalah {component}: {side} membayar {amount} {cur} lebih sedikit per tahun pada komponen ini.',
  whyPurchase: 'Biaya rata-rata per unit pesanan {from} → {to} {cur}/{unit}.',
  whyOrdering: 'Jumlah pesanan per tahun {from} → {to}.',
  whyHoldingAvg: 'Nilai stok rata-rata V(Q*)/2 {from} → {to} {cur}.',
  whyHoldingMax: 'Nilai stok maksimum V(Q*) {from} → {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'Selain itu, {list} juga menguntungkan {w}.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: 'Sebaliknya, {list} lebih tinggi pada {w}; kenaikan ini mengurangi sebagian keunggulan, tetapi secara total {w} tetap lebih murah.',
  priceOnly:
    'Jika hanya melihat penawaran harga: pesanan {qty} {unit} yang sama bernilai {valueA} {cur} dengan penawaran A dan {valueB} {cur} dengan penawaran B; pada jumlah ini penawaran {cheaper} lebih murah {diff} {cur} per pesanan.',
  priceRange:
    'Rentang harga: pada penawaran A tingkat pertama {firstA}, tingkat terakhir {lastA} {cur}/{unit}; pada penawaran B tingkat pertama {firstB}, tingkat terakhir {lastB} {cur}/{unit}.',
  opsQtyMore:
    'Dengan {x}, setiap pesanan berjumlah {qx} {unit} ({y}: {qy} {unit}, {dq} {unit}). Karena tingkat stok tertinggi sama dengan kuantitas pesanan, diperlukan ruang gudang yang lebih besar.',
  opsQtyLess:
    'Dengan {x}, setiap pesanan berjumlah {qx} {unit} ({y}: {qy} {unit}, {dq} {unit}). Karena tingkat stok tertinggi sama dengan kuantitas pesanan, diperlukan ruang gudang yang lebih kecil.',
  opsQtySame: 'Di kedua sisi, setiap pesanan berjumlah {qty} {unit}; kebutuhan gudang tidak berubah.',
  opsFrequency: '{ordersX} pesanan per tahun, kira-kira setiap {daysX} hari ({y}: {ordersY} pesanan, setiap {daysY} hari).',
  opsPayment:
    'Jumlah yang dibayar per pesanan {from} → {to} {cur} ({diff} {cur}); nilai stok yang menjadi dasar biaya persediaan {stockFrom} → {stockTo} {cur}.',
  opsSavings: 'Penghematan dibanding pembelian tanpa diskon: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/tahun ({pct})',
  savingsNone: 'tidak ada',
  cautionStockAndCash:
    '{w} lebih murah, tetapi membutuhkan pesanan dan stok yang lebih besar serta kas yang lebih banyak per pesanan. Jika ada batas kapasitas gudang atau anggaran, pastikan terlebih dahulu bahwa hal itu dapat dipenuhi.',
  cautionStock:
    '{w} lebih murah, tetapi membutuhkan pesanan dan stok yang lebih besar. Jika ada batas kapasitas gudang atau anggaran, pastikan terlebih dahulu bahwa hal itu dapat dipenuhi.',
  cautionCash:
    '{w} lebih murah, tetapi membutuhkan kas yang lebih banyak per pesanan. Jika ada batas kapasitas gudang atau anggaran, pastikan terlebih dahulu bahwa hal itu dapat dipenuhi.',
  cautionAligned: '{w} lebih murah sekaligus membutuhkan stok yang lebih sedikit dan kas per pesanan yang lebih kecil; menguntungkan ke arah yang sama dari segi biaya dan operasional.',
  cautionNetSavings:
    'Biaya modal yang tertahan dalam stok (tingkat i) sudah termasuk dalam selisih biaya; penghematan yang ditampilkan adalah jumlah bersih setelah biaya tersebut dikurangkan.',
  cautionDemandDiffers: 'Kebutuhan tahunan berbeda: yang dibandingkan adalah biaya per unit permintaan, bukan total biaya.',
  cautionModelScope:
    'Model hanya membandingkan biaya. Faktor seperti waktu tunggu, kualitas, tenggat pembayaran, dan keandalan pemasok perlu dinilai secara terpisah.',
  recTieOffer: 'Kedua penawaran sama dari segi biaya.',
  recTieScenario: 'Kedua skenario sama dari segi biaya.',
  recTieLessStock: '{side} bisa lebih mudah secara operasional karena membutuhkan stok yang lebih sedikit.',
  recTieChoose: 'Buatlah pilihan berdasarkan kondisi di luar biaya.',
  recWinner: 'Bekerja samalah dengan {side} dan pesan {qty} {unit} pada setiap pesanan ({orders} pesanan per tahun).',
  recSaving: 'Pilihan ini menghemat {amount} {cur} per tahun dibanding opsi {l}.',
};
