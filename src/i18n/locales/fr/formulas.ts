// formulas — Français
export default {
  holdingCost: 'Coût annuel de possession du stock',
  totalCost: 'Coût annuel total',
  withinTier: 'Dans le palier j',
  firstDerivative: 'Dérivée première',
  secondDerivative: 'Dérivée seconde',
  theoreticalEoq: 'Quantité économique de commande théorique',
  methodTitleEnb: 'Calcul du coût sur la base du stock maximal (I_enb)',
  methodTitleAvg: 'Calcul du coût sur la base du stock moyen (Ī)',
  commonIntro: '<strong>Formules communes.</strong> Le montant total de la commande s’obtient en multipliant la quantité relevant de chaque palier par son propre prix, puis en additionnant :',
  methodIntro: '<strong>{title}.</strong> Selon la méthode retenue par l’entreprise :',
  convexity:
    '{aPositive} et les prix n’augmentant pas d’un palier à l’autre, {bracketPositive} ; par conséquent {secondPositive} et le point d’annulation {firstZero}, soit {q0}, donne le coût minimal à l’intérieur du palier. Si la valeur ne tombe pas dans sa propre plage {range}, il n’existe pas de solution valide pour ce palier et celui-ci n’est pas retenu dans la comparaison. Avec une remise incrémentale, les points de rupture des prix ne peuvent pas donner le coût minimal ; les bornes de remise ne sont donc pas ajoutées comme candidats.',
};
