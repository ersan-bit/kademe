// commentary — Korean
export default {
  compPurchase: '구매비용',
  compOrdering: '주문비용(A₁ + A₂)',
  compHolding: '재고유지비용',
  diffD: '연간 소요량(D)',
  diffA1: '주문비용(A₁)',
  diffA2: '추가 로트 비용(A₂)',
  diffI: '연간 재고유지비용률(i)',
  diffOffer: '가격 제안(구간 경계 또는 단가)',
  sideLabel: '{tag}(“{name}”)',
  reasonSameInputs: '두 시나리오의 모든 입력값이 같으며, 결과도 같습니다.',
  reasonOnlyOffer:
    '두 시나리오는 가격 제안에서만 다릅니다. 수요와 비용 입력값이 같으므로 둘 사이의 모든 차이는 제안의 구간 구조에서 비롯됩니다.',
  reasonInputDiffs: '두 시나리오는 다음 입력값이 다릅니다: {list}. 아래의 차이는 이 입력값들의 복합적인 영향입니다.',
  headlineTieOffer: '두 제안은 연간 비용 면에서 동등합니다',
  headlineTieScenario: '두 시나리오는 연간 비용 면에서 동등합니다',
  summaryTieTotal: '연간 총비용은 양쪽 모두 {total} {cur}입니다. 비용 외의 조건(창고, 현금, 공급업체)에 따라 선택해야 합니다.',
  summaryTiePerUnit: '수요 단위당 연간 비용은 양쪽 모두 {value} {cur}/{unit}입니다. 비용 외의 조건에 따라 선택해야 합니다.',
  headlineWinner: '{side}을(를) 선택하는 것이 좋습니다',
  summaryTotal:
    '연간 총비용은 {w} 쪽이 {wTotal} {cur}, {l} 쪽이 {lTotal} {cur}입니다. {w}이(가) 연간 {gap} {cur}({gapPct}) 더 저렴합니다.',
  summaryPerUnit:
    '수요가 다르므로 총비용을 직접 비교할 수 없어 수요 단위당 연간 비용(K/D)을 사용했습니다. 이 지표는 {w} 쪽이 {wValue} {cur}/{unit}, {l} 쪽이 {lValue} {cur}/{unit}이며, {w}이(가) {gapPct} 더 저렴합니다.',
  advantageMain: '이점의 가장 큰 원인은 {component}입니다. {side}은(는) 이 항목에서 연간 {amount} {cur}을(를) 덜 지불합니다.',
  whyPurchase: '주문의 평균 단위당 비용이 {from} → {to} {cur}/{unit}입니다.',
  whyOrdering: '연간 주문 횟수가 {from} → {to}입니다.',
  whyHoldingAvg: '평균 재고 가치 V(Q*)/2가 {from} → {to} {cur}입니다.',
  whyHoldingMax: '최대 재고 가치 V(Q*)가 {from} → {to} {cur}입니다.',
  advantageItem: '{component}({amount} {cur})',
  advantageAlso: '또한 {list}도 {w}에 유리합니다.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: '반면 {list}은(는) {w} 쪽이 더 높습니다. 이 증가분이 이점의 일부를 상쇄하지만, 전체적으로는 {w}이(가) 여전히 더 저렴합니다.',
  priceOnly:
    '가격 제안만 비교하면, 같은 {qty} {unit}을(를) 주문할 때 A 제안은 {valueA} {cur}, B 제안은 {valueB} {cur}입니다. 이 수량에서는 {cheaper} 제안이 주문당 {diff} {cur} 더 저렴합니다.',
  priceRange:
    '가격 범위: A 제안은 첫 구간 {firstA}, 마지막 구간 {lastA} {cur}/{unit}; B 제안은 첫 구간 {firstB}, 마지막 구간 {lastB} {cur}/{unit}.',
  opsQtyMore:
    '{x}에서는 주문마다 {qx} {unit}을(를) 구매합니다({y}: {qy} {unit}, {dq} {unit}). 최대 재고 수준이 주문량과 같으므로 창고에 더 많은 공간이 필요합니다.',
  opsQtyLess:
    '{x}에서는 주문마다 {qx} {unit}을(를) 구매합니다({y}: {qy} {unit}, {dq} {unit}). 최대 재고 수준이 주문량과 같으므로 창고 공간이 더 적게 필요합니다.',
  opsQtySame: '양쪽 모두 주문마다 {qty} {unit}을(를) 구매하므로 창고 필요 공간은 변하지 않습니다.',
  opsFrequency: '연 {ordersX}회 주문, 약 {daysX}일에 한 번({y}: {ordersY}회 주문, {daysY}일에 한 번).',
  opsPayment:
    '주문 1회당 지불액은 {from} → {to} {cur}({diff} {cur})이며, 재고비용 계산 기준인 재고 가치는 {stockFrom} → {stockTo} {cur}입니다.',
  opsSavings: '할인 없는 구매 대비 절감액: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/년({pct})',
  savingsNone: '없음',
  cautionStockAndCash:
    '{w}이(가) 더 저렴하지만 주문량과 재고가 더 크고 주문당 현금도 더 많이 필요합니다. 창고 용량이나 예산 한도가 있다면 먼저 이를 충족할 수 있는지 확인하세요.',
  cautionStock:
    '{w}이(가) 더 저렴하지만 주문량과 재고가 더 큽니다. 창고 용량이나 예산 한도가 있다면 먼저 이를 충족할 수 있는지 확인하세요.',
  cautionCash:
    '{w}이(가) 더 저렴하지만 주문당 현금이 더 많이 필요합니다. 창고 용량이나 예산 한도가 있다면 먼저 이를 충족할 수 있는지 확인하세요.',
  cautionAligned: '{w}은(는) 더 저렴하면서 재고도 더 적고 주문당 현금도 더 적게 필요합니다. 비용과 운영 양면에서 같은 방향으로 유리합니다.',
  cautionNetSavings:
    '비용 차이에는 재고에 묶인 자본의 비용(i 비율)이 이미 포함되어 있으며, 표시된 절감액은 이 비용을 뺀 순액입니다.',
  cautionDemandDiffers: '연간 소요량이 다릅니다. 총비용이 아니라 수요 단위당 비용을 비교했습니다.',
  cautionModelScope:
    '이 모델은 비용만 비교합니다. 공급업체의 리드타임, 품질, 결제 조건, 신뢰성 같은 요인은 별도로 평가해야 합니다.',
  recTieOffer: '두 제안은 비용 면에서 같습니다.',
  recTieScenario: '두 시나리오는 비용 면에서 같습니다.',
  recTieLessStock: '{side}은(는) 재고가 더 적게 필요하므로 운영상 더 수월할 수 있습니다.',
  recTieChoose: '비용 외의 조건에 따라 선택하세요.',
  recWinner: '{side} 쪽으로 진행하고 주문마다 {qty} {unit}을(를) 주문하세요(연 {orders}회 주문).',
  recSaving: '이 선택은 {l}에 비해 연간 {amount} {cur}을(를) 절감합니다.',
};
