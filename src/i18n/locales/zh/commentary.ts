// 两个场景对比的管理评语 (src/engine/commentary.ts) — 简体中文
export default {
  compPurchase: '采购成本',
  compOrdering: '订货成本 (A₁ + A₂)',
  compHolding: '库存持有成本',
  diffD: '年需求量 (D)',
  diffA1: '订货成本 (A₁)',
  diffA2: '附加批次成本 (A₂)',
  diffI: '年库存持有成本率 (i)',
  diffOffer: '价格报价（档位界限或价格）',
  sideLabel: '{tag}（“{name}”）',
  reasonSameInputs: '两个场景的所有输入完全相同，结果也相同。',
  reasonOnlyOffer:
    '两个场景仅在价格报价上不同。由于需求和成本输入相同，两者之间的全部差异都来自报价的档位结构。',
  reasonInputDiffs: '两个场景在以下输入上不同：{list}。下面的差异是这些输入共同作用的结果。',
  headlineTieOffer: '两个报价在年成本上相当',
  headlineTieScenario: '两个场景在年成本上相当',
  summaryTieTotal: '两侧的年总成本均为 {total} {cur}。应根据成本以外的条件（仓库、现金、供应商）做出选择。',
  summaryTiePerUnit: '两侧单位需求的年成本均为 {value} {cur}/{unit}。应根据成本以外的条件做出选择。',
  headlineWinner: '应选择{side}',
  summaryTotal:
    '年总成本：{w} 为 {wTotal} {cur}，{l} 为 {lTotal} {cur}。{w} 每年便宜 {gap} {cur}（{gapPct}）。',
  summaryPerUnit:
    '由于需求不同，总成本无法直接比较，因此采用单位需求的年成本 (K/D)。按此指标，{w} 为 {wValue} {cur}/{unit}，{l} 为 {lValue} {cur}/{unit}；{w} 便宜 {gapPct}。',
  advantageMain: '优势的最大来源是{component}：{side} 在该项上每年少付 {amount} {cur}。',
  whyPurchase: '订单的平均单位成本由 {from} 变为 {to} {cur}/{unit}。',
  whyOrdering: '年订货次数由 {from} 变为 {to}。',
  whyHoldingAvg: '平均库存价值 V(Q*)/2 由 {from} 变为 {to} {cur}。',
  whyHoldingMax: '最大库存价值 V(Q*) 由 {from} 变为 {to} {cur}。',
  advantageItem: '{component}（{amount} {cur}）',
  advantageAlso: '此外，{list}也对 {w} 有利。',
  disadvantageItem: '{component}高出 {amount} {cur}',
  disadvantages: '相应地，{w} 一侧的{list}；这些增加抵消了部分优势，但总体上 {w} 仍然更便宜。',
  priceOnly:
    '仅看价格报价：同样订购 {qty} {unit}，报价 A 为 {valueA} {cur}，报价 B 为 {valueB} {cur}；在该数量下，{cheaper} 报价每张订单便宜 {diff} {cur}。',
  priceRange:
    '价格范围：报价 A 的第一档为 {firstA}，最后一档为 {lastA} {cur}/{unit}；报价 B 的第一档为 {firstB}，最后一档为 {lastB} {cur}/{unit}。',
  opsQtyMore:
    '采用 {x} 时每张订单订购 {qx} {unit}（{y}：{qy} {unit}，相差 {dq} {unit}）。由于最高库存水平等于订货量，仓库需要更多空间。',
  opsQtyLess:
    '采用 {x} 时每张订单订购 {qx} {unit}（{y}：{qy} {unit}，相差 {dq} {unit}）。由于最高库存水平等于订货量，仓库所需空间更少。',
  opsQtySame: '两侧每张订单均订购 {qty} {unit}；仓储需求不变。',
  opsFrequency: '每年 {ordersX} 次订单，约每 {daysX} 天一次（{y}：{ordersY} 次订单，每 {daysY} 天一次）。',
  opsPayment:
    '单张订单支付金额由 {from} 变为 {to} {cur}（相差 {diff} {cur}）；用于计算库存成本的库存价值由 {stockFrom} 变为 {stockTo} {cur}。',
  opsSavings: '相对无折扣采购的节约额：{x} {savingsX}，{y} {savingsY}。',
  savingsAmount: '{amount} {cur}/年（{pct}）',
  savingsNone: '无',
  cautionStockAndCash:
    '{w} 更便宜，但订单和库存更大，每张订单所需现金也更多。如果有仓库容量或预算限制，请先确认能够满足。',
  cautionStock:
    '{w} 更便宜，但需要更大的订单和库存。如果有仓库容量或预算限制，请先确认能够满足。',
  cautionCash:
    '{w} 更便宜，但每张订单需要更多现金。如果有仓库容量或预算限制，请先确认能够满足。',
  cautionAligned: '{w} 不仅更便宜，而且库存更少、每张订单所需现金更少；在成本和运营两方面方向一致，均占优势。',
  cautionNetSavings:
    '成本差异中已经包含了库存占用资金的成本（比率 i）；所显示的节约额是扣除该成本之后的净额。',
  cautionDemandDiffers: '两者的年需求量不同：比较的是单位需求的成本，而不是总成本。',
  cautionModelScope:
    '模型只比较成本。供应商的提前期、质量、付款账期和可靠性等因素需另行评估。',
  recTieOffer: '两个报价在成本上相同。',
  recTieScenario: '两个场景在成本上相同。',
  recTieLessStock: '{side} 所需库存更少，因此在运营上可能更轻松。',
  recTieChoose: '请根据成本以外的条件做出选择。',
  recWinner: '请选择{side}，每次订购 {qty} {unit}（每年 {orders} 次订单）。',
  recSaving: '与 {l} 相比，此选择每年可节约 {amount} {cur}。',
};
