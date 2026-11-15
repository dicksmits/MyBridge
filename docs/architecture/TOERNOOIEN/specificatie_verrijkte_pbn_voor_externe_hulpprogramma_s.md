# Specificatie — Verrijkte PBN voor Externe Hulpprogramma's

**Datum:** 15 november 2026  
**Status:** Formaatcontract (afgestemd op `src/engine/pbn.ts` en `historicalTournament.ts` uit Sessie 131)  
**Doel:** Eenduidige PBN 2.1-specificatie waarmee losse scripts of hulpprogramma's (bijv. voor NBB-uitslagen, EBU of ACBL) kaartverdelingen en zaalresultaten kunnen aanleveren aan MyBridge zonder bondspecifieke plugins in de applicatiekern.

---

## 1. Architectuurprincipe

MyBridge bevat **geen** interne scrapers, CORS-proxies of bondspecifieke plugins. Externe hulpprogramma's verzamelen de gegevens buiten de webapplicatie en schrijven één geldig **verrijkt PBN-bestand (`.pbn`)** weg.

Zodra dit bestand in MyBridge wordt ingeladen:
1. `src/engine/pbn.ts` parset de spelheaders, spelerstags en het `[ScoreTable]`-blok.
2. `analyseerEnParseImportBestand` herkent automatisch `heeftResultaten: true`.
3. Het import-keuzescherm geeft de speler direct de keuze tussen **Open in Toernooischerm** (zaaluitslagen & frequentiestaat) of **Speel aan Speeltafel** (blind naspelen).

---

## 2. Verplichte en Aanbevolen PBN-Tags per Spel

Voor elk spel (`[Board]`) geldt onderstaand contract. Houd er rekening mee dat een `#`-waarde in PBN betekent dat de waarde wordt overgenomen van het voorgaande spel (`#`-overerving).

### Verplichte tags (minimaal vereist voor inlezen)

| Tag | Voorbeeld | Toelichting |
| :--- | :--- | :--- |
| `[Board "1"]` | `"1"` t/m `"32"` | Uniek spelnummer binnen het bestand. Start een nieuw spelblok. |
| `[Dealer "N"]` | `"N"`, `"E"`, `"S"`, `"W"` | Gever van het spel (NBB-notatie `"O"`/`"Z"` wordt door scripts bij voorkeur omgezet naar internationaal `"E"`/`"S"`). |
| `[Vulnerable "None"]` | `"None"`, `"NS"`, `"EW"`, `"All"` | Kwetsbaarheid (alternatieven zoals `"Love"`, `"Both"`, `"-"` worden ook herkend, maar PBN 2.1 standaard verdient de voorkeur). |
| `[Deal "N:AK9.Q84..."]` | `"N:<N> <E> <S> <W>"` | Kaartverdeling in standaard PBN-notatie met startrichting vóór de dubbele punt. |

### Aanbevolen metadata-tags (voor toernooiweergave)

| Tag | Voorbeeld | Toelichting |
| :--- | :--- | :--- |
| `[Event "Clubavond B-lijn"]` | Naam van toernooi/lijn | Wordt getoond als toernooititel in het toernooischerm. |
| `[Site "BC Berkel"]` | Club- of locatienaam | Optionele locatiecontext. |
| `[Date "2026.11.12"]` | `"YYYY.MM.DD"` | Speeldatum in PBN-datumformaat. |
| `[Scoring "MP"]` | `"MP"` of `"IMP"` | Geeft de gebruikte puntentelling aan. |
| `[North "..."]` / `[South "..."]` / `[East "..."]` / `[West "..."]` | Spelersnamen | Worden vastgelegd als `PbnPlayers` per spel indien bekend. |

---

## 3. Het `[ScoreTable]`-blok (Zaalresultaten)

Om resultaten in het toernooischerm en de frequentiestaat te vullen, moet elk spelblok worden afgesloten met een `[ScoreTable]`-sectie.

