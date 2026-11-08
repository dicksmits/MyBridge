# Module 05: AI-Afspel — Handentelling (Veiling-prior) & Plan van Aanpak (DDS Dummy-analyse)

Gedocumenteerd conform Grondregel B8 (Documentatieplicht) en Deel B van het architectuurprotocol.
Datum: 2026-11-07 — Sessie 66.

---

## 1. Doel & Context

In eerdere sessies werd Laag 1 (Wettelijk filter) en Laag 2 (Heuristieken: 2e man laag, 3e man hoog, 4e man duiken/winnen) van de afspeel-pipeline opgezet en versterkt. In Sessie 65 werd de WASM / fallback DDS-solver (Laag 3) symmetrisch geijkt.

Sessie 66 breidt Laag 3 van de beslis-pipeline uit met:
1. **Handentelling & Waarschijnlijkheden (Veiling-prior)**: De robot leidt uit de veiling af welke speler welke minimumlengtes en HCP bezit, en verdeelt de onbekende kaarten statistisch gewogen.
2. **Het Plan van Aanpak (DDS Dummy-analyse)**: Zodra de leider de dummy opengedekt ziet liggen (conform **WBF Law 41D**), analyseert hij direct de gecombineerde handen, bepaalt hij de directe honneurslagen, snit- en lengtekansen, berekent hij de DDS-slagpotentie en formuleert hij een strategisch stappenplan.

---

## 2. Handentelling & Veiling-prior (`src/engine/ai/handCounting.ts`)

### 2.1 Biedprofielen
Uit de veiling (**WBF Law 17 & 18**) worden restricties afgeleid voor de 4 spelers:
- **Pas vóór opening**: Hand bevat maximaal 11 HCP.
- **1-in-een-kleur opening**: Minstens 12 HCP; 5-kaart in ♠ of ♥ (Biedermeijer/SAYC), minstens 3-kaart in ♦ of ♣.
- **1SA opening**: 15–17 HCP, gebalanceerde verdeling (minstens 2 in elke kleur, maximaal 5 in minor, maximaal 4 in major).
- **2-niveau opening (Zwakke Twee)**: 5–10 HCP, 6-kaart in de geboden kleur.
- **3-niveau opening (Preempt)**: 5–10 HCP, minstens 7-kaart in de geboden kleur.
- **Volgbod 1- of 2-niveau**: Minstens 10 HCP, minstens 5-kaart.
- **Preëmptief sprongvolgbod (3-niveau+)**: 5–10 HCP, minstens 7-kaart.

### 2.2 Kansverdeling van Onbekende Kaarten
Gegeven de kaarten die bekend zijn (eigen hand + dummy + reeds gespeelde kaarten) en de resterende 26 (of minder) onbekende kaarten:
- Per kleur wordt berekend hoeveel kaarten nog buiten zijn.
- Bieders die in de veiling een kleur beloofd hebben krijgen hun vereiste minimumlengte toegewezen plus een evenredig aandeel van het onbegrensde restant.
- Tegenspelers zonder biedactie in die kleur krijgen het symmetrische restant toebedeeld.

---

## 3. Het Plan van Aanpak / Dummy-analyse (`src/engine/ai/planVanAanpak.ts`)

Conform **WBF Law 41D** wordt de dummy geopend zodra de openingsuitkomst op tafel ligt. Op dat moment beschikt de leider over volledige informatie over 26 kaarten (eigen hand + dummy).

### 3.1 Slagpotentie per Kleur (`KleurPlan`)
Voor elke kleur (♠, ♥, ♦, ♣) berekent de analyse:
- **Directe slagen**: Opeenvolgende tophonleurs vanaf het Aas (A, AK, AKQ, AKQJ).
- **Snitkansen**: Detectie van tenaces zoals ♠A-♠V (snit over de Heer, 50% kans), ♥H-♥B (snit over de Vrouw).
- **Lengte-ontwikkeling**: Wanneer de gecombineerde fit $\ge 7$ kaarten bedraagt en tegenstandersbreuken (bijv. 3-2 of 4-2) extra lengteslagen kunnen opleveren na het afstaan van verliezers.
- **Aftroeven in de dummy**: Korte kleuren in de dummy (renonce of singleton) bij troefcontracten.

### 3.2 Double Dummy Solver Evaluatie
De analyse roept `berekenDDS` aan voor het contract en de troefdenominatie. De gerapporteerde DDS-slagen worden vergeleken met de contractdoelstelling (niveau + 6).

### 3.3 Strategie & Troef Trekken
- **Troefcontracten**: Indien tegenstanders nog troeven bezitten en de eigen fit toereikend is, wordt `troefTrekkenNodig: true` gezet. De robotleider zal bij het voorspelen (1e hand) prioriteit geven aan het ontwapenen van de tegenstanders.
- **Sans Atout**: In SA is `troefTrekkenNodig: false`; de focus ligt op directe tophonleurs en snit- of lengteontwikkeling.

---

## 4. Wettelijke Grondslagen (WBF 2017)
- **Law 17 & 18**: Biedprocedures, openingsbiedingen en conventionele afspraken.
- **Law 40**: Partnership understandings — afleiden van handkenmerken uit partner- en tegenspelerbiedingen.
- **Law 41D**: Dummy's hand open na de openingsuitkomst.
- **Law 44**: Manner of play — spelen naar een slag en uitkomstvolgorde.
