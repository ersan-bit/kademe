// Canlı formüllü Excel çalışma kitabı. PDF raporundan farklı olarak hesaplar Excel
// formülleriyle yapılır: Girdiler sayfasındaki sarı hücreler değiştirilince Q*, K(Q*)
// ve bütün adaylar Excel'de yeniden hesaplanır. Program sonuçları karşılaştırma için
// sabit değer olarak yanına yazılır.
import ExcelJS from 'exceljs';
import { chartData, costAt, purchaseValue, stockFactor } from '../engine/engine';
import { getMoneyDigits } from '../engine/format';
import type { Params } from '../engine/types';
import { CURRENCY_LABEL } from '../engine/types';
import type { AnalysisDraft } from '../engine/validate';
import { draftUnitLabel } from '../engine/validate';
import { getSettings } from '../state/settings';
import { analysisOf, NEGO_DEFAULT, type Analysis, type NegoState, type Scenario } from '../state/store';
import { reorderPoint } from '../engine/reorder';
import { negoSummary, tiersKey, whatIfOf } from '../engine/negoReport';

/** Stok maliyeti hesaplama yöntemi seçenekleri (Girdiler sayfasındaki açılır liste) */
const BASIS_AVG = 'Ortalama stok (Ī)';
const BASIS_ENB = 'En büyük stok (I_enb)';

type Cell = ExcelJS.Cell;
type WS = ExcelJS.Worksheet;

const C = {
  ink: 'FF1D2430',
  white: 'FFFFFFFF',
  input: 'FFFFF4CC',
  inputBorder: 'FFC99412',
  sunk: 'FFF2F3F5',
  line: 'FFDCE0E5',
  best: 'FFFBF4E2',
  muted: 'FF6B7482',
  ok: 'FF2F6B3F',
  warn: 'FFB3261E',
};

const thin = (argb = C.line): Partial<ExcelJS.Border> => ({ style: 'thin', color: { argb } });
const box = (argb = C.line): Partial<ExcelJS.Borders> => ({ top: thin(argb), left: thin(argb), bottom: thin(argb), right: thin(argb) });

function qtyFmt(p: Params): string {
  return p.integer ? '#,##0' : '#,##0.00#';
}
function moneyFmt(): string {
  return getMoneyDigits() === 0 ? '#,##0' : '#,##0.00';
}
const PRICE_FMT = '#,##0.00##';
const NUM_FMT = '#,##0.00';
const PCT_FMT = '0.00%';

function title(ws: WS, text: string, sub?: string) {
  const t = ws.getCell('A1');
  t.value = text;
  t.font = { bold: true, size: 15, color: { argb: C.ink } };
  if (sub) {
    const s = ws.getCell('A2');
    s.value = sub;
    s.font = { italic: true, color: { argb: C.muted } };
  }
}

function header(ws: WS, row: number, labels: string[], col = 1) {
  labels.forEach((l, k) => {
    const c = ws.getCell(row, col + k);
    c.value = l;
    c.font = { bold: true, color: { argb: C.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ink } };
    c.alignment = { vertical: 'middle', wrapText: true };
    c.border = box(C.ink);
  });
  ws.getRow(row).height = 30;
}

function input(c: Cell) {
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.input } };
  c.border = box(C.inputBorder);
  c.font = { bold: true, color: { argb: C.ink } };
}

function bordered(c: Cell) {
  c.border = box();
}

function f(formula: string, result?: number | string): ExcelJS.CellFormulaValue {
  return result === undefined ? { formula, date1904: false } : ({ formula, result, date1904: false } as ExcelJS.CellFormulaValue);
}

const sectionTitle = (ws: WS, row: number, text: string) => {
  const c = ws.getCell(row, 1);
  c.value = text;
  c.font = { bold: true, size: 12, color: { argb: C.ink } };
};

