# Exacte Partiële / Eindspel Double Dummy Solver (`exactPartialDds.ts`)

Dit document beschrijft de werking van `src/engine/exactPartialDds.ts` voor het exact doorrekenen van partiële en eindspel-posities (zowel aan het begin van een slag als halverwege een lopende slag met 1, 2 of 3 gespeelde kaarten).

## 1. Doel en Afbakening

Waar de WebAssembly-module (`dds.wasm`) in niet-geïsoleerde browser-iframes en testomgevingen (`crossOriginIsolated === false`) niet beschikbaar is, berekende `ddsCardEvaluation.ts` alle vervolgslagen uitsluitend met een heuristische startschatting (`berekenFallbackDoubleDummy`). Dat leidde in het eindspel tot onjuiste tellingen en negeerde spelersfouten tijdens het spel.

`exactPartialDds.ts` lost resterende spelstanden vanaf het eindspel (typisch `R <= 9` resterende slagen) **mathematisch exact** double-dummy op in pure TypeScript.

## 2. Kernalgoritme

- **Bitmask-representatie**: Alle 4 spelers × 4 kleuren worden gecodeerd in een 16-elements `Int32Array` (13 bits per kleur, bit 0..12 voor `2..A`).
- **Binary Search / Null-Window Alpha-Beta**: `losOpMetBinarySearch` zoekt het exacte aantal resterende Noord-Zuid-slagen binnen `[0..remTricks]` met fail-soft alpha-beta probes (`[mid - 1, mid]`).
- **Equivalentieklasse-snoei (`pushEquivMovesSuitBuf`)**: Aaneengesloten kaarten in één hand waar geen kaart van een andere speler én geen kaart in de lopende slag tussen ligt, worden samengevoegd tot één representant.
- **Veilige Quick-Tricks afsnijding (`berekenDirecteQuickTricks`)**: Telt uitsluitend directe topslagen in de hand aan slag (zij-kleuren zonder aftroefrisico + toptroeven boven alle overige handen) voor snelle cutoffs bij slagstart.
- **Transposition Table (`Map<bigint, number>`)**: Cachet slagstartposities (`trickLen === 0`) met exact/lower/upper flags.
- **Nodelimiet (`maxNodes`)**: Biedt een veilige tijdgrens zodat bij overschrijding `null` wordt teruggegeven en `ddsCardEvaluation.ts` netjes terugvalt op de verankerde baseline.

## 3. Publieke API

- `berekenExactePartieleDds(opties)`: Berekent exact `nsSlagen` en `ewSlagen` vanaf slagstart of midden in een lopende slag (`huidigeSlag` met 0..3 kaarten).
- `evalueerKaartenMetExacteDds(opties)`: Evalueert elke legale kaart van `aanZet` met één gedeelde transposition table en equivalentie-anker per kleur.
