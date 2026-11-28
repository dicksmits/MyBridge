# Systeemkaart & Alerts i18n Audit (NL / EN / FR)

## 1. Gescande systeem-JSON bestanden (7)
- `bidding-systems/nbb-standaard-hoog-clubspelers.json`
- `bidding-systems/standaard-vijfkaart-hoog.json`
- `examples/bridge-tv/bridge-tv.json`
- `examples/precision/precision.json`
- `src/data/bidding/systems/acol-standaard.json`
- `src/data/bidding/systems/nbb-biedermeijer-blauw.json`
- `src/data/bidding/systems/nbb-biedermeijer-groen.json`

## 2. Ontbrekende talen of platte strings in systeem-JSON (382 bevindingen)

- `bidding-systems/nbb-standaard-hoog-clubspelers.json` (`root.naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `NBB Standaard Hoog voor clubspelers`
- `bidding-systems/standaard-vijfkaart-hoog.json` (`root.naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `NBB Standaard Hoog`
- `examples/bridge-tv/bridge-tv.json` (`root.naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Systeem (v1.12)`
- `examples/bridge-tv/bridge-tv.json` (`root.beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Wedstrijdsysteem van Simon de Wijs & Tim Verbeek: 5-kaart hoog, 1♣ (2+`
- `examples/bridge-tv/bridge-tv.json` (`root.customFamilies[0].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `1-Openingen & Amersfoort (1♣ 2+ met Transfer Walsh)`
- `examples/bridge-tv/bridge-tv.json` (`root.customFamilies[0].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Regel van 20 openingen (5-kaart hoog, 1♦ = 4+ ♦, 1♣ = 2+ ♣ uitsluitend`
- `examples/bridge-tv/bridge-tv.json` (`root.customFamilies[1].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Slem & Controlebiedingen (3♠ na ♥-fit, 4SA-regel & 1430)`
- `examples/bridge-tv/bridge-tv.json` (`root.customFamilies[1].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `4-niveau controlebiedingen (incl. 3♠ na ♥-fit), 4SA kwantitatief (na 3`
- `examples/bridge-tv/bridge-tv.json` (`root.customFamilies[2].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Tussenbieden, Volgbieden, Michaels, Landy & Lebensohl`
- `examples/bridge-tv/bridge-tv.json` (`root.customFamilies[2].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `XX voor straf, cuebid fit-invite, doublet als fit-invite zonder biedru`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[0].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♥ Opening (6+ ♥ boven 5♠)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[0].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Opening 1♥ met 6+ ♥ (<= 5♠) volgens Regel van 20 of 12–21 HCP`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[1].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♠ Opening (5+ ♠)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[1].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Opening 1♠ met 5+ ♠ volgens Regel van 20 of 12–21 HCP`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[2].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♥ Opening (5+ ♥)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[2].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Opening 1♥ met 5+ ♥ volgens Regel van 20 of 12–21 HCP`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[3].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♦ Opening (4+ ♦, excl. 4♠-4♥-3♦-2♣)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[3].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Opening 1♦ belooft 4+ ♦ (Regel van 20 of 12–21 HCP); sluit 4♠-4♥-3♦-2♣`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[4].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♣ Opening (2+ ♣; 2-kaart alleen bij 4♠-4♥-3♦-2♣)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[4].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Voorbereidende 1♣ opening (3+ ♣ of exact 4♠-4♥-3♦-2♣; Regel van 20 of `
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[5].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Amersfoort 1♦ na 1♣ (4+ ♥)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[5].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Kunstmatige transfer naar ♥: belooft 4+ ♥ en 6+ HCP (alert, forcing 1 `
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[6].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Pas na 1♣ (0–5 HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[6].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Pas na 1♣ opening met minder dan 6 HCP`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[7].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Amersfoort Splinter 3♠ na 1♣ – 1♦`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[7].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `4+ ♥ steun, 17+ HCP en singleton/renonce in ♠ (alert, mancheforcing)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[8].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Amersfoort Opener 1♠ na 1♣ – 1♦ (4-kaart ♠, geen 3♥)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[8].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `4-kaart ♠ met 12–17 HCP (ontkent 3-kaart ♥)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[9].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Amersfoort Reverse 2♦ na 1♣ – 1♥ (16+ HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[9].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `5+ ♣ en 4+ ♦ met 16+ HCP na 1♣ – 1♥ (zonder 3-kaart ♠)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[10].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♠ Antwoord na 1♦ (5+ ♠ boven 4♥)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[10].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `1-over-1 antwoord 1♠ na 1♦ met 5+ ♠ en hoogstens 4♥ (6+ HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[11].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♥ Antwoord na 1♦`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[11].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Natuurlijk 1♥ antwoord (4+ ♥, 6+ HCP, forcing 1 ronde)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[12].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 2♣ Antwoord na 1♦ (2/1 MF, 4+ ♣)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[12].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `2-over-1 mancheforcing 2♣ (12+ HCP, 4+ ♣, ontkent 4-kaart hoog)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[13].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1SA na 1♦ (6–10 HCP, geen 4M)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[13].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Natuurlijk 1SA antwoord na 1♦ (6–10 HCP, ontkent 4-kaart hoog)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[14].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Pas na 1♦ (0–5 HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[14].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Pas na 1♦ opening (< 6 HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[15].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Inverted Minor Splinter 3♠ na 1♣ – 2♣ (14+ HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[15].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `14+ HCP met singleton/renonce ♠ na Inverted Minor 1♣ – 2♣ (alert, manc`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[16].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Inverted Minor Splinter 3♣ na 1♦ – 2♦ (14+ HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[16].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `14+ HCP met singleton/renonce ♣ na Inverted Minor 1♦ – 2♦ (alert, manc`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[17].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Splinter 4♣ na 1♥`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[17].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Splinter 4♣ (alert, mancheforcing): 10+ HCP, 4+ ♥ steun en singleton/r`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[18].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1♠ na 1♥ (4+ ♠)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[18].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Natuurlijk 1♠ antwoord (6+ HCP, 4+ ♠, forcing 1 ronde)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[19].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 2♣ na 1♥ (2/1 MF, vanaf 2-kaart met ♥-fit)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[19].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Mancheforcing 2♣ na 1♥ (alert): 12+ HCP vanaf 2-kaart ♣ bij ♥-fit (3+ `
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[20].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 2SA Fit-Invite na 1♥`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[20].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Fit-invite 2SA (alert): 10–11 HCP met 3-kaart ♥ of 8–9 HCP met 4-kaart`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[21].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 1SA Semi-forcing na 1♥ (6–11 HCP)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[21].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Semi-forcing 1SA na 1♥: 6–11 HCP zonder 4-kaart ♠ en zonder 3-kaart ♥`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[22].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Splinter 3SA na 1♠ (singleton/renonce ♥)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[22].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Splinter 3SA (alert, mancheforcing): 10+ HCP, 4+ ♠ steun en singleton/`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[23].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV Splinter 4♣ na 1♠`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[23].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Splinter 4♣ (alert, mancheforcing): 10+ HCP, 4+ ♠ steun en singleton/r`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[24].naam`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Bridge TV 2♣ na 1♠ (2/1 MF, vanaf 2-kaart met ♠-fit)`
- `examples/bridge-tv/bridge-tv.json` (`root.customRules[24].beschrijving`): ontbreekt **geen {nl,en,fr} object (platte string)** — `Mancheforcing 2♣ na 1♠ (alert): 12+ HCP vanaf 2-kaart ♣ bij ♠-fit (3+ `
- ... (+322 meer)

## 3. Hardcoded eentalige `naam` / `beschrijving` / `alertUitleg` in `src/` (2 bestanden)

### `src/engine/biddingAnalysis.ts` (18 plekken)
- Regel 73 (`beschrijving`): `Balanced hand (4333, 4432, 5332) with 20 to 22 HCP`
- Regel 77 (`beschrijving`): `Artificial 2♣ inquiry asking opener for a 4-card major (♥ or ♠)`
- Regel 93 (`beschrijving`): `Main régulière (4333, 4432, 5332) avec 20 à 22 H`
- Regel 97 (`beschrijving`): `Relais artificiel à 2♣ demandant à l`
- Regel 233 (`beschrijving`): `Redouble per WBF Law 18 & Law 19 (strength or SOS rescue)`
- Regel 242 (`beschrijving`): `Surcontre selon WBF Law 18 & Law 19 (force ou SOS)`
- Regel 250 (`beschrijving`): `Redoublet conform WBF Law 18 & Law 19 (kracht of vlucht)`
- Regel 387 (`beschrijving`): `Preemptive 3-level bid (WBF Law 18A/18E): 7-card ${kleurNaam} suit with obstructive intent`
- Regel 396 (`beschrijving`): `Enchère de barrage au palier de 3 (WBF Law 18A/18E) : 7 cartes à ${kleurNaam}`
- Regel 404 (`beschrijving`): `Preëmptief blokbod op 3-hoogte (WBF Law 18A/18E): 7-kaart ${kleurNaam} met obstructieve intentie`
- Regel 418 (`beschrijving`): `Natural 5-card ${kleurNaam} opening (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`
- Regel 427 (`beschrijving`): `Ouverture naturelle 5e à ${kleurNaam} (${beoordeling.hcp} H, Zar ${beoordeling.zarPunten})`
- Regel 435 (`beschrijving`): `Natuurlijke opening 5-kaart ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`
- Regel 449 (`beschrijving`): `Natural better-minor opening in ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`
- Regel 458 (`beschrijving`): `Ouverture naturelle de meilleure mineure à ${kleurNaam} (${beoordeling.hcp} H, Zar ${beoordeling.zarPunten})`
- Regel 466 (`beschrijving`): `Natuurlijke opening beste lage kleur ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`
- Regel 477 (`beschrijving`): `Natural bid ${bodTekst} (${kleurNaam}) per WBF Law 18E`
- Regel 488 (`beschrijving`): `Enchère naturelle ${bodTekst} (${kleurNaam}) selon WBF Law 18E`

### `src/engine/biddingEngine.ts` (47 plekken)
- Regel 486 (`naam`): `1SA-Behandeling`
- Regel 487 (`beschrijving`): `Stayman 2♣ en Jacoby Transfers over partner’s 1SA opening`
- Regel 493 (`naam`): `Stayman 2♣`
- Regel 494 (`beschrijving`): `Vraagt naar een 4-kaart hoog na partner 1SA opening (8+ HCP)`
- Regel 499 (`uitleg`): `Stayman 2♣: vraagt naar een 4-kaart hoog`
- Regel 503 (`naam`): `Jacoby Transfer 2♦ (→ ♥)`
- Regel 504 (`beschrijving`): `Transfer naar 2♥ met 5+ Harten na partner 1SA opening`
- Regel 509 (`uitleg`): `Jacoby Transfer naar Harten`
- Regel 513 (`naam`): `Jacoby Transfer 2♥ (→ ♠)`
- Regel 514 (`beschrijving`): `Transfer naar 2♠ met 5+ Schoppen na partner 1SA opening`
- Regel 519 (`uitleg`): `Jacoby Transfer naar Schoppen`
- Regel 526 (`naam`): `Tweekleurenpakket (Muiderberg)`
- Regel 527 (`beschrijving`): `Muiderberg 2-openingen (5-kaart hoog + 4+ minor, 6-10 HCP)`
- Regel 535 (`naam`): `DONT (Verdediging tegen 1SA)`
- Regel 536 (`beschrijving`): `Disturb Opponents Notrump: Doublet (6+ één kleur), 2♣/2♦/2♥ (tweekleuren), 2♠ (6+ ♠)`
- Regel 542 (`naam`): `DONT Doublet (éénkleurspakket)`
- Regel 543 (`beschrijving`): `6+ kaart in één kleur na 1SA opening van tegenpartij`
- Regel 548 (`uitleg`): `DONT Doublet: 6+ kaart éénkleurspakket, verplicht 2♣ relais van partner`
- Regel 552 (`naam`): `DONT 2♣ (♣ + hogere kleur)`
- Regel 553 (`beschrijving`): `Minimaal 5♣ en 4+ in een hogere kleur tegen 1SA`
- Regel 558 (`uitleg`): `DONT 2♣: Klaveren + hogere kleur (minstens 5-4)`
- Regel 562 (`naam`): `DONT 2♦ (♦ + hoge kleur)`
- Regel 563 (`beschrijving`): `Minimaal 5♦ en 4+ ♥/♠ tegen 1SA`
- Regel 568 (`uitleg`): `DONT 2♦: Ruiten + hoge kleur (minstens 5-4)`
- Regel 572 (`naam`): `DONT 2♥ (♥ + ♠)`
- Regel 573 (`beschrijving`): `Minimaal 5♥ en 4+ ♠ tegen 1SA`
- Regel 578 (`uitleg`): `DONT 2♥: Beide hoge kleuren (5♥ + 4+ ♠)`
- Regel 582 (`naam`): `DONT 2♠ (6+ ♠)`
- Regel 583 (`beschrijving`): `Natuurlijke 6+ kaart schoppen tegen 1SA`
- Regel 588 (`uitleg`): `DONT 2♠: 6+ kaart schoppen`
- ... (+17 meer)

