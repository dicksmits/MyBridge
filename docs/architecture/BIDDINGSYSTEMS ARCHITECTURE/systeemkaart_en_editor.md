# Systeemkaart in 6 Hoofdstukken, Overzicht & JSON-Editor (Sessie 137)

## Doel

Het Biedsystemen-scherm (`src/ui/components/ConventionManagerView.tsx`) biedt naast de bestaande volledige weergave een rustig **Overzichtsscherm** (`initieleWeergave="overzicht"`, gebruikt in `src/App.tsx`), een **Detailscherm met 7 tabbladen** (`initieleWeergave="detail"`), een printbare **A4 Systeemkaart (PDF)** (`SysteemkaartPdfView.tsx`) en een **Conventies & Regels Editor (JSON)** (`ConventieJsonEditor.tsx`).

## Pure Engine-helpers (`src/engine/systemCardHelpers.ts`)

- **`SYSTEEMKAART_HOOFDSTUKKEN`**: Groepeert alle ingebouwde en eigen conventiefamilies in 6 vaste bridge-hoofdstukken:
  1. `1-niveau-antwoorden` (1-niveau & Antwoorden)
  2. `2-niveau-preemptief` (2-niveau & Preëmptief)
  3. `sa-systeem` (SA-systeem)
  4. `speciale-conventies-tussenbieden` (Speciale conventies & Tussenbieden)
  5. `slem-bieden` (Slem bieden)
  6. `uitkomen-signaleren` (Uitkomen & Signaleren)
- **`berekenSysteemKarakteristiek(profiel, taal)`**: Berekent 1SA-range, 4-/5-kaart hoog, 2-openingen en belangrijkste actieve conventies voor de overzichtskaarten.
- **`bouwSysteemkaartPdfData(profiel, opties)`**: Bouwt meertalige A4-systeemkaartdata over alle 6 hoofdstukken met kaartsymbolen (`♠ ♥ ♦ ♣`) en bodnotatie via `formatBod` uit `src/i18n/bridgeFormat.ts`.
- **Eigen families & regels**:
  - `maakOfBewerkCustomFamilieInProfiel` / `verwijderCustomFamilieUitProfiel` beheren `BiedSysteem.customFamilies`.
  - `maakOfBewerkCustomRegelInProfiel` / `verwijderCustomRegelUitProfiel` beheren `BiedSysteem.customRules` (inclusief `kleurLengte`, `biedverloopPatroon`, `alert`, `prioriteit` en meertalige velden).
  - `valideerBiedSysteemData` (`src/engine/biddingValidator.ts`) valideert zowel basisfamilies als `systeem.customFamilies`.
- **Veilig verwijderen (`verwijderEigenSysteemVeilig`)**: Verwijdert gebruikerssystemen via `UserBiddingSystemStore` (standaardsystemen blijven beschermd) en zet actieve NZ/OW-verwijzingen veilig terug op `nbb-biedermeijer-groen`.
