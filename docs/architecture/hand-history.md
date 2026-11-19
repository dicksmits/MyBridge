# Spelgeschiedenis (Hand History) & 1-Klik Debug-Export

## Overzicht
Sessie 180 introduceert een lokale, persistente spelgeschiedenis (`src/utils/handHistory.ts`) met bijbehorende gebruikersinterface (`src/ui/components/HandHistoryView.tsx`) in **Analyse & Handwerkplaats** en een snelkoppeling op de **Start-Hub**.

## Opslagmodel (`src/utils/handHistory.ts`)
- **Sleutel & Limiet:** Records worden opgeslagen onder `mybridge_hand_history_v1` in `localStorage` met een FIFO-limiet van maximaal **100 spellen** (`MAX_HAND_HISTORY_RECORDS`). Het meest recente spel staat altijd vooraan.
- **Inhoud per record (`HandHistoryRecord`):**
  - `timestamp`, `modus` (`Vrij spel` | `Paren` | `Viertallen IMP`), eventuele `toernooiNaam`
  - Gebruikte biedsystemen (`systeemNZ`, `systeemOW`)
  - `boardNumber`, `gever`, `vulnerability` en alle 4 handen (`deal`)
  - Het volledige `biedverloop` inclusief `alert`, `uitleg` en gecompacteerde `analyse.herkomst`
  - Eindcontract, `leider`, `uitkomstKaart`, volledig slagenverloop (`slagen`), `tricksMade`, `score` en eventueel `impResultaat`
  - Optionele debug-markering (`gemarkeerdVoorDebug`) en vrije `notitie`

## Automatische Registratie
Aan het einde van elk spel in `src/ui/components/GameTable.tsx` (zowel bij los vrij spel als in paren- en viertallentoernooien) wordt automatisch een compact record opgeslagen in `localStorage` via `saveHandHistoryRecord`.

## 1-Klik Acties
1. **Open in Analysetafel:** Converteert het record naar `CompletedGame` (`handHistoryRecordToCompletedGame`), activeert dit via `addCompletedGame` in `gameHistoryStore`/`analyseStore` en opent `Kaartentafel (Replay & DDS)` op zet 0.
2. **Open in Handwerkplaats:** Converteert het record naar `WerkplaatsSpel` (`handHistoryRecordToWerkplaatsSpel`) en laadt alle 4 handen, biedingen en notitie in `HandComposer`.
3. **Kopieer Debug-Rapport:** Genereert via `formatHandHistoryDebugReport` een leesbaar tekstblok (metadata, gebruikte systemen, notitie, 4 handen, biedverloop met `[ALERT]` + redenering, slagenverloop en volledige PBN) en kopieert dit naar het klembord.