/** Çalışma kitabını üretir ve .xlsx baytlarını döner. */
export async function buildWorkbook(analysis: Analysis, draft: AnalysisDraft, scenarios: Scenario[], nego: NegoState = NEGO_DEFAULT): Promise<Uint8Array> {
  const { params: p, result, comparison } = analysis;
  const settings = getSettings();
  const unit = p.unitLabel;
  const cur = CURRENCY_LABEL[p.currency];
  const k = p.tiers.length;
  const qf = qtyFmt(p);
  const mf = moneyFmt();

  const wb = new ExcelJS.Workbook();
  wb.creator = settings.preparedBy || 'KADEME';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  // Sayfalar okuma sırasıyla oluşturulur; formüller adlarla birbirine bağlanır.
  const wsSum = wb.addWorksheet('Özet', { properties: { tabColor: { argb: C.ink } } });
  const wsIn = wb.addWorksheet('Girdiler', { properties: { tabColor: { argb: C.inputBorder } } });
  const wsCand = wb.addWorksheet('Adaylar');
  const wsCurve = wb.addWorksheet('Maliyet eğrisi');
  const wsNego = wb.addWorksheet('Pazarlık');
  const wsScn = wb.addWorksheet('Senaryolar');

  // -------------------------------------------------------------------------
  // Girdiler
  title(wsIn, 'Girdiler', 'Sarı hücreler girdidir. Değiştirdiğinizde bütün sayfalar Excel formülleriyle yeniden hesaplanır.');
  wsIn.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 20 }];
  header(wsIn, 4, ['Parametre', 'Sembol', 'Değer', 'Birim', 'Açıklama']);
  wsIn.mergeCells('E4:G4');

  type InRow = { label: string; sym: string; value: ExcelJS.CellValue; unit: string; note: string; name?: string; fmt?: string; isInput?: boolean };
  const inRows: InRow[] = [
    { label: 'Ürün birimi', sym: '', value: unit, unit: '', note: 'Programda seçilen birim (yalnız bilgi).' },
    { label: 'Para birimi', sym: '', value: cur, unit: '', note: 'Programda seçilen para birimi (yalnız bilgi).' },
    {
      label: 'Miktar türü',
      sym: '',
      value: p.integer ? 'Tam sayı (sayılabilir birim)' : 'Ondalıklı (ölçülebilir birim)',
      unit: '',
      note: p.integer ? 'Qⱼ⁰ aşağı ve yukarı tam sayıya yuvarlanır (yalnız bilgi).' : 'Qⱼ⁰ olduğu gibi kullanılır (yalnız bilgi).',
    },
    { label: 'Yıllık gereksinim', sym: 'D', value: p.D, unit: `${unit}/yıl`, note: 'Bir yılda kullanılacak toplam miktar.', name: 'Talep_D', fmt: '#,##0.####', isInput: true },
    { label: 'Sipariş verme maliyeti', sym: 'A₁', value: p.A1, unit: `${cur}/sipariş`, note: 'Her sipariş için ödenen sabit tutar.', name: 'Siparis_A1', fmt: NUM_FMT, isInput: true },
    { label: 'İlave parti maliyeti', sym: 'A₂', value: p.A2, unit: `${cur}/sipariş`, note: 'Teslim alma, kalite kontrol gibi siparişe bağlı ek tutar.', name: 'Ilave_A2', fmt: NUM_FMT, isInput: true },
    {
      label: 'Yıllık stok bulundurma maliyeti oranı',
      sym: 'i',
      value: p.i,
      unit: 'yıllık',
      note: 'Sermaye, depolama, sigorta, eskime ve diğer stok bulundurma maliyetlerini kapsar. Yüzde olarak yazın (ör. %20); sıfırdan büyük olmalı.',
      name: 'Oran_i',
      fmt: PCT_FMT,
      isInput: true,
    },
    {
      label: 'Stok maliyeti hesaplama yöntemi',
      sym: '',
      value: p.stockBasis === 'enb' ? BASIS_ENB : BASIS_AVG,
      unit: '',
      note: `"${BASIS_AVG}" veya "${BASIS_ENB}" seçin.`,
      name: 'Stok_yontemi',
      isInput: true,
    },
    {
      label: 'Stok düzeyinin Q’ya oranı',
      sym: 'Ī/Q, I_enb/Q',
      value: f(`IF(Stok_yontemi="${BASIS_ENB}",1,0.5)`, stockFactor(p.stockBasis)),
      unit: '',
      note: 'Ī = Q/2 → 0,5; I_enb = Q → 1. Stok bulundurma maliyeti h(Q)·Ī = i·V(Q)/2 veya h(Q)·I_enb = i·V(Q).',
      name: 'Stok_k',
      fmt: '0.0',
    },
    { label: 'Toplam sipariş maliyeti', sym: 'A', value: f('Siparis_A1+Ilave_A2', p.A), unit: `${cur}/sipariş`, note: 'A = A₁ + A₂ (sıfırdan büyük olmalı).', name: 'Toplam_A', fmt: NUM_FMT },
    {
      label: 'Teslim süresi',
      sym: 'L',
      value: p.leadDays,
      unit: 'gün',
      note: 'Siparişten teslim almaya kadar geçen süre. Boş bırakılırsa yeniden sipariş noktası hesaplanmaz.',
      name: 'Teslim_L',
      fmt: 'General',
      isInput: true,
    },
    { label: 'Yıllık çalışma günü', sym: 'G', value: p.yearDays, unit: 'gün/yıl', note: 'Talebin oluştuğu gün sayısı; günlük talep d = D/G.', name: 'Yil_gunu', fmt: 'General', isInput: true },
  ];
  inRows.forEach((r, n) => {
    const row = 5 + n;
    wsIn.getCell(row, 1).value = r.label;
    wsIn.getCell(row, 2).value = r.sym;
    const v = wsIn.getCell(row, 3);
    v.value = r.value;
    if (r.fmt) v.numFmt = r.fmt;
    if (r.name) v.name = r.name;
    wsIn.getCell(row, 4).value = r.unit;
    wsIn.getCell(row, 5).value = r.note;
    wsIn.mergeCells(row, 5, row, 7);
    for (let c = 1; c <= 4; c++) bordered(wsIn.getCell(row, c));
    if (r.isInput) input(v);
    if (r.name === 'Stok_yontemi') v.dataValidation = { type: 'list', allowBlank: false, formulae: [`"${BASIS_AVG},${BASIS_ENB}"`] };
  });

  const tierTitleRow = 5 + inRows.length + 1;
  sectionTitle(wsIn, tierTitleRow, 'Fiyat kademeleri (artımlı indirim: her fiyat yalnız kendi aralığına düşen miktara uygulanır)');
  const tierHead = tierTitleRow + 1;
  header(wsIn, tierHead, ['Kademe j', 'Alt sınır Nⱼ₋₁', 'Üst sınır Nⱼ (son kademede boş = ∞)', `Birim fiyat cⱼ (${cur}/${unit})`, `V(Nⱼ₋₁) (${cur})`, 'V(Nⱼ₋₁) − cⱼ·Nⱼ₋₁', 'Hesap için üst sınır']);
  const t0 = tierHead + 1; // ilk kademe satırı
  const tRow = (j: number) => t0 + j - 1;
  p.tiers.forEach((t) => {
    const r = tRow(t.j);
    wsIn.getCell(r, 1).value = t.j;
    wsIn.getCell(r, 2).value = t.j === 1 ? 0 : f(`C${r - 1}`, t.lower);
    const up = wsIn.getCell(r, 3);
    if (t.upper === null) {
      up.value = null;
      up.note = 'Son kademenin üst sınırı yoktur (∞). Boş bırakın.';
    } else {
      up.value = t.upper;
      input(up);
    }
    const pr = wsIn.getCell(r, 4);
    pr.value = t.price;
    input(pr);
    wsIn.getCell(r, 5).value = t.j === 1 ? 0 : f(`E${r - 1}+D${r - 1}*(C${r - 1}-B${r - 1})`, t.Vlower);
    wsIn.getCell(r, 6).value = f(`E${r}-D${r}*B${r}`, t.F);
    wsIn.getCell(r, 7).value = f(`IF(C${r}="",1E+300,C${r})`, t.upper ?? 1e300);
    for (let c = 1; c <= 7; c++) {
      const cell = wsIn.getCell(r, c);
      if (!cell.fill || (cell.fill as ExcelJS.FillPattern).fgColor?.argb !== C.input) bordered(cell);
    }
    wsIn.getCell(r, 2).numFmt = qf;
    up.numFmt = qf;
    pr.numFmt = PRICE_FMT;
    wsIn.getCell(r, 5).numFmt = mf;
    wsIn.getCell(r, 6).numFmt = '#,##0.00##';
    // Son kademede 1E+300 "∞" olarak görünür (sütuna sığmayan ##### yerine).
    wsIn.getCell(r, 7).numFmt = `[>=1E+299]"∞";${qf}`;
  });
  const tLast = tRow(k);
  const noteRow = tLast + 2;
  wsIn.getCell(noteRow, 1).value =
    `Not: Kademe sayısı bu dosyada sabittir. Kademe eklemek veya çıkarmak için programda düzenleyip Excel raporunu yeniden alın. Sınırlar artmalı${p.integer ? ' ve tam sayı olmalı' : ''}; fiyatlar sonraki kademede yükselmemelidir.`;
  wsIn.mergeCells(noteRow, 1, noteRow, 7);
  wsIn.getCell(noteRow, 1).alignment = { wrapText: true, vertical: 'top' };
  wsIn.getRow(noteRow).height = 44;
  wsIn.getCell(noteRow, 1).font = { italic: true, color: { argb: C.muted } };
  wsIn.views = [{ state: 'frozen', ySplit: 4 }];

  const IN = (col: string, j: number) => `Girdiler!$${col}$${tRow(j)}`;

  // -------------------------------------------------------------------------
  // Adaylar
  title(
    wsCand,
    'Kademe analizi ve aday sipariş miktarları',
    `Her kademede Qⱼ⁰ hesaplanır: ortalama stokta (Ī) √{2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(i·cⱼ)}, en büyük stokta (I_enb) √{D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(i·cⱼ)}. Yalnız kendi aralığına düşen Qⱼ⁰ geçerli çözümdür${p.integer ? ' ve aşağı/yukarı tam sayıya yuvarlanır' : ''}; aralık dışındakiler elenir, indirim sınırları aday yapılmaz.`,
  );
  wsCand.columns = [{ width: 12 }, { width: 22 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 22 }];
  sectionTitle(wsCand, 4, 'Kademe analizi');
  const aHead = 5;
  const aCols = ['Kademe j', 'Alt sınır Nⱼ₋₁', 'Üst sınır Nⱼ', 'cⱼ', 'V(Nⱼ₋₁) − cⱼNⱼ₋₁', 'Pay: 2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁] (Ī) veya D[…] (I_enb)', 'Payda: i·cⱼ', 'Teorik miktar Qⱼ⁰', 'Kendi aralığında mı?'];
  if (p.integer) aCols.push('Aşağı tam sayı ⌊Qⱼ⁰⌋', 'Yukarı tam sayı ⌈Qⱼ⁰⌉');
  header(wsCand, aHead, aCols);
  const a0 = aHead + 1;
  const aRow = (j: number) => a0 + j - 1;
  result.tiers.forEach((ta) => {
    const j = ta.tier.j;
    const r = aRow(j);
    const up = IN('C', j);
    wsCand.getCell(r, 1).value = j;
    wsCand.getCell(r, 2).value = f(IN('B', j), ta.tier.lower);
    wsCand.getCell(r, 3).value = f(`IF(${up}="","∞",${up})`, ta.tier.upper ?? '∞');
    wsCand.getCell(r, 4).value = f(IN('D', j), ta.tier.price);
    wsCand.getCell(r, 5).value = f(IN('F', j), ta.tier.F);
    wsCand.getCell(r, 6).value = f(`IF(Stok_k=1,1,2)*Talep_D*(Toplam_A+E${r})`, ta.numer);
    wsCand.getCell(r, 7).value = f(`Oran_i*D${r}`, ta.denom);
    wsCand.getCell(r, 8).value = f(`SQRT(F${r}/G${r})`, ta.Q0);
    wsCand.getCell(r, 9).value = f(`IF(AND(H${r}>B${r},OR(${up}="",H${r}<=${up})),"Evet","Hayır")`, ta.inRange ? 'Evet' : 'Hayır');
    if (p.integer) {
      // Geçerli değilse boş kalır; ⌊Qⱼ⁰⌋ = 0 olursa sipariş miktarı en az 1 alınır.
      wsCand.getCell(r, 10).value = f(`IF(I${r}="Evet",MAX(1,ROUNDDOWN(H${r}+1E-9,0)),"")`, ta.floorQ === null ? '' : Math.max(1, ta.floorQ));
      wsCand.getCell(r, 11).value = f(`IF(I${r}="Evet",ROUNDUP(H${r}-1E-9,0),"")`, ta.ceilQ ?? '');
    }
    const lastCol = p.integer ? 11 : 9;
    for (let c = 1; c <= lastCol; c++) bordered(wsCand.getCell(r, c));
    [2, 3, 10, 11].forEach((c) => (wsCand.getCell(r, c).numFmt = qf));
    wsCand.getCell(r, 4).numFmt = PRICE_FMT;
    wsCand.getCell(r, 5).numFmt = '#,##0.00##';
    wsCand.getCell(r, 6).numFmt = NUM_FMT;
    wsCand.getCell(r, 7).numFmt = '#,##0.000000';
    wsCand.getCell(r, 8).numFmt = NUM_FMT;
  });

  const cTitle = aRow(k) + 2;
  sectionTitle(wsCand, cTitle, 'Aday sipariş miktarları ve yıllık toplam maliyet K(Q)');
  const cHead = cTitle + 1;
  header(wsCand, cHead, [
    'Kademe j',
    'Aday türü',
    `Q (${unit})`,
    `V(Q) (${cur})`,
    'A₁D/Q',
    'A₂D/Q',
    'D·V(Q)/Q',
    'Stok bulundurma: i·V(Q)/2 (Ī) veya i·V(Q) (I_enb)',
    `K(Q) (${cur}/yıl)`,
    'Not',
  ]);
  let r = cHead + 1;
  const cFirst = r;
  for (const ta of result.tiers) {
    const j = ta.tier.j;
    const ar = aRow(j);
    // Aday miktar yalnız Qⱼ⁰ kendi aralığındaysa yazılır; değilse satır boş kalır ve elenir.
    const kinds: { label: string; formula: string; q: number | null }[] = p.integer
      ? [
          { label: 'Aşağı tam sayı', formula: `J${ar}`, q: ta.floorQ === null ? null : Math.max(1, ta.floorQ) },
          { label: 'Yukarı tam sayı', formula: `K${ar}`, q: ta.ceilQ },
        ]
      : [{ label: 'Teorik miktar Qⱼ⁰', formula: `IF(I${ar}="Evet",H${ar},"")`, q: ta.inRange ? ta.Q0 : null }];
    for (const kd of kinds) {
      const cost = kd.q === null ? null : costAt(p, kd.q);
      const g = (expr: string) => `IF(C${r}="","",${expr})`;
      wsCand.getCell(r, 1).value = j;
      wsCand.getCell(r, 2).value = kd.label;
      wsCand.getCell(r, 3).value = f(kd.formula, kd.q ?? '');
      wsCand.getCell(r, 4).value = f(g(`${IN('E', j)}+${IN('D', j)}*(C${r}-${IN('B', j)})`), cost?.V ?? '');
      wsCand.getCell(r, 5).value = f(g(`Siparis_A1*Talep_D/C${r}`), cost?.ordering ?? '');
      wsCand.getCell(r, 6).value = f(g(`Ilave_A2*Talep_D/C${r}`), cost?.extraLot ?? '');
      wsCand.getCell(r, 7).value = f(g(`Talep_D*D${r}/C${r}`), cost?.purchase ?? '');
      wsCand.getCell(r, 8).value = f(g(`Stok_k*Oran_i*D${r}`), cost?.holding ?? '');
      wsCand.getCell(r, 9).value = f(g(`SUM(E${r}:H${r})`), cost?.total ?? '');
      for (let c = 1; c <= 10; c++) bordered(wsCand.getCell(r, c));
      wsCand.getCell(r, 3).numFmt = qf;
      for (let c = 4; c <= 9; c++) wsCand.getCell(r, c).numFmt = mf;
      r++;
    }
  }
  const cLast = r - 1;
  const Kr = `$I$${cFirst}:$I$${cLast}`;
  const Qr = `$C$${cFirst}:$C$${cLast}`;
  const Vr = `$D$${cFirst}:$D$${cLast}`;
  for (let rr = cFirst; rr <= cLast; rr++) {
    wsCand.getCell(rr, 10).value = f(`IF(C${rr}="","Uygun çözüm aralığında olmadığı için geçerli çözüm değil.",IF(I${rr}=MIN(${Kr}),"En düşük maliyet",""))`);
  }
  // En iyi satırı vurgulamak için koşullu biçim
  wsCand.addConditionalFormatting({
    ref: `A${cFirst}:J${cLast}`,
    rules: [
      {
        type: 'expression',
        priority: 1,
        formulae: [`AND($C${cFirst}<>"",$I${cFirst}=MIN(${Kr}))`],
        style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: C.best } }, font: { bold: true } },
      },
    ],
  });

  // Sonuç ve indirimsiz karşılaştırma
  const best = result.best;
  const ref = comparison.reference.best;
  r = cLast + 2;
  sectionTitle(wsCand, r, 'Sonuç');
  r++;
  const resRows: { label: string; formula: string; result: number | string; name: string; fmt: string }[] = [
    { label: 'Önerilen sipariş miktarı Q*', formula: `INDEX(${Qr},MATCH(MIN(${Kr}),${Kr},0))`, result: best.Q, name: 'Q_yildiz', fmt: qf },
    { label: 'Yıllık toplam maliyet K(Q*)', formula: `MIN(${Kr})`, result: best.cost.total, name: 'K_yildiz', fmt: mf },
    { label: 'Bir siparişin tutarı V(Q*)', formula: `INDEX(${Vr},MATCH(MIN(${Kr}),${Kr},0))`, result: best.cost.V, name: 'V_yildiz', fmt: mf },
    {
      label: 'Q*’ın düştüğü kademe aralığı (j)',
      formula: `COUNTIF(Girdiler!$G$${tRow(1)}:$G$${tRow(k)},"<"&Q_yildiz)+1`,
      result: result.bestTier.j,
      name: 'Kademe_yildiz',
      fmt: '0',
    },
  ];
  for (const rr of resRows) {
    wsCand.getCell(r, 1).value = rr.label;
    wsCand.mergeCells(r, 1, r, 2);
    const v = wsCand.getCell(r, 3);
    v.value = f(rr.formula, rr.result);
    v.name = rr.name;
    v.numFmt = rr.fmt;
    v.font = { bold: true };
    bordered(v);
    r++;
  }
  r++;
  sectionTitle(wsCand, r, `İndirimsiz alım (bütün miktarlara ilk kademe fiyatı c₁): karşılaştırma için`);
  r++;
  const c1 = IN('D', 1);
  const refQ0 = Math.sqrt(((p.stockBasis === 'enb' ? 1 : 2) * p.D * p.A) / (p.i * p.tiers[0].price));
  const refRows: { label: string; formula: string; result: number; name?: string; fmt: string }[] = [
    { label: 'Teorik miktar Q⁰', formula: `SQRT(IF(Stok_k=1,1,2)*Talep_D*Toplam_A/(Oran_i*${c1}))`, result: refQ0, name: 'Ref_Q0', fmt: NUM_FMT },
    { label: p.integer ? 'Aşağı tam sayı aday' : 'Aday (Q⁰ olduğu gibi)', formula: p.integer ? 'MAX(1,ROUNDDOWN(Ref_Q0+1E-9,0))' : 'Ref_Q0', result: 0, name: 'Ref_Qa', fmt: qf },
    { label: p.integer ? 'Yukarı tam sayı aday' : 'Aday (Q⁰ olduğu gibi)', formula: p.integer ? 'MAX(1,ROUNDUP(Ref_Q0-1E-9,0))' : 'Ref_Q0', result: 0, name: 'Ref_Qb', fmt: qf },
    { label: 'K(aşağı aday)', formula: `Toplam_A*Talep_D/Ref_Qa+Talep_D*${c1}+Stok_k*Oran_i*${c1}*Ref_Qa`, result: 0, name: 'Ref_Ka', fmt: mf },
    { label: 'K(yukarı aday)', formula: `Toplam_A*Talep_D/Ref_Qb+Talep_D*${c1}+Stok_k*Oran_i*${c1}*Ref_Qb`, result: 0, name: 'Ref_Kb', fmt: mf },
    { label: 'İndirimsiz en iyi miktar', formula: `IF(Ref_Kb<Ref_Ka,Ref_Qb,Ref_Qa)`, result: ref.Q, name: 'Ref_Q', fmt: qf },
    { label: 'İndirimsiz yıllık toplam maliyet', formula: `MIN(Ref_Ka,Ref_Kb)`, result: ref.cost.total, name: 'Ref_K', fmt: mf },
  ];
  // Yardımcı satırların sonuçlarını programla aynı yoldan doldur
  const refA = p.integer ? Math.max(1, Math.floor(refQ0 + 1e-9)) : refQ0;
  const refB = p.integer ? Math.max(1, Math.ceil(refQ0 - 1e-9)) : refQ0;
  const refCost = (q: number) => (p.A * p.D) / q + p.D * p.tiers[0].price + stockFactor(p.stockBasis) * p.i * p.tiers[0].price * q;
  refRows[1].result = refA;
  refRows[2].result = refB;
  refRows[3].result = refCost(refA);
  refRows[4].result = refCost(refB);
  for (const rr of refRows) {
    wsCand.getCell(r, 1).value = rr.label;
    wsCand.mergeCells(r, 1, r, 2);
    const v = wsCand.getCell(r, 3);
    v.value = f(rr.formula, rr.result);
    if (rr.name) v.name = rr.name;
    v.numFmt = rr.fmt;
    bordered(v);
    r++;
  }

  // -------------------------------------------------------------------------
  // Özet
  const prodTitle = [draft.productName || 'Adsız ürün', draft.productCode].filter(Boolean).join(' / ');
  title(wsSum, 'KADEME | Kademeli indirim analizi: Excel raporu', 'Bu çalışma kitabı canlı formüller içerir. Girdiler sayfasındaki sarı hücreleri değiştirip farklı durumları deneyebilirsiniz.');
  wsSum.columns = [{ width: 44 }, { width: 22 }, { width: 22 }, { width: 18 }, { width: 16 }];
  const dateFmt = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' });
  const info: [string, string][] = [
    ['Ürün', prodTitle],
    ['Birim / para birimi', `${unit} / ${cur}`],
    ['Rapor tarihi', dateFmt.format(new Date())],
  ];
  if (settings.preparedBy.trim()) info.push(['Hazırlayan', settings.preparedBy.trim()]);
  if (settings.organization.trim()) info.push(['Kurum / ders', settings.organization.trim()]);
  info.forEach(([kk, vv], n) => {
    wsSum.getCell(4 + n, 1).value = kk;
    wsSum.getCell(4 + n, 1).font = { color: { argb: C.muted } };
    wsSum.getCell(4 + n, 2).value = vv;
    wsSum.getCell(4 + n, 2).font = { bold: true };
    wsSum.mergeCells(4 + n, 2, 4 + n, 5);
  });

  let s = 4 + info.length + 1;
  sectionTitle(wsSum, s, 'Sonuç');
  s++;
  header(wsSum, s, ['Gösterge', 'Excel’in hesapladığı (canlı)', 'Programın hesapladığı (rapor anında)', 'Birim', 'Durum']);
  s++;
  const rp = reorderPoint(p, best.Q);
  const NO_L = 'Teslim süresi girilmedi';
  const rFormula = p.integer ? 'CEILING(MAX(0,Talep_D*Teslim_L/Yil_gunu-1E-9),1)' : 'Talep_D*Teslim_L/Yil_gunu';
  const sumRows: { label: string; formula: string; prog: number | string; fmt: string; unit: string; name?: string }[] = [
    { label: 'Önerilen sipariş miktarı Q*', formula: 'Q_yildiz', prog: best.Q, fmt: qf, unit },
    { label: 'Q*’ın düştüğü kademe aralığı (j)', formula: 'Kademe_yildiz', prog: result.bestTier.j, fmt: '0', unit: '. kademe aralığı' },
    { label: 'Yıllık toplam maliyet K(Q*)', formula: 'K_yildiz', prog: best.cost.total, fmt: mf, unit: `${cur}/yıl` },
    { label: 'Bir siparişin tutarı V(Q*)', formula: 'V_yildiz', prog: best.cost.V, fmt: mf, unit: cur },
    { label: 'Ortalama birim maliyet V(Q*)/Q*', formula: 'V_yildiz/Q_yildiz', prog: best.cost.avgUnitCost, fmt: '#,##0.0000', unit: `${cur}/${unit}` },
    { label: 'Yıllık sipariş sayısı D/Q*', formula: 'Talep_D/Q_yildiz', prog: best.cost.ordersPerYear, fmt: NUM_FMT, unit: 'sipariş/yıl' },
    { label: 'Siparişler arası süre T = G·Q*/D', formula: 'Yil_gunu*Q_yildiz/Talep_D', prog: (p.yearDays * best.Q) / p.D, fmt: '#,##0.0', unit: 'gün' },
    {
      label: `Yeniden sipariş noktası R = D·L/G (stok pozisyonu${p.integer ? '; yukarı yuvarlanır' : ''})`,
      formula: `IF(Teslim_L="","${NO_L}",${rFormula})`,
      prog: rp ? rp.R : NO_L,
      fmt: qf,
      unit,
      name: 'R_noktasi',
    },
    { label: 'Sipariş anında yoldaki sipariş sayısı m = ⌊R/Q*⌋', formula: `IF(ISNUMBER(R_noktasi),INT(R_noktasi/Q_yildiz+1E-9),"${NO_L}")`, prog: rp ? rp.inTransit : NO_L, fmt: '0', unit: 'sipariş', name: 'R_yoldaki' },
    { label: 'Sipariş anında eldeki stok R − m·Q*', formula: `IF(ISNUMBER(R_noktasi),R_noktasi-R_yoldaki*Q_yildiz,"${NO_L}")`, prog: rp ? rp.onHand : NO_L, fmt: qf, unit },
    { label: 'Yıllık birim stok bulundurma maliyeti h(Q*) = i·V(Q*)/Q*', formula: 'Oran_i*V_yildiz/Q_yildiz', prog: best.cost.hQ, fmt: '#,##0.0000', unit: `${cur}/${unit}/yıl` },
    { label: 'Stok düzeyi: Ī = Q*/2 veya I_enb = Q*', formula: 'Stok_k*Q_yildiz', prog: best.cost.stock, fmt: p.decimals === 0 ? '#,##0.0' : qf, unit },
    { label: 'Yıllık stok bulundurma maliyeti: i·V(Q*)/2 veya i·V(Q*)', formula: 'Stok_k*Oran_i*V_yildiz', prog: best.cost.holding, fmt: mf, unit: `${cur}/yıl` },
    { label: 'İndirimsiz alımda en iyi miktar', formula: 'Ref_Q', prog: ref.Q, fmt: qf, unit },
    { label: 'İndirimsiz alımda yıllık toplam maliyet', formula: 'Ref_K', prog: ref.cost.total, fmt: mf, unit: `${cur}/yıl` },
    { label: 'Kademeli teklifin yıllık tasarrufu', formula: 'Ref_K-K_yildiz', prog: comparison.savings, fmt: mf, unit: `${cur}/yıl` },
    { label: 'Tasarruf oranı', formula: '(Ref_K-K_yildiz)/Ref_K', prog: comparison.savingsPct, fmt: PCT_FMT, unit: '' },
  ];
  for (const rr of sumRows) {
    wsSum.getCell(s, 1).value = rr.label;
    const live = wsSum.getCell(s, 2);
    live.value = f(rr.formula, rr.prog);
    live.numFmt = rr.fmt;
    if (rr.name) live.name = rr.name;
    live.font = { bold: true };
    const prog = wsSum.getCell(s, 3);
    prog.value = rr.prog;
    prog.numFmt = rr.fmt;
    prog.font = { color: { argb: C.muted } };
    wsSum.getCell(s, 4).value = rr.unit;
    wsSum.getCell(s, 5).value = f(
      `IF(AND(ISNUMBER(B${s}),ISNUMBER(C${s})),IF(ABS(B${s}-C${s})<=1E-6*MAX(1,ABS(C${s})),"Aynı","Girdiler değişti"),IF(B${s}=C${s},"Aynı","Girdiler değişti"))`,
      'Aynı',
    );
    for (let c = 1; c <= 5; c++) bordered(wsSum.getCell(s, c));
    s++;
  }
  wsSum.addConditionalFormatting({
    ref: `E${s - sumRows.length}:E${s - 1}`,
    rules: [
      { type: 'containsText', operator: 'containsText', text: 'Aynı', priority: 1, style: { font: { color: { argb: C.ok }, bold: true } } },
      { type: 'containsText', operator: 'containsText', text: 'değişti', priority: 2, style: { font: { color: { argb: C.warn }, bold: true } } },
    ],
  });

  s++;
  sectionTitle(wsSum, s, 'Q* miktarının kademelere dağılımı (her parça kendi aralığının fiyatıyla ödenir)');
  s++;
  header(wsSum, s, ['Kademe aralığı', `Bu aralıktan alınan miktar (${unit})`, `Birim fiyat cⱼ (${cur}/${unit})`, `Tutar (${cur})`]);
  s++;
  const allocFirst = s;
  p.tiers.forEach((t) => {
    const qty = Math.max(0, Math.min(best.Q, t.upper ?? Infinity) - t.lower);
    wsSum.getCell(s, 1).value = t.upper === null ? `${t.j}. kademe (${fmtPlain(t.lower, p.decimals)} üzeri)` : `${t.j}. kademe (${fmtPlain(t.lower, p.decimals)} – ${fmtPlain(t.upper, p.decimals)})`;
    wsSum.getCell(s, 2).value = f(`MAX(0,MIN(Q_yildiz,${IN('G', t.j)})-${IN('B', t.j)})`, qty);
    wsSum.getCell(s, 3).value = f(IN('D', t.j), t.price);
    wsSum.getCell(s, 4).value = f(`B${s}*C${s}`, qty * t.price);
    wsSum.getCell(s, 2).numFmt = qf;
    wsSum.getCell(s, 3).numFmt = PRICE_FMT;
    wsSum.getCell(s, 4).numFmt = mf;
    for (let c = 1; c <= 4; c++) bordered(wsSum.getCell(s, c));
    s++;
  });
  wsSum.getCell(s, 1).value = 'Toplam';
  wsSum.getCell(s, 1).font = { bold: true };
  wsSum.getCell(s, 2).value = f(`SUM(B${allocFirst}:B${s - 1})`, best.Q);
  wsSum.getCell(s, 2).numFmt = qf;
  wsSum.getCell(s, 3).value = f(`IF(B${s}>0,D${s}/B${s},0)`, best.cost.avgUnitCost);
  wsSum.getCell(s, 3).numFmt = '#,##0.0000';
  wsSum.getCell(s, 4).value = f(`SUM(D${allocFirst}:D${s - 1})`, best.cost.V);
  wsSum.getCell(s, 4).numFmt = mf;
  for (let c = 1; c <= 4; c++) {
    bordered(wsSum.getCell(s, c));
    wsSum.getCell(s, c).font = { bold: true };
  }
  s += 2;

  sectionTitle(wsSum, s, 'Model');
  s++;
  const modelLines = [
    'Talep yıl boyunca sabit hızla oluşur, her sipariş tek seferde teslim alınır ve stoksuz kalmaya izin verilmez.',
    'V(Q) = V(Nⱼ₋₁) + cⱼ·(Q − Nⱼ₋₁): siparişin toplam tutarı; her fiyat yalnız kendi aralığına düşen miktara uygulanır.',
    'A = A₁ + A₂; c̄(Q) = V(Q)/Q; h(Q) = i·c̄(Q) = i·V(Q)/Q: yıllık birim stok bulundurma maliyeti girdi değildir, hesaplanır (i; sermaye, depolama, sigorta, eskime ve diğer stok bulundurma maliyetlerini kapsar).',
    'Ortalama stok üzerinden (Ī = Q/2): K(Q) = [A + V(Q)]·D/Q + i·V(Q)/2, Qⱼ⁰ = √{2D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(i·cⱼ)}.',
    'En büyük stok üzerinden (I_enb = Q): K(Q) = [A + V(Q)]·D/Q + i·V(Q), Qⱼ⁰ = √{D[A + V(Nⱼ₋₁) − cⱼNⱼ₋₁]/(i·cⱼ)}.',
    `Bu raporda stok maliyeti ${p.stockBasis === 'enb' ? 'en büyük stok (I_enb)' : 'ortalama stok (Ī)'} üzerinden hesaplanmıştır; Girdiler sayfasından değiştirilebilir.`,
    'Yeniden sipariş noktası: d = D/G, T = G·Q*/D, R = D·L/G (stok pozisyonu = eldeki + yoldaki). L > T ise sipariş anında m = ⌊R/Q*⌋ sipariş yoldadır ve eldeki stok R − m·Q* olur.',
    'Sayfalar: Girdiler (sarı hücreler değiştirilebilir), Adaylar (kademe analizi ve K(Q) karşılaştırması), Maliyet eğrisi (grafik çizmek için Q–K(Q)–V(Q) tablosu), Pazarlık (rapor anındaki pazarlık hesapları), Senaryolar (kayıtlı senaryoların özeti).',
  ];
  for (const line of modelLines) {
    wsSum.getCell(s, 1).value = line;
    wsSum.mergeCells(s, 1, s, 5);
    wsSum.getCell(s, 1).alignment = { wrapText: true, vertical: 'top' };
    wsSum.getRow(s).height = 30;
    s++;
  }

  // -------------------------------------------------------------------------
  // Maliyet eğrisi
  title(wsCurve, 'Maliyet eğrisi verisi', 'Q değerleri sabittir; V(Q) ve K(Q) Girdiler sayfasından canlı hesaplanır. Grafik için tabloyu seçip Ekle > Dağılım (çizgili) grafiğini kullanın.');
  wsCurve.columns = [{ width: 18 }, { width: 20 }, { width: 22 }, { width: 30 }];
  header(wsCurve, 4, [`Q (${unit})`, `V(Q) (${cur})`, `K(Q) (${cur}/yıl)`, 'Not']);
  const L = `Girdiler!$B$${t0}:$B$${tLast}`;
  const U = `Girdiler!$G$${t0}:$G$${tLast}`;
  const Cc = `Girdiler!$D$${t0}:$D$${tLast}`;
  const data = chartData(result);
  const breakQ = new Set(data.breakpoints.map((b) => b.Q));
  let cr = 5;
  for (const pt of data.points) {
    if (!(pt.Q > 0)) continue;
    const V = purchaseValue(p, pt.Q);
    const K = costAt(p, pt.Q).total;
    wsCurve.getCell(cr, 1).value = pt.Q;
    wsCurve.getCell(cr, 2).value = f(`SUMPRODUCT(${Cc},(A${cr}>${L})*((A${cr}<=${U})*(A${cr}-${L})+(A${cr}>${U})*(${U}-${L})))`, V);
    wsCurve.getCell(cr, 3).value = f(`Toplam_A*Talep_D/A${cr}+Talep_D*B${cr}/A${cr}+Stok_k*Oran_i*B${cr}`, K);
    const notes: string[] = [];
    if (breakQ.has(pt.Q)) notes.push(`Fiyat kırılma noktası N${sub(p.tiers.find((t) => t.upper === pt.Q)?.j ?? 0)}`);
    if (pt.Q === best.Q) notes.push('Q* (önerilen, rapor anında)');
    wsCurve.getCell(cr, 4).value = notes.join('; ');
    wsCurve.getCell(cr, 1).numFmt = qf;
    wsCurve.getCell(cr, 2).numFmt = mf;
    wsCurve.getCell(cr, 3).numFmt = mf;
    cr++;
  }
  wsCurve.views = [{ state: 'frozen', ySplit: 4 }];

  // -------------------------------------------------------------------------
  // Pazarlık (sabit değerler)
  buildNegoSheet(wsNego, analysis, draft, nego, qf, mf);

  // -------------------------------------------------------------------------
  // Senaryolar (sabit değerler)
  title(wsScn, 'Kayıtlı senaryolar', 'Rapor anındaki değerlerdir; bu sayfada formül yoktur.');
  wsScn.columns = [{ width: 30 }, { width: 26 }, { width: 14 }, { width: 10 }, { width: 10 }, { width: 14 }, { width: 14 }, { width: 18 }, { width: 18 }, { width: 12 }, { width: 44 }, { width: 18 }, { width: 24 }];
  header(wsScn, 4, ['Senaryo', 'Ürün', 'Ürün kodu', 'Birim', 'Para', 'D (yıllık)', 'Q*', 'K(Q*) (yıllık)', 'İndirimsiz alıma göre tasarruf', 'Tasarruf oranı', 'Fiyat teklifi (Nⱼ: cⱼ)', 'Kayıt tarihi', 'Stok maliyeti yöntemi']);
  if (scenarios.length === 0) {
    wsScn.getCell(5, 1).value = 'Kayıtlı senaryo yok.';
  }
  scenarios.forEach((sc, n) => {
    const row = 5 + n;
    const a = analysisOf(sc.draft);
    wsScn.getCell(row, 1).value = sc.name;
    wsScn.getCell(row, 2).value = sc.draft.productName || '—';
    wsScn.getCell(row, 3).value = sc.draft.productCode || '—';
    wsScn.getCell(row, 4).value = draftUnitLabel(sc.draft);
    wsScn.getCell(row, 5).value = CURRENCY_LABEL[sc.draft.currency];
    if (a) {
      wsScn.getCell(row, 6).value = a.params.D;
      wsScn.getCell(row, 7).value = a.result.best.Q;
      wsScn.getCell(row, 7).numFmt = qtyFmt(a.params);
      wsScn.getCell(row, 8).value = a.result.best.cost.total;
      wsScn.getCell(row, 9).value = a.comparison.savings;
      wsScn.getCell(row, 10).value = a.comparison.savingsPct;
      wsScn.getCell(row, 10).numFmt = PCT_FMT;
      wsScn.getCell(row, 11).value = a.params.tiers.map((t) => `${t.upper === null ? '∞' : fmtPlain(t.upper, a.params.decimals)}: ${t.price}`).join(', ');
    } else {
      wsScn.getCell(row, 7).value = 'Hesaplanamadı (girdilerde hata var)';
    }
    wsScn.getCell(row, 6).numFmt = '#,##0.##';
    wsScn.getCell(row, 8).numFmt = mf;
    wsScn.getCell(row, 9).numFmt = mf;
    wsScn.getCell(row, 12).value = new Date(sc.savedAt);
    wsScn.getCell(row, 12).numFmt = 'dd.mm.yyyy hh:mm';
    wsScn.getCell(row, 13).value = sc.draft.stockBasis === 'enb' ? BASIS_ENB : BASIS_AVG;
    for (let c = 1; c <= 13; c++) bordered(wsScn.getCell(row, c));
  });
  wsScn.views = [{ state: 'frozen', ySplit: 4 }];

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}

