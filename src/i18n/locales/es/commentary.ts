// commentary — Spanish
export default {
  compPurchase: 'el precio de compra',
  compOrdering: 'los costes de pedido (A₁ + A₂)',
  compHolding: 'el coste de mantenimiento del inventario',
  diffD: 'la demanda anual (D)',
  diffA1: 'el coste de realizar un pedido (A₁)',
  diffA2: 'el coste adicional por lote (A₂)',
  diffI: 'la tasa anual de coste de mantenimiento del inventario (i)',
  diffOffer: 'la oferta de precios (límites de tramo o precios)',
  sideLabel: '{tag} («{name}»)',
  reasonSameInputs: 'Todos los datos de ambos escenarios son iguales; los resultados también.',
  reasonOnlyOffer:
    'Los dos escenarios solo se diferencian en la oferta de precios. Como la demanda y los costes son iguales, toda la diferencia se debe a la estructura de tramos de la oferta.',
  reasonInputDiffs: 'Los escenarios difieren en los siguientes datos: {list}. La diferencia de abajo es el efecto conjunto de estos datos.',
  headlineTieOffer: 'Las dos ofertas son equivalentes en coste anual',
  headlineTieScenario: 'Los dos escenarios son equivalentes en coste anual',
  summaryTieTotal: 'El coste total anual es de {total} {cur} en ambos casos. La elección debe hacerse según condiciones distintas del coste (almacén, tesorería, proveedor).',
  summaryTiePerUnit: 'El coste anual por unidad de demanda es de {value} {cur}/{unit} en ambos casos. La elección debe hacerse según condiciones distintas del coste.',
  headlineWinner: 'Conviene elegir {side}',
  summaryTotal:
    'El coste total anual es de {wTotal} {cur} en la opción {w} y de {lTotal} {cur} en la opción {l}. {w} es {gap} {cur} ({gapPct}) más barata al año.',
  summaryPerUnit:
    'Como las demandas son distintas, los costes totales no se pueden comparar directamente; se utilizó el coste anual por unidad de demanda (K/D). Este indicador es de {wValue} {cur}/{unit} en la opción {w} y de {lValue} {cur}/{unit} en la opción {l}; {w} es {gapPct} más barata.',
  advantageMain: 'La mayor fuente de ventaja es {component}: {side} paga {amount} {cur} menos al año en esta partida.',
  whyPurchase: 'El coste unitario medio del pedido pasa de {from} a {to} {cur}/{unit}.',
  whyOrdering: 'El número de pedidos al año pasa de {from} a {to}.',
  whyHoldingAvg: 'El valor del inventario medio V(Q*)/2 pasa de {from} a {to} {cur}.',
  whyHoldingMax: 'El valor del inventario máximo V(Q*) pasa de {from} a {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'Además, {list} también favorecen a {w}.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: 'En cambio, {list} son más altos en {w}; aunque estos aumentos absorben parte de la ventaja, en conjunto {w} sigue siendo más barata.',
  priceOnly:
    'Si se consideran solo las ofertas de precios: el mismo pedido de {qty} {unit} cuesta {valueA} {cur} con la oferta A y {valueB} {cur} con la oferta B; con esta cantidad, la oferta {cheaper} es {diff} {cur} más barata por pedido.',
  priceRange:
    'Rango de precios: en la oferta A, el primer tramo cuesta {firstA} y el último {lastA} {cur}/{unit}; en la oferta B, el primer tramo cuesta {firstB} y el último {lastB} {cur}/{unit}.',
  opsQtyMore:
    'Con {x} se compran {qx} {unit} en cada pedido ({y}: {qy} {unit}, {dq} {unit}). Como el nivel máximo de inventario es igual a la cantidad de pedido, se necesita más espacio en el almacén.',
  opsQtyLess:
    'Con {x} se compran {qx} {unit} en cada pedido ({y}: {qy} {unit}, {dq} {unit}). Como el nivel máximo de inventario es igual a la cantidad de pedido, se necesita menos espacio en el almacén.',
  opsQtySame: 'En ambos casos se compran {qty} {unit} en cada pedido; la necesidad de almacén no cambia.',
  opsFrequency: '{ordersX} pedidos al año, aproximadamente uno cada {daysX} días ({y}: {ordersY} pedidos, uno cada {daysY} días).',
  opsPayment:
    'El importe pagado en un pedido pasa de {from} a {to} {cur} ({diff} {cur}); el valor del inventario sobre el que se calcula su coste pasa de {stockFrom} a {stockTo} {cur}.',
  opsSavings: 'Ahorro frente a la compra sin descuento: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/año ({pct})',
  savingsNone: 'ninguno',
  cautionStockAndCash:
    '{w} es más barata, pero exige un pedido y un inventario mayores y más tesorería por pedido. Si hay limitaciones de capacidad de almacén o de presupuesto, compruebe primero que se pueden cumplir.',
  cautionStock:
    '{w} es más barata, pero exige un pedido y un inventario mayores. Si hay limitaciones de capacidad de almacén o de presupuesto, compruebe primero que se pueden cumplir.',
  cautionCash:
    '{w} es más barata, pero exige más tesorería por pedido. Si hay limitaciones de capacidad de almacén o de presupuesto, compruebe primero que se pueden cumplir.',
  cautionAligned: '{w} es más barata y además requiere menos inventario y menos tesorería por pedido; es ventajosa en el mismo sentido en costes y en operación.',
  cautionNetSavings:
    'La diferencia de costes ya incluye el coste del capital inmovilizado en inventario (tasa i); el ahorro mostrado es el importe neto una vez descontado ese coste.',
  cautionDemandDiffers: 'Las demandas anuales son distintas: se compararon los costes por unidad de demanda, no los costes totales.',
  cautionModelScope:
    'El modelo solo compara costes. Factores como el plazo de entrega, la calidad, el plazo de pago y la fiabilidad del proveedor deben evaluarse por separado.',
  recTieOffer: 'Las dos ofertas son iguales en coste.',
  recTieScenario: 'Los dos escenarios son iguales en coste.',
  recTieLessStock: '{side} puede ser operativamente más cómoda porque requiere menos inventario.',
  recTieChoose: 'Haga la elección según condiciones distintas del coste.',
  recWinner: 'Trabaje con {side} y pida {qty} {unit} en cada pedido ({orders} pedidos al año).',
  recSaving: 'Esta elección ahorra {amount} {cur} al año frente a la opción {l}.',
};
