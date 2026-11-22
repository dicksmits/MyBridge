# Echte Clubavond-rotatie in Toernooimodus (NBB 12-paren Multiplex + Tafelrotatie NZ/OW)

**Datum:** 22 november 2026  
**Status:** Actief (Sessie 213)  
**Bronmodule:** `src/engine/tournament/multiplexClubRotation.ts`

---

## 1. Overzicht

In de Toernooimodus zit de speler niet langer standaard alle 24 spellen op Zuid, maar volgt een **echt NBB '93 12-paren Multiplex-schema** (6 tafels × 6 ronden × 4 spellen per ronde) via `genereerMultiplexNbb93Schema(12)`.

Bij de start of `Reset` van een toernooi krijgt de speler een willekeurig paarnummer (`1` t/m `12`) toegewezen via `kiesWillekeurigPaarNummer(rng)`. Voor dit paarnummer bepaalt `bepaalClubRotatieSchema(paarNummer, totaalBorden)` per blok van 4 spellen of de speler uitkomt als **NZ (`Zuid`)** of **OW (`West`)**. Het toebedeelde paarnummer wordt getoond in de toernooibanner (`toernooi-paar-badge`), in de bordstepper en op de speeltafel.

---

## 2. Ronde-sortering & Zittingslengtes

- Alle 6 spelsets (`A: 1–4`, `B: 5–8`, `C: 9–12`, `D: 13–16`, `E: 17–20`, `F: 21–24`) worden oplopend gesorteerd op `boardNumber`, zodat de speler altijd in natuurlijke spelvolgorde (`Spel 1`, `Spel 2`, ...) speelt.
- Kortere zittingslengtes (`8`, `12`, `16`, `20` borden) snijden zonder alternatief loopschema exact het voorvoegsel `1..N` van het 24-spellen Multiplex-schema af.
- Zittingen langer dan 24 spellen (`28`, `32`, `40`) roteren cyclisch modulo 24 door.
- Wanneer geen `spelerPaarNummer` is meegegeven, valt `haalSpelerPositieVoorBord(undefined, boardNumber)` veilig terug op `NS` / `Zuid`.

---

## 3. Visuele Tafelrotatie (90° met de klok mee)

De interne engine (`Deal`, biedverloop en 4-koloms biedtabellen) blijft altijd op vaste windrichtingen (`Noord`, `Oost`, `Zuid`, `West`). Uitsluitend de presentatielaag (`PlayTable.tsx` en `GameTable.tsx`) draait via `bepaalTafelPosities(mensPositie)` zodat de speler altijd onderaan het scherm zit:

| `mensPositie` | Onder | Links | Boven | Rechts |
| :--- | :--- | :--- | :--- | :--- |
| `Zuid` (NZ) | Zuid | West | Noord | Oost |
| `West` (OW) | West | Noord | Oost | Zuid |

Wanneer de speler `OW` speelt, bestuurt de speler beide handen van het OW-paar zodra Oost of West leider is (`Oost` als leider + `West` als dummy, of `West` als leider + `Oost` als dummy).

---

## 4. Scoring vanuit Spelersperspectief (NZ & OW)

Alle drie de telmethodes in de toernooirekenlaag en UI ondersteunen zowel `NS` als `EW`:

- **Paren (%)** (`src/engine/tournament/rollingScore.ts`): matchpointpercentage wordt direct vanuit `EW` berekend (`100 - nsPercentage` binnen de 0–100%-schaal) zodra `playedLine === 'EW'`. PBN-export noteert `[West "Mens (West)"]`.
- **Butler (IMP)** (`src/engine/butlerScoring.ts`): bij `EW` worden datumscore, eigen score, puntverschil en IMP-uitslag vanuit OW-perspectief gespiegeld (`eigenScoreVoorSpeler` en genegateerde datumscore).
- **Viertallen (IMP)** (`src/engine/tournament/teamsImpTournament.ts`): bij `EW` wordt `-userScore` vergeleken met `-closedRoomScoreNs` (// Law 78B (International Matchpoint Scoring)).

---

## 5. UI-Paarnummer & Lijnindicator (NL / EN / FR)

`formatSpelerPaarTekst(paarNummer, taal)` en `formatSpelerLijnTekst(lijn, taal)` tonen in de toernooibanner (`toernooi-paar-badge`), in de bordstepper (`speler-lijn-badge`) en op de speeltafel (`gametable-speler-lijn-badge` / `playtable-speler-lijn-badge`) het toebedeelde paarnummer en de actieve lijn:

- **NL:** `Paar X · Jij speelt NZ (Zuid)` / `Paar X · Jij speelt OW (West)`
- **EN:** `Pair X · You play NS (South)` / `Pair X · You play EW (West)`
- **FR:** `Paire X · Vous jouez NS (Sud)` / `Paire X · Vous jouez EO (Ouest)`
