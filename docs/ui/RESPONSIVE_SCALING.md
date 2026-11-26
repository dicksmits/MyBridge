# Dynamische Responsieve Schaling & Mobiele/Tablet Speeltafel (`src/ui/responsiveLayout.ts`)

Dit document beschrijft de architectuur voor de dynamische responsieve schaling en de 100dvh mobiele/tablet-weergave van de Speeltafel (`GameTable`, `PlayTable`), de Biedbox (`BiddingBox`) en de hoofdnavigatie (`Header`) voor **smartphones (portrait & landscape)** en **tablets (landscape & portrait)**, met 100% behoud van de oorspronkelijke desktopweergave (`1440 × 900`).

## 1. Viewport-profielen & Geometrie (`src/ui/responsiveLayout.ts`)

De pure hulpfuncties in `src/ui/responsiveLayout.ts` berekenen op basis van `width`, `height` en `fase` (`'bidding' | 'playing' | 'scored'`) het actieve viewport-profiel en de bounding-boxes:

- `bepaalViewportProfiel(width, height)`:
  - `smartphone-portrait`: `width <= height && width < 600` (o.a. `390 × 844` en `412 × 915`)
  - `smartphone-landscape`: `width > height && height <= 540` (o.a. `844 × 390` en `915 × 412`)
  - `tablet-landscape`: `width > height && height > 540 && width <= 1280 && height <= 900` (o.a. `1024 × 768` en `1180 × 820`)
  - `tablet-portrait`: `width <= height && width >= 600 && width <= 1024` (o.a. `768 × 1024`)
  - `desktop`: standaard ruime desktopweergave (`uiScale = 1`, `biddingLayout = 'stacked'`, `isMobielOfTablet = false`)
- `berekenResponsiveSpeeltafelLayout(width, height, fase)`:
  - Op desktop blijft de oorspronkelijke gestapelde full-width weergave (`biddingLayout = 'stacked'`, `uiScale = 1`, `isMobielOfTablet = false`) volledig intact.
  - Op mobiel en tablet (`width < 1024`, `height <= 540` of `tablet-landscape`) is `isMobielOfTablet = true`, `singleRowCardFan = true` en `compactHeaderHeight = 42`.
- `berekenEnkeleRijKaartWaaier(containerWidth, cardCount, cardWidth)`:
  - Berekent dynamisch de horizontale kaartoverlap (`overlapMarginPx`) voor 1..13 kaarten zodat een enkele horizontale rij (`flex-nowrap`) altijd binnen het scherm past en de linkerbovenhoek van elke kaart (rang + kleursymbool) `>= 18px` zichtbaar en comfortabel tikbaar blijft.
- `valideerViewportGeometrie(layout)`:
  - Verifieert over alle drie de fasen (`'bidding' | 'playing' | 'scored'`) dat `scrollHeight <= clientHeight` (geen verticale scroll), dat Noord, Zuid (op 1 rij) en de Biedbox / slagzone / score-overlay volledig binnen de viewport vallen en elkaar niet overlappen.

## 2. Mobiele & Tablet Speeltafel Opzet (Sessie 227, bijgewerkt in Sessie 230 & 237)

1. **Compacte Topbalk (~42px) & Enkele Slagenteller zonder Hand-overlap:**
   - Slanke bovenbalk (`speeltafel-compact-topbar`) met terugknop (`←`), `topbar-contract-badge` (**Contract & Leider**, bijv. `3♠ · N`, `3SA · N`, `3NT · N`), `Claim`-knop (`claim-btn`, zichtbaar tijdens het spelen en uitgeschakeld tijdens een lopende halve slag), `Undo`, `Hint`, `Laatste slag`-toggle, `Biedverloop`-knop en een tandwielmenu (`speeltafel-tandwiel-btn`) met slagpauze (`0s–3s`) en wedstrijdregels.
   - Bovenin de normale flow van het laken staan de kwetsbaarheidsbadge (`speeltafel-spel-kwetsbaarheid`) en exact één **Slagenteller** (`laken-hoek-slagen-badge`: `Wij: X / Zij: Y` · `We: X / They: Y` · `Nous: X / Eux: Y`) zonder `absolute`-projectie over de handen. Op Desktop (`>= 1280px`) wordt uitsluitend `wbf-art-65-slagen` onder het speelveld getoond.
2. **Enkele Horizontale Kaartwaaier & 2-tiks Kaartselectie:**
   - Noord en Zuid staan op mobiel/tablet altijd op één horizontale rij (`flex-nowrap`, `data-single-row-fan="true"`).
   - Bij `confirmCardPlay` schuift de geselecteerde kaart bij de eerste tik omhoog (`translateY(-14px)`, `data-selected-lift="true"`) en wordt bij de tweede tik gespeeld (of direct bij 1-tik modus).
   - West (`data-compact-side-seat="links"`) en Oost (`data-compact-side-seat="rechts"`) staan als compacte zijstroken links en rechts naast het centrale slagveld (smaller op schermen `< 400px`).
3. **Zwevende Biedbox, 4-koloms Veilinghistorie & Bevestiging na het Bieden:**
   - Tijdens het bieden staan Noord bovenaan (`bidding-laken-noord-hand`) en Zuid onderaan (`zuid-biedhand-vergroot` in 1 rij) met de zwevende `BiddingBox` (`floating-laken-bidding-box`) en compacte 4-koloms veilinghistorie gecentreerd op het laken.
   - Tikken op een bod van een tegenstander (`O`/`W`) opent een compacte, sluitbare popover (`opponent-bid-uitleg-popover`) met publieke systeemuitleg in **NL**, **EN** en **FR** zonder kaartverraad.
   - Na drie opeenvolgende passen op een contractbod blijft het biedscherm staan met het eindcontract, leider, uitkomer en een meertalige bevestigingsknop (`bevestig-start-afspelen-btn`: *Start afspelen* / *Start play* / *Commencer le jeu*, ook via Enter/Spatie) voordat de afspeelfase start.
4. **Eindscore & Analyse-overlay midden op het laken:**
   - Zodra het spel klaar is staan alle 4 de handen open langs de randen (`eindscore-laken-open-handen`) en verschijnt de compacte score-overlay (`laken-eindscore-overlay`) midden op het laken met directe knoppen voor **Volgend Spel** en **Analyse / Double-Dummy**.

