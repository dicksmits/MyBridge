# Zar-schatting als grensgeval-criterium voor `biedAgressiviteit` (Sessie 397)

## Overzicht

`src/engine/ai/zarSchatting.ts` levert een pure, testbare schattings- en tie-breakerlaag die `biedAgressiviteit` (`defensive` | `normal` | `aggressive`) op grensgevallen ("net iets doorbieden vs. passen") objectief koppelt aan de **Zar-schaal**.

## Zar-ladder

| Gecombineerde Zar-punten (`eigenZar + geschattePartnerZar`) | Doelniveau | Categorie |
| --- | --- | --- |
| `< 52` | 3 | Deelscore |
| `52–56` | 4 | Manche (4-niveau / 3SA) |
| `57–61` | 5 | 5-niveau |
| `62–66` | 6 | Klein slem |
| `67+` | 7 | Groot slem |

## Partnerschatting (`berekenPartnerZarBandbreedte` & `schatPartnerZarUitBiedverloop`)

Op basis van partners getoonde HCP-bandbreedte en distributietype (`evenwichtig`, `standaard`, `fit`, `tweekleuren`, `splinter`, `eenkleur`) berekent de module vier geordende ankers (`minZar <= middenZar <= optimistischZar <= maxZar`):

- `defensive` gebruikt de ondergrens (`minZar`).
- `normal` gebruikt het midden (`middenZar`); in de JSON-biedengine blijft de standaard `normal`-modus ongewijzigd voor 100% regressiestabiliteit.
- `aggressive` gebruikt een licht optimistische schatting binnen partners bandbreedte (`optimistischZar`, ca. 45% boven het midden richting bovengrens).

## Afbakening (tie-breaker op twijfelgevallen)

In `src/engine/jsonBiddingEngine.ts` werkt de Zar-tie-breaker **uitsluitend** als naloop op vrijwillige, niet-forcerende grensgevallen (zoals invites aannemen/afslaan op `1SA–2SA`, `1♠–3♠`, `1♥–2♥` of krappe verhogingen):

- Harde conventies (Stayman, Jacoby-transfers, Splinter, RKCB, alerts en forcerende biedingen) worden nooit overschreven.
- Het liftprincipe en verantwoorde redbiedingen (`uitnemen-*`) uit Sessie 396 blijven volledig ongewijzigd.
