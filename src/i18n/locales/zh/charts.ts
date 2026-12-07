// 成本图表：坐标轴名称、提示、说明 (src/components/Charts.tsx) — 简体中文
export default {
  millions: '{n} 百万',
  perYear: '{cur}/年',
  perLot: '{cur}/批',
  kTitle: '年总成本',
  kCaptionEnb: '针对正的订货量，{cur}/年；库存持有成本按最大库存 (I_enb = Q) 计算',
  kCaptionAvg: '针对正的订货量，{cur}/年；库存持有成本按平均库存 (Ī = Q/2) 计算',
  kAxis: 'K(Q)，{cur}/年',
  vTitle: '订单总金额',
  vCaption: '{cur}/订单；在每个断点处，斜率降为下一档的价格',
};
