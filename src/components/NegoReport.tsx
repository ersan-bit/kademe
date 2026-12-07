import { useMemo, type ReactNode } from 'react';
import { fmtMoney } from '../engine/format';
import { negoSummary, tiersKey, whatIfOf } from '../engine/negoReport';
import type { AnalysisDraft } from '../engine/validate';
import { rich, t } from '../i18n';
import type { Analysis, NegoState } from '../state/store';
import { cur as curOf } from './common';
import { BoundaryTargetTable, PriceTargetTable, SwitchTable, WhatIfCompare, WhatIfTiers } from './NegoTables';

/** PDF raporundaki pazarlık bölümü: Pazarlık asistanı ekranındaki hedef ve "ya şöyle olursa?" girişleriyle */
export function NegoReport({ title, analysis, calcDraft, nego }: { title: string; analysis: Analysis; calcDraft: AnalysisDraft; nego: NegoState }) {
  const { params } = analysis;
  const cur = curOf(params);
  const summary = useMemo(() => negoSummary(params, nego.targetMode, nego.target), [params, nego.targetMode, nego.target]);
  const baseKey = tiersKey(calcDraft.tiers);
  const wiTiers = nego.whatIf && nego.whatIf.base === baseKey ? nego.whatIf.tiers : null;
  const wi = wiTiers && tiersKey(wiTiers) !== baseKey ? whatIfOf(calcDraft, wiTiers) : null;

  const blocks: ReactNode[] = [];
  if (wi?.analysis)
    blocks.push(
      <>
        <p className="pr-sub-h">{t('negoReportView.whatIfTitle')}</p>
        <WhatIfTiers base={analysis} alt={wi.analysis} />
        <WhatIfCompare base={analysis} alt={wi.analysis} />
      </>,
    );
  if (summary.Kt !== null)
    blocks.push(
      <>
        <p className="pr-sub-h">{t('negoReportView.priceTargetTitle')}</p>
        <PriceTargetTable analysis={analysis} summary={summary} />
      </>,
    );
  blocks.push(
    <>
      <p className="pr-sub-h">{t('negoReportView.switchTitle')}</p>
      <SwitchTable analysis={analysis} summary={summary} />
    </>,
  );
  if (summary.Kt !== null)
    blocks.push(
      <>
        <p className="pr-sub-h">{t('negoReportView.boundaryTitle')}</p>
        <BoundaryTargetTable analysis={analysis} summary={summary} />
      </>,
    );

  // Başlık ve giriş metni ilk tabloyla aynı blokta tutulur; sayfa sonunda tek başına kalmaz.
  return (
    <div className="pr-nego">
      {blocks.map((b, k) => (
        <section className="pr-block" key={k}>
          {k === 0 && (
            <>
              <h2 className="pr-h2">{title}</h2>
              <p className="pr-text">
                {t('negoReportView.intro')}
                {summary.Kt !== null && summary.saving !== null && (
                  <>
                    {' '}
                    {rich('negoReportView.target', { saving: fmtMoney(summary.saving), cur, kt: fmtMoney(summary.Kt) })}
                  </>
                )}
              </p>
            </>
          )}
          {b}
        </section>
      ))}
    </div>
  );
}
