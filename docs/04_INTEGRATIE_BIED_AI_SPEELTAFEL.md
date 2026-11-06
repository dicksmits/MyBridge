# Module 3 — Integratie Bied-AI met de Speeltafel & Biedbox (Sessie 56)

## 1. Doel & Context
In Sessie 56 is de complete 3-laags Bied-AI (`biddingEngine` en `kiesBieding`) gekoppeld aan de daadwerkelijke speeltafel (`GameTable` en `UiGameTable`) en de biedbox (`BiddingBox`). Hiermee bieden robotspelers aan tafel autonoom en reglementair op basis van hun gedeelde kaarten, de actuele biedcontext en het actieve biedsysteem (zoals Biedermeijer Rood), inclusief alertverplichtingen en toelichtingen conform WBF Law 40.

## 2. Architectuur & Componentkoppeling

### 2.1 SpelerInterface & RobotSpeler (`src/engine/players/robotPlayer.ts`)
- `RobotSpeler` is uitgebreid met optionele configuratie:
  - `hand?: Hand`: de actuele kaarten van de robotspeler.
  - `biedSysteem?: BiedSysteemDefinitie`: het actieve biedsysteem (standaard Biedermeijer Rood).
  - `thinkingDelayMs?: number`: instelbare denktijdvertraging voor een natuurlijk veilingtempo (standaard 350ms aan de speeltafel).
- In `kiesBod`:
  - Wanneer een hand aanwezig is, bouwt de robot de context op en roept `kiesBieding` aan.
  - Conventionele biedingen met `alert: true` worden verrijkt met `uitleg` vanuit de actieve conventiefamilies (bijv. "Stayman 2♣: vraagt 4-kaart hoog").
  - Bevat veilige backward-compatible fallback naar pass/legale biedingen wanneer geen hand is ingesteld (bijv. in pure mock tests).

### 2.2 Speeltafel Orchestratie (`src/engine/table/gameTable.ts`)
- In `startBiedfase`:
  - Bouwt per beurt een actuele `BiedContext` via `bepaalBiedContext(this.biedverloop, { speler, dealer, kwetsbaarheid })`.
  - Geeft deze context door aan `speler.kiesBod(biedingen, legaleBiedingen, biedContext)`.
  - Creëert een `BiedCall` met behoud van `alert` en `uitleg` en zendt deze via het `onBodGedaan` event naar de speeltafel.

### 2.3 UI Speeltafel & Biedbox (`src/ui/components/GameTable.tsx` & `BiddingBox.tsx`)
- `GameTable.tsx`:
  - Initialiseert de robotspelers (Noord, Oost, West) met hun respectievelijke `hand: dealEn[speler]` en `thinkingDelayMs: 350`.
  - Converteert engine `BiedCall` naar UI `Bid` inclusief `alert` en `uitleg`.
  - Schakelt de `BiddingBox` alleen in wanneer de menselijke speler (Zuid) aan de beurt is (`isVergrendeld: actieveSpeler !== mensPositie`).
- `BiddingBox.tsx`:
  - Toont een amberkleurige `!` badge bij gealerteerde biedingen in het veilingraster.
  - Toont onder de veiling een speciale tray: **"Alerts & Conventies (WBF Law 40)"** met windrichting, bod en toelichting.
  - Biedt de menselijke speler volledige handmatige controle over zijn beurt via de interactieve biedknoppen (Pas, Doubleer, Redoubleer, 1♣ t/m 7SA).

### 2.4 Verfijningen in de Biedmotor (`src/engine/biddingEngine.ts`)
- `rkc_blackwood_4sa`: Voorwaarde `partnerBod.nietSansAtout: true` toegevoegd zodat 4SA over een Sans Atout bod (zoals 3SA) quantitatief blijft en niet als RKC Blackwood wordt geïnterpreteerd.
- `kiesBieding`: Expliciete pas-fallback voor fase `'herbieding'` wanneer geen conventies meer matchen, om herhaalde openingen op 3-hoogte te voorkomen.

## 3. WBF Reglementaire Verwijzingen
- **Law 17 & 18 (Auction Procedure & Bids):** Legale volgorde van biedingen, cyclische beurten vanaf de dealer en handhaving van voldoende biedingen.
- **Law 22 (End of Auction):** 3 opeenvolgende passen beëindigen de veiling (of 4 directe passen bij ingegooid spel).
- **Law 40 (Partnership Understandings & Alerts):** Verplichte melding (alert) en toelichting bij conventionele en kunstmatige biedingen (Stayman, Transfers, RKC Blackwood).

## 4. Verificatie & Poortwachter
- `test/bidding-ai-table-integration.test.tsx`: 5 integratietests voor speeltafelkoppeling, alerts, 4-robot veiling en menselijke overname.
- `npm test`: Alle 44 test suites en 586 tests 100% groen.
- `tsc --noEmit`: 0 TypeScript fouten.
- `compile_applet` & `lint_applet`: 100% geslaagd.
