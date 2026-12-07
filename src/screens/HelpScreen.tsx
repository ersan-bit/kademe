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
import { rich, t } from '../i18n';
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

interface GlossaryRow {
  term: string;
  sym?: string;
  meaning: string;
  unit: string;
  example: string;
}

/** Sözlük satırları; metinler çizim anında etkin dilde okunur. */
function glossary(): GlossaryRow[] {
  return [
    { term: t('help.glDemandTerm'), sym: 'D', meaning: t('help.glDemandMeaning'), unit: t('help.glUnitUnitsPerYear'), example: t('help.glDemandExample') },
    { term: t('help.glOrderCostTerm'), sym: 'A_1', meaning: t('help.glOrderCostMeaning'), unit: t('help.glUnitMoneyPerOrder'), example: t('help.glOrderCostExample') },
    { term: t('help.glExtraCostTerm'), sym: 'A_2', meaning: t('help.glExtraCostMeaning'), unit: t('help.glUnitMoneyPerOrder'), example: t('help.glExtraCostExample') },
    { term: t('help.glTotalOrderCostTerm'), sym: 'A', meaning: t('help.glTotalOrderCostMeaning'), unit: t('help.glUnitMoneyPerOrder'), example: t('help.glTotalOrderCostExample') },
    { term: t('help.glHoldingRateTerm'), sym: 'i', meaning: t('help.glHoldingRateMeaning'), unit: t('help.glUnitRate'), example: t('help.glHoldingRateExample') },
    { term: t('help.glOrderQtyTerm'), sym: 'Q', meaning: t('help.glOrderQtyMeaning'), unit: t('help.glUnitUnitsPerOrder'), example: t('help.glOrderQtyExample') },
    { term: t('help.glPriceTierTerm'), sym: 'j', meaning: t('help.glPriceTierMeaning'), unit: t('help.glUnitNone'), example: t('help.glPriceTierExample') },
    { term: t('help.glTierBoundTerm'), sym: 'N_j', meaning: t('help.glTierBoundMeaning'), unit: t('help.glUnitUnits'), example: t('help.glTierBoundExample') },
    { term: t('help.glTierPriceTerm'), sym: 'c_j', meaning: t('help.glTierPriceMeaning'), unit: t('help.glUnitMoneyPerUnit'), example: t('help.glTierPriceExample') },
    { term: t('help.glOrderValueTerm'), sym: 'V(Q)', meaning: t('help.glOrderValueMeaning'), unit: t('help.glUnitMoneyPerOrder'), example: t('help.glOrderValueExample') },
    { term: t('help.glPrevValueTerm'), sym: 'V(N_{j-1})', meaning: t('help.glPrevValueMeaning'), unit: t('help.glUnitMoney'), example: t('help.glPrevValueExample') },
    { term: t('help.glTierConstTerm'), sym: 'V(N_{j-1}) - c_j N_{j-1}', meaning: t('help.glTierConstMeaning'), unit: t('help.glUnitMoney'), example: t('help.glTierConstExample') },
    { term: t('help.glAvgUnitCostTerm'), sym: '\\bar{c}(Q)', meaning: t('help.glAvgUnitCostMeaning'), unit: t('help.glUnitMoneyPerUnit'), example: t('help.glAvgUnitCostExample') },
    { term: t('help.glUnitHoldingTerm'), sym: 'h(Q)', meaning: t('help.glUnitHoldingMeaning'), unit: t('help.glUnitMoneyPerUnitYear'), example: t('help.glUnitHoldingExample') },
    { term: t('help.glAvgStockTerm'), sym: '\\bar I', meaning: t('help.glAvgStockMeaning'), unit: t('help.glUnitUnits'), example: t('help.glAvgStockExample') },
    { term: t('help.glMaxStockTerm'), sym: 'I_{enb}', meaning: t('help.glMaxStockMeaning'), unit: t('help.glUnitUnits'), example: t('help.glMaxStockExample') },
    {
      term: t('help.glAnnualHoldingTerm'),
      sym: `h(Q)\\,\\bar I \\text{ ${t('help.glAnnualHoldingSymOr')} } h(Q)\\,I_{enb}`,
      meaning: t('help.glAnnualHoldingMeaning'),
      unit: t('help.glUnitMoneyPerYear'),
      example: t('help.glAnnualHoldingExample'),
    },
    { term: t('help.glOrdersPerYearTerm'), sym: 'D/Q', meaning: t('help.glOrdersPerYearMeaning'), unit: t('help.glUnitOrdersPerYear'), example: t('help.glOrdersPerYearExample') },
    { term: t('help.glTotalCostTerm'), sym: 'K(Q)', meaning: t('help.glTotalCostMeaning'), unit: t('help.glUnitMoneyPerYear'), example: t('help.glTotalCostExample') },
    { term: t('help.glTierCostFnTerm'), sym: 'K_j(Q)', meaning: t('help.glTierCostFnMeaning'), unit: t('help.glUnitMoneyPerYear'), example: t('help.glTierCostFnExample') },
    { term: t('help.glFirstDerivTerm'), sym: "K_j'(Q)", meaning: t('help.glFirstDerivMeaning'), unit: t('help.glUnitMoneyPerYearUnit'), example: '' },
    { term: t('help.glSecondDerivTerm'), sym: "K_j''(Q)", meaning: t('help.glSecondDerivMeaning'), unit: t('help.glUnitMoneyPerYearUnit2'), example: '' },
    { term: t('help.glTheoreticalEoqTerm'), sym: 'Q_j^{0}', meaning: t('help.glTheoreticalEoqMeaning'), unit: t('help.glUnitUnits'), example: t('help.glTheoreticalEoqExample') },
    { term: t('help.glRecommendedQtyTerm'), sym: 'Q^*', meaning: t('help.glRecommendedQtyMeaning'), unit: t('help.glUnitUnitsPerOrder'), example: t('help.glRecommendedQtyExample') },
    { term: t('help.glLeadTimeTerm'), sym: 'L', meaning: t('help.glLeadTimeMeaning'), unit: t('help.glUnitDays'), example: t('help.glLeadTimeExample') },
    { term: t('help.glWorkDaysTerm'), sym: 'G', meaning: t('help.glWorkDaysMeaning'), unit: t('help.glUnitDaysPerYear'), example: t('help.glWorkDaysExample') },
    { term: t('help.glDailyDemandTerm'), sym: 'd', meaning: t('help.glDailyDemandMeaning'), unit: t('help.glUnitUnitsPerDay'), example: t('help.glDailyDemandExample') },
    { term: t('help.glCycleTimeTerm'), sym: 'T', meaning: t('help.glCycleTimeMeaning'), unit: t('help.glUnitDays'), example: t('help.glCycleTimeExample') },
    { term: t('help.glReorderPointTerm'), sym: 'R', meaning: t('help.glReorderPointMeaning'), unit: t('help.glUnitUnits'), example: t('help.glReorderPointExample') },
    { term: t('help.glInTransitTerm'), sym: 'm', meaning: t('help.glInTransitMeaning'), unit: t('help.glUnitOrders'), example: t('help.glInTransitExample') },
    { term: t('help.glNoDiscountTerm'), sym: 'K_{\\text{ref}}', meaning: t('help.glNoDiscountMeaning'), unit: t('help.glUnitMoneyPerYear'), example: t('help.glNoDiscountExample') },
  ];
}

