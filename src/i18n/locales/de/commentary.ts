// commentary — German
export default {
  compPurchase: 'Einkaufskosten',
  compOrdering: 'Bestellkosten (A₁ + A₂)',
  compHolding: 'Lagerhaltungskosten',
  diffD: 'Jahresbedarf (D)',
  diffA1: 'Bestellkosten (A₁)',
  diffA2: 'Zusätzliche Losbestellkosten (A₂)',
  diffI: 'Jährlicher Lagerhaltungskostensatz (i)',
  diffOffer: 'Preisangebot (Staffelgrenzen oder Preise)',
  sideLabel: '{tag} („{name}“)',
  reasonSameInputs: 'Alle Eingaben der beiden Szenarien sind identisch; die Ergebnisse ebenfalls.',
  reasonOnlyOffer:
    'Die beiden Szenarien unterscheiden sich nur im Preisangebot. Da Bedarf und Kosteneingaben gleich sind, geht der gesamte Unterschied auf die Staffelstruktur des Angebots zurück.',
  reasonInputDiffs: 'Die Szenarien unterscheiden sich in folgenden Eingaben: {list}. Der Unterschied unten ist die gemeinsame Wirkung dieser Eingaben.',
  headlineTieOffer: 'Beide Angebote sind bei den jährlichen Kosten gleichwertig',
  headlineTieScenario: 'Beide Szenarien sind bei den jährlichen Kosten gleichwertig',
  summaryTieTotal: 'Die jährlichen Gesamtkosten betragen auf beiden Seiten {total} {cur}. Die Wahl sollte nach nicht kostenbezogenen Bedingungen (Lager, Liquidität, Lieferant) getroffen werden.',
  summaryTiePerUnit: 'Die jährlichen Kosten je Bedarfseinheit betragen auf beiden Seiten {value} {cur}/{unit}. Die Wahl sollte nach nicht kostenbezogenen Bedingungen getroffen werden.',
  headlineWinner: '{side} ist vorzuziehen',
  summaryTotal:
    'Die jährlichen Gesamtkosten betragen bei {w} {wTotal} {cur}, bei {l} {lTotal} {cur}. {w} ist pro Jahr um {gap} {cur} ({gapPct}) günstiger.',
  summaryPerUnit:
    'Da die Bedarfe verschieden sind, lassen sich die Gesamtkosten nicht direkt vergleichen; verwendet wurden die jährlichen Kosten je Bedarfseinheit (K/D). Dieser Wert beträgt bei {w} {wValue} {cur}/{unit}, bei {l} {lValue} {cur}/{unit}; {w} ist um {gapPct} günstiger.',
  advantageMain: 'Die größte Quelle des Vorteils ist {component}: {side} zahlt hier pro Jahr {amount} {cur} weniger.',
  whyPurchase: 'Die durchschnittlichen Stückkosten der Bestellung sinken von {from} auf {to} {cur}/{unit}.',
  whyOrdering: 'Die Zahl der Bestellungen pro Jahr ändert sich von {from} auf {to}.',
  whyHoldingAvg: 'Der durchschnittliche Lagerwert V(Q*)/2 ändert sich von {from} auf {to} {cur}.',
  whyHoldingMax: 'Der höchste Lagerwert V(Q*) ändert sich von {from} auf {to} {cur}.',
  advantageItem: '{component} ({amount} {cur})',
  advantageAlso: 'Außerdem spricht {list} für {w}.',
  disadvantageItem: '{component} {amount} {cur}',
  disadvantages: 'Dagegen sind {list} bei {w} höher; diese Erhöhungen zehren einen Teil des Vorteils auf, insgesamt bleibt {w} aber günstiger.',
  priceOnly:
    'Betrachtet man nur die Preisangebote: Dieselbe Bestellung von {qty} {unit} kostet mit Angebot A {valueA} {cur} und mit Angebot B {valueB} {cur}; bei dieser Menge ist Angebot {cheaper} pro Bestellung um {diff} {cur} günstiger.',
  priceRange:
    'Preisspanne: Bei Angebot A beträgt der Preis in der ersten Staffel {firstA}, in der letzten {lastA} {cur}/{unit}; bei Angebot B in der ersten Staffel {firstB}, in der letzten {lastB} {cur}/{unit}.',
  opsQtyMore:
    'Mit {x} werden pro Bestellung {qx} {unit} bezogen ({y}: {qy} {unit}, {dq} {unit}). Da der höchste Lagerbestand der Bestellmenge entspricht, wird mehr Lagerplatz benötigt.',
  opsQtyLess:
    'Mit {x} werden pro Bestellung {qx} {unit} bezogen ({y}: {qy} {unit}, {dq} {unit}). Da der höchste Lagerbestand der Bestellmenge entspricht, wird weniger Lagerplatz benötigt.',
  opsQtySame: 'Auf beiden Seiten werden pro Bestellung {qty} {unit} bezogen; der Lagerbedarf ändert sich nicht.',
  opsFrequency: '{ordersX} Bestellungen pro Jahr, etwa alle {daysX} Tage ({y}: {ordersY} Bestellungen, alle {daysY} Tage).',
  opsPayment:
    'Der Betrag je Bestellung ändert sich von {from} auf {to} {cur} ({diff} {cur}); der Lagerwert, auf dem die Lagerkosten beruhen, ändert sich von {stockFrom} auf {stockTo} {cur}.',
  opsSavings: 'Ersparnis gegenüber dem Einkauf ohne Rabatt: {x} {savingsX}, {y} {savingsY}.',
  savingsAmount: '{amount} {cur}/Jahr ({pct})',
  savingsNone: 'keine',
  cautionStockAndCash:
    '{w} ist günstiger, erfordert aber größere Bestellungen und Lagerbestände sowie mehr Liquidität pro Bestellung. Bei Lagerkapazitäts- oder Budgetgrenzen prüfen Sie zuerst, ob dies erfüllbar ist.',
  cautionStock:
    '{w} ist günstiger, erfordert aber größere Bestellungen und Lagerbestände. Bei Lagerkapazitäts- oder Budgetgrenzen prüfen Sie zuerst, ob dies erfüllbar ist.',
  cautionCash:
    '{w} ist günstiger, erfordert aber mehr Liquidität pro Bestellung. Bei Lagerkapazitäts- oder Budgetgrenzen prüfen Sie zuerst, ob dies erfüllbar ist.',
  cautionAligned: '{w} ist sowohl günstiger als auch mit weniger Lagerbestand und weniger Liquidität pro Bestellung verbunden; bei Kosten und Betrieb zeigt der Vorteil in dieselbe Richtung.',
  cautionNetSavings:
    'Die Kosten des im Lager gebundenen Kapitals (Satz i) sind im Kostenunterschied bereits enthalten; die gezeigte Ersparnis ist der Nettobetrag nach Abzug dieser Kosten.',
  cautionDemandDiffers: 'Die Jahresbedarfe sind verschieden: Verglichen wurden nicht die Gesamtkosten, sondern die Kosten je Bedarfseinheit.',
  cautionModelScope:
    'Das Modell vergleicht nur Kosten. Faktoren wie Lieferzeit, Qualität, Zahlungsziel und Zuverlässigkeit des Lieferanten müssen gesondert bewertet werden.',
  recTieOffer: 'Beide Angebote sind kostenmäßig gleich.',
  recTieScenario: 'Beide Szenarien sind kostenmäßig gleich.',
  recTieLessStock: '{side} kann betrieblich günstiger sein, da weniger Lagerbestand benötigt wird.',
  recTieChoose: 'Treffen Sie die Wahl nach nicht kostenbezogenen Bedingungen.',
  recWinner: 'Arbeiten Sie mit {side} und bestellen Sie jeweils {qty} {unit} ({orders} Bestellungen pro Jahr).',
  recSaving: 'Diese Wahl spart gegenüber {l} pro Jahr {amount} {cur}.',
};
