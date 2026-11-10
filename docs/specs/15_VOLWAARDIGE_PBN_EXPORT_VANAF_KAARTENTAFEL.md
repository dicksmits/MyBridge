# 15. Volwaardige PBN Export vanaf het Kaartenscherm (Sessie 80)

## Context & Doel
In Sessie 80 is de PBN 2.1 exporter vanaf de Kaartentafel uitgebreid. Waar PBN export voorheen enkel de handverdelingen en het basiscontract bevatte, wordt nu het volledige spel geëxporteerd inclusief:
1. Volledige WBF metadata header tags (`[Event]`, `[Site]`, `[Date]`, `[Board]`, `[West]`, `[North]`, `[East]`, `[South]`, `[Dealer]`, `[Vulnerable]`, `[Deal]`, `[Declarer]`, `[Contract]`, `[Result]`).
2. Volledig biedverloop (`[Auction "N/E/S/W"]`): alle biedingen (biedingen, pas, double, redouble) geformatteerd 4 per regel volgens PBN 2.1 specificaties.
3. Volledig speelverloop (`[Play "Leader"]`): alle 13 gespeelde slagen in de exacte volgorde van uitkomst en afspel, met 4 kaarten per regel in PBN 2.1 format.

## Architectural Changes & Engine Functions
- **`exportCompletedGameNaarPbn(game: CompletedGame): string`** (`src/engine/pbn.ts`):
  Converteert een volwaardig `CompletedGame` object naar een PBN 2.1 conforme string.
- **`formatBodNaarPbn(bid: Bid): string`** (`src/engine/pbn.ts`):
  Vertaalt interne biedstructuren naar PBN standaardsymbolen (`Pass`, `X`, `XX`, `1C`, `1NT`, etc.).
- **`formatKaartNaarPbn(kaart: Kaart): string`** (`src/engine/pbn.ts`):
  Vertaalt kaarten naar PBN kaartaanduidingen (`SA`, `HK`, `DT`, `C2`, etc.).
- **UI Integratie op Kaartentafel (`src/ui/BoardTable.tsx`)**:
  - Toegevoegd: "Exporteer naar PBN" knoppen (`data-testid="export-pbn-btn"`) op het Kaartenscherm (zowel in de actieve analysebanner als in de algemene kaartentafel-bedieningsbalk).
  - Genereert direct een downloadbaar `.pbn` bestand via browser Blob URL.
- **Globale Import- & BestandsHub (`src/ui/Header.tsx`, `src/ui/components/PbnModal.tsx`)**:
  - Globale actieknop in de topheader omgevormd naar "Importeer Spel" (`data-testid="global-import-btn"`).
  - Oude export-functionaliteit verwijderd uit het globale frame; gefocust op een dedicated **Bestandsuitlezer & ImportHub**.
  - UI-structuur ingericht met formaatkeuzes voor PBN 2.1, BBO LIN en Dealmaster Pro DLM (ter voorbereiding op Sessie 81).

## Verificatie & Testdekking
- **`test/pbn-export-full.test.ts`**:
  - Test 1: Volledige PBN export van een `CompletedGame` inclusief verdeling (`[Deal]`), bieding (`[Auction]`) en slagenspel (`[Play]`).
  - Test 2: Round-trip validatie (`exportCompletedGameNaarPbn` → `importeerVanPbn`) om te garanderen dat de geëxporteerde PBN zonder informatieverlies opnieuw kan worden ingelezen.
- **`test/pbn-import-hub.test.tsx`**:
  - Test 1: Header toont "Importeer Spel" knop.
  - Test 2: PbnModal is omgevormd tot pure BestandsHub zonder export-tab.
  - Test 3: Verwerkt geldige PBN-tekst en verzendt `SpelState`.
  - Test 4: Toont duidelijke foutmelding bij ongeldige bestandsinvoer.
- Alle 73 vitest test-suites zijn 100% groen en `tsc --noEmit` is schoon.