export function HelpScreen() {
  const { loadExample, go } = useStore();
  const GLOSSARY = glossary();

  const sections: HelpSection[] = [
    {
      id: 'baslarken',
      title: t('help.startTitle'),
      icon: BookOpen,
      body: (
        <>
          <p>{rich('help.startP1')}</p>
          <p>{rich('help.startP2')}</p>
          <p>{t('help.startP3')}</p>
          <Steps>
            <li>{rich('help.startStep1')}</li>
            <li>{rich('help.startStep2')}</li>
            <li>{rich('help.startStep3')}</li>
            <li>{rich('help.startStep4')}</li>
            <li>{rich('help.startStep5')}</li>
            <li>{rich('help.startStep6')}</li>
          </Steps>
          <div className="help-cta">
            <div>
              <strong>{t('help.startCtaTitle')}</strong>
              <p className="field-hint">{t('help.startCtaHint')}</p>
            </div>
            <button className="btn btn-primary" onClick={loadExample}>
              <PlayCircle size={16} strokeWidth={1.9} aria-hidden="true" />
              {t('help.loadExample')}
            </button>
          </div>
        </>
      ),
    },
    {
      id: 'artimli',
      title: t('help.incTitle'),
      icon: ChartNoAxesColumnDecreasing,
      body: (
        <>
          <p>{rich('help.incP1')}</p>
          <p>{t('help.incP2')}</p>
          <div className="table-wrap">
            <table className="table help-table">
              <thead>
                <tr>
                  <th>{t('help.incColRange')}</th>
                  <th className="r">{t('help.incColQty')}</th>
                  <th className="r">{t('help.incColPrice')}</th>
                  <th className="r">{t('help.incColAmount')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{t('help.incRow1Range')}</td>
                  <td className="r num">{t('help.incRow1Qty')}</td>
                  <td className="r num">{t('help.incRow1Price')}</td>
                  <td className="r num">{t('help.incRow1Amount')}</td>
                </tr>
                <tr>
                  <td>{t('help.incRow2Range')}</td>
                  <td className="r num">{t('help.incRow2Qty')}</td>
                  <td className="r num">{t('help.incRow2Price')}</td>
                  <td className="r num">{t('help.incRow2Amount')}</td>
                </tr>
                <tr>
                  <td>{t('help.incRow3Range')}</td>
                  <td className="r num">{t('help.incRow3Qty')}</td>
                  <td className="r num">{t('help.incRow3Price')}</td>
                  <td className="r num">{t('help.incRow3Amount')}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>{t('help.incTotal')}</td>
                  <td className="r num">{t('help.incTotalQty')}</td>
                  <td className="r num">{t('help.incTotalPrice')}</td>
                  <td className="r num strong">{t('help.incTotalAmount')}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <Tip>{rich('help.incTip')}</Tip>
          <p>{t('help.incFormulasIntro')}</p>
          <Tex block math="V(Q) = V(N_{j-1}) + c_j\,(Q - N_{j-1}), \qquad N_0 = 0,\; V(N_0) = 0" />
          <Tex block math="\bar c(Q) = \frac{V(Q)}{Q}, \qquad h(Q) = i\,\bar c(Q) = \frac{i\,V(Q)}{Q}" />
          <p>{rich('help.incAvgStock', { formula: <Tex math="\bar I = Q/2" /> })}</p>
          <Tex block math="K(Q) = \frac{[A + V(Q)]\,D}{Q} + \frac{i\,V(Q)}{2} = \frac{A_1 D}{Q} + \frac{A_2 D}{Q} + \frac{D\,V(Q)}{Q} + \frac{i\,V(Q)}{2}" />
          <p>{rich('help.incMaxStock', { formula: <Tex math="I_{enb} = Q" /> })}</p>
          <Tex block math="K(Q) = \frac{[A + V(Q)]\,D}{Q} + i\,V(Q) = \frac{A_1 D}{Q} + \frac{A_2 D}{Q} + \frac{D\,V(Q)}{Q} + i\,V(Q)" />
          <p>{t('help.incP3')}</p>
          <p className="muted small">{t('help.incAssumptions')}</p>
        </>
      ),
    },
    {
      id: 'kavramlar',
      title: t('help.glossaryTitle'),
      icon: CircleHelp,
      body: (
        <div className="table-wrap">
          <table className="table help-table glossary">
            <thead>
              <tr>
                <th>{t('help.glColTerm')}</th>
                <th>{t('help.glColMeaning')}</th>
                <th>{t('help.glColUnit')}</th>
                <th>{t('help.glColExample')}</th>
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
      title: t('help.step1Title'),
      icon: ClipboardPen,
      body: (
        <>
          <p>{t('help.step1Intro')}</p>
          <Steps>
            <li>{rich('help.step1Product')}</li>
            <li>{rich('help.step1Unit')}</li>
            <li>{rich('help.step1Currency')}</li>
            <li>{rich('help.step1Demand')}</li>
            <li>{rich('help.step1OrderCost')}</li>
            <li>{rich('help.step1ExtraCost')}</li>
            <li>{rich('help.step1Rate', { formula: <Tex math="h(Q) = i\,\bar c(Q) = i\,V(Q)/Q" /> })}</li>
            <li>
              {rich('help.step1Method', {
                avgSym: <Tex math="\bar I" />,
                avgFormula: <Tex math="h(Q)\,\bar I = i\,V(Q)/2" />,
                maxSym: <Tex math="I_{enb}" />,
                maxFormula: <Tex math="h(Q)\,I_{enb} = i\,V(Q)" />,
              })}
            </li>
            <li>{rich('help.step1Lead', { rFormula: <Tex math="R = D\,L/G" />, tFormula: <Tex math="T = G\,Q^*/D" /> })}</li>
          </Steps>
          <Tip>{rich('help.step1Tip')}</Tip>
        </>
      ),
    },
    {
      id: 'adim2',
      title: t('help.step2Title'),
      icon: ChartNoAxesColumnDecreasing,
      body: (
        <>
          <p>{t('help.step2Intro')}</p>
          <Steps>
            <li>{rich('help.step2Item1')}</li>
            <li>{rich('help.step2Item2')}</li>
            <li>{t('help.step2Item3')}</li>
          </Steps>
          <p>{t('help.step2Example')}</p>
          <Tip kind="warn">{t('help.step2Rules')}</Tip>
          <p>{rich('help.step2Preview')}</p>
        </>
      ),
    },
    {
      id: 'adim3',
      title: t('help.step3Title'),
      icon: Calculator,
      body: (
        <>
          <p>{rich('help.step3P1')}</p>
          <p>{rich('help.step3P2')}</p>
        </>
      ),
    },
    {
      id: 'adim4',
      title: t('help.step4Title'),
      icon: Target,
      body: (
        <>
          <Steps>
            <li>{rich('help.step4Qstar')}</li>
            <li>{rich('help.step4Indicators')}</li>
            <li>{rich('help.step4Breakdown')}</li>
            <li>{rich('help.step4Curves')}</li>
            <li>{rich('help.step4Stock')}</li>
            <li>{rich('help.step4Decision')}</li>
          </Steps>
        </>
      ),
    },
    {
      id: 'adim5',
      title: t('help.step5Title'),
      icon: Sigma,
      body: (
        <>
          <p>{t('help.step5Intro')}</p>
          <Steps>
            <li>{t('help.step5Prepare')}</li>
            <li>{rich('help.step5Theoretical', { q0: <Tex math="Q_j^{0}" /> })}</li>
            <li>{rich('help.step5Candidates', { q0: <Tex math="Q_j^{0}" />, kq: <Tex math="K(Q)" /> })}</li>
            <li>{t('help.step5RowClick')}</li>
            <li>
              {rich('help.step5Reorder', {
                dFormula: <Tex math="d = D/G" />,
                tFormula: <Tex math="T = G\,Q^*/D" />,
                rFormula: <Tex math="R = D\,L/G" />,
                m: <Tex math="m" />,
                onHand: <Tex math="R - m\,Q^*" />,
              })}
            </li>
          </Steps>
        </>
      ),
    },
    {
      id: 'pazarlik',
      title: t('help.negTitle'),
      icon: Handshake,
      body: (
        <>
          <p>{t('help.negIntro')}</p>
          <Steps>
            <li>{rich('help.negWhatIf')}</li>
            <li>{rich('help.negTarget')}</li>
            <li>{rich('help.negPrice')}</li>
            <li>{rich('help.negSelectable')}</li>
            <li>{rich('help.negBoundary')}</li>
          </Steps>
          <Tip>{t('help.negTip')}</Tip>
        </>
      ),
    },
    {
      id: 'adim6',
      title: t('help.step6Title'),
      icon: Layers,
      body: (
        <>
          <Steps>
            <li>{rich('help.step6Save')}</li>
            <li>{rich('help.step6Copy')}</li>
            <li>{rich('help.step6Open')}</li>
            <li>{rich('help.step6Delete')}</li>
            <li>{rich('help.step6Compare')}</li>
          </Steps>
          <Tip>{t('help.step6Tip')}</Tip>
        </>
      ),
    },
    {
      id: 'raporlar',
      title: t('help.reportsTitle'),
      icon: FileSpreadsheet,
      body: (
        <>
          <p>{t('help.reportsIntro')}</p>
          <div className="table-wrap">
            <table className="table help-table">
              <thead>
                <tr>
                  <th />
                  <th>{t('help.reportsColPdf')}</th>
                  <th>{t('help.reportsColExcel')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>{t('help.reportsPurpose')}</strong>
                  </td>
                  <td>{t('help.reportsPurposePdf')}</td>
                  <td>{t('help.reportsPurposeExcel')}</td>
                </tr>
                <tr>
                  <td>
                    <strong>{t('help.reportsContent')}</strong>
                  </td>
                  <td>{t('help.reportsContentPdf')}</td>
                  <td>{t('help.reportsContentExcel')}</td>
                </tr>
                <tr>
                  <td>
                    <strong>{t('help.reportsCalc')}</strong>
                  </td>
                  <td>{t('help.reportsCalcPdf')}</td>
                  <td>{rich('help.reportsCalcExcel', undefined, { yellow: (c) => <span className="help-yellow">{c}</span> })}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <Tip>{rich('help.reportsTip')}</Tip>
          <p>
            {rich('help.reportsSettings', undefined, {
              settings: (c) => (
                <button className="link-btn" onClick={() => go('ayarlar')}>
                  {c}
                </button>
              ),
            })}
          </p>
        </>
      ),
    },
    {
      id: 'ayarlar',
      title: t('help.settingsTitle'),
      icon: SettingsIcon,
      body: (
        <Steps>
          <li>{rich('help.settingsAppearance')}</li>
          <li>{rich('help.settingsDefaults')}</li>
          <li>{rich('help.settingsReport')}</li>
          <li>{rich('help.settingsData')}</li>
        </Steps>
      ),
    },
    {
      id: 'sss',
      title: t('help.faqTitle'),
      icon: CircleHelp,
      body: (
        <dl className="faq">
          <div>
            <dt>{t('help.faqCheapestQ')}</dt>
            <dd>{t('help.faqCheapestA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqNoSavingsQ')}</dt>
            <dd>{t('help.faqNoSavingsA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqRateZeroQ')}</dt>
            <dd>{t('help.faqRateZeroA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqOrderCostZeroQ')}</dt>
            <dd>{t('help.faqOrderCostZeroA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqOldHQ')}</dt>
            <dd>{rich('help.faqOldHA', { formula: <Tex math="h(Q) = i\,V(Q)/Q" /> })}</dd>
          </div>
          <div>
            <dt>{t('help.faqNoReorderQ')}</dt>
            <dd>{t('help.faqNoReorderA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqLongLeadQ')}</dt>
            <dd>{rich('help.faqLongLeadA', { m: <Tex math="m = \lfloor R/Q^* \rfloor" />, onHand: <Tex math="R - m\,Q^*" /> })}</dd>
          </div>
          <div>
            <dt>{t('help.faqIntegerBoundQ')}</dt>
            <dd>{t('help.faqIntegerBoundA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqDataQ')}</dt>
            <dd>{t('help.faqDataA')}</dd>
          </div>
          <div>
            <dt>{t('help.faqCompareQ')}</dt>
            <dd>{t('help.faqCompareA')}</dd>
          </div>
        </dl>
      ),
    },
    {
      id: 'kisayollar',
      title: t('help.shortcutsTitle'),
      icon: Keyboard,
      body: (
        <div className="table-wrap">
          <table className="table help-table">
            <tbody>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>B</kbd>
                </td>
                <td>{t('help.scSidebar')}</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>S</kbd>
                </td>
                <td>{t('help.scPdf')}</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>E</kbd>
                </td>
                <td>{t('help.scExcel')}</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>P</kbd>
                </td>
                <td>{t('help.scPrint')}</td>
              </tr>
              <tr>
                <td>
                  <kbd>Ctrl</kbd> + <kbd>,</kbd>
                </td>
                <td>{t('help.scSettings')}</td>
              </tr>
              <tr>
                <td>
                  <kbd>F1</kbd>
                </td>
                <td>{t('help.scHelp')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ),
    },
  ];

  return (
    <div className="help-layout">
      <nav className="help-toc no-print" aria-label={t('help.tocLabel')}>
        <p className="help-toc-title">{t('help.tocTitle')}</p>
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
