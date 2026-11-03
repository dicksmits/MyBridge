# MyBridge — Systeemarchitectuur: Afspel & Robot-AI

Dit document beschrijft de gelaagde architectuur voor de speelfase (afspel en tegenspel) en de beslislogica van de `RobotSpeler` binnen **MyBridge**. Het dient als blauwdruk voor het combineren van elementaire bridge-wijsheid, veiling-informatie, heuristieken en diepe WebAssembly-berekeningen.

## 1. Doelstelling van de AI-Laag

De robot-AI is niet ontworpen als een simpele, blinde rekenmachine, maar als een intelligente speler die de menselijke logica benadert. De AI moet in staat zijn om:

- Te handelen onder onvolledige informatie (zicht op slechts 26 van de 52 kaarten: eigen hand + dummy).

- Elementaire bridge-regels en heuristieken direct toe te passen zonder onnodige rekenvertraging.

- Waarschijnlijkheden en diepe solver-analytiek (WASM DDS + Monte Carlo) in te zetten voor complexe of beslissende slagen.

## 2. De Gelaagde Beslis-Pipeline (The Play Pipeline)

Wanneer de `RobotSpeler` op de beurt is om een kaart te spelen (`kiesSpeelKaart`), doorloopt de beslissing een strikte gelaagde pipeline. Elke laag kan een kaart selecteren; als een laag geen definitief uitsluitsel geeft, wordt doorgeschakeld naar de volgende (diepere) laag.

Plaintext

```
[ Laag 1: Wettelijk Filter ] ──> [ Laag 2: Heuristieken & Tabellen ] ──> [ Laag 3: Diepe Analyse (DDS / Monte Carlo) ]
```

### Laag 1: Het Wettelijke Filter (Hard Constraints)

- **Verantwoordelijkheid:** Absolute handhaving van de spelregels (Law 44/45).

- **Werking:** Filtert alle kaarten uit de hand die niet gespeeld mogen worden (bijv. verplicht kleur bekennen). Dit is een niet-onderhandelbare basis.

### Laag 2: Bridge-Wijsheid & Heuristieken (Regels & Tabellen)

- **Verantwoordelijkheid:** Snel en natuurlijk gedrag voor routinematige slagen.

- **Werking:** Implementeert klassieke bridge-principes via regels of lookup-tabellen:

  - *Derde hand speelt hoog* (indien mogelijk de eersten in de slag dekken of de hoogste kaart bijspelen).

  - *Tweede hand speelt laag*.

  - Uitkomsten uit specifieke kleurcombinaties (bijv. uitkomen met de heer uit heer-vrouw-boer).

  - Direct winstgevende slagen direct incasseren (bijv. een losse aas of heer ophalen als de slag al veilig is).

### Laag 3: Probabilistische & Diepe Analytiek (DDS + Monte Carlo)

- **Verantwoordelijkheid:** Complexe eindspel-situaties, snitten en optimalisatie van het contract.

- **Werking:**

  - Verdisconteert de 26 onbekende kaarten door middel van waarschijnlijkheden en veiling-conclusies.

  - Past **Monte Carlo-simulaties** toe om over mogelijke handverdelingen van de tegenspelers te middelen.

  - Roept de WASM Double Dummy Solver (`berekenDDS`) aan om per kandidaat-kaart het mathematisch maximale resultaat te berekenen.

## 3. Toekomstige Uitbreidingen

- **Bied-AI (Bidding Pipeline):** Dezelfde gelaagde filosofie (harde regels / conventies in Laag 2, puntentelling en systeemtabellen, en waarschijnlijkheidsanalyse) zal in een latere fase worden doorgevoerd voor de biedfase.

- **Systeemconfiguratie:** Mogelijkheid om robots te koppelen aan specifieke bied- en speelconventies (zoals Acol of SAYC).
