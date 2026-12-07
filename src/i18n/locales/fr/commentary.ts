// commentary — Français
export default {
  compPurchase: 'le prix d’achat',
  compOrdering: 'les coûts de commande (A₁ + A₂)',
  compHolding: 'le coût de possession du stock',
  diffD: 'le besoin annuel (D)',
  diffA1: 'le coût de passation de commande (A₁)',
  diffA2: 'le coût de lot supplémentaire (A₂)',
  diffI: 'le taux annuel de coût de possession du stock (i)',
  diffOffer: 'l’offre de prix (bornes de paliers ou prix)',
  sideLabel: 'option {tag} (« {name} »)',
  reasonSameInputs: 'Toutes les données des deux scénarios sont identiques ; les résultats le sont donc aussi.',
  reasonOnlyOffer:
    'Les deux scénarios ne diffèrent que par l’offre de prix. La demande et les coûts étant identiques, tout l’écart provient de la structure de paliers de l’offre.',
  reasonInputDiffs: 'Les scénarios diffèrent par : {list}. L’écart ci-dessous résulte de l’effet combiné de ces données.',
  headlineTieOffer: 'Les deux offres sont équivalentes en coût annuel',
  headlineTieScenario: 'Les deux scénarios sont équivalents en coût annuel',
  summaryTieTotal: 'Le coût annuel total est de {total} {cur} des deux côtés. Le choix doit se faire selon des conditions autres que le coût (entrepôt, trésorerie, fournisseur).',
  summaryTiePerUnit: 'Le coût annuel par unité de demande est de {value} {cur}/{unit} des deux côtés. Le choix doit se faire selon des conditions autres que le coût.',
  headlineWinner: 'Privilégier l’{side}',
  summaryTotal:
    'Le coût annuel total est de {wTotal} {cur} avec l’option {w} et de {lTotal} {cur} avec l’option {l}. L’option {w} est moins chère de {gap} {cur} par an ({gapPct}).',
  summaryPerUnit:
    'Les demandes étant différentes, les coûts totaux ne sont pas directement comparables ; le coût annuel par unité de demande (K/D) a donc été utilisé. Cet indicateur est de {wValue} {cur}/{unit} avec l’option {w} et de {lValue} {cur}/{unit} avec l’option {l} ; l’option {w} est moins chère de {gapPct}.',
  advantageMain: 'La principale source de l’avantage est {component} : pour l’{side}, ce poste coûte {amount} {cur} de moins par an.',
  whyPurchase: 'Le coût unitaire moyen de la commande passe de {from} à {to} {cur}/{unit}.',
  whyOrdering: 'Le nombre de commandes par an passe de {from} à {to}.',
  whyHoldingAvg: 'La valeur du stock moyen V(Q*)/2 passe de {from} à {to} {cur}.',
  whyHoldingMax: 'La valeur du stock maximal V(Q*) passe de {from} à {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'Autres postes favorables à l’option {w} : {list}.',
  disadvantageItem: '{component} ({amount} {cur})',
  disadvantages: 'En revanche, les postes suivants sont plus élevés pour l’option {w} : {list} ; même si ces hausses absorbent une partie de l’avantage, l’option {w} reste globalement moins chère.',
  priceOnly:
    'En ne considérant que les offres de prix : la même commande de {qty} {unit} coûte {valueA} {cur} avec l’offre A et {valueB} {cur} avec l’offre B ; pour cette quantité, l’offre {cheaper} est moins chère de {diff} {cur} par commande.',
  priceRange:
    'Fourchette de prix : pour l’offre A, {firstA} au premier palier et {lastA} {cur}/{unit} au dernier ; pour l’offre B, {firstB} au premier palier et {lastB} {cur}/{unit} au dernier.',
  opsQtyMore:
    'Avec l’option {x}, chaque commande porte sur {qx} {unit} (option {y} : {qy} {unit}, écart de {dq} {unit}). Le niveau de stock maximal étant égal à la quantité commandée, il faut plus de place en entrepôt.',
  opsQtyLess:
    'Avec l’option {x}, chaque commande porte sur {qx} {unit} (option {y} : {qy} {unit}, écart de {dq} {unit}). Le niveau de stock maximal étant égal à la quantité commandée, il faut moins de place en entrepôt.',
  opsQtySame: 'Des deux côtés, chaque commande porte sur {qty} {unit} ; le besoin en entrepôt ne change pas.',
  opsFrequency: '{ordersX} commandes par an, soit environ une tous les {daysX} jours (option {y} : {ordersY} commandes, une tous les {daysY} jours).',
  opsPayment:
    'Le montant payé par commande passe de {from} à {to} {cur} (écart de {diff} {cur}) ; la valeur du stock sur laquelle le coût du stock est calculé passe de {stockFrom} à {stockTo} {cur}.',
  opsSavings: 'Économie par rapport à l’achat sans remise : option {x} {savingsX}, option {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/an ({pct})',
  savingsNone: 'aucune',
  cautionStockAndCash:
    'L’option {w} est moins chère, mais elle exige des commandes et un stock plus importants, donc davantage de trésorerie par commande. En cas de contrainte de capacité d’entrepôt ou de budget, vérifiez d’abord qu’elle peut être respectée.',
  cautionStock:
    'L’option {w} est moins chère, mais elle exige des commandes et un stock plus importants. En cas de contrainte de capacité d’entrepôt ou de budget, vérifiez d’abord qu’elle peut être respectée.',
  cautionCash:
    'L’option {w} est moins chère, mais elle exige davantage de trésorerie par commande. En cas de contrainte de capacité d’entrepôt ou de budget, vérifiez d’abord qu’elle peut être respectée.',
  cautionAligned: 'L’option {w} est à la fois moins chère et moins exigeante en stock et en trésorerie par commande ; elle est avantageuse dans le même sens sur le plan des coûts et sur le plan opérationnel.',
  cautionNetSavings:
    'L’écart de coût inclut déjà le coût du capital immobilisé dans le stock (taux i) ; l’économie indiquée est le montant net après déduction de ce coût.',
  cautionDemandDiffers: 'Les besoins annuels étant différents, ce sont les coûts par unité de demande, et non les coûts totaux, qui ont été comparés.',
  cautionModelScope:
    'Le modèle ne compare que les coûts. Des facteurs tels que le délai de livraison, la qualité, les conditions de paiement et la fiabilité du fournisseur doivent être évalués séparément.',
  recTieOffer: 'Les deux offres sont identiques en coût.',
  recTieScenario: 'Les deux scénarios sont identiques en coût.',
  recTieLessStock: 'L’option {side} peut être plus confortable sur le plan opérationnel, car elle exige moins de stock.',
  recTieChoose: 'Faites votre choix selon des conditions autres que le coût.',
  recWinner: 'Travaillez avec l’{side} et commandez {qty} {unit} à chaque commande ({orders} commandes par an).',
  recSaving: 'Ce choix permet d’économiser {amount} {cur} par an par rapport à l’option {l}.',
};
