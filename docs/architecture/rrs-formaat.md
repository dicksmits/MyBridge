# RRS-formaat (.rrs) — afgeleide beschrijving

Status: **afgeleid, niet officieel.** Er bestaat geen gepubliceerde specificatie.

## Herkomst

- `.rrs` is een zelfbedacht formaat van Ko Vijn (bridge.vijnberg.nl), bedoeld om kaartverdelingen en bijbehorende informatie van BridgePlus.com (Frankrijk) op te halen. Bron: e-mail van Ko Vijn, 19-11-2026.
- Ko is in 2018 gestopt met inzamelen (met een kleine herhaling in 2023). Zijn site heeft geen vaste opvolger.
- De inhoud (commentaar, frequentietabellen, uitslagen) is oorspronkelijk gemaakt door BridgePlus. Bieden/commentaar is gebaseerd op het Franse standaardsysteem en grotendeels Frans.
- PBN- en DLM-bestanden van dezelfde spellen bevatten alleen de verdelingen; bieden, uitkomst, commentaar en veldresultaten staan alleen in RRS.

Deze beschrijving is gebaseerd op één bestand (`E202607.rrs`), waarvan bord 1 volledig en bord 2 gedeeltelijk bekend is. Alles hieronder is dus een afleiding uit twee spellen.

## Algemene structuur

- Platte tekst, INI-achtig: `sleutel=waarde`, één per regel.
- Secties: `[Tour]` (toernooigegevens), daarna `[Board 1]` … `[Board N]`.
- Splits elke regel op het **eerste** `=` (waarden kunnen zelf `=` bevatten, bijvoorbeeld `ParResult==`).
- Sleutels kunnen een spatie bevatten (`Num Board`, `Max Board`, `Mis Board`).
- Regels als `.=.`, `..=.`, `...=.`, `fr99=....` zijn opvulling of scheiding en bevatten geen data.
- Binnen een waarde is `^` het scheidingsteken (zie biedverloop, commentaar en frequentietabel).
- Apostrofs in `comment` en `comment_FR` zijn geëscaped (`\'`); in `comment_NL` en `comment_EN` niet.

## Sectie `[Tour]`

| Sleutel | Voorbeeld | Betekenis |
|---|---|---|
| `Capt` | `BridgePlus -> MyBridge Converter 1.0` | Bron en gebruikte converter (waarschijnlijk "capture") |
| `Event` | `École de bridge du Roy René n°7` | Naam van het toernooi |
| `Date` | `2026.04.06` | Datum, `JJJJ.MM.DD` |
| `Pairs` | `157` | Aantal deelnemende paren (gelijk aan de som van de frequenties per bord) |
| `FileID` | `E202607.rrs` | Bestands-ID, komt overeen met de BridgePlus-resultaat-ID |
| `PHP_frdon` | `https://www.bridgeplus.com/…?p=board/E202607` | URL van de bronpagina |
| `Livret` | (leeg) | Onbekend |
| `Num Board` | `30` | Aantal borden in het bestand |
| `Max Board` | `30` | Onbekend; waarschijnlijk hoogste bordnummer |
| `Mis Board` | (leeg) | Onbekend; waarschijnlijk ontbrekende borden |

## Sectie `[Board N]`

| Sleutel | Voorbeeld | Betekenis |
|---|---|---|
| `deal` | `N:K97.A85.T4.KQJ93 Q542.… AT8.… J63.…` | PBN-notatie: eerste hand is Noord, daarna Oost, Zuid, West (met de klok mee). Kleuren in volgorde S.H.D.C; `T` = tien. |
| `Dealer` | `N` | Gever (N/E/S/W) |
| `vulnab` | `None` | Kwetsbaarheid. Alleen `None` gezien; verwacht: `None`, `NS`, `EW`, `Both` |
| `Bidding` | `^^1C^p^p^2H^p^p` | Biedverloop, gescheiden door `^` (zie hieronder) |
| `DateScorNS` | `-50` | Datumscore voor NS (zie hieronder) |
| `ParScNS` | `-110` | Par-score voor NS |
| `ParResult` | `=` | Resultaat van het par-contract (`=` = precies gemaakt) |
| `NrTricks` | `8` | Aantal slagen van de leider in het gespeelde contract |
| `played` | `157` | Aantal keren dat het spel gespeeld is |
| `Lead` | `CK` | Uitkomst: kleurletter + hoogte (C = klaveren, K = heer) |
| `Contract` | `2H` | Contract (hier: de meest gespeelde of voorbeeldlijn; zie open punten) |
| `Declarer` | `W` | Leider |
| `comment` | tekst | Commentaar in het Frans (gelijk aan `comment_FR`) |
| `comment_FR` / `_NL` / `_EN` | tekst | Commentaar per taal |
| `comm_short` | `--` | Onbekend; waarschijnlijk korte vorm van het commentaar (`--` = leeg) |
| `fnr` | `15` | Aantal regels in de frequentietabel |
| `fr0` | kolomkoppen | Koprij van de frequentietabel |
| `fr1` … `frN` | rijen | Rijen van de frequentietabel |

