// formulas — Spanish
export default {
  holdingCost: 'Coste anual de mantenimiento del inventario',
  totalCost: 'Coste total anual',
  withinTier: 'Dentro del tramo j',
  firstDerivative: 'Primera derivada',
  secondDerivative: 'Segunda derivada',
  theoreticalEoq: 'Cantidad económica de pedido teórica',
  methodTitleEnb: 'Cálculo del coste sobre el inventario máximo (I_enb)',
  methodTitleAvg: 'Cálculo del coste sobre el inventario medio (Ī)',
  commonIntro: '<strong>Fórmulas comunes.</strong> El importe total del pedido se obtiene multiplicando la cantidad que cae en cada tramo por el precio de ese tramo y sumando los resultados:',
  methodIntro: '<strong>{title}.</strong> Según el método elegido por la empresa:',
  convexity:
    'Como {aPositive} y los precios no aumentan de un tramo al siguiente, {bracketPositive}; por eso {secondPositive} y el punto {firstZero}, {q0}, da el coste mínimo dentro del tramo. Si el valor no cae en su propio tramo {range}, ese tramo no tiene solución válida y no se incluye en la comparación. En el descuento incremental los puntos de ruptura de precio no pueden dar el coste mínimo, por lo que los límites de descuento tampoco se añaden como candidatos.',
};
