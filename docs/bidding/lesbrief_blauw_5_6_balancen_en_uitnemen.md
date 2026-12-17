# Lesbrief Biedermeijer Blauw 5 & 6 — Balancen, de strijd om de deelscore en Uitnemen

Bronnen:
- NBB Biedermeijer Blauw 5 — De strijd om de deelscore (Balancen)
- NBB Biedermeijer Blauw 6 — Uitnemen (Redbod / Sacrifice)

De gestructureerde lesbriefdata en PDF-geschikte platte-tekstgenerator staan in `src/data/bidding/lesbriefBalancenEnUitnemen.ts` (`LESBRIEF_BALANCEN_EN_UITNEMEN` en `genereerLesbriefPlatteTekst`). De bijbehorende regelcatalogusvermeldingen (`NBB_BLAUW_5_BALANCEN` en `NBB_BLAUW_6_UITNEMEN`) zijn meertalig (NL/EN/FR) opgenomen in `src/engine/bridge/biddingRuleCatalog.ts`.

## Deel 1 — Balancen en de strijd om de deelscore (Blauw 5)

### Kernprincipes
1. Sandwichpositie versus uitpaspositie: kom in de sandwichpositie (bijvoorbeeld na `1♣ – Pas – 1♥ – ?`) niet licht tussen tegen een onbeperkte openaar. In de uitpaspositie (bijvoorbeeld na `1♥ – Pas – 2♥ – Pas – Pas – ?`) hebben de tegenstanders hun kracht begrensd en mag je virtueel 2–3 punten van partner lenen.
2. Misfit-vuistregel ("zij geen fit, wij ook geen fit"): pas met een lichte hand na een misfitverloop zoals `1♥ – Pas – 1SA – Pas – Pas` of `1♠ – Pas – 1SA – Pas – Pas`. Heropen alleen met volle openingskracht (13+ HCP) of een sterke eigen 6-kaart.
3. Wapens in de uitpaspositie:
   - Heropeningsdoublet (`X`) na `1x – Pas – Pas` (vanaf 8 HCP) of na een vijandelijke fit op 2-niveau zoals `1♥ – Pas – 2♥ – Pas – Pas` / `1♠ – Pas – 2♠ – Pas – Pas` (vanaf 9 HCP met kortheid in de vijandelijke kleur).
   - Natuurlijk kleurvolgbod in de uitpaspositie (zoals `2♠` na `1♥ – Pas – 2♥ – Pas – Pas`, of `3♣`/`3♦`/`3♥` met een goede 6-kaart en kortheid in hun troefkleur).
   - `1SA` in de uitpaspositie met 11–14 HCP evenwichtig en stopper na `1x – Pas – Pas`.
   - Unusual `2SA` (alert) na `1♥ – Pas – 2♥ – Pas – Pas` of `1♠ – Pas – 2♠ – Pas – Pas` voor beide lage kleuren (`♣` en `♦`), waarop partner `3♣` of `3♦` kiest.
4. Liftprincipe: heb je de tegenpartij een trede omhoog geduwd (`2♥ → 3♥` of `2♠ → 3♠`) en past je partner, bied dan niet nog een keer met een gewone hand zonder extra troeflengte of sterke verdeling.

## Deel 2 — Uitnemen en verantwoord redbieden (Blauw 6)

### Kernprincipes
1. Kwetsbaarheid is doorslaggevend:
   - Gunstig (wij niet-kwetsbaar, zij kwetsbaar): 3 down gedoubleerd (-500) wint al van -620 manche; 2 down (-300) wint ruim.
   - Gelijk: alleen uitnemen bij sterke verwachting van hooguit 2 down.
   - Ongunstig (wij kwetsbaar, zij niet-kwetsbaar): vrijwel nooit uitnemen (-500 verliest al van -420).
2. Handevaluatie: zoek een 9+ troeffit en onregelmatige verdeling met kans op introeven, weinig defensieve Azen (maximaal 0–1 Aas) en geen lengte of hoge honneurs (Heer, Vrouw, Boer) in de vijandelijke troefkleur waardoor hun snit juist kan mislukken.
3. Praktische redbiedingen:
   - `4♠` over `(1♥) – 1♠ – (4♥)` of met een zelfstandige 7+ kaart `♠` over `4♥`.
   - `5♣` of `5♦` over `(1♥/1♠) – 2♣/2♦ – (4♥/4♠)` met 4+ steun, kortheid in de vijandelijke hoge kleur en weinig tegenspel.
   - Unusual `4SA` (alert) over `1♥ – Pas – 4♥` / `1♠ – Pas – 4♠` / `4♥` / `4♠` bij gunstige kwetsbaarheid met 5-5+ in `♣` en `♦`, kortheid in hun hoge kleur en weinig defensieve Azen, waarop partner `5♣` of `5♦` kiest.

## Koppeling met de JSON-biedengine

- `src/data/bidding/rules/heropenings-doublet.json`: misfit-drempel (13+ HCP na `1x – Pas – 1SA/1y – Pas – Pas`) en heropeningsdoubletten + antwoorden na vijandelijke fit op 2-niveau (`1♥ – Pas – 2♥ – Pas – Pas`, `1♠ – Pas – 2♠ – Pas – Pas`, `1♣/1♦ – Pas – 2♣/2♦ – Pas – Pas`).
- `src/data/bidding/rules/overcalls.json`: uitbalanceer-`1SA` (11–14 HCP na `1x – Pas – Pas`), uitbalanceer-kleurbiedingen na 2-niveau fit (`2♠`, `3♣`, `3♦`, `3♥`, `2♥`), en verantwoorde uitneemregels (`4♠`, `5♣`, `5♦`) bij gunstige kwetsbaarheid.
- `src/data/bidding/rules/michaels-unusual-2sa.json`: Unusual `2SA` in uitpaspositie na `2♥`/`2♠`-fit + partnerkeuze `3♣`/`3♦`, en Unusual `4SA` als redbod bij gunstige kwetsbaarheid over `4♥`/`4♠` + partnerkeuze `5♣`/`5♦`.
