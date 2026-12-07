// formulas — English
export default {
  holdingCost: 'Annual holding cost',
  totalCost: 'Total annual cost',
  withinTier: 'Within tier j',
  firstDerivative: 'First derivative',
  secondDerivative: 'Second derivative',
  theoreticalEoq: 'Theoretical economic order quantity',
  methodTitleEnb: 'Cost calculation based on maximum inventory (I_enb)',
  methodTitleAvg: 'Cost calculation based on average inventory (Ī)',
  commonIntro: '<strong>Common formulas.</strong> The total amount of an order is found by multiplying the quantity falling in each tier by that tier’s own price and summing:',
  methodIntro: '<strong>{title}.</strong> According to the method chosen by the business:',
  convexity:
    'Since {aPositive} and prices do not increase across tiers, {bracketPositive}; therefore {secondPositive}, and the point {q0} where {firstZero} gives the lowest cost within the tier. If the value does not fall in its own range {range}, there is no valid solution for that tier and the tier is excluded from the comparison. Under an incremental discount the price breakpoints cannot give the lowest cost, so discount limits are not treated as candidates separately.',
};