/** Pazarlık sayfası: programın Pazarlık asistanı ekranındaki hesaplar (rapor anındaki değerler) */
function buildNegoSheet(ws: WS, analysis: Analysis, draft: AnalysisDraft, nego: NegoState, qf: string, mf: string) {
  const { params: p } = analysis;
  const cur = CURRENCY_LABEL[p.currency];
  const unit = p.unitLabel;
  const sm = negoSummary(p, nego.targetMode, nego.target);
  title(ws, 'Pazarlık analizi', 'Rapor anındaki değerlerdir; bu sayfada formül yoktur. Her satırda yalnız bir kademenin fiyatı veya sınırı değiştirilir, diğer bütün girdiler aynı kalır.');
  ws.columns = [{ width: 12 }, { width: 22 }, { width: 18 }, { width: 22 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 18 }, { width: 60 }];
  const range = (t: (typeof p.tiers)[number]) => (t.upper === null ? `${fmtPlain(t.lower, p.decimals)} üzeri` : `${fmtPlain(t.lower, p.decimals)} – ${fmtPlain(t.upper, p.decimals)}`);
  const put = (row: number, values: ExcelJS.CellValue[], fmts: (string | undefined)[] = []) => {
    values.forEach((v, k) => {
      const c = ws.getCell(row, k + 1);
      c.value = v;
      if (fmts[k]) c.numFmt = fmts[k] as string;
      bordered(c);
    });
  };
  let r = 4;
  ws.getCell(r, 1).value = 'Mevcut yıllık toplam maliyet K(Q*)';
  ws.getCell(r, 4).value = sm.K0;
  ws.getCell(r, 4).numFmt = mf;
  ws.getCell(r, 5).value = `${cur}/yıl`;
  r++;
  ws.getCell(r, 1).value = 'Hedef yıllık tasarruf';
  if (sm.saving !== null && sm.Kt !== null) {
    ws.getCell(r, 4).value = sm.saving;
    ws.getCell(r, 4).numFmt = mf;
    ws.getCell(r, 5).value = `${cur}/yıl (hedef K ≤ ${new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(sm.Kt)} ${cur}/yıl)`;
  } else ws.getCell(r, 4).value = sm.targetError ?? '—';
  r += 2;

  // Ya şöyle olursa?
  const baseKey = tiersKey(draft.tiers);
  const wiTiers = nego.whatIf && nego.whatIf.base === baseKey ? nego.whatIf.tiers : null;
  const wi = wiTiers && tiersKey(wiTiers) !== baseKey ? whatIfOf(draft, wiTiers) : null;
  if (wi?.analysis) {
    sectionTitle(ws, r, 'Görüşülen teklif (ya şöyle olursa?)');
    r++;
    header(ws, r, ['Kademe', `Mevcut aralık (${unit})`, `Mevcut fiyat (${cur}/${unit})`, `Yeni aralık (${unit})`, `Yeni fiyat (${cur}/${unit})`]);
    r++;
    p.tiers.forEach((t, k) => {
      const n = wi.analysis!.params.tiers[k];
      put(r, [t.j, range(t), t.price, n ? range(n) : '—', n ? n.price : '—'], [undefined, undefined, PRICE_FMT, undefined, PRICE_FMT]);
      r++;
    });
    r++;
    const a = analysis.result.best.cost;
    const b = wi.analysis.result.best.cost;
    header(ws, r, ['Gösterge', '', 'Mevcut teklif', 'Yeni teklif', 'Fark']);
    r++;
    const rows: [string, number, number, string][] = [
      [`Önerilen sipariş miktarı Q* (${unit})`, a.Q, b.Q, qf],
      ['Q*’ın düştüğü kademe', analysis.result.bestTier.j, wi.analysis.result.bestTier.j, '0'],
      ['Yıllık sipariş sayısı', a.ordersPerYear, b.ordersPerYear, NUM_FMT],
      [`Bir siparişin tutarı (${cur})`, a.V, b.V, mf],
      [`Ortalama birim maliyet (${cur}/${unit})`, a.avgUnitCost, b.avgUnitCost, '#,##0.0000'],
      [`Yıllık toplam maliyet K(Q*) (${cur}/yıl)`, a.total, b.total, mf],
    ];
    for (const [label, x, y, fm] of rows) {
      put(r, [label, '', x, y, y - x], [undefined, undefined, fm, fm, fm]);
      ws.mergeCells(r, 1, r, 2);
      r++;
    }
    r++;
  }

  if (sm.Kt !== null) {
    sectionTitle(ws, r, 'Hedef tasarruf için gereken fiyat');
    r++;
    header(ws, r, ['Kademe', `Aralık (${unit})`, `Mevcut fiyat (${cur}/${unit})`, 'Gereken en yüksek fiyat', 'Gereken indirim oranı', 'Yeni Q*', 'Yeni kademe', `Yeni K(Q*) (${cur}/yıl)`, 'Not']);
    r++;
    for (const x of sm.prices) {
      const t = p.tiers[x.j - 1];
      if (x.price !== null && x.solution) {
        put(r, [x.j, range(t), x.current, x.price, (x.current - x.price) / x.current, x.solution.Q, x.solution.tierJ, x.solution.total, ''], [undefined, undefined, PRICE_FMT, PRICE_FMT, PCT_FMT, qf, '0', mf]);
      } else {
        put(r, [x.j, range(t), x.current, 'Ulaşılamaz', '', '', '', '', `Fiyat alt sınırına inse bile yılda en fazla ${fmtPlain(x.maxSaving, 2)} ${cur} kazanılır.`], [undefined, undefined, PRICE_FMT]);
      }
      r++;
    }
    r++;
  }

  sectionTitle(ws, r, 'Kademeyi seçilir kılan fiyat');
  r++;
  header(ws, r, ['Kademe', `Aralık (${unit})`, `Mevcut fiyat (${cur}/${unit})`, 'Eşik fiyat', 'Durum', 'Yeni Q*', 'Yeni kademe', `Yeni K(Q*) (${cur}/yıl)`, 'Anlamı']);
  r++;
  for (const x of sm.switches) {
    const t = p.tiers[x.j - 1];
    const status = x.kind === 'oneri' ? 'Öneri bu kademede' : x.kind === 'gecis' ? 'Geçiş mümkün' : 'Geçiş yok';
    const meaning =
      x.kind === 'oneri'
        ? x.price === null
          ? 'İlk kademenin fiyatı için üst sınır yoktur.'
          : x.holdsToCap
            ? 'Fiyat önceki kademenin fiyatına kadar çıksa da öneri bu kademede kalır.'
            : 'Fiyat eşiği aşarsa öneri başka kademeye geçer.'
        : x.kind === 'gecis'
          ? 'Fiyat eşik değere veya altına inerse öneri bu kademeye geçer.'
          : 'Fiyat sıralaması korunarak öneri bu kademeye geçmez.';
    put(
      r,
      [x.j, range(t), x.current, x.price ?? '—', status, x.solution && x.kind === 'gecis' ? x.solution.Q : '', x.solution && x.kind === 'gecis' ? x.solution.tierJ : '', x.solution && x.kind === 'gecis' ? x.solution.total : '', meaning],
      [undefined, undefined, PRICE_FMT, PRICE_FMT, undefined, qf, '0', mf],
    );
    r++;
  }
  r++;

  if (sm.Kt !== null && sm.boundaries.length) {
    sectionTitle(ws, r, 'Kademe sınırı değişirse');
    r++;
    header(ws, r, ['Sınır', `Mevcut (${unit})`, `Gereken en yüksek sınır (${unit})`, 'Değişim oranı', '', 'Yeni Q*', 'Yeni kademe', `Yeni K(Q*) (${cur}/yıl)`, 'Not']);
    r++;
    for (const b of sm.boundaries) {
      if (b.upper !== null && b.solution) {
        put(r, [`N${sub(b.j)}`, b.current, b.upper, (b.upper - b.current) / b.current, '', b.solution.Q, b.solution.tierJ, b.solution.total, ''], [undefined, qf, qf, PCT_FMT, undefined, qf, '0', mf]);
      } else {
        put(r, [`N${sub(b.j)}`, b.current, 'Ulaşılamaz', '', '', '', '', '', `Sınır ${fmtPlain(b.minUpper, p.decimals)} düzeyine inse bile yılda en fazla ${fmtPlain(b.maxSaving, 2)} ${cur} kazanılır.`], [undefined, qf]);
      }
      r++;
    }
  }
  ws.views = [{ state: 'frozen', ySplit: 3 }];
}

function fmtPlain(n: number, decimals: number): string {
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: decimals }).format(n);
}

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
function sub(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUBS[Number(d)] ?? d)
    .join('');
}
