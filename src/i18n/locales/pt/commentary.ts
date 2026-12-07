// commentary — Portuguese (Brazil)
export default {
  compPurchase: 'custo de compra',
  compOrdering: 'custos de pedido (A₁ + A₂)',
  compHolding: 'custo de manutenção de estoque',
  diffD: 'demanda anual (D)',
  diffA1: 'custo de pedido (A₁)',
  diffA2: 'custo adicional por lote (A₂)',
  diffI: 'taxa anual de custo de manutenção de estoque (i)',
  diffOffer: 'proposta de preço (limites das faixas ou preços)',
  sideLabel: '{tag} (“{name}”)',
  reasonSameInputs: 'Todos os dados dos dois cenários são iguais; os resultados também são iguais.',
  reasonOnlyOffer:
    'Os dois cenários diferem apenas na proposta de preço. Como os dados de demanda e de custo são os mesmos, toda a diferença decorre da estrutura de faixas da proposta.',
  reasonInputDiffs: 'Os cenários diferem nos seguintes dados: {list}. A diferença abaixo é o efeito combinado desses dados.',
  headlineTieOffer: 'As duas propostas são equivalentes em custo anual',
  headlineTieScenario: 'Os dois cenários são equivalentes em custo anual',
  summaryTieTotal: 'O custo total anual é {total} {cur} nos dois lados. A escolha deve se basear em condições além do custo (armazém, caixa, fornecedor).',
  summaryTiePerUnit: 'O custo anual por unidade de demanda é {value} {cur}/{unit} nos dois lados. A escolha deve se basear em condições além do custo.',
  headlineWinner: '{side} deve ser preferido',
  summaryTotal:
    'O custo total anual é {wTotal} {cur} na opção {w} e {lTotal} {cur} na opção {l}. {w} é mais barato em {gap} {cur} por ano ({gapPct}).',
  summaryPerUnit:
    'Como as demandas são diferentes, os custos totais não podem ser comparados diretamente; foi usado o custo anual por unidade de demanda (K/D). Essa medida é {wValue} {cur}/{unit} na opção {w} e {lValue} {cur}/{unit} na opção {l}; {w} é {gapPct} mais barato.',
  advantageMain: 'A maior fonte da vantagem é {component}: {side} paga {amount} {cur} a menos por ano nesse item.',
  whyPurchase: 'O custo unitário médio do pedido passa de {from} para {to} {cur}/{unit}.',
  whyOrdering: 'O número anual de pedidos passa de {from} para {to}.',
  whyHoldingAvg: 'O valor médio do estoque V(Q*)/2 passa de {from} para {to} {cur}.',
  whyHoldingMax: 'O valor do estoque máximo V(Q*) passa de {from} para {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'Além disso, {list} também favorece {w}.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: 'Em contrapartida, {list} é maior no lado de {w}; embora esses aumentos reduzam parte da vantagem, no total {w} continua mais barato.',
  priceOnly:
    'Considerando apenas as propostas de preço: o mesmo pedido de {qty} {unit} custa {valueA} {cur} com a proposta A e {valueB} {cur} com a proposta B; nessa quantidade, a proposta {cheaper} é {diff} {cur} mais barata por pedido.',
  priceRange:
    'Faixa de preços: na proposta A, a primeira faixa custa {firstA} e a última {lastA} {cur}/{unit}; na proposta B, a primeira faixa custa {firstB} e a última {lastB} {cur}/{unit}.',
  opsQtyMore:
    'Com {x}, cada pedido é de {qx} {unit} ({y}: {qy} {unit}, {dq} {unit}). Como o nível máximo de estoque é igual à quantidade do pedido, é necessário mais espaço no armazém.',
  opsQtyLess:
    'Com {x}, cada pedido é de {qx} {unit} ({y}: {qy} {unit}, {dq} {unit}). Como o nível máximo de estoque é igual à quantidade do pedido, é necessário menos espaço no armazém.',
  opsQtySame: 'Nos dois lados, cada pedido é de {qty} {unit}; a necessidade de armazenagem não muda.',
  opsFrequency: '{ordersX} pedidos por ano, cerca de um a cada {daysX} dias ({y}: {ordersY} pedidos, um a cada {daysY} dias).',
  opsPayment:
    'O valor pago por pedido passa de {from} para {to} {cur} ({diff} {cur}); o valor do estoque, base do custo de estoque, passa de {stockFrom} para {stockTo} {cur}.',
  opsSavings: 'Economia em relação à compra sem desconto: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/ano ({pct})',
  savingsNone: 'nenhuma',
  cautionStockAndCash:
    '{w} é mais barato, mas exige pedido e estoque maiores e mais caixa por pedido. Se houver limite de capacidade do armazém ou de orçamento, verifique antes se ele pode ser atendido.',
  cautionStock:
    '{w} é mais barato, mas exige pedido e estoque maiores. Se houver limite de capacidade do armazém ou de orçamento, verifique antes se ele pode ser atendido.',
  cautionCash:
    '{w} é mais barato, mas exige mais caixa por pedido. Se houver limite de capacidade do armazém ou de orçamento, verifique antes se ele pode ser atendido.',
  cautionAligned: '{w} é mais barato e também exige menos estoque e menos caixa por pedido; é vantajoso na mesma direção em custo e em operação.',
  cautionNetSavings:
    'A diferença de custo já inclui o custo do capital imobilizado em estoque (taxa i); a economia mostrada é o valor líquido depois de descontado esse custo.',
  cautionDemandDiffers: 'As demandas anuais são diferentes: foram comparados os custos por unidade de demanda, e não os custos totais.',
  cautionModelScope:
    'O modelo compara apenas custos. Fatores como prazo de entrega, qualidade, prazo de pagamento e confiabilidade do fornecedor devem ser avaliados separadamente.',
  recTieOffer: 'As duas propostas são iguais em custo.',
  recTieScenario: 'Os dois cenários são iguais em custo.',
  recTieLessStock: '{side} pode ser operacionalmente mais confortável, pois exige menos estoque.',
  recTieChoose: 'Faça a escolha com base em condições além do custo.',
  recWinner: 'Trabalhe com {side} e peça {qty} {unit} por pedido ({orders} pedidos por ano).',
  recSaving: 'Essa escolha gera economia de {amount} {cur} por ano em relação à opção {l}.',
};
