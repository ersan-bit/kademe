// 模型的数学表达式与说明 (src/components/ModelFormulas.tsx) — 简体中文
export default {
  holdingCost: '年库存持有成本',
  totalCost: '年总成本',
  withinTier: '在档位 j 内',
  firstDerivative: '一阶导数',
  secondDerivative: '二阶导数',
  theoreticalEoq: '理论经济订货批量',
  methodTitleEnb: '按最大库存 (I_enb) 计算成本',
  methodTitleAvg: '按平均库存 (Ī) 计算成本',
  commonIntro: '<strong>通用公式。</strong>订单总金额由落在各档位的数量分别乘以各自的价格后相加得到：',
  methodIntro: '<strong>{title}。</strong>根据企业所选的方法：',
  convexity:
    '由于 {aPositive}，且价格在各档位之间不上涨，故 {bracketPositive}；因此 {secondPositive}，{firstZero} 的点 {q0} 给出该档位内的最低成本。若该值未落在其自身区间 {range} 内，则该档位没有有效解，不参与比较。在增量折扣下，价格断点不可能给出最低成本，因此折扣界限不另作为候选量。',
};
