# 16. Externe Importers (.lin, .dlm, .rrs)

## Architectuur & Overzicht

Binnen MyBridge is de ImportHub (`src/ui/components/PbnModal.tsx`) uitgebreid om externe bridge-bestandsformaten automatisch te herkennen en te transformeren naar de interne `SpelState` datastructuur.

De parsers zijn gehuisvest in `src/utils/importers/`:

1. **RRS Importer (`rrsImporter.ts`)**:
   - Ondersteunt het Franse Simultaan toernooiformaat (Roy René Simultané).
   - Leest toernooimetadata (`[Tour]`), borden (`[Board N]`), deeldeals (`md`), veilingnotaties (`bids`), contracten, leiders (`declarer`), Franse toelichting (`comment_FR`) en frequentiestaten (`fr0`..`frN`).
   - Gebruikt fixture `test/fixtures/100813R_1108.rrs`.

2. **LIN Importer (`linImporter.ts`)**:
   - Ondersteunt het BBO (Bridge Base Online) `.lin` formaat.
   - Parset tags zoals `qx` (board nummer), `md` (handnotaties per windrichting), `sv` (kwetsbaarheid), `mb` (biedingen), en `pc` (gespeelde kaarten).
   - Vertaalt LIN handstrings met of zonder scheidingstekens (`.`, spaties) en zet '10' om naar 'T'.

3. **DLM Importer (`dlmImporter.ts`)**:
   - Ondersteunt Dealmaster Pro `.dlm` bestanden met sleutel/waarde paren (`Board=`, `Dealer=`, `Vulnerable=`, `North=`, `South=`, `East=`, `West=`, `Contract=`, `Declarer=`).

4. **Formaat Auto-Detectie (`detectImporter.ts`)**:
   - Analyseert de inhoud van geüploade bestanden of gepakte tekst en bepaalt automatisch of het om `rrs`, `lin`, `dlm`, of `pbn` gaat.

## Gebruik in UI

De gebruiker kan in de **Bestandsuitlezer & ImportHub** kiezen voor:
- **Auto Detectie**: Herkent automatisch het formaat op basis van bestandsinhoud.
- **PBN**: Voor standaard Portable Bridge Notation 2.1 bestanden.
- **LIN (BBO)**: Voor BBO-bestanden.
- **DLM (Dealmaster)**: Voor Dealmaster Pro bestanden.
- **RRS (Simultaan)**: Voor Franse simultaanbestanden.
