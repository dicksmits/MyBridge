# Dynamische Responsieve Schaling (`src/ui/responsiveLayout.ts`)

Dit document beschrijft de architectuur voor de dynamische responsieve schaling van de Speeltafel (`GameTable`, `PlayTable`), de Biedbox (`BiddingBox`) en de hoofdnavigatie (`Header`) voor **tablets (landscape & portrait)** en **smartphones in landscape** (`360px–500px` hoogte), met 100% behoud van de oorspronkelijke desktopweergave.

## 1. Viewport-profielen & Geometrie (`src/ui/responsiveLayout.ts`)

De pure hulpfuncties in `src/ui/responsiveLayout.ts` berekenen op basis van `width`, `height` en `fase` (`'bidding' | 'playing'`) het actieve viewport-profiel en de bounding-boxes:

- `bepaalViewportProfiel(width, height)`:
  - `smartphone-landscape`: `width > height && height <= 540` (o.a. `844 × 390` en `915 × 412`)
  - `tablet-landscape`: `width > height && height > 540 && width <= 1280 && height <= 900` (o.a. `1024 × 768` en `1180 × 820`)
  - `tablet-portrait`: `width <= height && width >= 600 && width <= 1024` (o.a. `768 × 1024`)
  - `desktop`: standaard ruime desktopweergave (`uiScale = 1`, `biddingLayout = 'stacked'`)
- `berekenResponsiveSpeeltafelLayout(width, height, fase)`:
  - Op desktop blijft de oorspronkelijke gestapelde full-width weergave (`biddingLayout = 'stacked'`, `uiScale = 1`) volledig intact: de `BiddingBox` staat op volle breedte boven de volle breedte Zuid-hand (`zuid-biedhand-vergroot`) met de originele `lg`-kaartafmetingen (`w-14 h-20`).
  - Bij beperkte vensterbreedte of -hoogte (`width < 900` of `height <= 820`) schakelt `BiddingBox` automatisch naar de compacte 3-rijen modus.
  - Alleen bij compact landscape (`height <= 540 && width > height`) schakelt de biedfase naar `side-by-side` naast het speelveld.
- `valideerViewportGeometrie(layout)`:
  - Verifieert dat `scrollHeight <= clientHeight` (geen verticale paginascrollbar), dat alle onderdelen 100% binnen de viewport vallen en dat Noord, Zuid, het centrale slagveld en de Biedbox elkaar niet overlappen.

## 2. CSS Schaling & Compact Landscape (`src/index.css` & `index.html`)

- `index.html` bevat `viewport-fit=cover`.
- `src/index.css` bevat geen `max-height: 100dvh` op `.mybridge-speeltafel-viewport` (zodat de footer op het Analysescherm en op desktop altijd onderaan de pagina blijft) en past vloeibare kaartschaling (`.mybridge-card-fluid-*`) uitsluitend toe binnen `@media (max-height: 540px) and (orientation: landscape)`.

## 3. Touch-vriendelijke Interactie (NL / EN / FR)

- **1-tik kaartselectie:** `touch-action: manipulation` op speelkaarten voorkomt zoom-vertraging en werkt zonder `:hover`.
- **1-tik Laatste Slag (`PlayTable.tsx`):** De knop `Laatste slag` (`NL`) / `Last trick` (`EN`) / `Dernière levée` (`FR`) opent en sluit met 1 tik een overzicht van de laatst gespeelde slag.
- **1-tik Bieduitleg:** Klikken/tikken op een bod van een tegenstander in de veilinghistorie opent en sluit direct de systeem-uitleg.