### Ondersteunde kolomdefinities
De tagwaarde van `[ScoreTable "..."]` definieert de kolommen gescheiden door puntkomma's (`;`), eventueel voorzien van PBN-typesuffixen (zoals `\2R`, `\4R`, `\3L`, `\5R`).

Aanbevolen kolomheader (NBB-compatibel):
```pbn
[ScoreTable "PairId_NS\2R;PairId_EW\2R;Contract\4L;Declarer\1L;Result\2R;Score_NS\5R;Percentage_NS\5R"]
```

| Kolomnaam | Verplicht? | Voorbeeldwaarde | Betekenis & Fallback-gedrag in MyBridge |
| :--- | :--- | :--- | :--- |
| `PairId_NS` | Aanbevolen | `1` of `A01` | Paarnummer of paarcode Noord-Zuid. |
| `PairId_EW` | Aanbevolen | `8` of `A08` | Paarnummer of paarcode Oost-West. |
| `Contract` | **Ja** | `4H`, `3NT`, `5DX`, `PASS` | Gespeeld contract (`NT` of `SA`, `X` = doublet, `XX` = redoublet, `PASS` = rondpas). |
| `Declarer` | **Ja** *(bij contract)* | `N`, `E`, `S`, `W` | Leider van het contract (`-` bij rondpas). |
| `Result` | **Ja** *(bij contract)* | `10` (of `=`, `+1`, `-2`) | Totaal aantal behaalde slagen (`0`–`13`) of relatief t.o.v. contract. |
| `Score_NS` | Aanbevolen | `420` of `-100` | Ruwe NS-score. **Ontbreekt deze kolom?** Dan berekent MyBridge de score automatisch via WBF Law 77 uit `Contract`, `Declarer`, `Result` en `[Vulnerable]`. |
| `Percentage_NS` | Optioneel | `68.75` | NS-matchpointpercentage (`0`–`100`). **Ontbreekt deze kolom?** Dan berekent MyBridge de matchpoints zelf conform WBF Law 78A over alle rijen in de `[ScoreTable]`. |

*(Optioneel mag ook een kolom `Lead\3L` worden opgenomen, bijv. `SK` of `H4`, voor weergave in de tafelresultaten.)*

---

## 4. Compleet Voorbeeld van één Verrijkt PBN-Spel

```pbn
% PBN 2.1
% EXPORT
[Event "Donderdagavond B-lijn"]
[Site "BC De Kunst"]
[Date "2026.11.12"]
[Board "1"]
[West "Jansen"]
[North "De Vries"]
[East "Bakker"]
[South "Smit"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AK92.Q84.J73.K62 Q74.AJ92.982.984 J85.K73.AK64.AQ3 T63.T65.QT5.JT75"]
[Scoring "MP"]
[ScoreTable "PairId_NS\2R;PairId_EW\2R;Contract\4L;Declarer\1L;Result\2R;Score_NS\5R;Percentage_NS\5R"]
 1  8 3NT  N 10  430  83.33
 2  7 3NT  N  9  400  50.00
 3  6 3NT  S  9  400  50.00
 4  5 4S   N  9  -50  16.67
```

---

## 5. Checklist voor Externe Scripts / Converters

1. **Bestandsextensie & encoding:** Sla het bestand op als UTF-8 met extensie `.pbn`.
2. **Eén `[Board]`-blok per spel:** Plaats nooit een `[ScoreTable]` vóór het eerste `[Board]`-record.
3. **Internationale windrichtingen:** Gebruik altijd `N`, `E`, `S`, `W` (dus `E` voor Oost en `S` voor Zuid) en `NT` voor Sans Atout in `Contract`.
4. **Rondpas-notatie:** Gebruik bij een rondpas `PASS` als `Contract`, `-` als `Declarer`, `-` als `Result` en `0` als `Score_NS`.
5. **Validatie:** Na het genereren kan het bestand direct in MyBridge worden ingelezen via het importscherm om te controleren of `heeftResultaten` actief wordt en alle tafelrijen in het toernooischerm verschijnen.