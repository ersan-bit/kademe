// commentary — English
export default {
  compPurchase: 'purchase cost',
  compOrdering: 'ordering costs (A₁ + A₂)',
  compHolding: 'holding cost',
  diffD: 'annual demand (D)',
  diffA1: 'ordering cost (A₁)',
  diffA2: 'additional per-lot ordering cost (A₂)',
  diffI: 'annual holding cost rate (i)',
  diffOffer: 'price offer (tier limits or prices)',
  sideLabel: '{tag} (“{name}”)',
  reasonSameInputs: 'All inputs of the two scenarios are the same; the results are the same too.',
  reasonOnlyOffer:
    'The two scenarios differ only in the price offer. Since the demand and cost inputs are the same, the entire difference comes from the tier structure of the offer.',
  reasonInputDiffs: 'The scenarios differ in these inputs: {list}. The difference below is the combined effect of these inputs.',
  headlineTieOffer: 'The two offers are equivalent in annual cost',
  headlineTieScenario: 'The two scenarios are equivalent in annual cost',
  summaryTieTotal: 'Total annual cost is {total} {cur} on both sides. The choice should be based on non-cost factors (warehouse, cash, supplier).',
  summaryTiePerUnit: 'Annual cost per unit of demand is {value} {cur}/{unit} on both sides. The choice should be based on non-cost factors.',
  headlineWinner: '{side} should be preferred',
  summaryTotal:
    'Total annual cost is {wTotal} {cur} for {w} and {lTotal} {cur} for {l}. {w} is cheaper by {gap} {cur} per year ({gapPct}).',
  summaryPerUnit:
    'Because demands differ, total costs cannot be compared directly; annual cost per unit of demand (K/D) was used. This measure is {wValue} {cur}/{unit} for {w} and {lValue} {cur}/{unit} for {l}; {w} is {gapPct} cheaper.',
  advantageMain: 'The biggest source of the advantage is {component}: {side} pays {amount} {cur} less per year on this item.',
  whyPurchase: 'The average unit cost of an order goes from {from} → {to} {cur}/{unit}.',
  whyOrdering: 'The number of orders per year goes from {from} → {to}.',
  whyHoldingAvg: 'The average inventory value V(Q*)/2 goes from {from} → {to} {cur}.',
  whyHoldingMax: 'The maximum inventory value V(Q*) goes from {from} → {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'In addition, {list} also favor {w}.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: 'In return, {list} are higher for {w}; although these increases offset part of the advantage, {w} is still cheaper overall.',
  priceOnly:
    'Looking at the price offers alone: the same order of {qty} {unit} costs {valueA} {cur} with offer A and {valueB} {cur} with offer B; at this quantity offer {cheaper} is cheaper by {diff} {cur} per order.',
  priceRange:
    'Price range: in offer A the first tier is {firstA} and the last tier is {lastA} {cur}/{unit}; in offer B the first tier is {firstB} and the last tier is {lastB} {cur}/{unit}.',
  opsQtyMore:
    'With {x}, {qx} {unit} is received in each order ({y}: {qy} {unit}, {dq} {unit}). Since the peak inventory level equals the order quantity, more warehouse space is needed.',
  opsQtyLess:
    'With {x}, {qx} {unit} is received in each order ({y}: {qy} {unit}, {dq} {unit}). Since the peak inventory level equals the order quantity, less warehouse space is needed.',
  opsQtySame: 'On both sides, {qty} {unit} is received in each order; warehouse needs do not change.',
  opsFrequency: '{ordersX} orders per year, about once every {daysX} days ({y}: {ordersY} orders, once every {daysY} days).',
  opsPayment:
    'The amount paid per order goes from {from} → {to} {cur} ({diff} {cur}); the inventory value on which holding cost is calculated goes from {stockFrom} → {stockTo} {cur}.',
  opsSavings: 'Savings versus purchase without discount: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/year ({pct})',
  savingsNone: 'none',
  cautionStockAndCash:
    '{w} is cheaper but requires larger orders and inventory, and more cash per order. If there is a warehouse capacity or budget limit, first confirm that it can be met.',
  cautionStock:
    '{w} is cheaper but requires larger orders and inventory. If there is a warehouse capacity or budget limit, first confirm that it can be met.',
  cautionCash:
    '{w} is cheaper but requires more cash per order. If there is a warehouse capacity or budget limit, first confirm that it can be met.',
  cautionAligned: '{w} is both cheaper and requires less inventory and less cash per order; it is advantageous in the same direction for both cost and operations.',
  cautionNetSavings:
    'The cost of capital tied up in inventory (rate i) is already included in the cost difference; the savings shown are the net amount after deducting this cost.',
  cautionDemandDiffers: 'Annual demands differ: costs per unit of demand were compared, not total costs.',
  cautionModelScope:
    'The model compares costs only. Factors such as the supplier’s lead time, quality, payment terms and reliability must be assessed separately.',
  recTieOffer: 'The two offers are the same in terms of cost.',
  recTieScenario: 'The two scenarios are the same in terms of cost.',
  recTieLessStock: '{side} may be operationally easier because it requires less inventory.',
  recTieChoose: 'Make the choice based on non-cost factors.',
  recWinner: 'Go with {side} and order {qty} {unit} each time ({orders} orders per year).',
  recSaving: 'This choice saves {amount} {cur} per year compared with {l}.',
};