### Biedverloop (`Bidding`)

- Biedingen gescheiden door `^`: `1C`, `p`, `2H`, `3S`, …. Pas = `p`.
- Vooraan staan lege posities: bij gever N twee (`^^1C…`), bij gever E drie (`^^^1NT…`). Dit past bij zowel "vaste verschuiving van 2 plus index van de gever vanaf N" als "index van de gever in de volgorde Z-W-N-O". Met alleen N en E is niet te zeggen welke van de twee klopt; gever S en W zijn nodig om dat te zien.
- Er staan nooit drie slotpassen: de laatste pas lijkt te ontbreken (bord 1 en bord 2 eindigen allebei op `p^p`).
- Het commentaar bij bord 1 noemt een "X" (inviteer) van Oost, maar het biedverloop bevat op die plek `p`. Dubbel (`X`) en redubbel (`XX`) zijn mogelijk niet of verkeerd omgezet. Controleer dit met een bord dat een X bevat.

### Scores

- Scores worden gegeven vanuit NS. Positief = NS scoort, negatief = EW scoort.
- `DateScorNS` is de **datumscore**: de Dimp-kolom in de frequentietabel is 0 op de rij met deze score (bord 1: -50), en de Dimp-waarden volgen de standaard IMP-schaal ten opzichte van dit getal. Hoe de datumscore berekend wordt (gemiddelde, getrimd gemiddelde, afronding) is niet af te leiden uit de data.
- `ParScNS` is de par-score. De Pimp-kolom is 0 op de rij met deze score en volgt de IMP-schaal ten opzichte van par.
- `Contract`/`Declarer`/`NrTricks`/`Lead` horen bij één specifieke lijn (waarschijnlijk die van het getoonde commentaar). In bord 1 komt `NrTricks=8` in `2H` overeen met `ParScNS=-110` (2H precies gemaakt), niet met `DateScorNS`.

### Frequentietabel (`fr0` … `frN`)

- `fr0` is de koprij, de rijen hebben de volgorde van de kolommen daarin:
  `Freq. ^ Score NS ^ Score EW ^ % NS ^ % EW ^ NS Dimp ^ EW Dimp ^ NS Pimp ^ EW Pimp`
- Veldscheiding is `^`; er staat om de waarden heen opvulling met spaties.
- Per rij is **een van** `Score NS` / `Score EW` gelijk aan 0 (de score staat aan de kant die hem behaalt).
- Rijen staan gesorteerd van de beste score voor NS naar de beste voor EW.
- `Freq.` per bord telt op tot `Pairs` (bord 1: 157).
- `% NS` en `% EW` zijn matchpuntpercentages met een **decimale komma** (`99,4`, soms `100` of `0` zonder komma). Ze tellen per rij op tot 100. Berekening (gecontroleerd op bord 1): (aantal lagere scores + helft van de gelijke scores van anderen) / (`Pairs` − 1).
- `Dimp` = IMP's tegenover de datumscore. `Pimp` = IMP's tegenover par. Beide gespiegeld voor EW (zelfde getal met omgekeerd teken). De naam "Pimp" is een aanname op basis van de berekening.
- `fr99=........` sluit de tabel af.

### Commentaar

- `^` = regeleinde; blok eindigt met `^^`.
- Kleursymbolen in het Franse commentaar zijn een tekencode (`2#` = 2♥ in het voorbeeld); de NL- en EN-versie gebruiken echte symbolen (♥). Afgekapt `Cur` staat voor `Cœur` (de ligatuur ontbreekt).
- Het commentaar is vertaald naar NL en EN; de FR-tekst is de oorspronkelijke.

## Parsing-aandachtspunten

1. Splits op het eerste `=`.
2. Behandel `.=.` en soortgelijke regels als filler.
3. Gebruik per veld de juiste scheider: `^` binnen waarden, spatie in `deal`.
4. Decimale komma in de percentages.
5. Biedverloop: tel de lege voorloop-posities mee en verwacht ontbrekende slotpassen.
6. `\'` in `comment` en `comment_FR` moet ontsnapt worden teruggezet.
7. Secties kunnen volledig ontbreken (`Mis Board`).

## Open punten

- Betekenis van `Livret`, `Max Board`, `Mis Board`, `comm_short`.
- Voorloop-lege posities in `Bidding` voor gever S en W.
- Ontbrekende `X`/`XX` en slotpas in het biedverloop (parser, bron of converter?).
- Welke lijn `Contract`, `Declarer`, `NrTricks` en `Lead` precies beschrijven.
- Berekening van de datumscore.
- Alle mogelijke waarden van `vulnab` en `Lead`/`Contract`-notatie voor SA, doublet en gevallen zoals alle-pas.
- Of er andere secties of sleutels in andere bestanden voorkomen.
