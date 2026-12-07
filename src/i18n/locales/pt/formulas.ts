// formulas — Portuguese (Brazil)
export default {
  holdingCost: 'Custo anual de manutenção de estoque',
  totalCost: 'Custo total anual',
  withinTier: 'Dentro da faixa j',
  firstDerivative: 'Primeira derivada',
  secondDerivative: 'Segunda derivada',
  theoreticalEoq: 'Quantidade econômica de pedido teórica',
  methodTitleEnb: 'Cálculo do custo com base no estoque máximo (I_enb)',
  methodTitleAvg: 'Cálculo do custo com base no estoque médio (Ī)',
  commonIntro: '<strong>Fórmulas comuns.</strong> O valor total do pedido é obtido multiplicando a quantidade que cai em cada faixa pelo preço dessa faixa e somando os resultados:',
  methodIntro: '<strong>{title}.</strong> Conforme o método escolhido pela empresa:',
  convexity:
    'Como {aPositive} e os preços não aumentam ao longo das faixas, {bracketPositive}; por isso {secondPositive} e o ponto {firstZero}, {q0}, fornece o menor custo dentro da faixa. Se o valor não se enquadra no próprio intervalo {range}, não há solução válida para essa faixa e ela não entra na comparação. No desconto incremental, os pontos de quebra de preço não podem fornecer o menor custo; por isso os limites de desconto não são tratados separadamente como candidatos.',
};
