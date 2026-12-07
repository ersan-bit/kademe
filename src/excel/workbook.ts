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
import { getLang, getLocale, t } from '../i18n';

/** Stok maliyeti hesaplama yöntemi seçenekleri (Girdiler sayfasındaki açılır liste) */
const basisAvg = () => t('workbook.basisAvg');
const basisEnb = () => t('workbook.basisEnb');

/** Excel formülünde metin sabiti: çift tırnaklar ikilenir. */
const xq = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** Geçerli sayfa adı: en çok 31 karakter, : \ / ? * [ ] içermez, kesme işaretiyle başlayıp bitmez. */
function safeSheetName(s: string, fallback: string): string {
  const v = s
    .replace(/[:\\/?*[\]]/g, ' ')
    .slice(0, 31)
    .replace(/^'+|'+$/g, '')
    .trim();
  return v || fallback;
}

/** Formülde sayfa başvurusu: 'Ad'! (adın içindeki kesme işareti ikilenir). */
const sheetRef = (name: string) => `'${name.replace(/'/g, "''")}'!`;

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
  const BASIS_AVG = basisAvg();
  const BASIS_ENB = basisEnb();
  const yes = t('workbook.yes');
  const no = t('workbook.no');
  const perYear = (x: string) => t('workbook.perYear', { x });
  const inName = safeSheetName(t('workbook.sheetInputs'), 'Girdiler');
  const INS = sheetRef(inName);
  const wsSum = wb.addWorksheet(safeSheetName(t('workbook.sheetSummary'), 'Özet'), { properties: { tabColor: { argb: C.ink } } });
  const wsIn = wb.addWorksheet(inName, { properties: { tabColor: { argb: C.inputBorder } } });
  const wsCand = wb.addWorksheet(safeSheetName(t('workbook.sheetCandidates'), 'Adaylar'));
  const wsCurve = wb.addWorksheet(safeSheetName(t('workbook.sheetCurve'), 'Maliyet eğrisi'));
  const wsNego = wb.addWorksheet(safeSheetName(t('workbook.sheetNego'), 'Pazarlık'));
  const wsScn = wb.addWorksheet(safeSheetName(t('workbook.sheetScenarios'), 'Senaryolar'));

  // -------------------------------------------------------------------------
  // Girdiler
  title(wsIn, t('workbook.inTitle'), t('workbook.inSubtitle'));
  wsIn.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 20 }];
  header(wsIn, 4, [t('workbook.colParameter'), t('workbook.colSymbol'), t('workbook.colValue'), t('workbook.colUnit'), t('workbook.colDescription')]);
  wsIn.mergeCells('E4:G4');

  type InRow = { label: string; sym: string; value: ExcelJS.CellValue; unit: string; note: string; name?: string; fmt?: string; isInput?: boolean };
  const perOrder = t('workbook.perOrder', { x: cur });
  const inRows: InRow[] = [
    { label: t('workbook.rowUnit'), sym: '', value: unit, unit: '', note: t('workbook.noteUnit') },
    { label: t('workbook.rowCurrency'), sym: '', value: cur, unit: '', note: t('workbook.noteCurrency') },
    {
      label: t('workbook.rowQtyType'),
      sym: '',
      value: p.integer ? t('workbook.qtyInteger') : t('workbook.qtyDecimal'),
      unit: '',
      note: p.integer ? t('workbook.noteQtyInteger') : t('workbook.noteQtyDecimal'),
    },
    { label: t('workbook.rowDemand'), sym: 'D', value: p.D, unit: perYear(unit), note: t('workbook.noteDemand'), name: 'Talep_D', fmt: '#,##0.####', isInput: true },
    { label: t('workbook.rowOrderCost'), sym: 'A₁', value: p.A1, unit: perOrder, note: t('workbook.noteOrderCost'), name: 'Siparis_A1', fmt: NUM_FMT, isInput: true },
    { label: t('workbook.rowExtraLot'), sym: 'A₂', value: p.A2, unit: perOrder, note: t('workbook.noteExtraLot'), name: 'Ilave_A2', fmt: NUM_FMT, isInput: true },
    {
      label: t('workbook.rowRate'),
      sym: 'i',
      value: p.i,
      unit: t('workbook.unitAnnual'),
      note: t('workbook.noteRate'),
      name: 'Oran_i',
      fmt: PCT_FMT,
      isInput: true,
    },
    {
      label: t('workbook.rowBasis'),
      sym: '',
      value: p.stockBasis === 'enb' ? BASIS_ENB : BASIS_AVG,
      unit: '',
      note: t('workbook.noteBasis', { avg: BASIS_AVG, enb: BASIS_ENB }),
      name: 'Stok_yontemi',
      isInput: true,
    },
    {
      label: t('workbook.rowStockRatio'),
      sym: 'Ī/Q, I_enb/Q',
      value: f(`IF(Stok_yontemi=${xq(BASIS_ENB)},1,0.5)`, stockFactor(p.stockBasis)),
      unit: '',
      note: t('workbook.noteStockRatio'),
      name: 'Stok_k',
      fmt: '0.0',
    },
    { label: t('workbook.rowTotalOrder'), sym: 'A', value: f('Siparis_A1+Ilave_A2', p.A), unit: perOrder, note: t('workbook.noteTotalOrder'), name: 'Toplam_A', fmt: NUM_FMT },
    {
      label: t('workbook.rowLead'),
      sym: 'L',
      value: p.leadDays,
      unit: t('workbook.unitDays'),
      note: t('workbook.noteLead'),
      name: 'Teslim_L',
      fmt: 'General',
      isInput: true,
    },
    { label: t('workbook.rowYearDays'), sym: 'G', value: p.yearDays, unit: t('workbook.unitDaysPerYear'), note: t('workbook.noteYearDays'), name: 'Yil_gunu', fmt: 'General', isInput: true },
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
  sectionTitle(wsIn, tierTitleRow, t('workbook.tiersSection'));
  const tierHead = tierTitleRow + 1;
  header(wsIn, tierHead, [
    t('workbook.colTierJ'),
    t('workbook.colLower'),
    t('workbook.colUpperInf'),
    t('workbook.colUnitPrice', { cur, unit }),
    `V(Nⱼ₋₁) (${cur})`,
    'V(Nⱼ₋₁) − cⱼ·Nⱼ₋₁',
    t('workbook.colCalcUpper'),
  ]);
  const t0 = tierHead + 1; // ilk kademe satırı
  const tRow = (j: number) => t0 + j - 1;
  p.tiers.forEach((tier) => {
    const r = tRow(tier.j);
    wsIn.getCell(r, 1).value = tier.j;
    wsIn.getCell(r, 2).value = tier.j === 1 ? 0 : f(`C${r - 1}`, tier.lower);
    const up = wsIn.getCell(r, 3);
    if (tier.upper === null) {
      up.value = null;
      up.note = t('workbook.noteLastUpper');
    } else {
      up.value = tier.upper;
      input(up);
    }
    const pr = wsIn.getCell(r, 4);
    pr.value = tier.price;
    input(pr);
    wsIn.getCell(r, 5).value = tier.j === 1 ? 0 : f(`E${r - 1}+D${r - 1}*(C${r - 1}-B${r - 1})`, tier.Vlower);
    wsIn.getCell(r, 6).value = f(`E${r}-D${r}*B${r}`, tier.F);
    wsIn.getCell(r, 7).value = f(`IF(C${r}="",1E+300,C${r})`, tier.upper ?? 1e300);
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
  wsIn.getCell(noteRow, 1).value = p.integer ? t('workbook.tiersNoteInteger') : t('workbook.tiersNoteDecimal');
  wsIn.mergeCells(noteRow, 1, noteRow, 7);
  wsIn.getCell(noteRow, 1).alignment = { wrapText: true, vertical: 'top' };
  wsIn.getRow(noteRow).height = 44;
  wsIn.getCell(noteRow, 1).font = { italic: true, color: { argb: C.muted } };
  wsIn.views = [{ state: 'frozen', ySplit: 4 }];

  const IN = (col: string, j: number) => `${INS}$${col}$${tRow(j)}`;

  // -------------------------------------------------------------------------
  // Adaylar
  title(wsCand, t('workbook.candTitle'), p.integer ? t('workbook.candSubtitleInteger') : t('workbook.candSubtitleDecimal'));
  wsCand.columns = [{ width: 12 }, { width: 22 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 22 }];
  sectionTitle(wsCand, 4, t('workbook.candTierSection'));
  const aHead = 5;
  const aCols = [
    t('workbook.colTierJ'),
    t('workbook.colLower'),
    t('workbook.colUpper'),
    'cⱼ',
    'V(Nⱼ₋₁) − cⱼNⱼ₋₁',
    t('workbook.colNumer'),
    t('workbook.colDenom'),
    t('workbook.colQ0'),
    t('workbook.colInRange'),
  ];
  if (p.integer) aCols.push(t('workbook.colFloor'), t('workbook.colCeil'));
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
    wsCand.getCell(r, 9).value = f(`IF(AND(H${r}>B${r},OR(${up}="",H${r}<=${up})),${xq(yes)},${xq(no)})`, ta.inRange ? yes : no);
    if (p.integer) {
      // Geçerli değilse boş kalır; ⌊Qⱼ⁰⌋ = 0 olursa sipariş miktarı en az 1 alınır.
      wsCand.getCell(r, 10).value = f(`IF(I${r}=${xq(yes)},MAX(1,ROUNDDOWN(H${r}+1E-9,0)),"")`, ta.floorQ === null ? '' : Math.max(1, ta.floorQ));
      wsCand.getCell(r, 11).value = f(`IF(I${r}=${xq(yes)},ROUNDUP(H${r}-1E-9,0),"")`, ta.ceilQ ?? '');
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
  sectionTitle(wsCand, cTitle, t('workbook.candCostSection'));
  const cHead = cTitle + 1;
  header(wsCand, cHead, [
    t('workbook.colTierJ'),
    t('workbook.colKind'),
    `Q (${unit})`,
    `V(Q) (${cur})`,
    'A₁D/Q',
    'A₂D/Q',
    'D·V(Q)/Q',
    t('workbook.colHolding'),
    t('workbook.colKQ', { cur }),
    t('workbook.colNote'),
  ]);
  let r = cHead + 1;
  const cFirst = r;
  for (const ta of result.tiers) {
    const j = ta.tier.j;
    const ar = aRow(j);
    // Aday miktar yalnız Qⱼ⁰ kendi aralığındaysa yazılır; değilse satır boş kalır ve elenir.
    const kinds: { label: string; formula: string; q: number | null }[] = p.integer
      ? [
          { label: t('workbook.kindFloor'), formula: `J${ar}`, q: ta.floorQ === null ? null : Math.max(1, ta.floorQ) },
          { label: t('workbook.kindCeil'), formula: `K${ar}`, q: ta.ceilQ },
        ]
      : [{ label: t('workbook.kindTheoretical'), formula: `IF(I${ar}=${xq(yes)},H${ar},"")`, q: ta.inRange ? ta.Q0 : null }];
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
    wsCand.getCell(rr, 10).value = f(`IF(C${rr}="",${xq(t('workbook.noteNotValid'))},IF(I${rr}=MIN(${Kr}),${xq(t('workbook.noteLowest'))},""))`);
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
  sectionTitle(wsCand, r, t('workbook.resultSection'));
  r++;
  const resRows: { label: string; formula: string; result: number | string; name: string; fmt: string }[] = [
    { label: t('workbook.resQ'), formula: `INDEX(${Qr},MATCH(MIN(${Kr}),${Kr},0))`, result: best.Q, name: 'Q_yildiz', fmt: qf },
    { label: t('workbook.resK'), formula: `MIN(${Kr})`, result: best.cost.total, name: 'K_yildiz', fmt: mf },
    { label: t('workbook.resV'), formula: `INDEX(${Vr},MATCH(MIN(${Kr}),${Kr},0))`, result: best.cost.V, name: 'V_yildiz', fmt: mf },
    {
      label: t('workbook.resTier'),
      formula: `COUNTIF(${INS}$G$${tRow(1)}:$G$${tRow(k)},"<"&Q_yildiz)+1`,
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
  sectionTitle(wsCand, r, t('workbook.refSection'));
  r++;
  const c1 = IN('D', 1);
  const refQ0 = Math.sqrt(((p.stockBasis === 'enb' ? 1 : 2) * p.D * p.A) / (p.i * p.tiers[0].price));
  const refRows: { label: string; formula: string; result: number; name?: string; fmt: string }[] = [
    { label: t('workbook.refQ0'), formula: `SQRT(IF(Stok_k=1,1,2)*Talep_D*Toplam_A/(Oran_i*${c1}))`, result: refQ0, name: 'Ref_Q0', fmt: NUM_FMT },
    { label: p.integer ? t('workbook.refFloor') : t('workbook.refAsIs'), formula: p.integer ? 'MAX(1,ROUNDDOWN(Ref_Q0+1E-9,0))' : 'Ref_Q0', result: 0, name: 'Ref_Qa', fmt: qf },
    { label: p.integer ? t('workbook.refCeil') : t('workbook.refAsIs'), formula: p.integer ? 'MAX(1,ROUNDUP(Ref_Q0-1E-9,0))' : 'Ref_Q0', result: 0, name: 'Ref_Qb', fmt: qf },
    { label: t('workbook.refKFloor'), formula: `Toplam_A*Talep_D/Ref_Qa+Talep_D*${c1}+Stok_k*Oran_i*${c1}*Ref_Qa`, result: 0, name: 'Ref_Ka', fmt: mf },
    { label: t('workbook.refKCeil'), formula: `Toplam_A*Talep_D/Ref_Qb+Talep_D*${c1}+Stok_k*Oran_i*${c1}*Ref_Qb`, result: 0, name: 'Ref_Kb', fmt: mf },
    { label: t('workbook.refBestQ'), formula: `IF(Ref_Kb<Ref_Ka,Ref_Qb,Ref_Qa)`, result: ref.Q, name: 'Ref_Q', fmt: qf },
    { label: t('workbook.refBestK'), formula: `MIN(Ref_Ka,Ref_Kb)`, result: ref.cost.total, name: 'Ref_K', fmt: mf },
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
  const prodTitle = [draft.productName || t('workbook.unnamedProduct'), draft.productCode].filter(Boolean).join(' / ');
  title(wsSum, t('workbook.sumTitle'), t('workbook.sumSubtitle'));
  wsSum.columns = [{ width: 44 }, { width: 22 }, { width: 22 }, { width: 18 }, { width: 16 }];
  const dateFmt = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeStyle: 'short' });
  const info: [string, string][] = [
    [t('workbook.infoProduct'), prodTitle],
    [t('workbook.infoUnitCurrency'), `${unit} / ${cur}`],
    [t('workbook.infoDate'), dateFmt.format(new Date())],
  ];
  if (settings.preparedBy.trim()) info.push([t('workbook.infoPreparedBy'), settings.preparedBy.trim()]);
  if (settings.organization.trim()) info.push([t('workbook.infoOrganization'), settings.organization.trim()]);
  info.forEach(([kk, vv], n) => {
    wsSum.getCell(4 + n, 1).value = kk;
    wsSum.getCell(4 + n, 1).font = { color: { argb: C.muted } };
    wsSum.getCell(4 + n, 2).value = vv;
    wsSum.getCell(4 + n, 2).font = { bold: true };
    wsSum.mergeCells(4 + n, 2, 4 + n, 5);
  });

  let s = 4 + info.length + 1;
  sectionTitle(wsSum, s, t('workbook.resultSection'));
  s++;
  header(wsSum, s, [t('workbook.colIndicator'), t('workbook.colLive'), t('workbook.colProgram'), t('workbook.colUnit'), t('workbook.colStatus')]);
  s++;
  const rp = reorderPoint(p, best.Q);
  const NO_L = t('workbook.noLeadTime');
  const noL = xq(NO_L);
  const curYear = perYear(cur);
  const rFormula = p.integer ? 'CEILING(MAX(0,Talep_D*Teslim_L/Yil_gunu-1E-9),1)' : 'Talep_D*Teslim_L/Yil_gunu';
  const sumRows: { label: string; formula: string; prog: number | string; fmt: string; unit: string; name?: string }[] = [
    { label: t('workbook.resQ'), formula: 'Q_yildiz', prog: best.Q, fmt: qf, unit },
    { label: t('workbook.resTier'), formula: 'Kademe_yildiz', prog: result.bestTier.j, fmt: '0', unit: t('workbook.unitTierRange') },
    { label: t('workbook.resK'), formula: 'K_yildiz', prog: best.cost.total, fmt: mf, unit: curYear },
    { label: t('workbook.resV'), formula: 'V_yildiz', prog: best.cost.V, fmt: mf, unit: cur },
    { label: t('workbook.sumAvgUnitCost'), formula: 'V_yildiz/Q_yildiz', prog: best.cost.avgUnitCost, fmt: '#,##0.0000', unit: `${cur}/${unit}` },
    { label: t('workbook.sumOrders'), formula: 'Talep_D/Q_yildiz', prog: best.cost.ordersPerYear, fmt: NUM_FMT, unit: t('workbook.unitOrdersPerYear') },
    { label: t('workbook.sumCycle'), formula: 'Yil_gunu*Q_yildiz/Talep_D', prog: (p.yearDays * best.Q) / p.D, fmt: '#,##0.0', unit: t('workbook.unitDays') },
    {
      label: p.integer ? t('workbook.sumReorderInteger') : t('workbook.sumReorderDecimal'),
      formula: `IF(Teslim_L="",${noL},${rFormula})`,
      prog: rp ? rp.R : NO_L,
      fmt: qf,
      unit,
      name: 'R_noktasi',
    },
    { label: t('workbook.sumInTransit'), formula: `IF(ISNUMBER(R_noktasi),INT(R_noktasi/Q_yildiz+1E-9),${noL})`, prog: rp ? rp.inTransit : NO_L, fmt: '0', unit: t('workbook.unitOrders'), name: 'R_yoldaki' },
    { label: t('workbook.sumOnHand'), formula: `IF(ISNUMBER(R_noktasi),R_noktasi-R_yoldaki*Q_yildiz,${noL})`, prog: rp ? rp.onHand : NO_L, fmt: qf, unit },
    { label: t('workbook.sumHQ'), formula: 'Oran_i*V_yildiz/Q_yildiz', prog: best.cost.hQ, fmt: '#,##0.0000', unit: perYear(`${cur}/${unit}`) },
    { label: t('workbook.sumStock'), formula: 'Stok_k*Q_yildiz', prog: best.cost.stock, fmt: p.decimals === 0 ? '#,##0.0' : qf, unit },
    { label: t('workbook.sumHolding'), formula: 'Stok_k*Oran_i*V_yildiz', prog: best.cost.holding, fmt: mf, unit: curYear },
    { label: t('workbook.sumRefQ'), formula: 'Ref_Q', prog: ref.Q, fmt: qf, unit },
    { label: t('workbook.sumRefK'), formula: 'Ref_K', prog: ref.cost.total, fmt: mf, unit: curYear },
    { label: t('workbook.sumSavings'), formula: 'Ref_K-K_yildiz', prog: comparison.savings, fmt: mf, unit: curYear },
    { label: t('workbook.savingsPct'), formula: '(Ref_K-K_yildiz)/Ref_K', prog: comparison.savingsPct, fmt: PCT_FMT, unit: '' },
  ];
  const same = t('workbook.statusSame');
  const changed = t('workbook.statusChanged');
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
      `IF(AND(ISNUMBER(B${s}),ISNUMBER(C${s})),IF(ABS(B${s}-C${s})<=1E-6*MAX(1,ABS(C${s})),${xq(same)},${xq(changed)}),IF(B${s}=C${s},${xq(same)},${xq(changed)}))`,
      same,
    );
    for (let c = 1; c <= 5; c++) bordered(wsSum.getCell(s, c));
    s++;
  }
  wsSum.addConditionalFormatting({
    ref: `E${s - sumRows.length}:E${s - 1}`,
    rules: [
      // "Değişti" önce denenir: bir dilde "aynı" metni "değişti" metninin içinde geçse de doğru renk seçilir.
      { type: 'containsText', operator: 'containsText', text: changed, priority: 1, style: { font: { color: { argb: C.warn }, bold: true } } },
      { type: 'containsText', operator: 'containsText', text: same, priority: 2, style: { font: { color: { argb: C.ok }, bold: true } } },
    ],
  });

  s++;
  sectionTitle(wsSum, s, t('workbook.allocSection'));
  s++;
  header(wsSum, s, [t('workbook.colTierRange'), t('workbook.colAllocQty', { unit }), t('workbook.colUnitPrice', { cur, unit }), t('workbook.colAmount', { cur })]);
  s++;
  const allocFirst = s;
  p.tiers.forEach((tier) => {
    const qty = Math.max(0, Math.min(best.Q, tier.upper ?? Infinity) - tier.lower);
    const lower = fmtPlain(tier.lower, p.decimals);
    wsSum.getCell(s, 1).value =
      tier.upper === null
        ? t('workbook.tierRangeOpen', { j: tier.j, lower })
        : t('workbook.tierRangeClosed', { j: tier.j, lower, upper: fmtPlain(tier.upper, p.decimals) });
    wsSum.getCell(s, 2).value = f(`MAX(0,MIN(Q_yildiz,${IN('G', tier.j)})-${IN('B', tier.j)})`, qty);
    wsSum.getCell(s, 3).value = f(IN('D', tier.j), tier.price);
    wsSum.getCell(s, 4).value = f(`B${s}*C${s}`, qty * tier.price);
    wsSum.getCell(s, 2).numFmt = qf;
    wsSum.getCell(s, 3).numFmt = PRICE_FMT;
    wsSum.getCell(s, 4).numFmt = mf;
    for (let c = 1; c <= 4; c++) bordered(wsSum.getCell(s, c));
    s++;
  });
  wsSum.getCell(s, 1).value = t('workbook.total');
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

  sectionTitle(wsSum, s, t('workbook.modelSection'));
  s++;
  const modelLines = [
    t('workbook.model1'),
    t('workbook.model2'),
    t('workbook.model3'),
    t('workbook.model4'),
    t('workbook.model5'),
    p.stockBasis === 'enb' ? t('workbook.modelBasisEnb') : t('workbook.modelBasisAvg'),
    t('workbook.model7'),
    t('workbook.model8'),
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
  title(wsCurve, t('workbook.curveTitle'), t('workbook.curveSubtitle'));
  wsCurve.columns = [{ width: 18 }, { width: 20 }, { width: 22 }, { width: 30 }];
  header(wsCurve, 4, [`Q (${unit})`, `V(Q) (${cur})`, t('workbook.colKQ', { cur }), t('workbook.colNote')]);
  const L = `${INS}$B$${t0}:$B$${tLast}`;
  const U = `${INS}$G$${t0}:$G$${tLast}`;
  const Cc = `${INS}$D$${t0}:$D$${tLast}`;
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
    if (breakQ.has(pt.Q)) notes.push(t('workbook.curveBreak', { j: sub(p.tiers.find((tier) => tier.upper === pt.Q)?.j ?? 0) }));
    if (pt.Q === best.Q) notes.push(t('workbook.curveBest'));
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
  title(wsScn, t('workbook.scnTitle'), t('workbook.scnSubtitle'));
  wsScn.columns = [{ width: 30 }, { width: 26 }, { width: 14 }, { width: 10 }, { width: 10 }, { width: 14 }, { width: 14 }, { width: 18 }, { width: 18 }, { width: 12 }, { width: 44 }, { width: 18 }, { width: 24 }];
  header(wsScn, 4, [
    t('workbook.colScenario'),
    t('workbook.colProduct'),
    t('workbook.colProductCode'),
    t('workbook.colUnit'),
    t('workbook.colCurrencyShort'),
    t('workbook.colDemandAnnual'),
    'Q*',
    t('workbook.colKAnnual'),
    t('workbook.colSavingsVsRef'),
    t('workbook.savingsPct'),
    t('workbook.colOffer'),
    t('workbook.colSavedAt'),
    t('workbook.colBasis'),
  ]);
  if (scenarios.length === 0) {
    wsScn.getCell(5, 1).value = t('workbook.scnEmpty');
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
      wsScn.getCell(row, 11).value = a.params.tiers.map((tier) => `${tier.upper === null ? '∞' : fmtPlain(tier.upper, a.params.decimals)}: ${tier.price}`).join(', ');
    } else {
      wsScn.getCell(row, 7).value = t('workbook.scnError');
    }
    wsScn.getCell(row, 6).numFmt = '#,##0.##';
    wsScn.getCell(row, 8).numFmt = mf;
    wsScn.getCell(row, 9).numFmt = mf;
    wsScn.getCell(row, 12).value = new Date(sc.savedAt);
    wsScn.getCell(row, 12).numFmt = getLang() === 'tr' ? 'dd.mm.yyyy hh:mm' : 'yyyy-mm-dd hh:mm';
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
  const curYear = t('workbook.perYear', { x: cur });
  title(ws, t('workbook.negoTitle'), t('workbook.negoSubtitle'));
  ws.columns = [{ width: 12 }, { width: 22 }, { width: 18 }, { width: 22 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 18 }, { width: 60 }];
  const range = (tier: (typeof p.tiers)[number]) =>
    tier.upper === null
      ? t('workbook.rangeOpen', { lower: fmtPlain(tier.lower, p.decimals) })
      : t('workbook.rangeClosed', { lower: fmtPlain(tier.lower, p.decimals), upper: fmtPlain(tier.upper, p.decimals) });
  const put = (row: number, values: ExcelJS.CellValue[], fmts: (string | undefined)[] = []) => {
    values.forEach((v, k) => {
      const c = ws.getCell(row, k + 1);
      c.value = v;
      if (fmts[k]) c.numFmt = fmts[k] as string;
      bordered(c);
    });
  };
  let r = 4;
  ws.getCell(r, 1).value = t('workbook.negoCurrentK');
  ws.getCell(r, 4).value = sm.K0;
  ws.getCell(r, 4).numFmt = mf;
  ws.getCell(r, 5).value = curYear;
  r++;
  ws.getCell(r, 1).value = t('workbook.negoTargetSaving');
  if (sm.saving !== null && sm.Kt !== null) {
    ws.getCell(r, 4).value = sm.saving;
    ws.getCell(r, 4).numFmt = mf;
    const target = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(sm.Kt);
    ws.getCell(r, 5).value = t('workbook.negoTargetUnit', { cur, target });
  } else ws.getCell(r, 4).value = sm.targetError ?? '—';
  r += 2;

  // Ya şöyle olursa?
  const baseKey = tiersKey(draft.tiers);
  const wiTiers = nego.whatIf && nego.whatIf.base === baseKey ? nego.whatIf.tiers : null;
  const wi = wiTiers && tiersKey(wiTiers) !== baseKey ? whatIfOf(draft, wiTiers) : null;
  if (wi?.analysis) {
    sectionTitle(ws, r, t('workbook.whatIfSection'));
    r++;
    header(ws, r, [
      t('workbook.colTier'),
      t('workbook.colCurRange', { unit }),
      t('workbook.colCurPrice', { cur, unit }),
      t('workbook.colNewRange', { unit }),
      t('workbook.colNewPrice', { cur, unit }),
    ]);
    r++;
    p.tiers.forEach((tier, k) => {
      const n = wi.analysis!.params.tiers[k];
      put(r, [tier.j, range(tier), tier.price, n ? range(n) : '—', n ? n.price : '—'], [undefined, undefined, PRICE_FMT, undefined, PRICE_FMT]);
      r++;
    });
    r++;
    const a = analysis.result.best.cost;
    const b = wi.analysis.result.best.cost;
    header(ws, r, [t('workbook.colIndicator'), '', t('workbook.colCurOffer'), t('workbook.colNewOffer'), t('workbook.colDiff')]);
    r++;
    const rows: [string, number, number, string][] = [
      [t('workbook.wiQ', { unit }), a.Q, b.Q, qf],
      [t('workbook.wiTier'), analysis.result.bestTier.j, wi.analysis.result.bestTier.j, '0'],
      [t('workbook.wiOrders'), a.ordersPerYear, b.ordersPerYear, NUM_FMT],
      [t('workbook.wiV', { cur }), a.V, b.V, mf],
      [t('workbook.wiAvg', { cur, unit }), a.avgUnitCost, b.avgUnitCost, '#,##0.0000'],
      [t('workbook.wiK', { cur }), a.total, b.total, mf],
    ];
    for (const [label, x, y, fm] of rows) {
      put(r, [label, '', x, y, y - x], [undefined, undefined, fm, fm, fm]);
      ws.mergeCells(r, 1, r, 2);
      r++;
    }
    r++;
  }

  if (sm.Kt !== null) {
    sectionTitle(ws, r, t('workbook.targetSection'));
    r++;
    header(ws, r, [
      t('workbook.colTier'),
      t('workbook.colRange', { unit }),
      t('workbook.colCurPrice', { cur, unit }),
      t('workbook.colMaxPrice'),
      t('workbook.colDiscount'),
      t('workbook.colNewQ'),
      t('workbook.colNewTier'),
      t('workbook.colNewK', { cur }),
      t('workbook.colNote'),
    ]);
    r++;
    for (const x of sm.prices) {
      const tier = p.tiers[x.j - 1];
      if (x.price !== null && x.solution) {
        put(r, [x.j, range(tier), x.current, x.price, (x.current - x.price) / x.current, x.solution.Q, x.solution.tierJ, x.solution.total, ''], [undefined, undefined, PRICE_FMT, PRICE_FMT, PCT_FMT, qf, '0', mf]);
      } else {
        put(
          r,
          [x.j, range(tier), x.current, t('workbook.unreachable'), '', '', '', '', t('workbook.notePriceUnreachable', { amount: fmtPlain(x.maxSaving, 2), cur })],
          [undefined, undefined, PRICE_FMT],
        );
      }
      r++;
    }
    r++;
  }

  sectionTitle(ws, r, t('workbook.switchSection'));
  r++;
  header(ws, r, [
    t('workbook.colTier'),
    t('workbook.colRange', { unit }),
    t('workbook.colCurPrice', { cur, unit }),
    t('workbook.colThreshold'),
    t('workbook.colStatus'),
    t('workbook.colNewQ'),
    t('workbook.colNewTier'),
    t('workbook.colNewK', { cur }),
    t('workbook.colMeaning'),
  ]);
  r++;
  for (const x of sm.switches) {
    const tier = p.tiers[x.j - 1];
    const status = x.kind === 'oneri' ? t('workbook.statusOneri') : x.kind === 'gecis' ? t('workbook.statusGecis') : t('workbook.statusNone');
    const meaning =
      x.kind === 'oneri'
        ? x.price === null
          ? t('workbook.meaningFirst')
          : x.holdsToCap
            ? t('workbook.meaningHolds')
            : t('workbook.meaningLeaves')
        : x.kind === 'gecis'
          ? t('workbook.meaningGecis')
          : t('workbook.meaningNone');
    put(
      r,
      [x.j, range(tier), x.current, x.price ?? '—', status, x.solution && x.kind === 'gecis' ? x.solution.Q : '', x.solution && x.kind === 'gecis' ? x.solution.tierJ : '', x.solution && x.kind === 'gecis' ? x.solution.total : '', meaning],
      [undefined, undefined, PRICE_FMT, PRICE_FMT, undefined, qf, '0', mf],
    );
    r++;
  }
  r++;

  if (sm.Kt !== null && sm.boundaries.length) {
    sectionTitle(ws, r, t('workbook.boundSection'));
    r++;
    header(ws, r, [
      t('workbook.colBoundary'),
      t('workbook.colCurrent', { unit }),
      t('workbook.colMaxUpper', { unit }),
      t('workbook.colChangePct'),
      '',
      t('workbook.colNewQ'),
      t('workbook.colNewTier'),
      t('workbook.colNewK', { cur }),
      t('workbook.colNote'),
    ]);
    r++;
    for (const b of sm.boundaries) {
      if (b.upper !== null && b.solution) {
        put(r, [`N${sub(b.j)}`, b.current, b.upper, (b.upper - b.current) / b.current, '', b.solution.Q, b.solution.tierJ, b.solution.total, ''], [undefined, qf, qf, PCT_FMT, undefined, qf, '0', mf]);
      } else {
        put(
          r,
          [
            `N${sub(b.j)}`,
            b.current,
            t('workbook.unreachable'),
            '',
            '',
            '',
            '',
            '',
            t('workbook.noteBoundUnreachable', { bound: fmtPlain(b.minUpper, p.decimals), amount: fmtPlain(b.maxSaving, 2), cur }),
          ],
          [undefined, qf],
        );
      }
      r++;
    }
  }
  ws.views = [{ state: 'frozen', ySplit: 3 }];
}

function fmtPlain(n: number, decimals: number): string {
  return new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 0, maximumFractionDigits: decimals }).format(n);
}

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
function sub(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUBS[Number(d)] ?? d)
    .join('');
}
