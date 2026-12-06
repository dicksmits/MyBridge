# 4-Bots + DDS Full-Game Benchmark-runner (`src/engine/fullGameBenchmark.ts`)

## Overzicht

De headless benchmark-runner (`src/engine/fullGameBenchmark.ts` + CLI `scripts/benchmark.ts`) laat vier AI-robots (`Noord`, `Oost`, `Zuid`, `West`) zelfstandig een set PBN-spellen bieden en uitspelen via de echte engine-modules (`GameTable`, `RobotSpeler`, `biddingEngine`, `playPipeline`), en vergelijkt elk spel met de **Bo Haglund C++ WASM Double Dummy Solver** (`berekenViaDdsWorkerAsync` met TypeScript-fallback) en de Minimax Par-score (`bepaalOptimaalContract`).

## Gedeelde default systeemkaart

Zowel de MyBridge-applicatie als de benchmark-runner delen één centrale default:

- **`DEFAULT_BIDDING_SYSTEM_ID = 'nbb-standaard-hoog-clubspelers'`** (*NBB Standaard Hoog voor clubspelers*: 5-kaart hoog, `1SA` 15–17, sterke `2♣` met `2♦`-relais, zwakke tweeën, splinters, controlebiedingen en `4SA` RKCB).
- In de app blijft elk ander systeem vrij selecteerbaar via *Biedsysteem* / *Voorkeuren*.
- In de CLI kan met `--system <profiel>` elk ingebouwd systeem (of een extern JSON-systeembestand) worden geselecteerd.

## CLI-gebruik

```bash
# Standaard referentieset draaien (NBB Standaard Hoog + WASM DDS)
npm run benchmark -- --file benchmarks/referentieset.pbn

# Grotere PBN-export draaien met limiet en JSON/Markdown-uitvoer
npm run benchmark -- --file exports/toernooi.pbn --limit 100 --json-out tmp/run1.json --md-out tmp/run1.md

# Specifiek bord analyseren
npm run benchmark -- --file benchmarks/referentieset.pbn --board 9

# A/B-vergelijking met een eerdere run of ander biedsysteem
npm run benchmark -- --file benchmarks/referentieset.pbn --system nbb-biedermeijer-groen --compare tmp/run1.json
```

## Gerapporteerde metrieken

- **Context & Systeemkaart:** actief systeemprofiel, uitkomst- en signaleerafspraken, lijst van ingeschakelde conventiefamilies, verwerkte borden, DDS-backend en doorlooptijd.
- **Biedstatistieken:** rondgepast, gemiste manches (`3SA`, `4♥`, `4♠`, `5♣`, `5♦`), gemiste slems (`6`/`7`), overboden contracten (onmaakbaar volgens DDS), gemiste `8+`-kaart hoge-kleur fits (`♠`/`♥` geëindigd in `SA`/lage kleur), gemiddeld `|IMP|` bieden en totaal t.o.v. Par, en vergelijking met eventuele PBN-referentiecontracten.
- **Kaartspelstatistieken:** gemiddeld slagverschil leider vs. DDS (totaal, troef vs. `SA`, deelscore/manche/slem) en per-slag DDS-potentieelverloop voor **afspelfouten** (DDS-potentieel daalt) en **tegenspelfouten** (DDS-potentieel stijgt).
- **Top 10 grootste uitschieters:** bordnummer, PBN-deal, geboden contract, referentiecontract, behaalde vs. DDS-slagen, Par-contract, IMP-verschil t.o.v. Par en slagnummer van de grootste fout.
- **A/B-vergelijking (`--compare`):** delta's t.o.v. een eerder opgeslagen JSON-rapport.
