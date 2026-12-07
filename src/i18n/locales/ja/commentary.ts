// commentary — Japanese
export default {
  compPurchase: '購入コスト',
  compOrdering: '発注コスト（A₁ + A₂）',
  compHolding: '在庫保管コスト',
  diffD: '年間需要（D）',
  diffA1: '発注コスト（A₁）',
  diffA2: 'ロット追加コスト（A₂）',
  diffI: '年間在庫保管コスト率（i）',
  diffOffer: '価格オファー（価格帯の区切りまたは単価）',
  sideLabel: '{tag}（「{name}」）',
  reasonSameInputs: '2 つのシナリオの入力はすべて同じで、結果も同じです。',
  reasonOnlyOffer:
    '2 つのシナリオは価格オファーのみが異なります。需要とコストの入力は同じなので、差はすべてオファーの価格帯構造によるものです。',
  reasonInputDiffs: 'シナリオは次の入力が異なります：{list}。以下の差は、これらの入力の複合的な影響です。',
  headlineTieOffer: '2 つのオファーは年間コストの面で同等です',
  headlineTieScenario: '2 つのシナリオは年間コストの面で同等です',
  summaryTieTotal: '年間総コストはどちらも {total} {cur} です。選択はコスト以外の条件（倉庫、資金繰り、供給元）に基づいて行ってください。',
  summaryTiePerUnit: '需要 1 単位あたりの年間コストはどちらも {value} {cur}/{unit} です。選択はコスト以外の条件に基づいて行ってください。',
  headlineWinner: '{side} を選ぶべきです',
  summaryTotal:
    '年間総コストは {w} で {wTotal} {cur}、{l} で {lTotal} {cur} です。{w} のほうが年間 {gap} {cur}（{gapPct}）安くなります。',
  summaryPerUnit:
    '需要が異なるため総コストを直接比較できません。需要 1 単位あたりの年間コスト（K/D）を使用しました。この指標は {w} で {wValue} {cur}/{unit}、{l} で {lValue} {cur}/{unit} で、{w} のほうが {gapPct} 安くなります。',
  advantageMain: '優位性の最大の要因は{component}です。{side} はこの項目で年間 {amount} {cur} 少なく支払います。',
  whyPurchase: '発注の平均単価は {from} → {to} {cur}/{unit}。',
  whyOrdering: '年間発注回数は {from} → {to}。',
  whyHoldingAvg: '平均在庫額 V(Q*)/2 は {from} → {to} {cur}。',
  whyHoldingMax: '最大在庫額 V(Q*) は {from} → {to} {cur}。',
  advantageItem: '{component}（{amount} {cur}）',
  advantageAlso: 'さらに、{list} も {w} に有利です。',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: '一方、{list} は {w} 側のほうが高くなります。これらの増加が優位性の一部を相殺しますが、合計では {w} のほうが安いままです。',
  priceOnly:
    '価格オファーのみを見ると、同じ {qty} {unit} の発注は、オファー A で {valueA} {cur}、オファー B で {valueB} {cur} となり、この数量では{cheaper}オファーのほうが 1 回の発注あたり {diff} {cur} 安くなります。',
  priceRange:
    '価格帯：オファー A は第 1 価格帯が {firstA}、最終価格帯が {lastA} {cur}/{unit}。オファー B は第 1 価格帯が {firstB}、最終価格帯が {lastB} {cur}/{unit} です。',
  opsQtyMore:
    '{x} では 1 回の発注で {qx} {unit} を受け入れます（{y}：{qy} {unit}、{dq} {unit}）。最大在庫水準は発注量と同じなので、倉庫でより多くのスペースが必要です。',
  opsQtyLess:
    '{x} では 1 回の発注で {qx} {unit} を受け入れます（{y}：{qy} {unit}、{dq} {unit}）。最大在庫水準は発注量と同じなので、倉庫で必要なスペースは少なくなります。',
  opsQtySame: 'どちらも 1 回の発注で {qty} {unit} を受け入れます。倉庫の必要スペースは変わりません。',
  opsFrequency: '年 {ordersX} 回の発注、約 {daysX} 日に 1 回（{y}：{ordersY} 回、{daysY} 日に 1 回）。',
  opsPayment:
    '1 回の発注で支払う金額は {from} → {to} {cur}（{diff} {cur}）。在庫コストの算定基準となる在庫額は {stockFrom} → {stockTo} {cur}。',
  opsSavings: '割引なし購入に対する節約額：{x} は {savingsX}、{y} は {savingsY}。',
  savingsAmount: '{amount} {cur}/年（{pct}）',
  savingsNone: 'なし',
  cautionStockAndCash:
    '{w} のほうが安い一方で、より大きな発注量と在庫、および 1 回の発注あたりより多くの現金が必要です。倉庫容量や予算の制約がある場合は、まずそれを満たせるか確認してください。',
  cautionStock:
    '{w} のほうが安い一方で、より大きな発注量と在庫が必要です。倉庫容量や予算の制約がある場合は、まずそれを満たせるか確認してください。',
  cautionCash:
    '{w} のほうが安い一方で、1 回の発注あたりより多くの現金が必要です。倉庫容量や予算の制約がある場合は、まずそれを満たせるか確認してください。',
  cautionAligned: '{w} は、より安いだけでなく、在庫も 1 回の発注あたりの現金も少なくて済みます。コストと運用の両面で同じ方向に有利です。',
  cautionNetSavings:
    'コスト差には、在庫に拘束される資本のコスト（率 i）がすでに含まれています。表示された節約額は、このコストを差し引いた後の正味の金額です。',
  cautionDemandDiffers: '年間需要が異なるため、総コストではなく需要 1 単位あたりのコストを比較しました。',
  cautionModelScope:
    'モデルが比較するのはコストのみです。供給元のリードタイム、品質、支払条件、信頼性などの要因は別途評価する必要があります。',
  recTieOffer: '2 つのオファーはコスト面で同じです。',
  recTieScenario: '2 つのシナリオはコスト面で同じです。',
  recTieLessStock: '{side} は必要な在庫が少ないため、運用面でより楽な可能性があります。',
  recTieChoose: 'コスト以外の条件に基づいて選択してください。',
  recWinner: '{side} を選び、1 回の発注で {qty} {unit} を発注してください（年 {orders} 回）。',
  recSaving: 'この選択により、{l} と比べて年間 {amount} {cur} を節約できます。',
};
