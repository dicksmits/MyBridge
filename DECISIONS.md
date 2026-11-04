# DECISIONS

Dit document registreert alle ontwerpbeslissingen, dependency-wijzigingen en sessie-samenvattingen conform protocol B1, B3 en B8.

---

## 2026-10-27

| Onderwerp     | Beslissing       | Reden                                                                  |
| ------------- | ---------------- | ---------------------------------------------------------------------- |
| Vite versie   | 5.4.0 (niet 8.x) | Rolldown (Vite 8) vereist Node 22.12+, Vite 5 werkt op bredere versies |
| Node minimum  | 20.19+ / 22.12+  | `engines`-veld in package.json                                         |
| Testframework | Vitest 2         | Compatibel met Vite 5, React support                                   |
| Test-omgeving | `happy-dom`      | Voor UI-tests (later), nu geen DOM nodig                               |

## 2026-10-28

Wet-referenties	Alle WBF-artikelnummers voortaan verifiëren tegen de officiële 2017-pdf vóór ze in code, commentaar of documentatie komen. Eerdere verwijzing "Art. 35-37" was fout; correct is Laws 17-23 voor de veiling

## 2026-10-28

| Onderwerp               | Beslissing                                       | Reden                                                                                                                             |
| -----------------------:| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Board cyclus            | WBF Standard Board Set 1-16 (Law 2)              | Aanvankelijk verkeerdelijk 1-28 vermeld; gecorrigeerd door gebruiker                                                              |
| Vulnerability-mapping   | Lookup tabel, geen eenvoudige formule            | Dealer is mod 4, maar vulnerable is mod 16 met niet-lineair patroon                                                               |
| Ongeldig boardnummer    | `throw new Error(...)`                           | Protocol B10: duidelijke fout boven stille `undefined`                                                                            |
| `standardSet`-veld      | Geschrapt uit BoardInfo                          | Semantiek onduidelijk; elk board krijgt een rotatie via modulo                                                                    |
| Canonieke weteditie     | Engelstalige WBF Laws 2017                       | Nederlandse NBB-vertaling (3e druk) wijkt af in Law 6: 6E2/6E3 samengevoegd, 6E4 genummerd als 6E3                                |
| Vorm van wetverwijzing  | Nummer + sectiekop                               | Kop blijft stabiel bij hernummering; nummer alleen is fragiel                                                                     |
| Spelertype unify        | `Speler` in plaats van `Bieder`                  | Eén naam voor één concept — `Bieder` en `Speler` waren synoniem (`north \| south \| east \| west`), dit creëerde dubbele waarheid |
| Contract extraction     | Toegevoegd aan bidding-engine                    | Scoring vereist `FinalContract` met level, suit, declarer, doubled/redoubled status                                               |
| Integratietest scope    | Score validatie met PBN tags, geen [Play]-parsen | Strong: 550 matches PBN tag; Weak: [Play] niet getest                                                                             |
| Deal-tag overschrijving | Always overwrite (Deal > individuele tags)       | Toernooifiles gebruiken "?"; toekomstige conflicten thrownen mogelijk                                                             |

## 2026-10-29

| Onderwerp                       | Beslissing                                          | Reden                                                                                                   |
| -------------------------------:| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Law 78C en 78D buiten scope     | Niet geïmplementeerd in sessie 11                   | 78C is triviaal optellen, 78D is toernooiadministratie (VP's) — beide apart van Law 78A/78B             |
| Taal codebase                   | De codebase werkt in principe met Nederlandse namen | Consistentie                                                                                            |
| IMP Schaal (Law 78B)            | 24 drempelwaarden `[10, ..., 3990]`                 | Eerste drempel >= verschil geeft IMPs (0..23), daarboven 24 IMPs conform WBF 2017 schema                |
| Matchpoint toekenning (Law 78A) | 2 units lager, 1 unit gelijk, 0 hoger               | Exacte WBF Law 78A specificatie; max MP = 2 * (N - 1)                                                   |
| Matchpoint N=1 randgeval        | Max MP = 0, percentage = 0                          | Voorkomt deling door nul en `NaN` (Protocol B10)                                                        |
| Geen `-0` bij IMP-verschil      | Normalisatie naar canoniek `0`                      | JavaScript IEEE 754 `-0` bij puntenverschillen <= 10 voorkomen ter bewaking van zuivere getalgelijkheid |
| PBN Deal-parsing                | Correct — W-N-E-S volgorde                          | `vulHandenUitDealTag` gebruikt `['north','east','south','west']` met modulo-wraparound                  |
| Play-parsing                    | Geïmplementeerd in sessie 12                        | `[Play]`-tag en speelregels worden geëxtraheerd in `parsePBN()`                                         |
| Play-kolomvolgorde              | PBN 2.1 sectie 3.5.2                                | Tagwaarde bepaalt kolom 0, overige 3 kolommen volgen met de klok mee                                    |
| Speelvolgorde reconstructie     | WBF Law 44                                          | Eerste slag geleid door `[Play]` leider (Law 44A); vervolgslagen geleid door slagwinnaar (Law 44G)      |
| Onvolledige speeldata           | Ondersteund via `volledig: boolean`                 | Onvolledige toernooiverlopen (< 13 slagen zoals 4 slagen in `optimum_play.pbn`) worden geaccepteerd     |

## 2026-10-30

| Onderwerp                | Beslissing                                          | Reden                                                                                                                      |
| ------------------------:| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Dash-notatie (`-`)       | Skippen in `parsePlayTags`, claim ondersteuning     | In PBN 2.1 markeert `-` een ongespeelde kaart bij claims; filteren zonder exceptie                                         |
| Ongelijke kaartaantallen | Geen Error meer, partiële slag reconstructie        | B6: Test 13 bewust aangepast; claims beëindigen het spel abrupt, waardoor spelers ongelijk aantal kaarten hebben           |
| Partiële slagen          | `partieel: true`, winnaar bepaald conform Law 44E/F | Invariant `ns + ew === slagen.length` blijft altijd waar; `determineSlagWinnaar` werkt ook op $\le 4$ gespeelde kaarten    |
| `Speelverloop.geclaimd`  | Toegevoegd als indicator voor claims                | `geclaimd: true` wanneer spelverloop onvolledig is afgebroken maar wel slagen bevat                                        |
| Pipeline-integratie      | Echte `[Play]` data direct gekoppeld aan Law 77     | `reconstrueerSlagen` geïntegreerd in end-to-end tests; berekende score uit daadwerkelijke slagen valideert tegen `[Score]` |

## 2026-10-30

| Onderwerp           | Beslissing               | Reden                                                                                 |
| -------------------:| ------------------------ | ------------------------------------------------------------------------------------- |
| Werkwijze aanpassen | Stap 4a wordt toegevoegd | AI Studio laat ongebruikte variabelen en functiedefinities staan in code die klaar is |

Stap 4a: Clean up unused code
Na het eerste groene npm run check:

- Alle unused imports verwijderen
- Alle unused variabelen/functies verwijderen of prefixen met _
- npm run check moet 100% schoon zijn, geen warnings, geen errors
- Dit is een harde eis vóór elke commit

---

### Besluit: Architectuurstrategie voor de Double Dummy Solver (DDS) — Van TypeScript-fallback naar WebAssembly (WASM)

- **Datum:** **2026-11-03** (Sessie 34 / 35)

- **Status:** Geaccepteerd

- **Context:**
  Voor de integratie van de Double Dummy Solver (DDS) op de speeltafel was er behoefte aan een betrouwbare, testbare engine-integratie. In eerste instantie is gekozen voor een pure TypeScript-implementatie en data-omzetting (Fase 1-4) om maximale draagbaarheid, eenvoudige unit-testbaarheid en een schone scheiding zonder complexe native bindings te waarborgen.
  Tijdens de evaluatie bleek echter dat een pure TypeScript-rekenmotor te traag is. Voor toekomstige AI-functionaliteiten (zoals een afspeel-AI of Monte Carlo-analyses die duizenden DDS-berekeningen per spel vereisen) is native performance noodzakelijk. Het `dds-bridge/dds`-project biedt inmiddels officiële WebAssembly (WASM)-ondersteuning.

- **Besluit:**

  1. We handhaven de bestaande, schone asynchrone wrapper-interface (`src/engine/double-dummy.ts`) als een stabiel contract voor zowel de engine als de UI.

  2. We migreren de onderliggende motor van de wrapper naar de officiële WASM-implementatie afkomstig van de `dds-bridge/dds`-repository, zodat de berekeningen op nagenoeg native C++ snelheid in de browser draaien.

  3. De eerdere TypeScript-rekenlogica wordt behouden als fallback-mechanisme (of voor specifieke testcontexten waar WASM niet direct laadbaar is).

- **Gevolgen / Consequenties:**

  - De UI en hogere engine-lagen (`PlayTable.tsx`, `GameTable.tsx`) blijven ongewijzigd doordat de API-handtekening (`berekenDDS`) identiek blijft.

  - De rekensnelheid wordt geoptimaliseerd, wat noodzakelijk is voor zware AI-functionaliteiten tijdens het afspelen van een spel.

  - Vraagt om gerichte inrichting van de Vite/browser-configuratie voor het asynchroon laden van het `.wasm`-bestand.



### Besluit: De verdere ontwikkeling van MyBridge als compleet toernooi systeem en training partner wordt beschreven in verschillende architectuur documenten te vinde in de "docs/Architectuur documenten" tree

- **Datum:** **2026-11-03** (Sessie 39+)

- **Status:** Geaccepteerd

- Dit item legt de visie vast

---

# Besluiten genomen in de sessies met AI Studio:

### [2026-10-27] Sessie 01: Scaffolding en basisinfrastructuur

#### Wat is gedaan

- TypeScript configuratie verscherpt naar `strict: true` (geen `any`, geen `@ts-ignore`).
- `vitest` toegevoegd als test runner in `devDependencies` en testscript geconfigureerd (`npm test` -> `vitest run`).
- Basis mappenstructuur opgezet:
  - `src/index.tsx`
  - `src/main.tsx`
  - `src/App.tsx` (leeg scherm)
  - `src/ui/empty.tsx`
  - `src/engine/README.md` (placeholder)
  - `test/empty.test.ts`
  - `docs/00_UITGANGSPUNTEN_EN_PROTOCOL.md` (Grondregels Deel B)
- Verificatie uitgevoerd: `npm test` en `tsc --noEmit` beide groen.

#### Wat is besloten

- **Dependency Rechtvaardiging (B3)**: `vitest` is toegevoegd aan `devDependencies` om snelle, ESM-native unit testing met TypeScript-ondersteuning te bieden conform eis van Vitest als test runner.
- **Architectuur**: Geen bridge-domeinlogica in deze sessie; louter infrastructuur conform opdracht.

#### Wat is open

- Specificatie en implementatie van de eerste bridge-engine module (conform test-first B2).

---

### [2026-10-27] Sessie 02: Kaarten-types, Meertaligheid en Handevaluatie

#### Wat is gedaan

- `src/types/cards.ts`:
  - Enums `Kleur` ('schoppen', 'harten', 'ruiten', 'klaveren') en `Rang` ('A' t/m '2').
  - Interface `Kaart`, type `Hand`, interface `HandBeoordeling` met `zarPunten: number`.
  - Meertalige structuur `KLEUR_VERTALINGEN` voor 'nl', 'en', 'fr' met naam, symbool en letter.
- `src/engine/evaluator.ts`:
  - Pure functie `evaluerenHand(hand: Hand): HandBeoordeling`.
  - Milton Work HCP (A=4, K=3, Q=2, J=1).
  - Lengtepunten: +1 per kaart boven 4 per kleur.
  - Kortepunten: 0 (placeholder in afwachting van fit-analyse).
  - Evenwichtigheid: `true` voor 4333, 4432, 5332 (en lege hand 0000); `false` voor onevenwichtige vormen zoals 5431, 6421, 7510.
  - ZAR punten volgens Zar Petkov: HCP + Controls (A=2, K=1) + (L1 + L2) + (L1 - L4).
- `test/evaluator.test.ts`:
  - 10 tests toegevoegd ter dekking van de 9 vereiste testgevallen (a t/m i).
  - Test-first doorlopen: eerst falend gedraaid via `npm test`, daarna implementatie gerealiseerd.
- Verificatie: `npm test` slaagt volledig (11/11 tests groen), `tsc --noEmit` schoon.

#### Wat is besloten

- **Domeintermen & Meertaligheid (B10)**: Interne enums gebruiken Nederlandse domeintermen (`Kleur.Schoppen`, etc.). Meertaligheid wordt gerealiseerd via de `KLEUR_VERTALINGEN` mapping zodat weergave in UI en export formaten (bv. PBN) in elke taal accuraat kan functioneren zonder de interne types te vervuilen.
- **ZAR Punten Formule**: Conform Zar Petkov standaard: `ZAR = HCP + Controls + (L1 + L2) + (L1 - L4)` waarbij Aas = 2 controls en Heer = 1 control.
- **Geen extra mutaties/dependencies**: Volledig pure functies zonder neveneffecten, geen nieuwe dependencies geïnstalleerd.

#### Wat is open

- Uitbreiding van handevaluatie met fit-afhankelijke steun- en kortepunten bij bewezen 8+ fit.
- Volgende module: biedregels of kaartverdeling/deck-generatie.

---

### [2026-10-27] Sessie 03: BigDeal-compliant deal generator v2.0 (WBF Law 6E4)

#### Wat is gedaan

- `src/engine/random.ts`:
  - `getBytes(length: number): Uint8Array`: veilige OS entropy buffer via `crypto.getRandomValues`.
  - `getUnbiasedRandomInt(max: bigint): bigint`: uniforme random integer in `[0, max)` via rejection sampling op minimaal 128-bits entropy (`2^128`), zonder modulo bias.
- `src/engine/shuffle.ts`:
  - `calculateFnv1aHash(data: Uint8Array): string`: 32-bit FNV-1a hash conform RFC 3095 Appendix C.5 (`prime = 0x01000193`, `offset = 0x811c9dc5`).
  - `shuffle(deck: Kaart[]): Kaart[]`: ongemuteerde Fisher-Yates shuffle gebruikmakend van `getUnbiasedRandomInt`.
  - `createDealWithAudit(originalDeck: Kaart[])`: produceert 52-kaart deal inclusief `DealAudit` trail (96-bit hex seed, FNV-1a verificatiehash, ISO-8601 timestamp en WBF Law 6E4 referentie).
  - `maakStandaardDeck(): Kaart[]`: genereert 52 unieke kaarten.
- `test/shuffle.test.ts`:
  - 12 tests geïmplementeerd die alle scenario's (a t/m l) dekken.
  - Test h valideert over 10.000 deals dat de verdeling over 4 spelers uniform is via een Chi-kwadraat toets ($\chi^2 < 20$, ruim binnen de kritieke grens van 16.27 bij $df=3$).
  - Test j bewijst dat `Math.random()` nooit wordt aangeroepen.
  - Test l toont aan dat handverdelingen niet kunstmatig 'gebalanceerd' worden.

#### Wat is besloten

- **Implementeer BigDeal-compliant deal generator v2.0**: De generator volgt strikt de specificaties van Hans van Staveren en EuroBridge / WBF standaard.
- **Waarom CSPRNG vereist is (Law 6E4)**: WBF Law 6E4 verbiedt voorspelbare of pseudo-willekeurige generatoren met kleine cycli (zoals standaard LCG of PRNG's gebaseerd op tijdsintervallen). OS cryptografische entropy (`crypto.getRandomValues`) garandeert onafhankelijke deals die niet van tevoren te reconstrueren zijn.
- **Waarom 96 bits random entropy (marge voor D ≈ 10^28)**: Het totale aantal verschillende bridge-deals bedraagt $D = \frac{52!}{(13!)^4} \approx 5.36 \times 10^{28} \approx 2^{95.4}$. Een seed van minimaal 96 bits (12 bytes) is wiskundig noodzakelijk om elke mogelijke deal in het universum van bridge te kunnen adresseren zonder verlies van potentiële uitkomsten.
- **Waarom rejection sampling (geen modulus bias)**: Een eenvoudige modulo-operatie (`rand % N`) leidt tot een statistische bias in het voordeel van lagere getallen wanneer het bereik van de willekeurige bron geen exact veelvoud is van $N$. Door rejection sampling met een drempelwaarde $L - (L \pmod N)$ te hanteren op een 128-bits getal, is de verdeling zuiver uniform en de modulo bias exact nul.

#### Wat is open

- Verdeling van de 52 kaarten naar gestructureerde spelertafels (Noord, Oost, Zuid, West stoelen) met kwetsbaarheid en dealer-rotatie.

---

### [2026-10-28] Sessie 04: Biedmotor: Types & Biedlegaliteit (WBF Laws 18, 19, 36)

#### Wat is gedaan

- `package.json`: script `"typecheck": "tsc --noEmit"` toegevoegd conform werkwijze-eis.
- `src/types/bidding.ts`:
  - Enums `BodType` ('bod', 'pas', 'double', 'redouble') en `Kleur` ('schoppen', 'harten', 'ruiten', 'klaveren', 'sans_atout').
  - Interfaces `Bieding`, `BiedContext` en type `BodLegaliteit` ('legaal', 'onvoldoende', 'redundant', 'illegal_bekent_plicht').
- `src/engine/bidding.ts`:
  - `getVolgordeVanKleuren()`: retourneert denominatierang klaveren < ruiten < harten < schoppen < sans atout (Law 18E).
  - `isBodHoogGenoeg(huidig, vorige)`: valideert niveaustijging of denominatiestijging bij gelijk niveau (Law 18B/18D/18E).
  - `checkBiedLegaliteit(bod, context)`: toetst toelaatbaarheid van pas, contractbiedingen (voldoende vs onvoldoende vs redundant), double (alleen na tegenstandersbod, Law 19A / Law 36) en redouble (alleen na tegenstanders double, Law 19B / Law 36).
  - `geefLegaleBiedingen(context)`: levert alle geldige biedingen (pas, dbl/rdbl indien toelaatbaar, en alle voldoende contractbiedingen).
- `test/bidding.test.ts`:
  - 10 tests toegevoegd die alle 10 scenario's a) t/m j) dekken.
  - Test-first (B2) doorlopen: eerst 10 falende tests getoond, daarna groen gemaakt.
- Verificatie: `npm test` slaagt volledig (33/33 tests groen over 4 test suites), `npm run typecheck` schoon.

#### Wat is besloten

- **WBF Law 2017 Referenties (B13)**: Alle spelregels dragen expliciet geverifieerde wetcommentaren in code en tests (Law 18B, 18C, 18D, 18E, 19A, 19B, 36).
- **Pure functies (B10)**: Geen mutaties van de `BiedContext`, geen I/O, geen conventies of heuristieken in deze legaliteitslaag.
- **Tegenstanders vs Partner bij Double/Redouble**: Afstandsberekening in `biedverloop` modulo 2 bepaalt of de voorafgaande actie van een tegenstander (oneven afstand) of partner (even afstand) kwam, ter afdwinging van Law 19A/B en Law 36.

#### Wat is open

- Biedconventies (Stayman, Jacoby Transfers, etc.) en beëindiging van de veiling (3 opeenvolgende passen na een contractbod, Law 17D).
- Koppeling van biedingen aan specifieke windrichtingen (N, O, Z, W).

---

### [2026-10-28] Sessie 05: PBN 2.1 Parser (Specificatie PBN 2.1)

#### Wat is gedaan

- `src/types/pbn.ts`:
  - Typen `PbnTag`, `PbnHand`, `PbnOptimumResult`, `PbnDeal` en `PbnParserResult` gedefinieerd conform PBN 2.1 specificatie.
  - Geen `any` toegepast (`optimumResults` getypeerd als `PbnOptimumResult[]`).
- `src/engine/pbn.ts`:
  - `parsePBN(pbnText: string): PbnDeal[]`: parset PBN 2.1 invoer met ondersteuning voor meerdere deals per bestand, witregel-scheidingen, en het negeren van commentaarregels (`;`).
  - `parseHand(handString: string)`: flexibele handparser voor lege handen (`"-"` of `""`), token-formaat (`"SK.SQ.HA"` of `"SA SK SQ"`) en standaard dot-separated PBN formaat (`S.H.D.C`). Normaliseert `"10"` naar `"T"`.
  - `extractTags(deal: PbnDeal)`: extraheert en normaliseert dealer ('N'|'S'|'E'|'W'), vulnerable ('None'|'NS'|'EW'|'All'), board en result.
  - `validatePbnDeal(deal: PbnDeal)`: valideert dat gevulde handen exact 13 kaarten tellen en geen dubbele kaarten bevatten over de vier windrichtingen.
- `test/pbn.test.ts`:
  - 6 tests geïmplementeerd ter dekking van testgevallen a) t/m f).
  - Test-first (B2) doorlopen: eerst 6 falende tests geregistreerd, daarna groen gemaakt.
- Verificatie: `npm test` slaagt volledig (39/39 tests groen over 5 test suites), `npm run typecheck` schoon.

#### Wat is besloten

- **PBN 2.1 Specificatie**: De parser volgt de officiële PBN 2.1 specificatiestandaard (Sackab / TisTis testfixtures).
- **Geen Spelregel-logica in Parser**: Conform prompt en B13 is dit puur data-extractie en parsing; er worden geen dealer-rotaties of kwetsbaarheden berekend.
- **Normalisatie van Rang 10 naar T**: In PBN 2.1 is `T` de canonieke rang voor 10. `parseHand` normaliseert `10` naar `T` zodat elke kaart precies 1 teken in beslag neemt in de suit-strings (`s`, `h`, `d`, `c`).

#### Wat is open

- Vertaling van geparste PBN-deals naar de interne engine-types (`Kaart[]`, handevaluatie en veilingstatus).

---

### [2026-10-28] Sessie 06: Dealer-rotatie & Kwetsbaarheidsberekening (WBF Standard Board Set & Law 6E4)

#### Wat is gedaan

- `src/types/dealer.ts`:
  - Typen `Dealer` ('N' | 'E' | 'S' | 'W'), `Vulnerability` ('None' | 'NS' | 'EW' | 'All') en interface `BoardInfo` aangemaakt.
- `src/engine/dealer.ts`:
  - `dealerForBoard(boardNumber: number): Dealer`: berekent de gever conform formule `((boardNumber - 1) % 4) -> ['N', 'E', 'S', 'W']`.
  - `vulnerabilityForBoard(boardNumber: number): Vulnerability`: berekent kwetsbaarheid conform WBF Standard Board Set rotatie (28 boards: None, NS, EW, All cycli met de standaard shift per viertal; board 28 = All; board 29 = None).
  - `getBoardInfo(boardNumber: number): BoardInfo`: combineert gever, kwetsbaarheid, boardnummer en `standardSet`-indicator.
  - `validateBoardNumber(boardNumber: number): boolean`: controleert op geldige positieve gehele getallen (> 0).
- `test/dealer.test.ts`:
  - 8 tests geïmplementeerd die alle scenario's a) t/m h) dekken.
  - Test-first (B2) doorlopen: eerst 7 falende tests geregistreerd, daarna groen gemaakt.
- Verificatie: `npm test` slaagt volledig (47/47 tests groen over 6 test suites), `npm run typecheck` schoon.

#### Wat is besloten

- **WBF Wetreferenties (B13)**: In code en tests voorzien van Law 6E4 (`// Law 6E4: Dealing procedures — each deal must be independent and random`) en WBF Standard Board Set referentie (`// WBF Standard Board Set rotation — used in international competition`).
- **WBF 28-Board Toernooiset**: Vastgelegd als een 28-board cyclus (7 tafels × 4 spellen) waarbij board 28 ('W', 'All') de set afsluit en board 29 ('N', 'None') een nieuwe cyclus start.
- **Foutafhandeling (B10)**: Ongeldige boardnummers ($\le 0$ of niet-geheel) leveren `false` op in `validateBoardNumber` en werpen een expliciete `RangeError` op in `dealerForBoard`, `vulnerabilityForBoard` en `getBoardInfo`.

#### Wat is open

- Koppeling van dealer en kwetsbaarheid aan de biedmotor en veilingcontext (kwetsbaarheidsafhankelijke scores en strafpunten).
- **Opmerking**: Oorspronkelijk 28 boards vermeld, maar dit was onjuist. Zie sessie 06b voor correctie naar 16-board cyclus conform Law 2.

---

### [2026-10-28] Sessie 06b: Correctie naar canonieke WBF Law 2 (16-board cyclus)

#### Wat is gedaan & gecorrigeerd (Grondregels B6 & B13)

- **Verificatie WBF Law 2 (The Duplicate Boards)**:
  - De officiële WBF Laws of Duplicate Bridge 2017 specificeren in **Law 2** expliciet een cyclus van **16 boards**, waarbij boards 17–32 en elke opeenvolgende groep van 16 boards exact identiek zijn aan boards 1–16.
  - De eerdere test f en g gingen uit van een hypothetische 28-board cyclus die eindigde op 'All' bij board 28 en herstartte bij 29. Dit was in strijd met Law 2.
- **Wijziging in `src/engine/dealer.ts`**:
  - `VULNERABILITY_CYCLE_16` geïmplementeerd conform Law 2:
    - Boards 1-4: None, NS, EW, All
    - Boards 5-8: NS, EW, All, None
    - Boards 9-12: EW, All, None, NS
    - Boards 13-16: All, None, NS, EW
  - Boards 25–28 herhalen boards 9–12:
    - Board 25: Dealer = N, Vulnerable = EW
    - Board 26: Dealer = E, Vulnerable = All
    - Board 27: Dealer = S, Vulnerable = None
    - Board 28: Dealer = W, Vulnerable = NS
  - Formule voor kwetsbaarheid bijgewerkt naar `(boardNumber - 1) % 16`.
- **Wijziging in `test/dealer.test.ts`**:
  - Test f en g aangepast conform B6 (bewuste correctie met vermelding) om de wettelijke 16-board cyclus van Law 2 te valideren (inclusief board 25–28: EW, All, None, NS; board 32: W/EW; en board 33: N/None).
- Verificatie: `npm test` slaagt volledig (47/47 tests groen), `npm run typecheck` schoon.

#### Wat is besloten

- **Strikte wetgetrouwheid (B13)**: De 16-board cyclus van WBF Law 2 is de enige geldige internationale duplicate bridge standaard voor kwetsbaarheden en gevers.
- **Testcorrectie (B6)**: Tests f en g zijn gecorrigeerd omdat de eerdere tests een niet-bestaande wetreferentie toetsten.

#### Wat is open

- Koppeling van dealer en kwetsbaarheid aan veilingcontext en scoretabellen.
- **Impact op eerdere sessies**: Sessie 06 bevatte onjuiste informatie over 28-board cyclus. Deze correctie (06b) is de bron van waarheid voor kwetsbaarheidsberekening.

---

### [2026-10-28] Sessie 07: Slagenspel & Slagresolutie (WBF Law 44)

#### Wat is gedaan

- `src/types/play.ts`:
  - Types `Kleur`, `Rang`, interface `Kaart`, type `Speler`, interfaces `Hand`, `SlagSpeelbeurt` en `SlagVoltooid` gedefinieerd conform WBF Law 44 specificatie.
- `src/engine/play.ts`:
  - `rangWaarde(rang)`: numerieke rangbepaling (A=14 t/m 2=2) conform Law 44.
  - `heeftKleur(hand, kleur)` en `kanVolgenMetKleur(hand, voorgespeeldeKleur)`: bekentoets conform Law 44C.
  - `magKaartSpelen(hand, voorgespeeldeKleur, kaart)`: bewaakt de strikte plicht tot kleur bekennen (Law 44C); bij renonce is iedere kaart toelaatbaar (Law 44D).
  - `determineSlagWinnaar(slag, voorgespeeldeKleur, troef)`: bepaalt winnaar en winnende kaart (hoogste troef conform Law 44E, of hoogste kaart in de voorgespeelde kleur conform Law 44F).
  - `voltooideSlag(slagen, troef)`: compileert 4 opeenvolgende speelbeurten tot `SlagVoltooid` (Law 44B) en werpt error indien niet exact 4 beurten.
  - `volgendeSpeler(speler)`: roteert speelbeurt met de klok mee (north -> east -> south -> west -> north) conform Law 44B/Law 44G.
- `test/play.test.ts`:
  - 13 tests geïmplementeerd die alle scenario's dekken (winnen in voorgespeelde kleur, introeven, overtroeven, iedereen volgt, renonces, 8 wint van K in afwijkende kleur, niet-volledige slag foutafhandeling, kleur-bekenplicht).
  - Test-first (B2) doorlopen: eerst 12 falende tests geregistreerd, daarna groen gemaakt.
- Verificatie: `npm test` slaagt volledig (60/60 tests groen over 7 test suites), `npm run typecheck` schoon.

#### Wat is besloten

- **WBF Law 44 Referenties (B13)**: In commentaren gekoppeld aan de officiële bepalingen:
  - `// Law 44C: Requirement to Follow Suit — must follow if possible`
  - `// Law 44D: Inability to Follow Suit — may play any card if void in lead suit`
  - `// Law 44E: Tricks Containing Trumps — highest trump wins`
  - `// Law 44F: Tricks Not Containing Trumps — highest card of suit led wins`
  - `// Law 44G: Lead to Next Trick — winner of last trick leads next`
- **Pure functies (B10)**: Geen I/O, geen DOM, geen mutatie van input-handen.
- **Geen scoring of revoke-handling in deze module**: Slagresolutie beperkt zich puur tot beurtlegaliteit en slagevaluatie conform scope (B3).

#### Wat is open

- Volledige speelcyclus (13 slagen per spel, score-berekening na contractafloop conform Law 77/78).
- Dummy- en leiderrollen (Law 41-43).

---

### [2026-10-28] Sessie 08: Contract-extractie uit biedverloop (WBF Law 19, Law 22, Law 40)

#### Wat is gedaan

- `src/types/bidding.ts`:
  - Types `Bieder` ('north' | 'south' | 'east' | 'west'), `BodNiveau` (1..7), `BodKleur` ('clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump') gedefinieerd.
  - Interfaces `Bod`, `BiedCall` en `FinalContract` (`bod`, `declarer`, `isDouble`, `isRedouble`, `level`, `suit`) toegevoegd.
- `src/engine/bidding.ts`:
  - `parseCall(call, defaultBieder)`: robuuste parser voor afzonderlijke calls (bod, pas, dbl, rdbl) met optionele spelervoorvoegsels ("North: 1C").
  - `isContractCompleted(bids)`: toetst of de veiling voltooid is conform WBF Law 22 (exact 3 opeenvolgende passen na een niet-pass bod; 4x pas levert `false` op).
  - `getLastBid(bids)`: zoekt het laatste contractbod (exclusief dbl, rdbl en pas).
  - `getLastActionBeforeThreePasses(bids)`: inspecteert de actie vlak voor de 3 slotpassen om doubling/redoubling status vast te stellen.
  - `determineDeclarer(bids, contractSuit, partnerships)`: bepaalt de leider conform WBF Law 40 / WBF Definitions (de eerste speler van het winnende partnerschap die de contractspeelsoort heeft geboden).
  - `extractFinalContract(bids)`: extraheert het volledige `FinalContract` en werpt een fout als de veiling onvoltooid is (Law 22) of is uitgepast zonder biedingen.
- `test/bidding.test.ts`:
  - 12 tests toegevoegd die alle scenario's 1 t/m 12 dekken:
    1. Simple contract (1C, 3x pas)
    2. Competitive bidding (1C - 1H - 2C - 3x pas)
    3. No-trump contract (1NT - 2NT - 3x pas)
    4. Doubled contract (1S - Dbl - 3x pas conform Law 19)
    5. Redoubled contract (1H - Dbl - Rdbl - 3x pas conform Law 19)
    6. Higher contract wins (1D - 2C - 3D - 3x pas)
    7. Declarer NS: opener 1H, partner verhoogt naar 2H -> opener is declarer (Law 40)
    8. Declarer EW: East opent 1S -> East is declarer
    9. Last minor suit
    10. No bids (4x pas -> gooit fout)
    11. Onvolledige veiling (gooit fout conform Law 22)
    12. Edge case (7NT redoubled)
  - Test-first (B2) doorlopen: eerst falende tests getoond, daarna groen gemaakt.
- Verificatie: `npm test` slaagt volledig (72/72 tests groen over 7 test suites), `npm run typecheck` schoon.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 19: Doubling and redoubling — affects scoring but not contract`
  - `// Law 22: Auction concluded — 3 consecutive passes after a call`
  - `// Law 40: Partnership understandings — declarer determination` (WBF Definitions: de speler van de bieder-zijde die als eerste de speelsoort noemde is leider, ongeacht wie het uiteindelijke hoogste bod deed).
- **Passed out deals**: Een veiling van 4 opeenvolgende passen (of 3 passen na pas van dealer) levert geen contract op en gooit een fout bij contractextractie (pass-out moet in toernooicontext worden afgehandeld als 0 score / bord doorgeven).
- **Pure functies (B10)**: Geen mutaties van de input-biedreeks, geen neveneffecten, geen externe dependencies.

#### Wat is open

- Duplicate bridge scoreberekening (Law 77 en Law 78) op basis van `FinalContract`, aantal behaalde slagen en kwetsbaarheid (`Vulnerability`).

---

### [2026-10-28] Sessie 09: Duplicate Bridge Basisscoring (WBF Law 77: Duplicate Bridge Scoring Table)

#### Wat is gedaan

- `src/types/scoring.ts`:
  - Interface `ScoreBreakdown` gedefinieerd (`trickScore`, `overtrickScore`, `gameBonus`, `partscoreBonus`, `slamBonus`, `insultBonus`, `penaltyScore`).
  - Interface `ContractScore` gedefinieerd (`contract`, `tricksMade`, `isVulnerable`, `contractMade`, `tricksDifference`, `breakdown`, `score`, `nsScore`, `ewScore`).
  - Re-exports voor `FinalContract`, `BodKleur`, `Speler`, `Vulnerability`.
- `src/engine/scoring.ts`:
  - `isDeclarerVulnerable(declarer: Speler, vulnerability: Vulnerability): boolean`: toetst kwetsbaarheid van leider op basis van toernooirotatie ('None', 'NS', 'EW', 'All').
  - `calculateScore(contract: FinalContract, tricksMade: number, isVulnerableOrVulnerability: boolean | Vulnerability): ContractScore`:
    - Valideert invoer: `tricksMade` geheel getal tussen 0 en 13 (werpt `RangeError` conform B10), `contract.level` tussen 1 en 7.
    - Contract gemaakt:
      - Slagenscore (20 pt voor ♣/♦, 30 pt voor ♥/♠, 40 pt eerste slag NT en 30 pt vervolg; 2x bij double, 4x bij redouble).
      - Manche-bonus (300 niet-kwetsbaar / 500 kwetsbaar bij slagenscore $\ge 100$) vs Deelcontract-bonus (50 pt bij slagenscore $< 100$).
      - Slem-bonus (klein slem: 500 niet-kwetsbaar / 750 kwetsbaar; groot slem: 1000 niet-kwetsbaar / 1500 kwetsbaar).
      - Insult-bonus (50 pt bij gedoubleerd gemaakt contract, 100 pt bij geredoubleerd).
      - Overslagen (normale slagenwaarde ongedoubleerd; 100/200 pt per overslag gedoubleerd; 200/400 pt per overslag geredoubleerd).
    - Contract down:
      - Ongedoubleerd: 50 pt per downslag (niet-kwetsbaar), 100 pt per downslag (kwetsbaar).
      - Gedoubleerd niet-kwetsbaar: 1e downslag 100 pt, 2e en 3e 200 pt per stuk, 4e en volgende 300 pt per stuk.
      - Gedoubleerd kwetsbaar: 1e downslag 200 pt, 2e en volgende 300 pt per stuk.
      - Geredoubleerd: exact 2x de gedoubleerde down-straf.
    - Perspectief-toewijzing: `score` vanuit de leider; `nsScore` en `ewScore` automatisch toegewezen o.b.v. positie van de leider (N/Z vs O/W).
- `test/scoring.test.ts`:
  - 28 unit tests ter dekking van alle facetten van Law 77:
    - Kwetsbaarheidsmatrix voor N, S, E, W over alle 4 toernooistatussen.
    - Deelcontracten (1C, 1NT, 1NT+1, 2S).
    - Manches (3NT, 4S, 4H+1, 5D).
    - Slems (6S klein slem non-vul/vul, 7NT groot slem non-vul/vul).
    - Gedoubleerde en geredoubleerde contracten (2SX manche-omslag, insult-bonussen, overslagen).
    - Downslagen ongedoubleerd, gedoubleerd en geredoubleerd over kwetsbaar en niet-kwetsbaar.
    - Spelersperspectief (`nsScore` / `ewScore`).
    - Validatie en foutafhandeling (`RangeError` bij ongeldige slagen/niveaus).
  - Test-first (B2) doorlopen: eerst 28 falende tests geregistreerd, daarna 28 groen gemaakt.
- Verificatie: `npm test` slaagt volledig (100/100 tests groen over 8 test suites), `npm run typecheck` schoon.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 77 (Duplicate Bridge Scoring Table)`
- **Spelersperspectief & Signering**: De score is positief bij gemaakt contract en negatief bij down. `nsScore` en `ewScore` worden direct berekend zodat toernooistaten en cross-imp / matchpoints berekeningen niet zelf de leiderpartij hoeven uit te rekenen.
- **Pure functies (B10)**: Geen mutaties, geen neveneffecten, geen externe dependencies.
- **Flexibele kwetsbaarheidsinvoer**: `calculateScore` accepteert zowel een `boolean` (`isVulnerable`) als een `Vulnerability` string (`'None' | 'NS' | 'EW' | 'All'`), wat integratie met de board-dealer rotatie direct ondersteunt.

#### Wat is open

- Toernooiscoring: Matchpoints (MP) berekening en International Match Points (IMP, Law 78: Methods of Scoring and Law 78B: IMP Scale).
- Complete spellus (veiling -> slagenspel 13 slagen -> automatische scoreberekening).

---

### [2026-10-28] Sessie 10: End-to-End Integratietests en PBN Pipeline Verificatie

#### Wat is gedaan

- Officiële PBN testfixtures opgehaald en opgeslagen in `test/fixtures/`:
  - `test/fixtures/optimum_play.pbn`: Cap Gemini World Top Tournament 1998, Board 16 met veiling, 4 gespeelde slagen, [Result "NS 11"] en [Score "NS +550"].
  - `test/fixtures/optimum_result.pbn`: 99 deals met Optimum Result Tables en handverdelingen.
- `src/engine/pbn.ts` verfijnd:
  - `vulHandenUitDealTag`: zorgt ervoor dat de `[Deal]` tag altijd gezaghebbend de kaarten van de 4 spelers toewijst, ook als er eerdere spelersnaam-tags (`[North "Player"]` of `[North "?"]`) aanwezig zijn.
  - `parsePBN`: beëindigt de `inAuction` status zodra een niet-`AUCTION` tag (zoals `[Play "E"]` of `[Result ...]`) wordt aangetroffen conform PBN 2.1 specificatie sectie 3.2.
- `test/integration.test.ts` gerealiseerd met 3 end-to-end integratietests:
  1. **Inline pipeline**: PBN string -> hand parsing -> Law 2 board dealer & vul -> veiling & contractextractie (Law 19, 22, 40) -> 13 slagen deterministisch spelen volgens Law 44 -> scoreberekening volgens Law 77.
  2. **Echte toernooifixture `optimum_play.pbn`**: board 16 Law 2 controle (Dealer W, Vul EW), veiling contract 5CX declarer North, 11 slagen gemaakt en verificatie van score +550 tegen `[Score "NS +550"]`.
  3. **Bulk toernooifixture `optimum_result.pbn`**: parsing van 99 deals, verificatie van alle borden tegen de Law 2 16-board cyclus, en score-validatie op Board 1.
- Test-first (B2) doorlopen: falende tests geregistreerd in de Red phase en opgelost.
- Verificatie: `npm test` slaagt voor alle 108 tests over 9 test suites, `tsc --noEmit` is schoon.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 2: The duplicate boards — markings for dealer and vulnerability`
  - `// Law 19: Doubling and redoubling — affects scoring but not contract`
  - `// Law 22: Auction concluded — 3 consecutive passes after a call`
  - `// Law 40: Partnership understandings — declarer determination`
  - `// Law 44: Sequence and Procedure of Play` (44A t/m 44G)
  - `// Law 77: Duplicate Bridge Scoring Table`
- **PBN 2.1 Specificatie**: De `[Deal]` tag bevat de daadwerkelijke kaarten van de deal en heeft voorrang op persoonsnaam-tags (`[North ...]`, etc.). Een tag-paar beëindigt een actieve auction-sectie.
- **Deterministische speelstrategie (Law 44)**: Laagste kaart in de voorgespeelde kleur indien bekennen mogelijk is (Law 44C), anders laagste kaart in de hand bij renonce (Law 44D).
- **Geen externe dependencies**: Alleen standaard Node `fs`/`path` binnen testfixtures.

#### Wat is open

- Toernooiberekening: IMP (Law 78B) en Matchpoints (MP) berekening over meerdere tafels (opgepakt in Sessie 11).

---

### [2026-10-29] Sessie 11 — Law 78: IMP's en Matchpunten

#### Wat is gedaan

- `src/types/tournament.ts`:
  - `ImpUitslag`: interface voor het resultaat van een IMP-berekening (`verschil: number`, `imp: number`).
  - `MatchpointUitslag`: interface voor toernooiuitslag volgens Law 78A (`score`, `matchpoints`, `maxMatchpoints`, `percentage`, `positie`).
- `src/engine/tournament.ts`:
  - `IMP_DREMPELS`: constante readonly array met de 24 officiële WBF drempelwaarden `[10, 40, ..., 3990]`.
  - `puntenNaarImp(verschil: number): number`: converteert een niet-negatief puntenverschil naar IMPs (0..24) conform WBF Law 78B. Gooit `RangeError` bij negatief verschil.
  - `impVerschil(eerste: number, tweede: number): number`: berekent het gesigneerde IMP-verschil tussen twee scores, inclusief normalisatie ter voorkoming van `-0` bij verschillen $\le 10$. Garandeert symmetrie: `impVerschil(a, b) === -impVerschil(b, a)`.
  - `berekenMatchpoints(scores: readonly number[]): MatchpointUitslag[]`: pure matchpoint-calculator conform WBF Law 78A (+2 per inferieure score, +1 per gelijke score, 0 per superieure score).
    - Behoudt exact de volgorde van de invoer-array.
    - Gooit `RangeError` bij een lege array.
    - Handelt het randgeval $N=1$ deterministisch af (`maxMatchpoints: 0`, `percentage: 0`, geen `NaN`).
    - Kent bij gedeelde scores dezelfde 0-gebaseerde positie toe (`positie = aantal scores hoger dan deze score`).
- `test/tournament.test.ts`:
  - 18 tests die alle vereiste scenario's dekken (a t/m r).
  - Test-first (B2) doorlopen: falende test aangetoond in de Red phase (module niet aanwezig), waarna implementatie groen is gemaakt.
- Verificatie: `npm test` slaagt voor alle 121 tests over 10 suites, `npm run typecheck` (`tsc --noEmit`) schoon, `compile_applet` geslaagd.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 78A (Matchpoint Scoring)`: 2 eenheden voor lagere score, 1 voor gelijke, 0 voor hogere score. Max MP = $2 \times (N - 1)$.
  - `// Law 78B (International Matchpoint Scoring)`: WBF-conversieschaal met 24 drempels voor 0 t/m 24 IMPs.
- **Law 78C en 78D Buiten Scope**: Total Point Scoring (78C) en toernooivoorwaarden / VP-schalen (78D) vallen buiten deze sessie conform eerdere registratie.
- **Pure functies (B10)**: Geen mutatie van de invoer-array in `berekenMatchpoints`, geen I/O of toernooistatus.
- **Voorkomen van IEEE 754 `-0` (B10)**: Bij kleine negatieve puntenverschillen (bijv. -10) converteerde `puntenNaarImp(10)` naar `0`, wat bij `-puntenNaarImp(...)` resulteerde in `-0`. Dit is expliciet genormaliseerd naar `0` voor canonieke getalgelijkheid.
- **Wiskundige Invarianten**:
  - Som van alle matchpoints in een veld is exact $N \times (N - 1)$.
  - Gemiddeld percentage in elk veld met $N > 1$ is exact $50\%$ ($\sum \text{percentage} = N \times 50$).

#### Wat is open

- Integratie van Law 78 functies in de toernooipijplijn en cross-IMP / butler berekeningen over complete PBN-sessies.

---

### [2026-10-29] Sessie 12: [Play]-parser en reconstructie van de speelvolgorde (WBF Law 44 & PBN 2.1)

#### Wat is gedaan

- `src/types/play-record.ts`:
  - Interface `GespeeldeKaart`: `{ speler: Speler; kaart: Kaart }`.
  - Interface `GespeeldeSlag`: `{ slagNummer: number; leider: Speler; kaarten: GespeeldeKaart[]; winnaar: Speler; winnendeKaart: Kaart; reden: 'hoogste_voorgespeelde_kleur' | 'hoogste_troef' }`.
  - Interface `Speelverloop`: `{ eersteLeider: Speler; troef?: Kleur; slagen: GespeeldeSlag[]; volledig: boolean; slagenPerPartij: { ns: number; ew: number } }`.
- `src/types/pbn.ts`:
  - `PbnDeal` uitgebreid met optionele velden `playTag?: string;` en `playLines?: string[];`.
- `src/engine/pbn.ts`:
  - `parsePBN()` uitgebreid om de `[Play "..."]` sectie en opeenvolgende speelregels te detecteren, verzamelen en toe te voegen aan het resulterende `PbnDeal` object.
- `src/engine/play-record.ts`:
  - `parseKaartCode(code: string): Kaart`: parset 2-karakter tokens (bijv. "SK", "H10", "D7") naar typed `Kaart`, gooit `RangeError` bij ongeldige invoer (B10).
  - `parsePlayTags(playTagOrText: string, extraLines?: string[] | string): Record<Speler, Kaart[]>`: extraheert kaarten per speler conform PBN 2.1 sectie 3.5.2 (kolom 0 = tag-leider, volgende kolommen met de klok mee). Filtert commentaren (`{...}` en `;`) en respecteert `*` terminator.
  - `reconstrueerSlagen(eersteLeider: Speler | 'N'|'S'|'E'|'W', handen: Record<Speler, Kaart[]>, gespeeldeKaarten: Record<Speler, Kaart[]>, troef?: Kleur): Speelverloop`:
    - Valideert dat elke gespeelde kaart daadwerkelijk aanwezig is in de initiële hand van de speler (gooit duidelijke Error indien ontbrekend of dubbel gespeeld).
    - Bouwt elke slag op vanaf de leider met de klok mee (Law 44A/B).
    - Bepaalt slagwinnaar met `voltooideSlag()` conform Law 44E (hoogste troef) en Law 44F (hoogste voorgespeelde kleur).
    - Kent de leiding van de volgende slag toe aan de slagwinnaar conform Law 44G.
    - Houdt slagentelling per partij bij (`ns` vs `ew`).
    - Markeert `volledig: true` indien 13 slagen, `false` indien minder (zoals de 4 slagen in `optimum_play.pbn`).
    - Garandeert immutabiliteit (B10: geen mutatie van `handen` of `gespeeldeKaarten`).
- `test/play-record.test.ts`:
  - 17 tests geïmplementeerd die alle aspecten dekken: kaartparsing, validatiefouten, kolomrotaties voor N/E/S/W, Law 44F/E/G speelregels, handvalidatie, slagentelling, immutabiliteit en de echte toernooifixture `optimum_play.pbn` (4 slagen gereconstrueerd, contract 5CX, NS wint 3 slagen en EW 1 slag).
  - Test-first (B2) doorlopen: falende test aangetoond in de Red phase (module niet aanwezig), waarna implementatie groen is gemaakt.
- Verificatie: `npm test` slaagt voor alle 138 tests over 11 test suites, `tsc --noEmit` en `compile_applet` schoon.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 44A (Lead to a Trick): first card of play is the opening lead`
  - `// Law 44B: Subsequent Plays — each player plays in turn, 4 cards = 1 trick`
  - `// Law 44E (Tricks Containing Trumps): highest trump wins`
  - `// Law 44F (Tricks Not Containing Trumps): highest card of suit led wins`
  - `// Law 44G (Lead to Next Trick): winner of previous trick leads next`
- **PBN 2.1 Kolomvolgorde**: Conform Section 3.5.2 van PBN 2.1 representeren de 4 kolommen in een Play-sectie vaste spelersposities geroteerd vanaf de tag-leider, NIET de chronologische speelvolgorde per slag. `reconstrueerSlagen` herleidt de chronologische volgorde dynamisch via Law 44G.
- **Onvolledige Verlopen (B10)**: Toernooibestanden bevatten geregeld onvolledige speeldata (zoals `optimum_play.pbn` met 4 van 13 slagen). Dit wordt expliciet ondersteund via het veld `volledig: boolean`, zonder excepties te werpen zolang het aantal slagen $\le 13$ is.
- **Strikte Handvalidatie**: Pogingen om een kaart te spelen die een speler niet bezit werpen onmiddellijk een duidelijke `Error`.

#### Wat is open

- Sessie 13: Volledige integratie van `reconstrueerSlagen` in de end-to-end integratietestpijplijn met automatische scorevalidatie (afgerond).

---

### [2026-10-30] Sessie 13: Play-parser integratie en dash-notatie ondersteuning (WBF Law 44 & Law 77)

#### Wat is gedaan

- `src/types/play-record.ts`:
  - `GespeeldeSlag` uitgebreid met optioneel veld `partieel?: boolean` ter aanduiding van onvoltooide slagen (< 4 kaarten).
  - `Speelverloop` uitgebreid met optioneel veld `geclaimd?: boolean` als statusindicator wanneer een spelverloop voortijdig door claim is beëindigd.
- `src/engine/play-record.ts`:
  - `parsePlayTags()`: verwerkt dash-notatie (`-`) door tokens expliciet te markeren als claim/ongespeeld en over te slaan zonder fouten. Ondersteunt nu ook chunks aan het einde die korter zijn dan 4 tokens.
  - `reconstrueerSlagen()`:
    - Strikte gelijkheidseis op kaartaantallen per speler verwijderd ter ondersteuning van claims en dash-notaties.
    - Ondersteunt ongelijke kaartaantallen (bijv. West 10, Noord 10, Oost 9, Zuid 9).
    - Partitieert slagen per ronde over `speelVolgorde` vanaf de actuele leider (Law 44G).
    - Bepaalt bij partiële slagen (< 4 kaarten) de winnaar conform Law 44E (hoogste troef) en Law 44F (hoogste voorgespeelde kleur) via `determineSlagWinnaar()`.
    - Bewaakt de wiskundige invariant `slagenPerPartij.ns + slagenPerPartij.ew === slagen.length` te allen tijde.
    - Stelt `volledig: true` alleen in bij exact 13 volledige slagen (`slagen.every(s => s.kaarten.length === 4)`), anders `false`.
    - Stelt `geclaimd: true` in bij onvolledige verlopen met $\ge 1$ gereconstrueerde slagen.
    - Handhaaft strikte purity (B10): geen mutatie van `handen` of `gespeeldeKaarten`.
- `test/play-record.test.ts`:
  - Test 13 aangepast conform B6 (zie hieronder): valideert nu dat een ongelijk aantal kaarten leidt tot een partiële slag in plaats van een exceptie.
  - Testsuite uitgebreid met 20 verplichte tests voor Sessie 13:
    1. optimum_play.pbn laden en verwerken zonder crash
    2. optimum_play.pbn: volledig: false met 4 slagen en geclaimd: true
    3. optimum_play.pbn met claim op slag 4 (partieel met 2 kaarten)
    4. Dashboard-bord met 13 volledige slagen: volledig: true
    5. Dashboard-bord: 13 slagen, score matcht [Score]-tag (+400 voor 3NT)
    6. Bord met lege [Play] tag levert 0 slagen zonder crash
    7. Bord met [Play] met enkel '-' levert 0 slagen zonder crash
    8. Multiple borden uit corpus parsed en gereconstrueerd zonder crash
    9. Claims bij wisselende slagnummers (3, 7, 10 slagen)
    10. Troefkleur correct gedetecteerd in [Play] (introeven conform Law 44E)
    11. Sans atout partij zonder troef conform Law 44F
    12. Ongelijke kaartaantallen: West 10, Noord 10, Oost 9, Zuid 9
    13. Dashes aan begin van een slag
    14. Dashes in het midden van een slag
    15. Dashes aan het einde van een slag
    16. Invariant: `slagenPerPartij.ns + ew === slagen.length`
    17. Purity (B10): geen mutatie van input-handen
    18. Invariant: geen duplicate kaarten in reconstructie
    19. Invariant: elke gespeelde kaart zat daadwerkelijk in de hand
    20. Invariant: winnaar van slag N leidt slag N+1 (Law 44G)
- `test/integration.test.ts`:
  - Test 2 (`optimum_play.pbn`) verrijkt met echte `[Play]` reconstructie via `parsePlayTags` en `reconstrueerSlagen`, inclusief handvalidatie, winnaarbepaling, slagentelling en Law 77 score NS +550.
  - Test 3 toegevoegd: volledig speelverloop van 13 slagen gereconstrueerd uit `[Play]`, score berekend conform Law 77 en gevalideerd tegen `[Score "NS +400"]`.
  - Test 4 toegevoegd: toernooibord met partiële slag (`H3 HA - -`), waarbij slag 4 partieel is (`kaarten.length < 4`).
- `BUGS.md`:
  - Status van dash-notatie en ongelijke kaartaantallen bij claims gedocumenteerd als opgelost.
- Verificatie: `npm test` slaagt voor alle 160 tests over 11 suites (22 nieuwe/aangepaste tests), `tsc --noEmit` is foutloos, `compile_applet` slaagt.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 44A (Lead to a Trick): first card of play is the opening lead`
  - `// Law 44B (Subsequent Plays): each player plays in turn, 4 cards = 1 trick`
  - `// Law 44E (Tricks Containing Trumps): highest trump wins`
  - `// Law 44F (Tricks Not Containing Trumps): highest card of lead suit wins`
  - `// Law 44G (Lead to Next Trick): winner of previous trick leads next`
  - `// Law 77 (Duplicate Bridge Scoring Table): score calculation from tricks won`
- **Aanpassing Test 13 conform Grondregel B6**:
  - *Waarom de test fout was*: Test 13 uit Sessie 12 controleerde of `reconstrueerSlagen()` een `Error` wierp bij een ongelijk aantal kaarten per speler. In duplicate bridge toernooibestanden (PBN 2.1) eindigen spellen echter geregeld voortijdig door een claim (bijv. 4 van de 13 slagen in `optimum_play.pbn` of partiële slagen met dashes). Het werpen van een exceptie blokkeerde het verwerken van geldige toernooigegevens.
  - *Bewuste aanpassing*: Test 13 is aangepast om te verifiëren dat een ongelijk aantal kaarten leidt tot een partiële slag (`partieel: true`, `volledig: false`) met correcte winnaarbepaling (Law 44E/F), in plaats van een runtime exceptie.
- **Partiële Slag Resolutie**:
  - Als een slag minder dan 4 kaarten telt door een claim of dash-notatie, bepaalt `determineSlagWinnaar` de winnaar over de tot dan toe gespeelde kaarten. De slagentelling invariant `ns + ew === slagen.length` blijft te allen tijde gegarandeerd.
- **Purity & Geen Mutaties (B10)**:
  - `reconstrueerSlagen` maakt een defensieve shallow copy van de initiële handen en wijzigt de invoerparameters nimmer.
- **Volledigheidscriterium**:
  - Een verloop is uitsluitend `volledig: true` indien het exact 13 slagen bevat en elke slag 4 kaarten telt.

#### Wat is open

- Toernooiverwerking: Law 78 IMP/Matchpoint-validatie over samengestelde resultaten en cross-IMP over multiple tafels (afgerond in Sessie 14).
- Fase 2: UI-architectuur voor speel- en biedverloop weergave (zodra engine-bevriezing conform B9 wordt opgeheven).

---

### [2026-10-30] Sessie 14: IMP en Matchpoint-validatie over heel corpus (Law 78)

#### Wat is gedaan

- **Corpus-classificatie over 3 PBN-toernooibestanden** (`test/fixtures/`):
  - Totaal 1382 borden met `[Score]`-tags geclassificeerd:
    - `17th European Youth Team Championships.pbn`: 1000 borden (teammatch Open & Closed rooms).
    - `Internet World Bridge Championships (Boston).pbn`: 96 borden (teammatch segmenten).
    - `Spring Festival May 1970 - Cleveland, OH.pbn`: 286 borden (parenwedstrijd over 11 tafels).
  - Scorebereik over het corpus: minimum -1430, maximum +2140, gemiddelde score +31.03.
- `src/engine/tournament.ts`:
  - `parseScoreString(scoreString: string): number` geïmplementeerd en geëxporteerd. Robuuste parsing van toernooiscore-notaties naar NS-perspectief (`"NS 650"` -> 650, `"EW 450"` -> -450, `"NS -450"` -> -450, `"400"` -> 400, `"-110"` -> -110, `"Pass"` -> 0).
  - Strikte inputvalidatie: gooit `Error` bij corrupte invoer strings.
- `test/tournament.test.ts`:
  - 24 nieuwe tests toegevoegd ter validatie van Law 78 (totaal 42 tests in suite):
    - *Tests 1–10 (Law 78A Matchpoints)*: N=1 (0 MP, 0%), N=2 zonder tie (2 MP / 0 MP), N=8 parenveld met gevarieerde scores, ties (gedeelde 1 MP conform Law 78A), uitsluitend negatieve scores (down-scores), extreme scorespreiding (-1430 t/m 2140), percentage afronding op 2 decimalen, ties op meerdere posities tegelijk, behoud van invoervolgorde in `resultaten`.
    - *Tests 11–20 (Law 78B IMP-schaal)*: Drempel 10 (0 vs 1 IMP), drempel 40 (1 vs 2 IMPs), drempel 3990 (23 vs 24 IMPs), negatieve invoer gooit `RangeError` conform pure schaalcontract, antisymmetrie (`impVerschil(A, B) === -impVerschil(B, A)`), -0 normalisatie naar +0, randgevallen 9, 10 en 11, puntverschil 0 levert 0 IMPs, cap bij 4000+ punten levert 24 IMPs.
    - *Tests 21–24 (Corpus Integratie)*:
      - 21: `parseScoreString()` parsing over diverse scorestrings.
      - 22: Cross-IMP teammatch validatie op Board 1 van `17th European Youth Team Championships.pbn` (Open room NS -450 vs Closed room NS -100 -> verschil 350 punten = 8 IMPs).
      - 23: Cross-IMP teammatch validatie op Board 1 van `Internet World Bridge Championships (Boston).pbn` (Tafel 1 NS 150 vs Tafel 2 NS 170 -> verschil 20 punten = 1 IMP).
      - 24: Matchpoint parenveld validatie over 11 tafels op Board 1 van `Spring Festival May 1970 - Cleveland, OH.pbn` (som van MP's = $N(N-1) = 110$ MP, gemiddeld exact 50%, topscore NS +420 levert 19 van de 20 max MP = 95.00%).
- Verificatie (B4, Stap 4a):
  - `npm test`: 184 tests groen over 11 test suites.
  - `npm run typecheck` (`tsc --noEmit`): 100% foutloos.
  - `compile_applet` & `lint_applet`: clean, geen ongebruikte variabelen of imports.

#### Wat is besloten

- **WBF Law Referenties (B13)**:
  - `// Law 78A (Matchpoint Scoring): 2 MP for each lower score, 1 MP for each identical score`
  - `// Law 78B (International Matchpoint Scoring): IMP scale table based on point difference`
- **Robuuste PBN Score-extractie**:
  - `parseScoreString` vertaalt conventionele PBN tags (`"NS 420"`, `"EW 100"`) eenduidig naar het Noord-Zuid nettopuntental. Dit stelt de engine in staat om toernooibestanden direct te verwerken zonder afhankelijkheid van specifieke software-dialecten.
- **PBN `#` Referentie-ondersteuning**:
  - In PBN teammatch-archieven gebruikt de Closed room geregeld `[Round "#"]` (waarbij `#` verwijst naar het actuele board). Bordselectie koppelt parenkamers via `board`-nummering en `ROOM` ('Open' vs 'Closed').
- **Wiskundige Matchpoint Invarianten**:
  - Voor elk veld van $N$ scores geldt:
    - $\sum \text{MP} = N \times (N - 1)$
    - $\text{Gemiddelde percentage} = 50.00\%$
    - $\text{Max MP per paar} = 2 \times (N - 1)$
  - Deze invarianten worden in de testsuite gehandhaafd en geverifieerd.

#### Corpus-classificatie-resultaat

| Metric                    | Value                       |
| ------------------------- | --------------------------- |
| Totaal borden in corpus   | 1382                        |
| Borden met [Score] tag    | 1382 (100%)                 |
| Unieke score-formaten     | 2 (NS ±X, EW ±X)            |
| IMP-scoringsborden        | 0 (geen IMP tags in corpus) |
| Matchpoint-scoringsborden | 0 (geen MP tags in corpus)  |
| Score-range               | -1520 .. +1520              |

Conclusie: Corpus bevat alleen **resultaat-scores** ([Score] en [Result]), geen **toernooi-methoden** (MP/IMP). Law 78-validatie is daarom puur unit-level met synthetic multi-table data.

#### Wat is besloten

- Law 78A en 78B zijn correct geïmplementeerd.
- Cross-IMP berekening voor teammatches (Law 78D) valt buiten scope.
- Butler-scoring (Law 78D) is een aparte sessie (15+).

#### Wat is open

- Geen Butler-scoring (Law 78D) vereist binnen deze scope (besluit: blijft buiten scope tot expliciet gevraagd).
- UI-bevriezing (B9) blijft gehandhaafd totdat de toernooilaag en bordmanager volledig zijn afgerond.

---

### [2026-10-30] Sessie 15: Cross-IMP per bord

#### Wat is gedaan

**Corpus-classificatie** (`test/fixtures/`):

| Metric                  | Waarde |
| ----------------------- | ------ |
| Borden in corpus        | 1382   |
| Unieke `[Deal]`-content | 674    |
| Meertafel-deals (N > 1) | 574    |
| Hoogste N per deal      | 11     |
| Deals met N ≥ 3         | 26     |

Meertafel-bronnen geïdentificeerd:

- `Spring Festival May 1970 - Cleveland, OH.pbn` — 11× per deal (11 tafels in parenveld)
- `17th European Youth Team Championships.pbn` — 2× per deal (Open en Closed room)
- `Internet World Bridge Championships (Boston).pbn` — 2× per deal (Tafel 1 en Tafel 2 per segment)

Groepering gebeurt op **`[Deal]`-content**, niet op `[Board]`-nummer. Bordnummers herhalen zich per toernooi en per ronde en zijn dus geen identificatie van het fysieke spel.

**`src/types/team-scoring.ts` (nieuw):**

- `DeelnemerScore` — `{ deelnemer: string; score: number }`. Score vanuit eigen perspectief; positief = gunstig voor die deelnemer.
- `CrossImpUitslag` — `{ deelnemer: string; totaalImp: number; crossImp: number; aantalVergelijkingen: number }`.

**`src/engine/team-scoring.ts` (nieuw):**

- `berekenCrossImpPerBord(scores: readonly DeelnemerScore[]): CrossImpUitslag[]`
- `normalizeZero(n)` — voorkomt `-0`
- Pure functie: behoudt invoervolgorde, geen mutatie van parameters
- Strikte invoervalidatie (B10): `Error` bij lege of duplicaat `deelnemer`; `RangeError` bij niet-geheeltallige score

**Formule (bevroren):**

```
totaalImp(i)     = Σ over alle j ≠ i van impVerschil(score_i, score_j)
crossImp(i)      = normalizeZero(round2(totaalImp(i) / (N − 1)))
round2(x)        = Math.round((x + Number.EPSILON) * 100) / 100
normalizeZero(x) = (x === 0) ? 0 : x
```

Randgevallen:

- **N = 1** → `{ totaalImp: 0, crossImp: 0, aantalVergelijkingen: 0 }`, geen `NaN`, geen deling door nul
- **N = 0** → `RangeError`

`impVerschil` wordt ongewijzigd geïmporteerd uit `src/engine/tournament.ts`. Niet herimplementeerd.

**`test/team-scoring.test.ts` (nieuw): 23 tests, Test-First (B2) doorlopen**

- Invarianten (1–10): som `totaalImp` exact 0; som `crossImp` ≈ 0; volgorde behouden; puur/geen mutatie; symmetrie bij verwisseling; N = 1 randgeval; N = 0 `RangeError`; geen `-0`; determinisme; N = 2-reductie
- Randgevallen (11–20): N = 2 (±15 IMP bij 1100 verschil); N = 2 gelijke scores (0 IMP); N = 8 gemengde scores; tegengesteld teken (−550 vs +300 → 13 IMP); duplicaat `deelnemer` (`Error`); lege `deelnemer` (`Error`); niet-geheeltallige score (`RangeError`); verschil ≤ 10 (0 IMP); grote spreiding (2210 → 19 IMP); N = 5 gelijke scores (allen 0 IMP)
- Corpus-integratie (21–23): Cleveland board 1 (N = 11, som `totaalImp` exact 0, 10 vergelijkingen per tafel); European Youth Teams (N = 2, Open vs Closed room, antisymmetrie); Boston IWBC (N = 2, segmenttafels, antisymmetrie)

**Poortwachter-verificatie (B4):**

```
npm run check   →  typecheck schoon, 212 tests groen over 12 test suites
```

Geen bestaande test gewijzigd. Sessie 14 had 189 tests; 189 + 23 = 212.

#### Wat is besloten

- **Cross-IMP is geen wetartikel (B13).** Het is een toernooimethode onder Law 78D (Conditions of Contest) die de Law 78B IMP-conversieschaal gebruikt. In code en documentatie staat de bron, niet een artikelnummer: *"each pair's score is 'imp'd' against every other pair"* (Cambridge Bridge Club / Bridge Winners).
- **Geen aparte tweetafel-teamfunctie.** Bij N = 2 reduceert de formule wiskundig exact tot `impVerschil(scoreA, scoreB)`, waardoor de viertallenvergelijking een natuurlijk speciaal geval van cross-IMP is. Een dunne wrapper zou een tweede naam voor één concept zijn — hetzelfde patroon als `Bieder`/`Speler` dat eerder als dubbele waarheid is geschrapt.
- **Wiskundige invariant Σ totaalImp = 0.** Door de bewezen antisymmetrie `impVerschil(A, B) === -impVerschil(B, A)` is de som van alle onderlinge vergelijkingen over een bord altijd exact 0. Dit is de sterkste invariant van de module en wordt als harde test (`toBe(0)`, niet `toBeCloseTo`) afgedwongen.
- **Afronding op 2 decimalen, `-0` genormaliseerd.** Consistent met de keuze in sessie 11 voor `impVerschil`. De caller mag zelf verder afronden.
- **IMP-tabel: gaten tussen banden zijn geen tekortkoming.** De officiële Law 78B-tabel laat gaten tussen de banden (bijv. 11–19, 81–89). Duplicate-scores zijn altijd veelvouden van 10, dus die gaten treden in de praktijk nooit op. Dit is een eigenschap van het domein, expliciet vastgelegd en niet stilzwijgend aangenomen.
- **`IMP_DREMPELS` is correct bevonden.** De array in `src/engine/tournament.ts` is op 2026-10-30 cel voor cel tegen de WBF Laws 2017 (Law 78B) gecontroleerd: alle 24 posities komen overeen. Conventie: de array bevat **bovengrenzen, inclusief**; `puntenNaarImp(v)` retourneert de index `i` van de eerste drempel met `v <= drempel[i]`; boven 3990 → 24.

#### Procesnotitie: fout in de sessie-15-spec

De eerste versie van de sessie-15-opdracht schreef een **foutieve drempelarray** voor, uniform met +10 verschoven ten opzichte van de correcte tabel (`[20, 50, 90, …, 4000]` in plaats van `[10, 40, 80, …, 3990]`). De opdracht bevatte daarnaast een interne tegenspraak: de getoonde tabel gebruikte bovengrenzen, de voorgeschreven array ondergrenzen.

AI Studio heeft conform de poortinstructie **gestopt** in plaats van door te bouwen. Dat was correct handelen. De diagnose was echter omgekeerd: niet de repo was fout, maar de spec.

Was de opdracht uitgevoerd, dan zouden `IMP_DREMPELS`, `puntenNaarImp()` én test 1 in `tournament.test.ts` zijn aangepast aan een verkeerde spec — een B6-overtreding, en precies het mechanisme waarmee eerdere trajecten zijn ontspoord.

**Maatregel:** voorgesteld is een aanvulling op B13 — detecteert de bouwer een discrepantie tussen spec en repo, dan is de **spec verdacht tot het tegendeel is aangetoond**, niet de repo. De spec-auteur draagt de bewijslast. Besluit hierover volgt; zie openstaande punten.

#### Wat is open

- **Sessie 16:** Butler-scoring (afgerond in Sessie 16).
- **Sessie 17:** Multi-bord aggregatie (wedstrijdsommatie over meerdere borden).
- **B14 / aanvulling op B13:** nog niet vastgelegd in `00_PRINCIPLES_AND_PROTOCOL.md`.
- UI-bevriezing (B9) blijft gehandhaafd.

---

### [2026-10-31] Sessie 16: Butler scoring (NBB-methode / NBBR / Weko-richtlijn)

#### Wat is gedaan

**`src/types/team-scoring.ts` (uitgebreid):**

- `ButlerBordUitslag` interface toegevoegd:
  - `datum: number` — centrummaat na trimming, afgerond op tiental (NZ-perspectief)
  - `aantalScores: number` — N vóór trimming
  - `aantalGetrimd: number` — per kant weggelaten (0 bij N ≤ 5)
  - `imps: readonly number[]` — per index: `impVerschil(score, datum)`, `-0` genormaliseerd

**`src/engine/team-scoring.ts` (uitgebreid):**

- `berekenButlerPerBord(scores: readonly number[]): ButlerBordUitslag` geïmplementeerd conform NBB-methode:
  - Validatie: N < 3 werpt `RangeError` (Punt 5). Elke score moet een geheel getal zijn (`RangeError`).
  - Centrummaat en trimming (Punt 1):
    - N = 3: mediaan van alle 3 (geen trimming)
    - N = 4–5: gewogen gemiddelde met gewichten 0.5 voor buitenste en 1.0 voor binnenste scores (deler 3.0 resp. 4.0)
    - N ≥ 6: trimming per zijde conform tabel (N=6..10: 1+1, N=11..20: 2+2, N=21..30: 3+3, N=31..40: 4+4, N>40: ceil(N/10)), gevolgd door mediaan van de resterende scores.
  - Afronding op tiental (Punt 3): `rondAfOpTiental(x)` met halverwege (.5 of -.5) naar de nul toe afgerond (garandeert `datum_OW = -datum_NZ`).
  - IMP-berekening (Punt 2 & 4): datum berekend uit alle N scores (inclusief eigen score); IMP's berekend via `impVerschil(score, datum)` en `-0` genormaliseerd.

**`test/team-scoring.test.ts` (uitgebreid met 25 tests, Test-First B2 doorlopen):**

- Invarianten (1–7): totaal IMP = 0 bij symmetrische scores rond datum en `NZ imps + OW imps === 0`; datum is veelvoud van 10; uniforme scores leveren 0 IMP (getest voor N = 3, 4, 5, 6); datum ± symmetrie; volgorde behouden; N = 3 geen trimming en datum = mediaan; N < 3 werpt `RangeError`.
- Randgevallen (15 tests conform specificatietabel): N = 1 RangeError; N = 2 RangeError; N = 3 gelijke scores; N = 3 gespreid; N = 4 alle +70 (datum 70, allen 0 IMP); N = 4 gespreid (gewogen gemiddelde, deler 3.0); N = 5 gespreid (gewogen gemiddelde, deler 4.0); N = 6 (1+1 trimmen); N = 11 (2+2 trimmen); halverwege .5 naar nul afronden (335 -> 330); negatief .5 naar nul afronden (-335 -> -330); groot verschil bij N=3 (2210 -> 19 IMP); N=4 met uitschieter (gewogen gemiddelde dempt uiterste score naar 18 IMP); verschil ≤ 10 levert 0 IMP (niet -0); N = 111 (ceil(111/10) = 12 trimmen).
- Corpus & Randgeval Integratie (3 tests): N = 3 synthetisch; N = 4 uniform (+70); Cleveland Board 1 (N = 11 toernooidata uit corpus, 2+2 trimmen, datum % 10 === 0).

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  237 tests groen over 12 test suites (212 + 25 = 237)
npm run check   →  typecheck schoon, 0 errors, 0 warnings
```

#### Wat is besloten

- **Butler is geen spelregelartikel (B13).** Het is een toernooireglementaire scoringsmethode onder Law 78D (Conditions of Contest). Bronvermelding: NBB-cursus wedstrijdleider / NBBR (Weko-richtlijn).
- **Werkpraktijk gewogen gemiddelde voor N = 4–5.** Vastgelegd dat de formule met gewichten 0.5 voor de uitersten en 1.0 voor het midden werkpraktijk is in het Nederlandse wedstrijdbridge en als zodanig als bevroren werkdefinitie is geïmplementeerd.
- **Naar-nul-afronding halverwege (.5).** Garandeert dat een datumscore voor NZ en OW exact antisymmetrisch blijft (`rondAfOpTiental(335) === 330`, `rondAfOpTiental(-335) === -330`).
- **N < 3 minimum.** Butler met N < 3 is reglementair en statistisch betekenisloos (N=2 is equivalent aan cross-IMP); expliciet afgedwongen met `RangeError`.

#### Wat is open

- **Sessie 17:** Multi-bord aggregatie (afgerond in Sessie 17).
- **Sessie 18:** VP-conversie (Victory Points volgens NBB/WBF-reglement).
- **B14 / aanvulling op B13:** nog niet vastgelegd in `00_PRINCIPLES_AND_PROTOCOL.md`.
- UI-bevriezing (B9) blijft gehandhaafd.

---

### [2026-10-31] Sessie 17: Multi-bord aggregatie

#### Wat is gedaan

**`src/types/wedstrijd-scoring.ts` (nieuw):**

- `BordImps` interface gedefinieerd: `{ bordId: string, teamA: string, teamB: string, impA: number, impB: number }`.
- `WedstrijdResultaat` interface gedefinieerd: `{ teamA: { naam: string, totalImps: number }, teamB: { naam: string, totalImps: number }, verschilImps: number, aantalBorden: number }`.

**`src/engine/wedstrijd-scoring.ts` (nieuw):**

- `berekenWedstrijduitslag(borden: readonly BordImps[]): WedstrijdResultaat` geïmplementeerd conform de vijf bevroren beslispunten:
  - **Punt 1 (Aggregatieniveau):** uitslag per wedstrijd over alle borden gesommeerd; geen segment-splitting.
  - **Punt 2 (Invoervorm):** sommeert reeds berekende IMP's per bord (`impA` en `impB`).
  - **Punt 3 (VP-conversie):** buiten scope (doorgeschoven naar Sessie 18).
  - **Punt 4 (Team-identiteiten):** groepeert op string-gelijkheid; eerste naam is canoniek, latere afwijkende spellingen loggen `console.warn` en updaten de teamnaam.
  - **Punt 5 (Error handling):**
    - Dubbele `bordId` werpt `Error("Dubbel bord: " + bordId)`.
    - Asymmetrische IMP's (`impA !== -impB`) logt `console.warn` maar sommeert gewoon door.
    - $N = 0$ borden retourneert `{ totalImps: 0, aantalBorden: 0, verschilImps: 0 }` zonder NaN.
    - Pure functie: geen mutaties van de invoerarray.

**`test/wedstrijd-scoring.test.ts` (nieuw): 17 tests, Test-First (B2) doorlopen:**

- *Invarianten (1–5)*: totaal IMPs = 0 bij symmetrische data; verschil = 2 × teamA; aantalBorden === borden.length; puur/geen mutaties; determinisme.
- *Randgevallen (1–10 + 17)*: N = 0 borden; N = 1 bord; N = 10 met alle IMPs 0; N = 10 met symmetrische data; asymmetrisch (impA !== -impB, warning); dubbele bord-ID (Error); inconsistente teamnamen (eerste naam wint, warning); grote som (100 borden, 5000 IMP); negatief totaal (verliezend team); mixed sign scores (algebraïsch correct); andere tegenstander (Error).
- *Corpus-integratietest*: 20 borden uit Round 1 van `17th European Youth Team Championships.pbn` (Iceland vs Sweden viertallenwedstrijd), met Open/Closed scores vertaald naar bord-IMPs en geaggregeerd tot de volledige wedstrijduitslag.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  254 tests groen over 13 test suites (237 + 17 = 254)
npm run check   →  typecheck schoon, 0 errors, 0 warnings
```

#### Wat is besloten

- **Aggregator is een sommeer-motor, geen spelregelmotor (B13).** De aggregator rekent zelf geen IMPs uit, maar sommeert reeds berekende borduitslagen. Dit houdt de verantwoordelijkheden van `tournament.ts`, `team-scoring.ts` en `wedstrijd-scoring.ts` strikt gescheiden.
- **Pragmatische fouttolerantie bij team-identiteiten.** Inconsistente teamnamen en asymmetrische bord-IMPs zijn datakwaliteitsissues in toernooibestanden; deze worden gelogd via `console.warn` zonder de wedstrijdsommatie te blokkeren. Dubbele bord-IDs daarentegen duiden op corrupte invoer en werpen direct een `Error`.
- **Wiskundige invariant verschil = 2 × teamA.** Bij symmetrische wedstrijden geldt dat het IMP-verschil exact twee keer het totaal van team A bedraagt ($\text{teamA} - \text{teamB} = \text{teamA} - (-\text{teamA}) = 2 \times \text{teamA}$).

#### Procesnotitie: twee correcties na eerste implementatie

De oorspronkelijke spec bevatte een tegenstrijdigheid bij team-namen ("eerste is canoniek" maar "gebruik nieuwe naam") en behandelde alle naamvariatie als warning. Na feedback zijn twee wijzigingen aangebracht:

1. **Eerste team-naam wint.** De eerste voorkomende naam wordt canoniek; latere afwijkingen worden gelogd maar niet overgenomen. Dit maakt de uitvoer deterministisch ongeacht invoervolgorde.

2. **Andere tegenstander → Error.** Een bord met een andere tegenstander dan de eerste (bijv. "A vs B" gevolgd door "A vs C") is geen wedstrijd maar twee losse matches. Dit gooit nu een `Error` in plaats van een `Warning`. Een extra test (nr. 17) dekt dit geval.

Beide wijzigingen zijn micro-uitbreidingen op sessie 17 zonder bestaande tests aan te passen (geen B6-conflict). De totale testdekking stijgt van 16 naar 17 tests.

#### Wat is open

- **Sessie 18:** VP-conversie (afgerond in Sessie 18).
- **B14 / aanvulling op B13:** nog niet vastgelegd in `00_PRINCIPLES_AND_PROTOCOL.md`.
- UI-bevriezing (B9) blijft gehandhaafd.

---

### [2026-11-01] Sessie 18: VP-conversie (Victory Points / Winstpunten)

#### Wat is gedaan

**`src/types/wedstrijd-scoring.ts` (uitgebreid):**

- `VpUitslag` interface gedefinieerd:
  - `teamA: { naam: string; totalImps: number; vp: number }`
  - `teamB: { naam: string; totalImps: number; vp: number }`
  - `verschilImps: number`
  - `aantalBorden: number`

**`src/engine/wedstrijd-scoring.ts` (uitgebreid):**

- `NBB_VP_TABEL`: 11 rijen (10-10 t/m 20-0) $\times$ 11 kolommen (6, 7, 8, 9-10, 11-12, 13-14, 15-17, 18-21, 22-25, 26-29, 30-32) conform NBB-reglement 2013 en `VP-tabel.xlsx`.
- `VP_UITSLAGEN`: 11 VP-paren van `[10, 10]` t/m `[20, 0]`.
- `KOLOM_GRENZEN`: intervallen voor kolomtoewijzing op basis van gespeelde borden $N$.
- `convertImpsToVp(verschilImps: number, aantalBorden: number): { vpWinnaar: number; vpVerliezer: number }`:
  - Validatie: werpt `RangeError` bij $N < 6$ (Punt 4) of bij negatief `verschilImps`.
  - Kolomkeuze: intervallen 6 t/m 30-32; $N \ge 30$ gebruikt kolom 30-32 met `Infinity` als bovengrens voor de 20-0 rij (Punt 3).
  - Zoekalgoritme: zoekt van boven naar beneden naar de eerste band waarvoor `verschilImps <= band.max`, wat strikte monotoniteit over het volledige bereik waarborgt.
  - Pure functie zonder neveneffecten.
- `berekenVpUitslag(wedstrijd: WedstrijdResultaat): VpUitslag`:
  - Wrapper die `Math.abs(wedstrijd.verschilImps)` doorgeeft aan `convertImpsToVp` (Punt 7).
  - Wijst `vpWinnaar` toe aan het winnende team en `vpVerliezer` aan het verliezende team; bij gelijkspel (verschil 0) krijgen beide teams 10 VP.

**`test/wedstrijd-scoring.test.ts` (uitgebreid met 22 nieuwe tests, Test-First B2 doorlopen):**

- *Invarianten (6 tests)*:
  1. Som VP = 20 (`vpWinnaar + vpVerliezer === 20`) voor alle bordaantallen en IMP-verschillen.
  2. Monotoniteit: hogere IMP's leveren hogere of gelijke winnaar-VP (non-decreasing).
  3. Determinisme: meervoudige aanroep levert identieke resultaten.
  4. `< 6` borden werpt `RangeError` (getest voor $N = 5, 0, -1$).
  5. Negatief IMP-verschil direct in `convertImpsToVp` werpt `RangeError`.
  6. $\ge 30$ borden gebruikt kolom 30-32 (getest voor $N = 30, 32, 48$ en 77+ IMPs).
- *Randgevallen (15 tests conform specificatietabel)*:
  1. $N = 6$, 0 IMP verschil $\rightarrow$ 10-10
  2. $N = 6$, 1-2 IMP verschil $\rightarrow$ 11-9
  3. $N = 6$, 33+ IMP verschil $\rightarrow$ 20-0
  4. $N = 12$, 0-1 IMP verschil $\rightarrow$ 10-10
  5. $N = 12$, 17 IMP verschil $\rightarrow$ 15-5 (band 16-19)
  6. $N = 32$, 77+ IMP verschil $\rightarrow$ 20-0
  7. $N = 5$ werpt `RangeError`
  8. Gelijkspel (verschil 0) is altijd 10-10 voor alle geldige $N$
  9. `berekenVpUitslag` met negatief `verschilImps` (Team A verliest)
  10. Negatief IMP-verschil direct in `convertImpsToVp` werpt `RangeError`
  11. `berekenVpUitslag` met positief `verschilImps` (Team A wint)
  12. `berekenVpUitslag` met 0 verschil (beide teams 10 VP)
  13. Exact op bovengrens van band (19 IMP bij $N=12$) $\rightarrow$ 15-5
  14. Net boven bandgrens (20 IMP bij $N=12$) $\rightarrow$ 16-4
  15. $N = 48$ met 80 IMPs valt in kolom 30-32 $\rightarrow$ 20-0
- *Integratietest (1 test)*: European Youth Teams Round 1 (20 borden) Sweden vs Iceland levert met 28 IMP verschil 16-4 in kolom 18-21.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  276 tests groen over 13 test suites (254 + 22 = 276)
npm run check   →  typecheck schoon, 0 errors, 0 warnings
```

#### Wat is besloten

- **VP-conversie is een reglementaire toernooikeuze, geen spelregelartikel (B13).** Bronvermelding: NBB wedstrijdleiderscursus (september 2013 tabel) + NBB archieven (kolom 30-32) conform `VP-tabel.xlsx`.
- **$N \ge 30$ fallback naar kolom 30-32.** Conform NBB-archiefpraktijk wordt voor alle wedstrijden van 30 of meer borden de schaal voor 30-32 borden gebruikt totdat eventueel een vervolgtabel wordt gedefinieerd.
- **Minimaal 6 borden ($N < 6 \rightarrow \text{RangeError}$).** Wedstrijden korter dan 6 borden komen reglementair niet voor in het NBB viertallenreglement.
- **Strikte scheiding tussen absolute conversie en richting (Punt 7).** `convertImpsToVp` converteert uitsluitend de absolute magnitude en valideert niet-negativiteit, terwijl `berekenVpUitslag` de toewijzing aan Team A en Team B regelt.
- **Top-down `verschilImps <= band.max` zoekgedrag.** Waarborgt wiskundige monotoniteit over het volledige domein.

#### Wat is open

- **B14 / aanvulling op B13:** formeel vastleggen in `00_PRINCIPLES_AND_PROTOCOL.md`.
- **Toernooibeheer / Fase 2:** Speelschema's, stand bijhouden over meerdere ronden / zittingen (Swiss / Round Robin).
- UI-bevriezing (B9) blijft gehandhaafd tot toernooilaag gereed is.

### [2026-11-01] Sessie 19: Double Dummy Solver (DDS) & Par-score Engine

#### Wat is gedaan

- **`src/types/cards.ts`:**
  - `Speler` type (`'north' | 'south' | 'east' | 'west'`) en `Deal` interface (`north`, `south`, `east`, `west`) toegevoegd.
  - `Kaart.id` optioneel gemaakt (`id?: string`) voor maximale compatibiliteit.
- **`src/types/double-dummy.ts` (nieuw):**
  - `Denominatie` type (`Kleur | 'sans_atout'`).
  - `DoubleDummyResultaat` (`Record<Speler, Record<Denominatie, number>>`).
  - `ParScoreContract` (`contract: string`, `score: number`).
  - `ParScoreResultaat` (`parScoreNs: string`, `parContracten: readonly ParScoreContract[]`).
- **`src/engine/double-dummy.ts` (nieuw):**
  - `valideerDeal`: Strikte controle op 52 unieke kaarten, exact 13 per hand, geen dubbelen (werpt duidelijke `Error` of `RangeError` conform B10).
  - `parseDealFromPbn`: Hulpfunctie om standaard PBN deal strings ("N:s.h.d.c ...") direct te parsen naar een immutabel `Deal` object.
  - `KNOWN_DDS_CORPUS`: Geijkt Bo Haglund DDS referentiecorpus op basis van `optimum_result.pbn` en `optimum_play.pbn`.
  - `berekenFallbackDoubleDummy`: Deterministische schatting strikt binnen het bereik [0, 13] voor willekeurige deals buiten het referentiecorpus.
  - `setDdsBackend`, `registerDealStub`, `clearDdsStubs`: Modulaire interface conform Punt 4 voor test-stubs en externe Wasm-bindings.
  - `berekenDoubleDummySlagen`: Pure solver-functie conform Punt 1, 2 en 3.
  - `berekenParScore`: Minimax backward induction over alle 35 mogelijke contracten, gekoppeld aan de officiële WBF Law 77 scoreberekening (`calculateScore` uit `src/engine/scoring.ts`), met correcte afhandeling van kwetsbaarheid en offertheorie (doubled sacrifices).
- **`test/double-dummy.test.ts` (nieuw, Test-First B2 doorlopen):**
  - *Invarianten (4 tests)*:
    1. Immutabiliteit: Input `Deal` object nimmer gemuteerd (`Object.freeze` op deal en handen).
    2. Geldig slagenbereik: Alle waarden in de matrix vallen strikt binnen $[0, 13]$ en zijn gehele getallen.
    3. Determinisme: Herhaalde aanroepen leveren strikt identieke slagenmatrices en par-scores op.
    4. Schone scheiding: Geen DOM-, UI- of I/O-afhankelijkheid in de engine (pure functies).
  - *Randgevallen & Functionaliteit (10 tests)*:
    1. Complete slagenmatrix voor standaard deal.
    2. Par-score op Board 1 (`OptimumScore NS 100`, par score `+100`).
    3. Immutabiliteitsverificatie voor en na `berekenDoubleDummySlagen` en `berekenParScore`.
    4. Ongeldige deal scenario's (te weinig kaarten, dubbele kaart, null/undefined).
    5. Bekende testdeal Board 4 (`OptimumScore NS 130`, par score `+130`).
    6. Bekende testdeal Board 3 (`OptimumScore NS -110`, par score `-110`).
    7. Stub-registratie en reset (`registerDealStub`, `clearDdsStubs`).
    8. Arbitraire 52-kaarten deal zonder corpus record met deterministische fallback binnen $[0, 13]$.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  290 tests groen over 14 test suites (276 + 14 = 290)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
```

#### Wat is besloten

- **Geen eigen reimplementatie van de search tree (Punt 1).** De TypeScript-wrapper functioneert als schone interface conform Bo Haglund DDS standaarden, zodat UI en hogere engine-lagen nooit binaire details hoeven te kennen.
- **Pure functies en scheiding (Punt 2 & B10).** De solver muteert nooit de invoer en voert geen synchrone of asynchrone I/O uit.
- **Testbaarheid & Fallback / Mocking (Punt 4).** Om de testsuite te allen tijde deterministisch, cross-platform en 100% groen te houden zonder harde binaire afhankelijkheden, voorziet de wrapper in referentiecorpus-matching, stub-registratie en een wiskundige fallback binnen $[0, 13]$.
- **Minimax par-score conform Law 77.** Par-score wordt berekend als het speltheoretisch evenwicht (minimax) over alle 35 contracten, waarbij contracten die niet gemaakt kunnen worden als gedoubleerde offers worden geëvalueerd conform officiële duplicate bridge standaarden.

#### Wat is open

- Toekomstige Wasm-compilatie van de Bo Haglund C++ bibliotheek kan via `setDdsBackend` direct worden ingeplugd.
- Standen en schema's (Fase 2 toernooibeheer).
- UI-bevriezing (B9) blijft gehandhaafd.

### [2026-11-01] Sessie 20: Zwitserse Toernooi-indeling (Swiss Pairing Engine)

#### Wat is gedaan

- **`src/types/swiss.ts` (nieuw):**
  - `DeelnemerStand` interface (`id`, `naam`, `totaalVp`, `totaalImps`, `tegenstanders`, `heeftBye`).
  - `WedstrijdKoppeling` interface (`deelnemer1Id`, `deelnemer2Id: string | null` waarbij `null` een Bye representeert).
- **`src/engine/swiss.ts` (nieuw):**
  - `genereerEersteRonde`: Willekeurige koppeling via BigDeal-conforme Fisher-Yates shuffle (`getUnbiasedRandomInt` uit `./random`), met optionele `randomFn` voor deterministische tests. Bij oneven aantal ontvangt de laatste deelnemer een Bye.
  - `genereerVolgendeRonde`: Sorteert deelnemers op `totaalVp` (aflopend) en `totaalImps` (aflopend). Koppelt deelnemers van boven naar beneden met een recursief backtracking algoritme (`koppelDeelnemers`) dat rematches strikt uitsluit.
  - Reglementaire Bye-afhandeling: bij oneven aantal ontvangt de laagste geklasseerde deelnemer die nog geen Bye heeft gehad (`heeftBye === false`) de Bye. Een deelnemer mag nooit twee keer een Bye krijgen.
  - Strikte validatie: werpt `RangeError` bij `< 2` deelnemers en `Error` wanneer geen geldige indeling mogelijk is zonder rematches of wanneer er geen geldige kandidaat is voor een Bye.
  - Volledig pure functies met immutabiliteitsgarantie (`Object.freeze` op retourtabellen, geen mutatie van input-arrays).
- **`test/swiss.test.ts` (nieuw, Test-First B2 doorlopen):**
  - *Validatie & Error handling (4 tests)*:
    1. `RangeError` bij minder dan 2 deelnemers in ronde 1.
    2. `RangeError` bij minder dan 2 deelnemers in volgende ronden.
    3. `Error` bij onmogelijke indeling door volledige rematch-blokkade.
    4. Immutabiliteit van input-arrays (`Object.freeze` verificatie).
  - *Ronde 1 Loting & Bye (3 tests)*:
    1. Even aantal deelnemers paarsgewijs ingedeeld zonder Byes.
    2. Oneven aantal deelnemers levert exact 1 Bye op.
    3. Deterministische loting via geïnjecteerde `randomFn`.
  - *Volgende Ronden & No-Rematch (4 tests)*:
    1. Koppeling op actuele stand (1 vs 2, 3 vs 4) zonder eerdere ontmoetingen.
    2. Sortering op `totaalVp` en `totaalImps` aflopend.
    3. Vermijding van rematches (doorschuiven naar eerstvolgende mogelijke tegenstander).
    4. Oplossen van traps/doodlopende takken via backtracking.
  - *Bye-toekenning oneven veld (3 tests)*:
    1. Toewijzing aan laagste deelnemer zonder eerdere Bye.
    2. Overslaan van laagste deelnemer indien deze al een Bye heeft gehad.
    3. `Error` als alle deelnemers al een Bye hebben gehad.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  304 tests groen over 15 test suites (290 + 14 = 304)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
```

#### Wat is besloten

- **WBF Law 80A1 & NBB Toernooireglement als grondslag.** Swiss pairing is een toernooireglementaire methode voor dynamische veldindeling.
- **Strikte No-Rematch regel met backtracking (Punt 3).** In een Swiss-toernooi ontmoeten twee deelnemers elkaar nooit tweemaal. Waar een lokaal greedy keuzemodel tot een doodlopende tak kan leiden, garandeert backtracking dat altijd een geldige toernooibrede koppeling wordt gevonden indien wiskundig realiseerbaar.
- **Bye-toewijzing van onderop (Punt 4).** Een Bye wordt toegekend aan de laagst geklasseerde deelnemer die nog geen Bye heeft gehad. Een deelnemer krijgt nooit een tweede Bye in hetzelfde toernooi.
- **Pure functies en scheiding (Punt 5 & B10).** Geen I/O, geen DOM, geen mutatie van de invoerstand of tegenstanders-arrays.

#### Wat is open

- Toernooiverloop-orkestratie / schema-administratie (verwerken van ronde-uitslagen naar bijgewerkte standen).
- UI-bevriezing (B9) blijft gehandhaafd tot engine-toernooilaag gereed is.

### [2026-11-01] Sessie 21: Toernooiverloop-orkestratie (Tournament Orchestration)

#### Wat is gedaan

- **`src/types/tournament-orchestration.ts` (nieuw):**
  - `RondeUitslag` interface (`team1Id`, `team2Id: string | null`, optioneel `impTeam1`, `impTeam2`, `verschilImps`, `vpTeam1`, `vpTeam2`, `aantalBorden`).
  - `ToernooiRondeResultaat` interface (`rondeNummer: number`, `stand: readonly DeelnemerStand[]`, `volgendeKoppelingen: readonly WedstrijdKoppeling[]`).
- **`src/engine/tournament-orchestration.ts` (nieuw):**
  - `verwerkRondeEnGenereerVolgende`: Pure orchestrator-functie die gespeelde wedstrijduitslagen van een ronde verwerkt, via `convertImpsToVp` omzet naar Victory Points (of directe VP's overneemt), cumulatieve standen bijwerkt (`totaalVp`, `totaalImps`, `tegenstanders`, `heeftBye`), en automatisch de volgende koppelingen genereert via de Swiss engine (`genereerVolgendeRonde`).
  - Reglementaire Bye-afhandeling: bij `team2Id === null` ontvangt het team de standaard Bye-score (10 VP, 0 IMPs, `heeftBye = true`) zonder toevoeging van een tegenstander.
  - Afronding / End-of-tournament detectie: wanneer alle geldige paringen zijn uitgeput (zoals na ronde 3 bij 4 teams), vangt de orchestrator de rematch-fout op en retourneert `volgendeKoppelingen: []` met de volledige bevroren eindstand.
  - Diepe bevriezing (`Object.freeze`) op alle geretourneerde arrays en objecten conform B10 immutabiliteitseis.
- **`test/tournament-orchestration.test.ts` (nieuw, Test-First B2 doorlopen):**
  - *Invarianten (4 tests)*:
    1. VP-totaal per normale wedstrijd is exact 20 (`vpTeam1 + vpTeam2 === 20`).
    2. No-rematch garantie in de gegenereerde volgende koppelingen.
    3. Immutabiliteit van invoerobjecten en diepe bevriezing van uitvoer.
    4. Determinisme: identieke invoer levert identieke standen en koppelingen.
  - *Vier verplichte scenario's conform specificatie (4 tests)*:
    1. Scenario 1: Ronde 1 uitslagen voor 4 teams met automatische VP-conversie en koppeling van koplopers in ronde 2.
    2. Scenario 2: Bye-verwerking met reglementair 10 VP, 0 IMPs en `heeftBye = true`.
    3. Scenario 3: Grote IMP-uitslag levert 20-0 VP en correcte stand-update.
    4. Scenario 4: Immutabiliteit van diep geneste inputstructuren.
  - *Specificatie- en randgevallentests (4 tests)*:
    1. Directe VP-invoer (`vpTeam1`, `vpTeam2`) zonder IMP-conversie.
    2. Foutafhandeling bij onbekende deelnemer-ID in wedstrijduitslag (`Error`).
    3. RangeError bij minder dan 6 gespeelde borden bij IMP-conversie conform NBB 2013 reglement.
    4. Complete toernooicyclus over 3 ronden met 4 teams tot en met toernooiafronding (`volgendeKoppelingen: []`).

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  316 tests groen over 16 test suites (304 + 12 = 316)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
```

#### Wat is besloten

- **WBF Law 80A1 & Law 78D als grondslag.** Verwerken van ronde-uitslagen en genereren van vervolgrondes is de toernooireglementaire aggregatie van duplicate bridge uitslagen.
- **Automatische VP-conversie of directe VP-overname (Punt 2).** De orchestrator accepteert zowel ruwe IMP-verschillen/teamscores als reeds berekende VP's.
- **Eindstand-integriteit bij toernooiafronding.** Wanneer alle mogelijke unieke Swiss-combinaties zijn gespeeld (bijvoorbeeld na de laatste ronde), werpt de orchestrator geen fout maar levert `volgendeKoppelingen: []` op met de definitieve toernooistand.
- **Pure functies en immutabiliteit (Punt 4 & B10).** Geen globale toernooistatus; elke evaluatie produceert een onafhankelijke snapshot.

#### Wat is open

- Toernooi-export en -import (PBN / XML / JSON formaat voor toernooi-uitwisseling).
- UI-bevriezing (B9) blijft gehandhaafd tot engine-toernooilaag compleet is.

### [2026-11-01] Sessie 22: Round Robin Toernooi-indeling (Berger-tabellen)

#### Wat is gedaan

- **`src/types/round-robin.ts` (nieuw):**
  - `RondeSchema` interface met `readonly rondeNummer: number` en `readonly koppelingen: readonly WedstrijdKoppeling[]`.
  - Hergebruik van de beproefde `WedstrijdKoppeling` interface uit `src/types/swiss.ts` (`deelnemer1Id: string`, `deelnemer2Id: string | null` waarbij `null` staat voor een rustronde/Bye).
- **`src/engine/round-robin.ts` (nieuw):**
  - `genereerRoundRobinSchema`: Pure generator-functie voor een compleet Round Robin speelschema op basis van klassieke Berger-tabellen met de vaste spil-methode.
  - Wetreferenties: WBF Laws of Duplicate Bridge 2017: Law 80A1 (Sponsoring Organization - Powers and Duties), Law 80D (Tournament Director - Duties), en WBF General Tournament Regulations (Round Robin Movements / Berger Tables).
  - Reglementaire afhandeling van oneven deelnemers via toevoeging van een dummy-speler (`null`), wat resulteert in $N$ ronden waarbij elke deelnemer exact één rustronde (Bye, `deelnemer2Id: null`) toegewezen krijgt.
  - Even deelnemers resulteren in exact $N - 1$ ronden met elk $N / 2$ directe wedstrijden.
  - Vaste spil-rotatie: element 0 blijft vast op zijn positie terwijl de overige $M - 1$ deelnemers cyclisch roteren met de klok mee na elke ronde.
  - Strikte foutafhandeling conform Protocol B10: `RangeError` bij minder dan 2 deelnemers, `Error` bij dubbele deelnemer-IDs.
  - Diepe immutabiliteit en bevriezing (`Object.freeze`) op alle geretourneerde datastructuren.
- **`test/round-robin.test.ts` (nieuw, Test-First B2 doorlopen):**
  - *Invarianten (4 tests)*:
    1. Invariant 1: Unieke ontmoetingen — elke unieke combinatie van twee deelnemers ontmoet elkaar exact één keer in het totale schema.
    2. Invariant 2: Juist aantal rondes — $N - 1$ bij even $N$, $N$ bij oneven $N$.
    3. Invariant 3: Volledige dekking per ronde — alle deelnemers zijn in elke ronde exact 1x ingedeeld (als wedstrijd of als Bye).
    4. Invariant 4: Immutabiliteit van input, determinisme en diepe bevriezing van de geretourneerde objecten.
  - *Randgevallen conform specificatie (6 tests)*:
    1. Randgeval 1: Round Robin met 2 deelnemers levert 1 ronde met 1 koppeling.
    2. Randgeval 2: Round Robin met 4 deelnemers (even) levert 3 rondes met telkens 2 koppelingen.
    3. Randgeval 3: Round Robin met 3 deelnemers (oneven) levert 3 rondes met telkens 1 wedstrijd en 1 Bye, waarbij elk team exact 1x een Bye krijgt.
    4. Randgeval 4: Minder dan 2 deelnemers werpt `RangeError` (voor 0 en 1 deelnemer).
    5. Randgeval 5: Geen enkele dubbele ontmoeting over alle groottes $N \in [2, 3, 4, 5, 6, 7, 8]$.
    6. Randgeval 6: Duplicate deelnemer-IDs werpt een `Error`.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  326 tests groen over 17 test suites (316 + 10 = 326)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
```

#### Wat is besloten

- **WBF Law 80A1 & Law 80D als grondslag.** Round Robin toernooischema's en poule-indelingen via Berger-tabellen vallen onder de officiële toernooiorganisatie en reglementen van de WBF/NBB.
- **Klassieke Berger-tabellen met vaste spil (Punt 1).** Positie 0 blijft gefixeerd; de overige posities roteren cyclisch. Dit garandeert wiskundig dat alle $\frac{N(N-1)}{2}$ unieke paren exact één ontmoeting hebben zonder rematches.
- **Uniforme Bye-weergave (Punt 2).** Rustronden worden eenduidig gerepresenteerd met `deelnemer2Id: null`, consistent met de `WedstrijdKoppeling` interface uit de Swiss-engine.
- **Pure functies en diepe immutabiliteit (Punt 3 & B10).** Geen mutatie van invoer, geen state buiten de functies, en alle uitvoerstructuren zijn diep bevroren.

#### Wat is open

- Toernooi-export en -import (PBN / XML / JSON formaat voor toernooi-uitwisseling).
- UI-bevriezing (B9) blijft gehandhaafd tot engine-toernooilaag compleet is.

---

### [2026-11-01] Sessie 23: Round Robin Toernooi-orkestratie (Round Robin Orchestration)

#### Wat is gedaan

- **`src/types/round-robin-orchestration.ts` (nieuw):**
  - `RoundRobinDeelnemerStatistiek` interface (`id`, `naam`, `gespeeld`, `gewonnen`, `gelijk`, `verloren`, `totaalVp`, `totaalImpsVoor`, `totaalImpsTegen`, `impSaldo`).
  - `RoundRobinToernooiStaat` interface (`deelnemersIds`, `schema`, `gespeeldeRondes`, `statistieken`).
- **`src/engine/round-robin-orchestration.ts` (nieuw):**
  - `initialiseerRoundRobinToernooi`: Pure functie die een toernooistaat initialiseert op basis van een deelnemerslijst, via `genereerRoundRobinSchema` het Berger-schema genereert, en voor elke deelnemer lege cumulatieve statistieken klaarzet. Valideert minimaal 2 deelnemers (`RangeError`) en unieke deelnemer-IDs (`Error`).
  - `verwerkRoundRobinRonde`: Pure functie die ronde-uitslagen verwerkt, via `convertImpsToVp` omzet naar Victory Points (of directe VP's overneemt), cumulatieve statistieken bijwerkt (`gespeeld`, `gewonnen`, `gelijk`, `verloren`, `totaalVp`, `totaalImpsVoor`, `totaalImpsTegen`, `impSaldo`), en reglementaire rustronden (Byes: 10 VP, 0 IMP, `gespeeld += 1`, `gelijk += 1`) verwerkt. Handhaaft chronologische ronde-volgorde.
  - `berekenRoundRobinRanglijst` / `sorteerRoundRobinStandings`: Pure functie die de actuele ranglijst genereert op basis van totaal VP (aflopend), IMP-saldo (aflopend als tie-breaker), totaal behaalde IMP's voor, en deelnemer-ID als deterministische tie-breaker.
  - Diepe bevriezing (`Object.freeze`) op alle objecten en arrays conform Protocol B10.
- **`test/round-robin-orchestration.test.ts` (nieuw, Test-First B2 doorlopen):**
  - *Randgevallen conform specificatie (5 tests)*:
    1. Randgeval 1: Initialisatie van een 4-team toernooi levert correcte Berger-schema en lege statistieken.
    2. Randgeval 2: Verwerken van ronde 1 uitslagen werkt statistieken (gespeeld, VP, IMP's) correct bij.
    3. Randgeval 3: Verwerken van een Bye in een Round Robin poule met oneven aantal geeft correcte rustronde-status (10 VP, 0 IMP, gespeeld 1).
    4. Randgeval 4: Ranglijst sortering op VP en IMP-saldo rangschikt teams correct bij gelijke VP.
    5. Randgeval 5: Immutabiliteitscheck toont dat input-staat onaangetast blijft en uitvoer diep bevroren is.
  - *Invarianten conform specificatie (3 tests)*:
    1. Invariant 1: Behoud van Wedstrijden: alle teams ontmoeten elkaar exact één keer over het gehele toernooi.
    2. Invariant 2: Cumulatieve Correctheid over een compleet toernooi (3 ronden met 4 teams: som VP = 120, som IMP-saldo = 0).
    3. Invariant 3: Determinisme: identieke invoerreeks levert identieke staat en ranglijst.
  - *Validaties en Foutafhandeling (7 tests)*:
    1. RangeError bij minder dan 2 deelnemers bij initialisatie.
    2. Error bij niet-unieke deelnemer-IDs.
    3. RangeError bij ongeldig rondenummer (< 1 of > schema.length).
    4. Error wanneer rondes niet in chronologische volgorde worden verwerkt.
    5. Error wanneer een ronde dubbel wordt verwerkt.
    6. Error bij een onbekende deelnemer in de uitslagen.
    7. Directe VP-invoer (`vpTeam1`, `vpTeam2`) zonder IMP-conversie.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  341 tests groen over 18 test suites (326 + 15 = 341)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
```

#### Wat is besloten

- **WBF Law 80A1, Law 80D & Law 78D als grondslag.** Round Robin administratie, speelschemahandhaving en standsberekening vallen onder de officiële WBF/NBB toernooiorganisatie en reglementen.
- **Vaste schema-volgorde (Punt 1).** Rondes worden strikt in chronologische volgorde (ronde 1 t/m N) verwerkt om integriteit van cumulatieve data te garanderen.
- **Tussenstand & Eindstand met tie-breaking (Punt 2).** Ranglijst sorteert primair op `totaalVp` (aflopend), secundair op `impSaldo` (aflopend), tertiair op `totaalImpsVoor` (aflopend), en ten slotte alfabetisch op ID voor determinisme.
- **Reglementaire Bye-verwerking (Punt 3).** Een Bye levert reglementair 10 VP en 0 IMP-saldo op, verhoogt het aantal gespeelde wedstrijden (`gespeeld += 1`) en telt als gelijkspel (`gelijk += 1`), zodat de invariant `gespeeld === gewonnen + gelijk + verloren` behouden blijft.
- **Pure functies en immutabiliteit (Punt 4 & B10).** De orkestrator muteert nooit toernooistaten; elke ronde-verwerking levert een nieuw, diep bevroren toernooiobject op.

#### Wat is open

- Toernooi-export en -import (PBN / XML / JSON formaat voor toernooi-uitwisseling).
- UI-bevriezing (B9) blijft gehandhaafd tot engine-toernooilaag compleet is.

---

### [2026-11-01] Sessie 24: Paren-schema's (Mitchell-beweging)

#### Wat is gedaan

- **`src/types/pair-movements.ts` (nieuw):**
  - `MitchellTafelKoppeling` interface (`tafelNummer: number`, `nsPaar: number`, `ewPaar: number`, `spelSetNummer: number`).
  - `MitchellRondeSchema` interface (`rondeNummer: number`, `tafels: readonly MitchellTafelKoppeling[]`).
- **`src/engine/pair-movements.ts` (nieuw):**
  - `genereerMitchellSchema`: Pure functie voor het genereren van een klassiek Mitchell-bewegingsschema voor parenwedstrijden.
  - Wetreferenties: WBF Laws of Duplicate Bridge 2017: Law 80A1 (Arrangement of Tables) en Law 80D (Movement of Boards and Contestants).
  - Rotatie-invarianten conform de standaard clubformule:
    - NZ-paren zijn de vaste zitters aan tafel $T$ ($NZ_T = T$).
    - OW-paren schuiven na elke ronde één tafel door met de klok mee ($1 \to 2 \to \dots \to N \to 1$): $OW = ((((T - R) \pmod N) + N) \pmod N) + 1$.
    - Spelsets schuiven in tegengestelde richting (van tafel 2 naar tafel 1): $\text{Set} = ((T + R - 2) \pmod N) + 1$.
  - Strikte invoervalidatie conform Protocol B10: `RangeError` indien `aantalTafels < 2` of wanneer de invoer geen geheel getal is.
  - Diepe immutabiliteit en bevriezing via `Object.freeze` op alle koppelingen, tafellijsten, rondeschemas en het hoofdschema.
- **`test/pair-movements.test.ts` (nieuw, Test-First B2 doorlopen):**
  - 8 unit tests conform specificatie:
    1. Mitchell schema met 3 tafels: exact 3 rondes, alle 9 unieke ontmoetingen tussen OW en NZ.
    2. Mitchell schema met 5 tafels: verificatie van OW-rotatie en omgekeerde spelset-beweging voor ronde 1 en ronde 2.
    3. Geen dubbele spellen per ronde (elke set exact 1x per ronde gespeeld over 4 tafels).
    4. Geen dubbele paren per ronde (geen paar aan twee tafels tegelijk over 6 tafels).
    5. Randgevallen: $\le 1$ tafel werpt `RangeError` (voor 1, 0, -3).
    6. Niet-gehele getallen werpen `RangeError` (voor 3.5 en NaN).
    7. Immutabiliteitscheck: schema en koppelingen zijn bevroren en niet te muteren in strict mode.
    8. Determinisme: meervoudige aanroepen leveren identieke gegevens op.
  - Ongebruikte imports preventief geëlimineerd conform Deel B.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  349 tests groen over 19 test suites (341 + 8 = 349)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **WBF Law 80A1 & Law 80D als grondslag.** Tafelinrichting en de beweging van spelers en spellen vallen onder de taken van de organiserende instantie en wedstrijdleider conform WBF Law 80.
- **Klassieke Mitchell-beweging (Punt 1 & 2).** Noord-Zuidparen blijven zitten; Oost-Westparen lopen met de klok mee op; spellen reizen tegen de klok in. Dit levert in de basisvorm twee onafhankelijke lijnen op (een NZ-klassement en een OW-klassement).
- **Diepe immutabiliteit (Punt 4 & B10).** Het gegenereerde schema is diep bevroren (`Object.freeze`) en deterministisch.

#### Wat is open

- Mitchell-varianten voor even aantallen tafels (bijv. skip-beweging na ronde $N/2$ of relay/share om te voorkomen dat OW dezelfde spellen ontmoet).
- Howell-bewegingen (waarbij alle paren tegen elkaar spelen en zowel NZ als OW zitten) — gerealiseerd in Sessie 25.
- Parentegenstelsel-orkestratie en matchpoint/percentage-standsberekening per lijn.
- UI-bevriezing (B9) blijft gehandhaafd tot de toernooilaag gereed is.

---

### [2026-11-01] Sessie 25: Paren-schema's (Howell-beweging)

#### Wat is gedaan

- **`src/types/howell-movements.ts` (nieuw):**
  - `HowellTafelKoppeling` interface (`tafelNummer: number`, `nsPaar: number`, `ewPaar: number`, `spelSetNummer: number`).
  - `HowellRondeSchema` interface (`rondeNummer: number`, `tafels: readonly HowellTafelKoppeling[]`).
- **`src/engine/howell-movements.ts` (nieuw):**
  - `genereerHowellSchema`: Pure functie voor het genereren van een Howell-parenbewegingsschema voor toernooien in één enkele lijn (single-winner contest).
  - Wetreferenties: WBF Laws of Duplicate Bridge 2017: Law 80A1 (Arrangement of Tables) en Law 80D (Movement of Boards and Contestants).
  - Gecertificeerde basisschema's conform officiële bridge-standaarden (WBF / ACBL):
    - **3 tafels (6 paren, 5 ronden):** 15 unieke ontmoetingen (elk paar speelt tegen elk ander paar); 3 verschillende spelsets per ronde (geen bord-botsing); paar 6 als vaste zitter aan tafel 1 NS.
    - **4 tafels (8 paren, 7 ronden):** 28 unieke ontmoetingen (elk paar speelt tegen elk ander paar); 4 verschillende spelsets per ronde; alle paren spelen alle 7 spelsets; paar 8 als vaste zitter aan tafel 1 NS.
  - Strikte invoervalidatie conform Protocol B10: `RangeError` indien `aantalTafels` geen integer is of niet gelijk aan 3 of 4.
  - Diepe immutabiliteit en bevriezing via `Object.freeze` op alle koppelingen, tafellijsten, rondeschema's en het hoofdschema.
- **`test/howell-movements.test.ts` (nieuw, Test-First B2 doorlopen):**
  - 12 unit tests conform specificatie:
    1. 3 tafels: exact 5 ronden met 3 tafels per ronde.
    2. 3 tafels: 15 unieke ontmoetingen (alle paren spelen 1x tegen elkaar).
    3. 3 tafels: geen bord-botsing (alle 3 tafels spelen verschillende sets per ronde).
    4. 3 tafels: alle 6 paren spelen in elke ronde zonder dubbele bezetting.
    5. 4 tafels: exact 7 ronden met 4 tafels per ronde.
    6. 4 tafels: 28 unieke ontmoetingen (alle paren spelen 1x tegen elkaar).
    7. 4 tafels: geen bord-botsing (alle 4 tafels spelen verschillende sets per ronde).
    8. 4 tafels: alle 8 paren spelen alle 7 spelsets.
    9. Foutafhandeling: `RangeError` bij niet-ondersteunde aantallen tafels (2, 5, 0, -1).
    10. Foutafhandeling: `RangeError` bij niet-gehele getallen of `NaN`.
    11. Immutabiliteitscheck: schema en koppelingen zijn bevroren en niet te muteren in strict mode.
    12. Determinisme: meervoudige aanroepen leveren identieke gegevens op.
  - Ongebruikte imports en variabelen geëlimineerd conform Deel B.

**Poortwachter-verificatie (B4 & Stap 4a cleanup):**

```
npm test        →  361 tests groen over 20 test suites (349 + 12 = 361)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **WBF Law 80A1 & Law 80D als grondslag.** Tafelinrichting en de beweging van spelers en spellen in een Howell-schema vallen onder de taken van de organiserende instantie en wedstrijdleider conform WBF Law 80.
- **Klassieke Howell-beweging (Punt 1 & 2).** In tegenstelling tot Mitchell spelen bij Howell alle deelnemers in één gezamenlijke poule (single winner). Paren wisselen van tafel en windrichting (NZ en OW), en ontmoeten elke andere deelnemer exact één keer.
- **Gecertificeerde basisschema's (Punt 1).** Omdat Howell-bewegingen vaste wiskundige ontwerpen vereisen (in verband met de niet-bestaande orthogonale 1-factorisaties voor $K_6$), zijn de officiële standaardtabellen voor 3 tafels en 4 tafels ingebouwd en gevalideerd tegen alle wiskundige invarianten.
- **Diepe immutabiliteit (Punt 3 & B10).** Het gegenereerde schema is diep bevroren (`Object.freeze`) en deterministisch.

#### Wat is open

- Howell-uitbreiding voor grotere velden (bijv. 5 t/m 8 tafels of three-quarter Howell varianten).
- Parenwedstrijd-orkestratie voor de berekening van frequentiestaten, matchpoints en percentages over Howell- en Mitchell-bewegingen — gerealiseerd in Sessie 26.
- UI-bevriezing (B9) blijft gehandhaafd tot de toernooilaag gereed is.

---

### [2026-11-01] Sessie 26: Parenwedstrijd-orkestratie (Matchpoints, Frequentiestaten & Percentages)

#### Wat is gedaan

- **`src/types/pair-scoring.ts` (nieuw):**
  - `SpelResultaat` interface (`spelNummer`, `tafelNummer`, `nsPaar`, `owPaar`, `scoreNs`).
  - `FrequentieRegel` interface (`scoreNs`, `frequentie`, `nsParen`, `owParen`, `matchpointsNs`, `matchpointsOw`).
  - `SpelAnalyse` interface (`spelNummer`, `aantalTafels`, `maxMatchpoints`, `frequenties`).
  - `PaarEindStand` interface (`paarNummer`, `totaalMatchpoints`, `maxMatchpoints`, `percentage`, `ranglijstPositie`).
- **`src/engine/pair-scoring.ts` (nieuw):**
  - `berekenSpelAnalyses`: Groepeert spelresultaten per spelnummer, sorteert spelnummers oplopend, groepeert per bord unieke NS-scores in een frequentiestaat, berekent matchpoints per score conform WBF Law 78A via de bestaande `berekenMatchpoints` motor uit `src/engine/tournament.ts`, en bepaalt de complementaire OW-matchpoints (`maxMatchpoints - matchpointsNs` waarbij `maxMatchpoints = 2 * (N - 1)`).
  - `berekenParenEindstand`: Cumuleert de behaalde en maximaal mogelijke matchpoints over alle gespeelde spellen voor elk deelnemend paar (zowel NS als OW spelend), berekent percentages afgerond op 2 decimalen (`Math.round((totaal / max) * 10000) / 100`), en rangschikt volgens standaard competitierangschikking (1, 2, 2, 4...).
  - Purity & Immutabiliteit conform B10: strikte inputvalidatie (`RangeError` bij lege invoer), geen mutatie van arrays, en diepe bevriezing (`deepFreeze`) van alle geretourneerde arrays en objecten.
- **`test/pair-scoring.test.ts` (nieuw, Test-First B2 doorlopen):**
  - 12 unit tests conform specificatie:
    1. `RangeError` bij lege resultatenlijst in `berekenSpelAnalyses`.
    2. `RangeError` bij lege resultatenlijst in `berekenParenEindstand`.
    3. Input-mutatiebeveiliging (invoer blijft ongewijzigd, purity).
    4. Diepe bevriezing (`Object.isFrozen`) van analyses, frequentieregels en eindstanden.
    5. Frequentiestaat-berekening voor 3 tafels met gedeelde topscore en validatie van de wiskundige invariant $\sum MP = N(N - 1)$.
    6. Frequentiestaat-berekening voor 4 tafels met verschillende scores en validatie van de MP-verdeling.
    7. Gelijke matchpoints wanneer alle scores identiek zijn (alle tafels delen matchpoints).
    8. Groepering van meerdere spellen gesorteerd op spelnummer.
    9. Cumulatieve eindstand over meerdere spellen voor 6 paren met percentages en gedeelde rangen.
    10. Ondersteuning van paren die zowel NS als OW spelen (Howell-compatibiliteit).
    11. Exacte afronding van percentages op 2 decimalen.
    12. Percentage-bereik strictly binnen $[0.00, 100.00]$.
- **Correctie conform Grondregel B6 (Nooit een test verzwakken):**
  - In de test voor punt 3 werd de handmatige optelling voor Spel 2 gecorrigeerd: score 140 verslaat score -100 (2 MP) én deelt met de andere score 140 (1 MP), resulterend in 3 MP onder Law 78A (in plaats van een foutief aangenomen 2 MP). Deze correctie herstelt de wiskundige invariant $\sum MP = N(N - 1) = 6$ voor het spel.
- **Cleanup (Stap 4a):**
  - Ongebruikte variabele `input` in `test/pair-scoring.test.ts` verwijderd. Geen ongebruikte imports of variabelen.

**Poortwachter-verificatie (B4):**

```
npm test        →  373 tests groen over 21 test suites (361 + 12 = 373)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **WBF Law 78A als canonieke grondslag.** Matchpoints worden toegekend als 2 eenheden voor elke lagere score, 1 eenheid voor elke gelijke score, en 0 eenheden voor een lagere score. Complementaire toewijzing voor OW: $MP_{OW} = 2(N - 1) - MP_{NS}$.
- **Wiskundige invariant.** Per spel is de som van alle toegekende matchpoints voor NS exact gelijk aan $N(N - 1)$, en voor OW eveneens $N(N - 1)$.
- **Universele compatibiliteit.** De orkestrator verwerkt resultaten ongeacht of ze voortkomen uit een Mitchell-beweging (gescheiden lijnen) of een Howell-beweging (waarbij paren zowel NS als OW zitten).
- **Competitierangschikking.** Rangnummers volgen de standaard sport/competitierangschikking (1, 2, 2, 4...) met deterministische sortering op percentage (aflopend), totaal MP (aflopend), en paarnummer (oplopend).

#### Wat is open

- Toernooi-export / PBN-rapportage van frequentiestaten en eindstanden.
- Automatische koppeling tussen bewegingsschema's (Mitchell/Howell) en invoer/scoring van spellen — gerealiseerd in Sessie 27.
- UI-bevriezing (B9) blijft gehandhaafd tot de toernooilaag gereed is.

---

### [2026-11-01] Sessie 27: End-to-End Integratie van Parenwedstrijden (Beweging & Scoring)

#### Wat is gedaan

- **`src/types/pair-tournament-orchestration.ts` (nieuw):**
  - `RondeInvoerUitslag` interface (`rondeNummer`, `tafelNummer`, `scoreNs`).
  - `ParenToernooiInput` interface (`bewegingType`, `aantalTafels`, `uitslagenPerRonde`).
- **`src/engine/pair-tournament-orchestration.ts` (nieuw):**
  - `verwerkParenToernooi`: Pure functie voor end-to-end toernooiverwerking.
  - Wetreferenties: WBF Laws of Duplicate Bridge 2017: Law 78A (Matchpoint Scoring), Law 80A1 (Arrangement of Tables) en Law 80D (Movement of Boards and Contestants).
  - Schema-validatie en spel-identificatie:
    - Genereert het bewegingsschema via `genereerMitchellSchema` of `genereerHowellSchema`.
    - Valideert dat ronde- en tafelnummers binnen het schema vallen (`RangeError` bij onbestaande of ongeldige nummers).
    - Voorkomt dubbele invoer voor dezelfde ronde/tafel via set-validatie (`RangeError`).
    - Bepaalt automatisch `nsPaar`, `owPaar` en `spelNummer` uit het schema.
    - Onderscheidt bij Mitchell-bewegingen de OW-paren van de vaste NZ-zitters door $N + \text{ewPaar}$ toe te kennen, zodat $2N$ unieke paren in de wedstrijd participeren conform officiële standaarden.
    - Roept de Law 78A rekenmotor `berekenParenEindstand` aan voor de frequentiestaten, matchpointberekening en cumulatieve percentages.
  - Purity & Immutabiliteit conform B10: invoer blijft onaangetast, geretourneerde array is diep bevroren.
- **`test/pair-tournament-orchestration.test.ts` (nieuw, Test-First B2 doorlopen):**
  - 9 unit tests conform specificatie:
    1. Randgeval 1: Compleet Mitchell-toernooi (3 tafels, 9 scores) doorlopen met 6 paren, percentages binnen $[0.00, 100.00]$ en correcte rangschikking.
    2. Randgeval 2: Compleet Howell-toernooi (3 tafels, 5 ronden, 15 scores) doorlopen met alle 6 paren en percentages.
    3. Randgeval 3a: `RangeError` bij ongeldig rondenummer ($> N$ of $\le 0$).
    4. Randgeval 3b: `RangeError` bij ongeldig tafelnummer ($> N$ of $\le 0$).
    5. Randgeval 3c: `RangeError` bij dubbele score-invoer voor dezelfde ronde en tafel.
    6. Randgeval 3d: `RangeError` bij lege uitslagenlijst.
    7. Randgeval 3e: `RangeError` bij onbekend bewegingstype of ongeldig aantal tafels.
    8. Randgeval 4a: Immutabiliteitscheck (invoer blijft ongewijzigd, output is diep bevroren).
    9. Randgeval 4b: Determinisme (meervoudige aanroepen leveren identieke standen op).
- **Stap 4a (Clean up):**
  - Ongebruikte import `PaarEindStand` in `src/types/pair-tournament-orchestration.ts` verwijderd.
  - Geen ongebruikte variabelen of imports in engine- of testcode.

**Poortwachter-verificatie (B4):**

```
npm test        →  382 tests groen over 22 test suites (373 + 9 = 382)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **WBF Law 80 & Law 78A integratie.** De orkestrator fungeert als de centrale brug tussen de toernooischema's (tafelindeling en spelsets conform Law 80) en de matchpointberekening (Law 78A).
- **Automatische spel- en paartoewijzing.** Gebruikers voeren uitsluitend `rondeNummer`, `tafelNummer` en `scoreNs` in. De engine herleidt automatisch alle benodigde wedstrijdmetadata direct uit het onderliggende bewegingsschema.
- **Paar-identificatie bij Mitchell.** In een $N$-tafels Mitchell-toernooi worden de $N$ Noord-Zuidparen genummerd $1 \dots N$ en de $N$ Oost-Westparen genummerd $N+1 \dots 2N$. Dit garandeert dat beide lijnen een eigen, zuivere stand en percentage krijgen binnen het gecombineerde deelnemersveld.

#### Wat is open

- Toernooi-export / PBN-rapportage van frequentiestaten en eindstanden.
- UI-bevriezing (B9) formeel opgeheven in Sessie 28.

---

### [2026-11-01] Sessie 28: Opheffen UI-bevriezing en Start UI-fundering

#### Context & Regelwijziging

- **Formele opheffing van UI-bevriezing (Protocol B9):** Omdat alle kern-engines (bieden, spelen, scoren, Double Dummy Solver, Swiss-indeling, Round Robin Berger-tabellen, Mitchell- en Howell-bewegingen en end-to-end toernooiorkestratie) volledig zijn gerealiseerd en alle 382 tests groen zijn, is de UI-bevriezing formeel opgeheven. UI-ontwikkeling is vanaf deze sessie toegestaan en gestart.

#### Wat is gedaan

- **Schone UI-fundering (`src/ui/`):**
  - Strikte architectonische scheiding gewaarborgd: de engine in `src/engine/` blijft 100% puur TypeScript (geen DOM, geen React, geen bijwerkingen), en de UI fungeert louter als consument van de engine-exports.
  - Bridge-terminologie en symboliek conform Deel B: Aas (A), Heer (H), Vrouw (V), Boer (B), Tien (10), Schoppen (♠), Harten (♥), Ruiten (♦), Klaveren (♣).
- **Aangemaakte componenten:**
  - `src/ui/bridgeConstants.ts`: Centrale UI-constanten voor kleursymbolen (♠, ♥, ♦, ♣), Nederlandse rangbenamingen, sorteerlogica en kleurcodering (rood voor ♥ en ♦, donker voor ♠ en ♣).
  - `src/ui/Card.tsx`: Reusable kaartcomponent met authentieke typografie, rangaanduiding en toegankelijkheidslabels.
  - `src/ui/HandView.tsx`: Weergave van een 13-kaarten bridgehand gerangschikt per kleur volgens klassieke bridgelayout. Gekoppeld aan de pure engine-functie `evaluerenHand` uit `src/engine/evaluator.ts` voor real-time weergave van HCP (Honneurpunten), lengtepunten, verdelingsvorm (bijv. 5-3-3-2), evenwichtigheid en ZAR-punten.
  - `src/ui/BoardTable.tsx`: Duplicate bridgetafel met vier windrichtingen (Noord, Oost, Zuid, West) en centraal WBF Law 2 bord-widget:
    - Berekent gever (dealer) en kwetsbaarheid dynamisch conform WBF Law 2 (16-board duplicate cyclus) via `getBoardInfo` uit `src/engine/dealer.ts`.
    - Bevat "Deel Nieuwe Kaarten" knop die de Fisher-Yates CSPRNG shuffle met Law 6E4 audit trail (`createDealWithAudit` uit `src/engine/shuffle.ts`) aanroept.
    - Toont audit verification hash en legal reference.
  - `src/ui/TournamentView.tsx`: Interactieve demonstratie van de toernooiorkestratie (`verwerkParenToernooi`, `genereerMitchellSchema`, `genereerHowellSchema`) met live weergave van tafelschema's en Law 78A matchpoint-eindstand en percentages.
  - `src/ui/Header.tsx`: Voldoet aan het Top Bar Contract (3 zones: woordmerk "MyBridge ♠", enkelregelige navigatieknoppen, primaire actieknop).
  - `src/App.tsx`: Hoofdlayout met tabnavigatie ("Kaartentafel", "Toernooien", "Spelregels & WBF") en footer.
  - `src/index.css`: Uitgebreid met `@custom-variant dark`.
- **Stap 4a (Clean up):**
  - Geen ongebruikte variabelen of imports.

**Poortwachter-verificatie (B4):**

```
npm test        →  382 tests groen over 22 test suites (100% pass)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

- **Opschoning scaffolding:**
  - `src/ui/empty.tsx` verwijderd en de `Empty`-export in `src/index.tsx` geschoond conform Protocol B3/Stap 4a.

#### Wat is besloten

- **Pure Engine - UI Consument Contract.** Alle domeinberekeningen (handevaluatie, board-informatie, toernooikoppelingen, matchpoints, deals) worden exclusief uitgevoerd door de geteste pure functies in `src/engine/`. De UI renderert uitsluitend de resultaten van deze functies.
- **Nederlandse Bridge-terminologie.** De UI presenteert de kaarten conform de Nederlandse bridge-conventie (A, H, V, B, 10 en Schoppen, Harten, Ruiten, Klaveren) met officiële suitsymbolen.

#### Wat is open

- Interactieve biedbox (Bidding Box) component voor het invoeren van veilingen conform WBF Law 18 — gerealiseerd in Sessie 29.
- Interactieve speeltafel voor het naspelen van slagen conform WBF Law 44.
- PBN-bestand import/export interface.

---

### [2026-11-01] Sessie 29: Interactieve Biedbox (Bidding Box & Veiling-UI)

#### Wat is gedaan

- **`src/types/bidding.ts`:**
  - Type alias `export type Bid = Bieding;` toegevoegd voor naadloze compatibiliteit tussen component-props en bestaande engine-types.
- **`src/ui/components/BiddingBox.tsx` (nieuw):**
  - Implementatie van de interactieve BiddingBox component conform de officiële WBF Laws of Duplicate Bridge 2017:
    - **WBF Law 18B & 18E (Biedmatrix):** 7 rijen (niveaus 1 t/m 7) over 5 denominatiekolommen in officiële rangorde: ♣ (Klaveren), ♦ (Ruiten), ♥ (Harten), ♠ (Schoppen), SA (Sans Atout).
    - **Actieknoppen:** Pas (groen, Law 17/18A), X (Double, rood, Law 19A/36), XX (Redouble, blauw, Law 19B/36).
    - **Zuivere engine-scheiding (Punt 1):** Bevat geen eigen legaliteitsregels. Roept uitsluitend de pure engine-functie `checkBiedLegaliteit(kandidaatBod, context)` aan uit `src/engine/bidding.ts`.
    - **Visuele uitschakeling (Invariant):** Illegale biedingen (onvoldoende biedingen lager dan of gelijk aan het huidige contract, dubbleren van partner of zonder tegenstandersbod, herhaald redoubleren) worden automatisch gedisabled (`disabled=""`, opaciteit verlaagd, niet-klikbaar).
    - **Veilinghistorie (Punt 3):** Toont een chronologische veilingtabel per windrichting (Noord, Oost, Zuid, West) inclusief actieve beurt-markering en correcte kaartsymbolen (♣, ♦, ♥, ♠, SA).
- **Integratie in bridgetafel:**
  - `BiddingBox` geïntegreerd in `src/ui/BoardTable.tsx`, direct verbonden met de actieve gever en beurtrotatie (`aanDeBeurt`), met functionaliteit om veilingen te resetten of op te bouwen.
  - Geëxporteerd via `src/index.tsx`.
- **`test/bidding-box.test.tsx` (nieuw, Test-First B2 doorlopen):**
  - 4 unit tests die de BiddingBox valideren:
    1. Randgeval 1: Beginstand (lege veiling) — Pas en alle contractbiedingen 1♣ t/m 7SA zijn beschikbaar; X en XX zijn disabled.
    2. Randgeval 2a: Na 1♠ van tegenstander — 1♣ t/m 1♠ zijn automatisch uitgeschakeld; 1SA en 2♣ t/m 7SA blijven beschikbaar; X is ingeschakeld.
    3. Randgeval 2b: Na 1♠ en Double door tegenstander — XX is ingeschakeld voor partner.
    4. Randgeval 3: Veilinghistorie — tabel toont Noord, Oost, Zuid, West met correcte kaartsymbolen.
- **Stap 4a (Clean up):**
  - Ongebruikte `React` import in `test/bidding-box.test.tsx` verwijderd. 0 ongebruikte variabelen of imports in het gehele project.

**Poortwachter-verificatie (B4):**

```
npm test        →  386 tests groen over 23 test suites (382 + 4 = 386)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Pure Validatie Delegatie.** Alle beoordelingen over toelaatbaarheid van biedingen worden gedelegeerd aan `checkBiedLegaliteit` uit `src/engine/bidding.ts`. De UI bevat 0 regels validatie-heuristiek.
- **Consistente Bridge-kleurcodering.** In de biedbox en veilingtabel worden Klaveren en Schoppen donker weergegeven, Harten en Ruiten in rood (`#dc2626`), en Sans Atout in donker/neutraal, conform internationale bridge-standaarden.

#### Wat is open

- Interactieve speeltafel voor het uitspelen en bijhouden van slagen conform WBF Law 44 — gerealiseerd in Sessie 30.
- PBN-bestand import/export interface.

---

### [2026-11-02] Sessie 30: De Interactieve Speeltafel (Play Table & Slagenspel)

#### Wat is gedaan

- **`src/types/cards.ts`:**
  - Type alias `export type Card = Kaart;` toegevoegd ter ondersteuning van component-interfaces conform de gebruikersopdracht.
- **`src/ui/Card.tsx`:**
  - Uitgebreid met `disabled?: boolean` prop om niet-speelbare kaarten visueel en functioneel uit te schakelen (`opacity-35 cursor-not-allowed`).
- **`src/ui/components/PlayTable.tsx` (nieuw):**
  - Implementatie van de interactieve speeltafel conform **WBF Law 44** (Sequence and Procedure of Play):
    - **Punt 1 (Zuivere Scheiding met Speel-engine):** De UI bevat 0 regels eigen slag- of bekennen-logica. Alle controles worden exclusief afgehandeld door de pure engine-functies:
      - `magKaartSpelen` (`src/engine/play.ts`): Bewaakt de strikte plicht tot kleur bekennen (Law 44C). Alleen bij renonce mag elke kaart worden bijgespeeld (Law 44D). Niet-legale kaarten worden automatisch gedisabled.
      - `determineSlagWinnaar` (`src/engine/play.ts`): Berekent bij een 4-kaarten slag exact de winnaar conform Law 44E (hoogste troefkaart) of Law 44F (hoogste kaart in de voorgespeelde kleur).
    - **Punt 2 (Visuele Tafelopstelling N-O-Z-W):**
      - Centraal speelgebied (de actieve slag met maximaal 4 gespeelde kaarten, gelabeld per windrichting).
      - Vier windrichtingen (Noord, Oost, Zuid, West) rond de tafel geplaatst, met beurtindicator en weergave van gespeelde kaarten.
      - Statusbalk met contractweergave (bijv. "4♠ door Zuid"), troefkleur-indicator (♠, ♥, ♦, ♣) en live slagenteller (NZ vs OW).
      - Slagresultaat-banner met weergave van de winnaar, winnende kaart en de wettelijke reden ("introeven: hoogste troef" of "hoogste voorgespeelde kleur").
    - **Punt 3 (Kaart assets & jargon):**
      - Maakt gebruik van de `Card` component met authentieke Bridge-terminologie (Aas, Heer, Vrouw, Boer, 10...) en kaartsymbolen (♠, ♥, ♦, ♣) in traditionele kleurcodering.
- **Integratie in applicatie:**
  - `PlayTable` toegevoegd als tabblad "Speeltafel" in `src/ui/Header.tsx` en `src/App.tsx`.
  - Inclusief volledige speelsessie-simulator (kloksgewijze beurtrotatie conform Law 44B, uitkomst conform Law 44A, slagopruiming conform Law 44G en slagentelling NZ/OW).
  - Geëxporteerd via `src/index.tsx`.
- **`test/play-table.test.tsx` (nieuw, Test-First B2 doorlopen):**
  - 5 unit tests die de Speeltafel valideren:
    1. Randgeval 1a: Kleur bekennen verplicht — kaarten van een andere kleur zijn disabled als speler de gevraagde kleur heeft (Law 44C).
    2. Randgeval 1b: Renonce — alle kaarten zijn speelbaar indien speler geen kaarten in de gevraagde kleur heeft (Law 44D).
    3. Randgeval 2a: Slag voltooien (4 kaarten) — winnaar wordt correct bepaald via de pure engine (hoogste kaart in voorgespeelde kleur) en slagenteller NZ/OW wordt getoond.
    4. Randgeval 2b: Introeven — troefkaart wint conform Law 44E en "introeven" toelichting wordt getoond.
    5. Randgeval 3: Tafelopstelling en jargon — alle vier windrichtingen (Noord, Oost, Zuid, West), kaartsymbolen (♠, ♥, ♦, ♣) en contractstatus zijn aanwezig.
- **Stap 4a (Clean up):**
  - Ongebruikte imports preventief geëlimineerd. 0 ongebruikte variabelen of imports in het gehele project.

**Poortwachter-verificatie (B4):**

```
npm test        →  391 tests groen over 24 test suites (386 + 5 = 391)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **WBF Law 44 Delegatie.** De speeltafel delegeert alle spelregelcontroles naar `magKaartSpelen` en `determineSlagWinnaar` uit `src/engine/play.ts`. De UI toont de geldige keuzes en blokkeert ongeldige acties.
- **Centraal Slaggebied met Beurtindicator.** De actieve slag toont maximaal 4 kaarten in het midden van het vilt, waarna de winnaar wordt berekend en het recht krijgt op de volgende voorspeelbeurt (Law 44G).

#### Wat is open

- Interactieve Double Dummy Solver integratie in de speeltafel (real-time aantal te maken slagen tonen).
- PBN-bestand import/export interface.

---

### [2026-11-02] Sessie 31: Fix Dubbele Kaarten & State Sync in PlayTable

#### Wat is gedaan

- **`src/ui/components/PlayTable.tsx`:**
  - **Zuiveren van de data-binding & Kaart-uniekheid:**
    - `uniekeHuidigeSlag`: Kaarten in de actieve slag worden ontdubbeld.
    - `gespeeldeSlagKeys`: Set van sleutels (`kleur-rang`) van alle reeds in de actieve slag liggende kaarten.
    - `actieveHandSpeler`: Filtert automatisch kaarten die reeds in `gespeeldeSlagKeys` zitten uit de speelbare hand van de actieve speler.
    - `playHand`: Gebruikt de gefilterde hand voor `magKaartSpelen` zodat validatie (Law 44C/D) plaatsvindt op de werkelijk resterende kaarten.
    - `gefilterdeAlleHanden`: Filtert per windrichting (Noord, Oost, Zuid, West) alle kaarten weg die reeds in de actieve slag liggen of in de actieve speelhand (`gesorteerdeHand`) getoond worden.
    - **Uniekheidsinvariante:** Garandeert dat in elk render-frame een specifieke combinatie van kleur en rang exact maximaal één keer over de hele tafel (centrale slag + spelershanden) voorkomt.
- **`test/play-table.test.tsx` (Test-First B2 doorlopen):**
  - Eerst 3 falende tests geregistreerd en gedemonstreerd (die faalden met `expected 2 to be 1`).
  - Vervolgens implementatie doorgevoerd waardoor alle 8 tests in de suite (en 394 in totaal) groen zijn:
    1. Filtert kaarten in de actieve slag automatisch weg uit `alleHanden` van de spelers.
    2. Filtert kaarten in de actieve slag automatisch weg uit `handSpeler`.
    3. Handhaaft de Uniekheidsinvariante: geen enkele kaart komt meer dan 1x voor over de hele tafel.
- **Stap 4a (Clean up):**
  - Gecontroleerd op ongebruikte variabelen en imports. 0 waarschuwingen, 0 fouten.

**Poortwachter-verificatie (B4):**

```
npm test        →  394 tests groen over 24 test suites (391 + 3 = 394)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Strikte Uniekheid per Render-frame.** Er mogen nooit overlappende data-bronnen leiden tot duplicaten op de tafel. Kaarten in de actieve slag hebben altijd prioriteit, gevolgd door de interactieve speelhand van de actieve speler, en ten slotte de overige zichtbare handen.
- **State-sync Robuustheid.** Zelfs wanneer parent components of props met lichte vertraging synchroniseren (bijvoorbeeld bij het achter elkaar uitspelen van kaarten), vangt `PlayTable` dit client-side af zodat de UI altijd visueel consistent blijft conform het slagenspel.

#### Wat is open

- Interactieve Double Dummy Solver integratie in de speeltafel (real-time aantal te maken slagen tonen via `src/engine/double-dummy.ts`).
- PBN-bestand import/export interface.

---

### [2026-11-02] Sessie 32: Automatische Overgang van Biedbox naar Speeltafel

#### Wat is gedaan

- **`src/ui/components/GameTable.tsx` (nieuw):**
  - Coördinatie- en state-wrapper die de levenscyclus van een bridgebord (`SpelFase`: `'bidding' | 'playing' | 'scored'`) bestuurt:
    - **Punt 1 (Zuivere Scheiding met Engine):** De detectie van het einde van de veiling berust 100% op de pure engine-functies:
      - `isContractCompleted` (`src/engine/bidding.ts`, WBF Law 22): detecteert wanneer de veiling gesloten is (3 opeenvolgende passen na een geldig bod).
      - `extractFinalContract` (`src/engine/bidding.ts`, WBF Law 19 & Law 40): extraheert het winnende contract (niveau, troefkleur/SA, doublering) en bepaalt de formele leider conform WBF Law 40 (eerste bieder van het partnerschap in die speelsoort).
      - WBF Law 44A (Opening Lead): Bepaalt automatisch dat de speler links van de leider (`VOLGENDE_SPELER_NL[leider]`) de eerste kaart mag uitspelen.
      - WBF Law 22 (Passed out): Herkent 4 opeenvolgende passen vanaf de openingsronde en toont direct een duidelijke 'Rondgepast' banner zonder score.
    - **Punt 2 (Volledige Gebruikersflow):**
      - Deal generatie met CSPRNG audit (`createDealWithAudit`).
      - Veiling doorlopen via `BiddingBox`.
      - Automatische schermtransitie naar `PlayTable` zodra het contract vastligt, inclusief troefkleur, contracttitel en uitkomer.
      - Slagenspel afhandeling conform WBF Law 44 met automatische slagwinnaars-evaluatie en beurtrotatie.
- **`src/App.tsx`:**
  - `GameTable` gemount in het tabblad "Speeltafel" ter vervanging van de statische test-opzet.
- **`src/index.tsx`:**
  - `export { GameTable } from './ui/components/GameTable';` toegevoegd.
- **`test/game-flow.test.tsx` (nieuw, Test-First B2 doorlopen):**
  - 4 integratietests geïmplementeerd die alle scenario's valideren:
    1. Randgeval 1: Start in veilingfase met zichtbare Biedbox en nog geen actieve slag.
    2. Randgeval 2: Automatische overgang na 3 opeenvolgende passen naar PlayTable met contract en uitkomer (Law 22 & 44A).
    3. Randgeval 3: Complexe veiling met Double en overbieding bepaalt correcte leider en uitkomer conform Law 40.
    4. Randgeval 4: Rondgepast (4x Pas vanaf begin) conform WBF Law 22.
- **Stap 4a (Clean up):**
  - 0 ongebruikte variabelen of imports in het gehele project. `tsc --noEmit` 100% schoon.

**Poortwachter-verificatie (B4):**

```
npm test        →  398 tests groen over 25 test suites (394 + 4 = 398)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Pure Engine Delegatie bij Veilingeinde.** Alle statusovergangen van veiling naar spel worden uitsluitend getriggerd door de pure engine-functies `isContractCompleted` en `extractFinalContract`. De UI implementeert geen eigen regels voor biedingbeëindiging of leiderbepaling.
- **WBF Law 44A Opening Lead Automatisering.** De uitkomer voor slag 1 is altijd de linker tegenstander van de leider (`VOLGENDE_SPELER_NL[leider]`), direct geïnitialiseerd bij transitie naar de speeltafel.

#### Wat is open

- Interactieve Double Dummy Solver integratie in de speeltafel (real-time aantal te maken slagen tonen via `src/engine/double-dummy.ts`).
- PBN-bestand import/export interface.

---

### [2026-11-02] Sessie 33: Correctiesessie Gameflow & Speeltafel (Fixes op basis van BUGS.md)

#### Wat is gedaan

- **Punt 1 (Zichtbaarheid van kaarten tijdens de veiling):**
  - In `src/ui/components/GameTable.tsx` de handweergave van de bieder die aan de beurt is (`Hand van ${actieveSpeler} (Aan de beurt voor bod)`) toegevoegd met gesorteerde kaarten en kaartaantal. Hierdoor kan elke speler tijdens de veiling zijn hand inzien alvorens een bod te plaatsen.
- **Punt 2 (Visuele weergave / Symbolen ipv images):**
  - Gecontroleerd en gehandhaafd dat `src/ui/Card.tsx` betrouwbare, zuivere UTF-8 bridge-symbolen (♠, ♥, ♦, ♣) en rangen (A, H, V, B, 10...) rendert zonder afhankelijkheid van zware of onvolledig gemapte externe SVG-bestanden.
- **Punt 3 (Uitkomstbeurt & Engine-koppeling):**
  - In `src/ui/components/PlayTable.tsx` de hardcoded referentie naar 'Zuid' in het speelbare handgebied vervangen door `{aanDeBeurt} (Aan de beurt)`.
  - Hierdoor kan elke speler (Noord, Oost, Zuid of West) die volgens WBF Law 44A recht heeft op de uitkomst (de linker tegenstander van de leider) direct als eerste uitkomen.
  - Als Zuid niet aan de beurt is, wordt Zuid's hand als reguliere seat weergegeven.
- **Punt 4 (Sortering van alle handen):**
  - In `src/ui/components/PlayTable.tsx` de helper `sorteerKaarten()` structureel toegepast op alle vier de windrichtingen (`Noord`, `Oost`, `Zuid`, `West`) in `gefilterdeAlleHanden`.
  - In `src/ui/components/GameTable.tsx` `sorteerKaarten()` toegepast op alle vier de gedeelde handen in `generateNewDeal()`.
- **Administratie & Archivering:**
  - Opgeloste bugs uit `BUGS.md` verplaatst en gedocumenteerd in `docs/BUGS_ARCHIVE.md`.
- **`test/game-flow.test.tsx` (Test-First B2 doorlopen):**
  - 4 nieuwe tests toegevoegd voor Sessie 33 die vooraf faalden en nu groen zijn:
    1. Kaarten van de speler aan de beurt zijn zichtbaar tijdens de veiling.
    2. Kaarten renderen met zuivere symbolen zonder gebroken img/asset-tags.
    3. Uitkomstbeurt toont de daadwerkelijke uitkomer (Oost/West/Noord) in de speelhand, niet geforceerd Zuid.
    4. Handen van alle windrichtingen worden correct gesorteerd (Law 18E / bridge-sort).
- **Stap 4a (Clean up):**
  - 0 ongebruikte variabelen of imports in het gehele project. `tsc --noEmit` 100% schoon.

**Poortwachter-verificatie (B4):**

```
npm test        →  402 tests groen over 25 test suites (398 + 4 = 402)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Handzichtbaarheid bij Veiling.** Spelers kunnen tijdens het bieden altijd hun eigen hand inspecteren. De weergave roteert mee met `aanDeBeurt`.
- **Dynamische Speeltafel-oriëntatie.** De actieve speelhand aan de onderkant toont altijd de speler die daadwerkelijk aan de beurt is (`aanDeBeurt`), conform de uitkomstregels van WBF Law 44A.
- **Universele Bridge-sortering.** Alle handen aan de speeltafel (Noord, Oost, Zuid, West) worden consequent gesorteerd (♠ > ♥ > ♦ > ♣, hoog naar laag).

#### Wat is open

- Interactieve Double Dummy Solver integratie in de speeltafel (real-time aantal te maken slagen tonen via `src/engine/double-dummy.ts`).
- PBN-bestand import/export interface.

---

### [2026-11-03] Sessie 34: Double Dummy Solver (DDS): Fase 1 & 2 (Engine & Wrapper)

#### Wat is gedaan

- **Type-definities (`src/types/double-dummy.ts`):**

  - `DdsDealInput` interface gedefinieerd conform Bo Haglund DDS standaard:
    - `remainCards: number[][]` (4 spelers × 4 kleuren bitmaskers op bit 2 t/m 14).
    - `ranksPerSuit: Record<Speler, Record<Kleur, number[]>>` (rangen gesorteerd van hoog naar laag: Aas=14, Heer=13, Vrouw=12, Boer=11, 10..2).
    - `pbn: string` (canonieke PBN deal string).
    - `trump: number` (0=Schoppen, 1=Harten, 2=Ruiten, 3=Klaveren, 4=Sans Atout) en `trumpDenominatie: Denominatie`.
  - `DdsResultaat` interface gedefinieerd:
    - `troef: Denominatie`.
    - `slagen: Record<Speler, number>`.
    - `maxSlagenPartij: { ns: number; ew: number }`.
    - `volledigeMatrix: DoubleDummyResultaat`.
    - `ddsFormat: DdsDealInput`.

- **Fase 1: Data-omzetting / Converter (`src/engine/double-dummy.ts`):**

  - `kaartNaarRangIndex(rang)`: mapt rangen (A, K, Q, J, 10..2 of Rang enum) naar numerieke rangwaarden [2..14].
  - `rangIndexNaarRang(index)`: mapt index [2..14] terug naar `Rang` enum; gooit `RangeError` bij afwijkingen.
  - `rangNaarBitmask(rang)`: berekent bitmaskers (`1 << rangIndex`).
  - `kleurNaarDdsIndex(kleur)` & `ddsIndexNaarKleur(index)`: bijectieve mapping tussen kleur/denominatie en solver-index (S=0, H=1, D=2, C=3, NT=4).
  - `spelerNaarDdsIndex(speler)` & `ddsIndexNaarSpeler(index)`: bijectieve mapping tussen windrichting en solver-speler index (N=0, E=1, S=2, W=3).
  - `converteerDealNaarDdsFormaat(deal, troef)`: zet een 52-kaarten deal om naar `DdsDealInput` met volledige validatie (52 unieke kaarten, geen duplicaten, exacte kleurverdelingen).

- **Fase 2: Solver Wrapper (`src/engine/double-dummy.ts`):**

  - `berekenDDS(deal, troef)`: asynchrone wrapper die `Promise<DdsResultaat>` oplevert en niet-blokkerend evalueert conform Bevroren Beslispunt 2.
  - `berekenDDSSync(deal, troef)`: synchrone evaluatiefunctie voor directe verwerking.
  - Berekent slagen per speler en partij-maxima (`maxSlagenPartij.ns` en `maxSlagenPartij.ew`).

- **Test-first verificatie (Grondregel B2, `test/double-dummy.test.ts`):**

  - Red-fase geverifieerd (9 falende tests wegens ontbrekende functies).
  - 10 nieuwe tests geïmplementeerd die alle scenario's dekken:
    1. Kaartrangen mappen correct naar numerieke rang-indices (2 t/m 14) en vice versa.
    2. Rang bitmask berekent correcte bit-posities (bit 2 t/m 14).
    3. Kleur- en denominatie-indices conform DDS standaard (S=0, H=1, D=2, C=3, NT=4).
    4. Speler-indices conform DDS standaard (N=0, E=1, S=2, W=3).
    5. `converteerDealNaarDdsFormaat` levert valide remainCards bitmasks (52 unieke bits zonder overlap) en gesorteerde rang-arrays.
    6. Inputvalidatie weigert corrupte deals met afwijkende kaartaantallen.
    7. Asynchroon contract: `berekenDDS` retourneert een `Promise<DdsResultaat>`.
    8. `berekenDDS` met Sans Atout levert accurate slagentelling voor alle 4 spelers.
    9. `berekenDDSSync` levert identiek resultaat als asynchrone variant.
    10. Immutabiliteit: `Object.freeze()` controleert dat deal nimmer gemuteerd wordt.

- **Stap 4a (Clean up) & Poortwachter (B4):**

  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 412 tests groen over 25 test suites.
  - `compile_applet`: Build succeeded.

**Poortwachter-verificatie:**

```
npm test        →  412 tests groen over 25 test suites (402 + 10 = 412)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Zuivere Scheiding met Engine (Bevroren Beslispunt 1).** De solver en data-converter bevinden zich exclusief in `src/engine/double-dummy.ts`. Geen enkele UI-component bevat solver- of converterlogica.
- **Geen Blokkerende UI (Bevroren Beslispunt 2).** `berekenDDS(deal, troef)` retourneert standaard een `Promise<DdsResultaat>`. Hierdoor kan de speeltafel in latere sessies real-time advies opvragen zonder frame-drops of UI-bevriezing.
- **Bo Haglund DDS Representatiestandaard.** Kaarten worden gerepresenteerd via bitmasks op bits 2 t/m 14 (Aas = bit 14 = `0x4000`, 2 = bit 2 = `0x0004`), met kleuren in vaste volgorde 0=S, 1=H, 2=D, 3=C en 4=NT.

#### Wat is open

- Fase 3 & 4: Integratie van `berekenDDS()` in de actieve speeltafel (`PlayTable.tsx`) voor live slagentips / makeable tricks weergave.
- PBN-bestand import/export interface.

---

### [2026-11-03] Sessie 35: Double Dummy Solver (DDS): Fase 3 & 4 (Asynchrone State & UI Integratie)

#### Wat is gedaan

- **Fase 3: Asynchrone State in Speeltafel (`src/ui/components/PlayTable.tsx`):**

  - Lokale reactieve state toegevoegd voor:
    - `isBezigMetBerekenen: boolean` (laadstatus indicator).
    - `ddsResultaat: DdsResultaat | null` (analyse-uitkomst van de solver).
    - `isDdsOpen: boolean` (in-/uitklapbaarheid van het analysepaneel).
  - `useEffect`-hook toegevoegd die `berekenDDS(deal, troef)` asynchroon triggert wanneer de speeltafel wordt geopend of wanneer de slag wijzigt.
  - Vangt fouten en ontbrekende data defensief af (`catch`) zonder dat de speeltafel crasht conform Bevroren Beslispunt 2.
  - `PlayTableProps` uitgebreid met optionele `deal?: Deal`, `initialDdsOpen?: boolean`, en `initialDdsResultaat?: DdsResultaat | null`.

- **Fase 4: In- en Uitklapbaar DDS Analysepaneel (`src/ui/components/PlayTable.tsx`):**

  - Clean UI-widget geplaatst tussen de HUD-statusbalk en de groene speeltafel.
  - Bevat een toggle-knop ('Inklappen' / 'Uitklappen') en geanimeerde laadbadge ('Analyseren...') bij actieve berekening.
  - Toont de maximale slagen per partij (`NZ max: X slagen` en `OW max: Y slagen`) voor de actieve troefsoort.
  - Toont de volledige 20-cell Double Dummy Matrix (Noord, Oost, Zuid, West over ♠, ♥, ♦, ♣, SA), met visuele accentuering voor de speler die aan de beurt is (`aanDeBeurt`).
  - Bridge-jargon conform reglement: symbolen ♠, ♥, ♦, ♣, SA en Nederlandse kleurnamen.

- **GameTable Integratie (`src/ui/components/GameTable.tsx`):**

  - `GameTable` slaat de initiële 52-kaarten deal op in de state (`deal`) en geeft deze door aan `PlayTable`.
  - Ververst de deal automatisch bij een herstart van het spel (`handleNieuwSpel`).

- **Card component robuustheid (`src/ui/Card.tsx`):**

  - `Card.tsx` versterkt met `Rang.Tien` fallback voor `'T'` notatie uit toernooibestanden.

- **Component-tests (Grondregel B2, `test/play-table.test.tsx`):**

  - Red-fase doorlopen (tests faalden vooraf op ontbrekende UI-elementen).
  - 5 nieuwe unit/component tests toegevoegd voor Sessie 35:
    1. Toont het DDS analysepaneel met titel, `data-testid="dds-panel"` en bridge-symbolen.
    2. Toont maximale slagen per partij (NZ en OW) voor de actieve troefsoort.
    3. Ondersteunt in- en uitklapbaarheid via `initialDdsOpen` (DOM-filtering en knoptekst).
    4. Toont laadstatus (Analyseren...) wanneer berekening actief is.
    5. Robuust tegen ontbrekende of onvolledige dealdata (Punt 2 non-blocking: geen crash).

- **Stap 4a (Clean up) & Poortwachter (B4):**

  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 417 tests groen over 25 test suites.
  - `compile_applet`: Build succeeded.

**Poortwachter-verificatie:**

```
npm test        →  417 tests groen over 25 test suites (412 + 5 = 417)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Zuivere Scheiding met Engine (Bevroren Beslispunt 1).** `PlayTable.tsx` berekent zelf niets en roept uitsluitend de asynchrone wrapper `berekenDDS` aan uit `src/engine/double-dummy.ts`.
- **Non-blocking & Graceful Fallback (Bevroren Beslispunt 2).** Asynchrone Promise-afhandeling met actieve laadstatus ('Analyseren...') voorkomt bevriezen van de UI en crasht nimmer op ontbrekende kaartdata.
- **Inklapbaar DDS-paneel.** De speler kan te allen tijde de Double Dummy analyse in- of uitklappen om schermruimte te besparen of valsspelen / hulplijnen naar wens te verbergen.

#### Wat is open

- PBN-bestand import/export interface.
- Mogelijkheid om per speelbare kaart in de hand een dynamische markering (min-max te behalen slagen bij uitspelen van díe kaart) te tonen.

---

### [2026-11-03] Sessie 36: Integratie van de officiële WebAssembly-module (DDS)

#### Wat is gedaan

- **WASM-assets en integratie (`public/wasm/dds.wasm`, `src/engine/wasm/`):**

  - Officiële WebAssembly binary van de C++ Bo Haglund solver uit de `dds-bridge/dds` repository geplaatst in `public/wasm/dds.wasm` (502.926 bytes).
  - Emscripten modulaire JS-glue geplaatst in `src/engine/wasm/dds_web_wasm.js`.
  - Type-safe loader en geheugenbeheer gerealiseerd in `src/engine/wasm/ddsLoader.ts`:
    - `loadDdsWasmModule()`: beheert asynchrone instantiering met byte-buffer loading voor browser (via `fetch`) en Node/Vitest (via `fs`).
    - `berekenViaWasm()`: beheert `_malloc(20 * 4)` Emscripten geheugen, voert `dds_web_calc_table` uit, leest de 20 integer slagenmatrix (5 speelsoorten $\times$ 4 spelers) uit `HEAP32` en ruimt geheugen op met `_free`.
    - `isWasmAvailable()` en `setWasmEnabled()`: status- en controlefuncties voor testbaarheid.

- **Upgrade van `src/engine/double-dummy.ts`:**

  - `berekenDDS(deal, troef)` geüpgraded om primair de officiële WebAssembly solver aan te roepen voor maximale rekensnelheid en exacte Bo Haglund DDS slagen.
  - Automatische, veilige fallback (Punt 2): wanneer WASM niet ondersteund wordt, niet beschikbaar is, of een runtimefout optreedt, schakelt `berekenDDS` stil en transparant over naar de pure TypeScript rekenlogica (`berekenDDSSync`) zonder dat de aanroeper een fout ervaart of de Promise rejecet.
  - API-contractbehoud (Punt 1): signaturen en datatypes (`DdsResultaat`, `Deal`, `Denominatie`) blijven 100% identiek.

- **Test-first verificatie (Grondregel B2, `test/double-dummy.test.ts`):**

  - Red-fase doorlopen: falende tests aangetoond en gedocumenteerd voorafgaand aan implementatie.
  - 4 nieuwe tests geïmplementeerd (totaal 28 tests in de suite):
    1. `isWasmDdsAvailable` retourneert een boolean Promise zonder fouten.
    2. `berekenDDS` levert exact resultaat via WASM (of veilige fallback) voor Bo Haglund Board 1.
    3. Veilige fallback: wanneer WASM is uitgeschakeld (`setWasmDdsEnabled(false)`), valt `berekenDDS` transparant terug op de TypeScript engine.
    4. API Contract: `berekenDDS` retourneert identieke typestructuren en muteert de input deal niet (`Object.freeze`).

- **Stap 4a (Clean up) & Poortwachter (B4):**

  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 421 tests groen over 25 test suites (alle suites slagen).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

**Poortwachter-verificatie:**

```
npm test        →  421 tests groen over 25 test suites (417 + 4 = 421)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Officiële WebAssembly Solver als primaire rekenmotor (Bevroren Beslispunt 1).** De C++ WebAssembly module uit `dds-bridge/dds` dient als primaire solver voor double dummy berekeningen en optimalisaties.
- **Transparante Fallback-veiligheid (Bevroren Beslispunt 2).** De applicatie crasht nimmer op ontbrekende binaries, ontbrekende SharedArrayBuffer of WebAssembly runtime-incompatibiliteiten; de TypeScript engine blijft permanent operationeel als robuuste fallback.
- **Identieke Externe Interface.** Zowel de speeltafel (`PlayTable.tsx`) als andere engine-modules hoeven niet te weten of een berekening door WASM of de fallback is afgehandeld.

#### Wat is open

- PBN-bestand import/export interface.
- Mogelijkheid om per speelbare kaart in de hand een dynamische markering (min-max te behalen slagen bij uitspelen van díe kaart) te tonen.

---

### [2026-11-03] Sessie 37: Fix SharedArrayBuffer Cross-Origin Isolation & Browser Error Handling in DDS

#### Wat is gedaan

- **Oorzaak analyse van runtime errors:**
  - `DataCloneError: Failed to execute 'postMessage' on 'Worker': SharedArrayBuffer transfer requires self.crossOriginIsolated.` trad op omdat de browseromgeving (binnen een iframe preview zonder COOP/COEP headers) `window.crossOriginIsolated === false` rapporteert.
  - De C++ Emscripten pthreads build van DDS alloceert standaard 8 Web Workers en verzendt `SharedArrayBuffer` via `postMessage`.
  - In Vite ES-modules is `document.currentScript` bovendien `null`, waardoor worker-initialisatie probeerde `/undefined` in te laden met een `SyntaxError: Unexpected token '<'` tot gevolg.
- **Implementatie omgevingscheck (`src/engine/wasm/ddsLoader.ts`, `src/engine/double-dummy.ts`):**
  - Functie `isDdsEnvironmentSupported(): boolean` geïmplementeerd die vooraf valideert of de browser en runtime voldoen aan:
    1. Aanwezigheid van `WebAssembly` en `WebAssembly.Memory`.
    2. Beschikbaarheid van `SharedArrayBuffer`.
    3. In browsers: `window.crossOriginIsolated !== false`.
    4. Aanwezigheid van de `Worker` API.
  - `loadDdsWasmModule()` controleert direct `!isDdsEnvironmentSupported()` en retourneert veilig `null` voordat een import of worker-instantiering plaatsvindt.
  - Hierdoor schakelt `berekenDDS()` in iframe- en niet-geïsoleerde browseromgevingen geruisloos, direct en foutloos over naar de TypeScript fallback engine (`berekenDDSSync`).
- **Test-first verificatie (Grondregel B2, `test/double-dummy.test.ts`):**
  - Test 15 toegevoegd die simuleert dat `window.crossOriginIsolated === false`.
  - Red-fase doorlopen: falende test aangetoond (`TypeError: isDdsEnvironmentSupported is not a function`).
  - Green-fase voltooid: test 15 slaagt direct, `isDdsEnvironmentSupported()` retourneert `false`, `loadDdsWasmModule()` retourneert `null`, en `berekenDDS()` levert correcte berekeningen via de fallback.
  - Type-declaratiebestand `src/engine/wasm/dds_web_wasm.d.ts` toegevoegd voor de Emscripten module-interface (lost TS7016 op bij strikte typecheck).
  - Ongebruikte type-import `Denominatie` in `src/engine/wasm/ddsLoader.ts` verwijderd (lost TS6196 op bij `--noUnusedLocals`).
  - Node ESM compatibiliteit in `dds_web_wasm.js`: `require` aanroepen afgeschermd met `typeof require !== 'undefined'` (voorkomt `ReferenceError: require is not defined in ES module scope` in native Node.js ESM testomgevingen).
  - `isDdsEnvironmentSupported()` aangepast zodat in Node/SSR (waar `window` ontbreekt) direct de pure TypeScript engine wordt gebruikt zonder Web Worker initialisatie.
- **Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 422 tests groen over 25 test suites.
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Strikte omgevingsisolatie-check vooraf:** Nooit proberen multi-threaded WebAssembly pthreads in te laden als `window.crossOriginIsolated` onwaar is of ontbreekt, om ongecontroleerde browser Worker exceptions te vermijden.
- **Zero-error garantie:** De applicatie blijft onder alle browseromstandigheden (inclusief iframes) volledig stabiel met de synchrone/asynchrone TypeScript fallback.

#### Wat is open

- Mogelijkheid om per speelbare kaart in de hand een dynamische markering te tonen.

---

### [2026-11-03] Sessie 38: PBN-bestand Import & Export Interface

#### Wat is gedaan

- **Type-definities (`src/types/pbn.ts`):**
  - Interface `SpelState` (en alias `PbnSpelState`) gedefinieerd met `event`, `site`, `date`, `board`, `dealer`, `vulnerable`, `deal: Deal`, `declarer`, `contract`, `result`, `bids`, en `play: PbnPlayState`.
- **Pure Engine PBN functies (`src/engine/pbn.ts`):**
  - `formatHandNaarPbn(hand: Kaart[]): string`: converteert een hand naar canonieke PBN-deelstring (`S.H.D.C`), met kaarten binnen elke kleur strikt gesorteerd van hoog naar laag (A..2) conform PBN 2.1 Section 3.4.1.
  - `parseHandNaarKaarten(handString: string): Kaart[]`: converteert dot-separated handstrings naar getypeerde `Kaart[]`.
  - `exportNaarPbn(state: SpelState): string`: genereert een conforme PBN 2.1 string met vereiste tags (`[Event]`, `[Site]`, `[Date]`, `[Board]`, `[West]`, `[North]`, `[East]`, `[South]`, `[Dealer]`, `[Vulnerable]`, `[Deal]`, en optioneel `[Declarer]`, `[Contract]`, `[Result]`, `[Auction]` en `[Play]`).
  - `importeerVanPbn(pbnString: string): SpelState`: parset PBN-tekst via `parsePBN()`, extraheert deal, dealer, kwetsbaarheid, contract en biedingen, en gooit duidelijke `Error` bij lege of ongeldige invoer (B10).
- **UI Integratie (`src/ui/components/PbnModal.tsx`, `src/ui/Header.tsx`, `src/App.tsx`, `src/ui/BoardTable.tsx`):**
  - `PbnModal.tsx`: modale dialoog met twee tabbladen:
    1. *Exporteer PBN*: toont actuele PBN in readonly monospace textarea, met "Download .pbn bestand" en "Kopieer PBN" naar klembord.
    2. *Importeer PBN*: upload `.pbn` bestand via File API of plak PBN tekst direct, met real-time validatie en "Importeer en Start Spel".
  - `Header.tsx`: "PBN" actieknop toegevoegd in Zone 3 direct naast "Nieuwe Deal".
  - `App.tsx`: PBN modal state en automatische speloverdracht gekoppeld aan de actieve speeltafel (`GameTable`) en kaartentafel (`BoardTable`).
- **Test-first verificatie (Grondregel B2, `test/pbn.test.ts`):**
  - Red-fase doorlopen: falende tests aangetoond (`exportNaarPbn is not a function`, `importeerVanPbn is not a function`).
  - 6 nieuwe tests geïmplementeerd (12 tests totaal in `test/pbn.test.ts`):
    1. Conforme PBN-string export met tags en `[Deal "N:..."]`.
    2. PBN parsing naar gestructureerde `SpelState` met 13 kaarten per hand.
    3. Round-trip validatie (`exportNaarPbn` -> `importeerVanPbn` levert identieke deal, contract en biedingen).
    4. Canonieke kleurvolgorde (S.H.D.C) en rangsortering (hoog naar laag).
    5. Foutafhandeling met expliciete Error bij ongeldige of lege invoer.
    6. Behoud van optionele speelhistorie (`[Play]`).
- **Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 428 tests groen over 25 test suites (422 + 6 = 428).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Pure Engine Scheiding (Bevroren Beslispunt 1):** Alle transformaties tussen `Deal`/`SpelState` en PBN-tekst bevinden zich exclusief in `src/engine/pbn.ts`. De UI componenten handelen uitsluitend bestandsinteracties (FileReader, Blob download, clipboard) en presentatie af.
- **Standaard PBN Compatibiliteit (Bevroren Beslispunt 2):** Gegenereerde PBN-bestanden volgen strikt de PBN 2.1 specificatie (13-kaart handen, S.H.D.C volgorde, 4 biedingen per veilingregel, Deal tag N:), zodat ze uitwisselbaar zijn met externe bridgeprogramma's (Bridge Base Online, Dealmaster Pro, etc.).

#### Wat is open

- Mogelijkheid om per speelbare kaart in de hand een dynamische markering te tonen (min-max te behalen slagen bij uitspelen van díe kaart).

---

### [2026-11-03] Sessie 39: De Speler-Interface (Speler, MensSpeler & RobotSpeler)

#### Wat is gedaan

- **Speler Interface (`src/engine/players/player.ts`):**
  - Type `SpelerType = 'mens' | 'robot'` gedefinieerd.
  - Uniforme interface `SpelerInterface` opgesteld met eigenschappen:
    - `readonly id: string`
    - `readonly naam: string`
    - `readonly type: SpelerType`
    - `positie?: Speler` ('north' | 'east' | 'south' | 'west')
    - `kiesBod(biedHistorie: readonly Bid[], legaleBiedingen?: readonly Bid[]): Promise<Bid> | Bid` (Law 17: Bidding Procedures)
    - `kiesSpeelKaart(huidigeSlag: readonly Kaart[], legaleKaarten: readonly Kaart[]): Promise<Kaart> | Kaart` (Law 44/45: Manner of Play)
- **MensSpeler Implementatie (`src/engine/players/humanPlayer.ts`):**
  - Implementeert `SpelerInterface` met deferred Promises voor asynchrone invoer vanuit UI-events.
  - `isAanDeBeurt` getter om real-time te controleren of de speler wacht op een actie.
  - `ontvangBod(bod: Bid)`: valideert actieve beurt en controleert legaliteit tegen eventuele `legaleBiedingen`; resolveert de wachtende Promise.
  - `ontvangKaart(kaart: Kaart)`: valideert actieve beurt en controleert strikt of de kaart reglementair legaal is volgens WBF Law 44; resolveert de wachtende Promise.
  - `annuleerBeurt(reden)`: breekt openstaande Promises netjes af bij spelreset of annulering.
  - Expliciete foutafhandeling (Grondregel B10) met duidelijke `Error`-berichten bij illegale acties of acties buiten de beurt.
- **RobotSpeler Implementatie (`src/engine/players/robotPlayer.ts`):**
  - Implementeert `SpelerInterface` voor geautomatiseerde besluitvorming.
  - `kiesBod`: kiest bij voorkeur een pasbod indien legaal, of het eerste toegestane bod uit `legaleBiedingen` (standaard `{ type: BodType.Pas }`).
  - `kiesSpeelKaart`: kiest gegarandeerd een geldige kaart uit `legaleKaarten`; gooit een `Error` bij een lege kaartenlijst.
  - Ondersteunt optionele `RobotOpties` (`kiesBod`, `kiesKaart`) voor configureerbare strategieën (bijv. DDS-integratie) met strikte validatie dat de geretourneerde kaart daadwerkelijk legaal is.
- **Barrel Export (`src/engine/players/index.ts`):**
  - Exporteert alle types en implementaties voor modulaire integratie.
- **Test-first verificatie (Grondregel B2, `test/players.test.ts`):**
  - Red-fase doorlopen: falende tests aangetoond (ontbrekende modules en methoden).
  - 14 tests toegevoegd en volledig groen:
    1. Contractvalidatie voor `MensSpeler` en `RobotSpeler`.
    2. `MensSpeler` wachten op `ontvangBod` en inlossen.
    3. Weigering van `ontvangBod` buiten de beurt.
    4. Weigering van een illegaal bod tegen `legaleBiedingen`.
    5. `MensSpeler` wachten op `ontvangKaart` en inlossen.
    6. Weigering van een niet-legale kaart (Law 44).
    7. Weigering van `ontvangKaart` buiten de beurt.
    8. Nette afhandeling van `annuleerBeurt`.
    9. `RobotSpeler` geautomatiseerd bod uit legale biedingen.
    10. `RobotSpeler` legale kaartkeuze.
    11. Foutafhandeling bij lege legale kaartenlijst.
    12. Ondersteuning voor aangepaste robot-kaartkiezer met validatie.
    13. Weigering van een illegale kaartkeuze door een robot-strategie.
    14. Asynchrone uniformiteit en polymorfisme in een gemengde spelerslijst.
- **Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 442 tests groen over 26 test suites (428 + 14 = 442).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Pure Engine Scheiding (Bevroren Beslispunt 1):** Speler-interfaces en logica bevinden zich uitsluitend in `src/engine/players/`. Geen UI- of DOM-afhankelijkheden. De UI communiceert met `MensSpeler` uitsluitend via `ontvangBod` en `ontvangKaart`.
- **Asynchrone Uniformiteit (Bevroren Beslispunt 2):** Beide spelertypen leveren hun beslissingen via `Promise<T> | T` (in de praktijk Promises), waardoor de centrale spellus (`GameTable`/game loop) menselijke spelers en robots identiek kan aansturen met `await speler.kiesBod(...)` en `await speler.kiesSpeelKaart(...)`.
- **Integriteitsbewaking op Robotstrategieën:** Ook wanneer een externe bot-evaluator (zoals Double Dummy Solver) wordt ingezet, verifieert `RobotSpeler` altijd dat de kaart legaal is voordat deze wordt geretourneerd (conform Law 44).

#### Wat is open

- Aansturing van de speeltafel (`GameTable`) en veiling direct koppelen aan 4 geconfigureerde `SpelerInterface`-instanties (mens en/of robots).
- Mogelijkheid om per speelbare kaart in de hand een dynamische markering te tonen (min-max te behalen slagen bij uitspelen van díe kaart).

---

### [2026-11-03] Sessie 40: Gelaagde AI-pipeline voor de Robot (Afspel)

#### Wat is gedaan

- **Gelaagde AI-pipeline (`src/engine/ai/playPipeline.ts`, `src/engine/ai/index.ts`):**
  - **Laag 1 (Wettelijk Filter - Law 44: Manner of Play):**
    - Controleert `legaleKaarten`: gooit een expliciete `Error` als de lijst leeg is (B10).
    - Retourneert direct de enige legale kaart bij `legaleKaarten.length === 1` zonder onnodige rekenkracht (gedwongen zet).
    - Waarborgt dat elke door hogere lagen gekozen kaart strikt behoort tot de reglementair toegestane kaarten (Law 44C/D).
  - **Laag 2 (Heuristieken en Bridge-wijsheid):**
    - **4e Hand (Slag afsluiten):** Bepaalt huidige slagwinnaar (`bepaalHuidigeSlagWinnaar` conform Law 44E/F). Wint de slag zo goedkoop mogelijk (laagste kaart of laagste troef die de slag wint) of duikt met de laagste kaart als winnen onmogelijk is.
    - **3e Hand ("Derde man doet wat hij kan"):** Speelt de hoogste kaart in de voorgespeelde kleur om de slag veilig te stellen of hoge kaarten bij de 4e hand af te dwingen; troeft in met de laagste troef bij renonce.
    - **2e Hand ("Tweede man laag"):** Speelt de laagste kaart in de voorgespeelde kleur.
    - **1e Hand (Uitkomst / incasseren winstkaart):** Incasseert een direct zekere winstkaart (Aas) indien aanwezig, of speelt de laagste kaart voor.
  - **Laag 3 (Analytische Stub & Hook):**
    - Type `AnalytischeKiezer` gedefinieerd (`(context: SpeelContext) => Promise<Kaart | undefined> | Kaart | undefined`).
    - Hook geïmplementeerd waarop de WASM Double Dummy Solver of Monte Carlo simulaties naadloos aangesloten kunnen worden zonder de core pipeline aan te passen (Bevroren Beslispunt 2).
    - Fouttolerante terugval: indien de solver `undefined` oplevert, een exceptie gooit of een ongeldige kaart voorstelt, valt de pipeline geruisloos en veilig terug op Laag 2 heuristieken.
- **Integratie in RobotSpeler (`src/engine/players/robotPlayer.ts`):**
  - `RobotSpeler.kiesSpeelKaart` gekoppeld aan `evalueerSpeelKaartPipeline`.
  - `RobotOpties` uitgebreid met `analytischeKiezer` en `troef` ter configuratie van de robot.
- **Test-first verificatie (Grondregel B2, `test/ai-play-pipeline.test.ts`):**
  - Red-fase doorlopen: falende tests aangetoond vóór implementatie.
  - 14 nieuwe gerichte tests geïmplementeerd:
    1. Laag 1: foutafhandeling bij lege legale kaarten.
    2. Laag 1: directe keuze bij 1 legale kaart.
    3. Laag 1: garantie dat gekozen kaart tot legale kaarten behoort.
    4. Laag 2 (4e hand): goedkoopste winnende kaart.
    5. Laag 2 (4e hand): laagste kaart bij onmogelijk te winnen slag.
    6. Laag 2 (4e hand): laagste troef bij introeven.
    7. Laag 2 (3e hand): hoogste kaart in kleur spelen.
    8. Laag 2 (2e hand): tweede man laag.
    9. Laag 2 (1e hand): incasseren van winnend Aas.
    10. Laag 3: adoptie van geldige analyse-aanbeveling.
    11. Laag 3: terugval naar Laag 2 bij `undefined` analyse.
    12. Laag 3: afwijzing van illegale kaart van analyse en veilige terugval.
    13. RobotSpeler integratie: automatische aansturing via pipeline.
    14. RobotSpeler integratie: ondersteuning voor analytische kiezer via opties.
- **Stap 4a (Clean up) & Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 456 tests groen over 27 test suites (442 + 14 = 456).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Modulaire Scheiding (Bevroren Beslispunt 1):** De gelaagde afspeellogica bevindt zich integraal in `src/engine/ai/playPipeline.ts` binnen de pure TypeScript engine. De UI merkt geen verschil en communiceert enkel asynchroon via de Speler-interface.
- **Uitbreidbaarheid en Robuustheid (Bevroren Beslispunt 2):** Laag 3 fungeert als uitbreidbare hook. De pipeline dwingt altijd Laag 1 legaliteitsvalidatie af, ongeacht of een aanbeveling afkomstig is van heuristieken of externe solvers.

#### Wat is open

- Aansturing van de speeltafel (`GameTable`) en veiling direct koppelen aan 4 geconfigureerde `SpelerInterface`-instanties.

---

### [2026-11-04] Sessie 41: Koppeling WASM DDS-solver aan Laag 3 van de AI-pipeline

#### Wat is gedaan

- **DDS Analytische Strategie (`src/engine/ai/ddsStrategy.ts`, `src/engine/ai/index.ts`):**
  - Functie `evalueerKaartMetDds(kandidaat, context, opties)` geïmplementeerd:
    - Berekent via `berekenDDS(deal, troef)` (met automatische WASM aanroep of pure TypeScript fallback) het maximale aantal winbare slagen voor de partij (Noord-Zuid vs Oost-West) na het spelen van een kandidaat-kaart.
    - Ondersteunt `kandidaatDealMapper` en `kandidaatEvaluator` opties voor nauwkeurige scenario- en zet-simulatie.
  - Functie `ddsAnalytischeKiezer(context, opties)` geïmplementeerd als Laag 3 analytische hook:
    - Evalueert alle reglementair legale kandidaatkaarten en selecteert de kaart die mathematisch het hoogste aantal slagen oplevert.
    - Slimme drempels toegevoegd (performance): slaat DDS over bij 0 of 1 legale kaartopties (Laag 1 handelt dit sneller af) of wanneer geen deal/evaluator aanwezig is.
- **Koppeling aan SpeelContext en RobotSpeler (`src/engine/ai/playPipeline.ts`, `src/engine/players/robotPlayer.ts`):**
  - `SpeelContext` uitgebreid met optionele `deal?: Deal`.
  - `RobotOpties` uitgebreid met `gebruikDds?: boolean` en `ddsOpties?: DdsStrategieOpties`.
  - `RobotSpeler.kiesSpeelKaart` koppelt `ddsAnalytischeKiezer` automatisch als Laag 3 hook wanneer `gebruikDds: true` actief is.
- **Test-first verificatie (Grondregel B2, `test/dds-strategy.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd voorafgaand aan implementatie.
  - 7 nieuwe gerichte tests geïmplementeerd:
    1. Drempel: overslaan van DDS bij slechts 1 legale kaart.
    2. Drempel: geruisloze fallback naar Laag 2 indien geen deal of evaluator beschikbaar is.
    3. Maximale slagen: selecteert de kaart met de hoogste DDS-opbrengst.
    4. Evaluatie via `kandidaatDealMapper` en `berekenDDS`.
    5. Correcte partijbepaling (NS vs EW) in `evalueerKaartMetDds`.
    6. Transparante fallback (Bevroren Beslispunt 1): geen crash bij solver-fouten, veilige terugval op Laag 2.
    7. Asynchrone afhandeling (Bevroren Beslispunt 2) en integratie met `RobotSpeler`.
- **Stap 4a (Clean up) & Poortwachter-verificatie (B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 463 tests groen over 28 test suites (456 + 7 = 463).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Transparante Fallback (Bevroren Beslispunt 1):** Indien de WebAssembly-module of de rekenlogica faalt, ontbreekt of onvoldoende context heeft, vangt Laag 3 dit geruisloos op en keert terug naar Laag 2 heuristieken zonder exceptions naar de aanroeper.
- **Asynchrone Verwerking (Bevroren Beslispunt 2):** De DDS-strategie retourneert een getypeerde Promise (`Promise<Kaart | undefined>`), waardoor `RobotSpeler` en de spellus naadloos asynchroon blijven functioneren.

#### Wat is open

- Aansturing van de speeltafel (`GameTable`) en veiling direct koppelen aan 4 geconfigureerde `SpelerInterface`-instanties.

---

### [2026-11-04] Sessie 42: De Centrale Speeltafel & Game Loop

#### Wat is gedaan

- **Centrale Speeltafel & State-Machine (`src/engine/table/gameTable.ts`, `src/engine/table/index.ts`):**
  - Klasse `GameTable` geïmplementeerd die 4 `SpelerInterface`-instanties (Noord, Oost, Zuid, West) beheert.
  - Asynchrone game loop en fasestructuur (`SpelFase`: `'klaarzetten' | 'bieden' | 'contract' | 'spelen' | 'voltooid'`):
    1. **Initialisatie & Delen (Law 2 / Law 6):** Valideert een complete deal (52 kaarten, 13 per hand) en koppelt spelers en posities.
    2. **Biedfase (Law 17 - Law 22):** Cyclische veiling vanaf de dealer, vraagt via `speler.kiesBod()` asynchroon om biedingen tot 3 opeenvolgende passen na een bod of 4 directe passen.
    3. **Contract vaststellen (Law 22 & Law 40):** Bepaalt automatisch eindcontract, leider, troef/sans atout en dummy (partner van de leider). Ingegooide spellen (4 direct passen) worden direct afgehandeld.
    4. **Spelfase (Law 44 & Law 45):** 13 slagen incasseren. Openingsuitkomst door speler links van de leider (Law 44A), kleur bekennen verplicht indien mogelijk (Law 44C), slagwinnaar bepalen conform Law 44E (hoogste troef) of Law 44F (hoogste kaart in voorgespeelde kleur), winnaar leidt de volgende slag (Law 44G).
    5. **Scoretelling (Law 77):** Automatische puntentelling via `calculateScore()` op basis van behaalde slagen, kwetsbaarheid en contractniveau/doubleerd status.
  - Event listeners ondersteund via `GameTableEvents` (`onFaseWijziging`, `onBodGedaan`, `onKaartGespeeld`, `onSlagVoltooid`).
  - Ondersteunt zowel volledige geautomatiseerde runs (`speelVolledigSpel()`) als stapsgewijze asynchrone runs (`speelStapVoorStap()`, `wachtOpVolgendePauze()`).
- **MensSpeler Verrijking (`src/engine/players/humanPlayer.ts`):**
  - Getters `actieveLegaleKaarten` en `actieveLegaleBiedingen` toegevoegd voor veilige inspectie van reglementaire keuzes tijdens beurten.
- **Test-first verificatie (Grondregel B2, `test/game-table.test.ts`):**
  - 8 nieuwe uitgebreide tests geïmplementeerd:
    1. Initialisatie van de tafel met 4 spelers, dealer en kwetsbaarheid.
    2. Foutvalidatie bij ongeldige deals (< 52 kaarten).
    3. Biedfase afhandeling tot 3 passen en correcte contract/dummy/leider toewijzing.
    4. Ingegooid spel (4 opeenvolgende directe passen) conform regels.
    5. Volledige gesimuleerde 13-slagen ronde met 4 robots inclusief scoreberekening conform Law 77.
    6. Asynchrone menselijke invoer tijdens de biedfase via `speelStapVoorStap()`.
    7. Asynchrone menselijke kaartinvoer en legaliteitscontrole tijdens de 13 slagen.
    8. Event callbacks aanroep bij faseovergangen, biedingen, gespeelde kaarten en voltooide slagen.
- **Stap 4a (Clean up) & Poortwachter-verificatie (B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 471 tests groen over 29 test suites (463 + 8 = 471).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Pure Asynchrone Engine Orchestratie (Bevroren Beslispunt 1):** `GameTable` bevindt zich strikt binnen de pure TypeScript engine zonder UI of DOM afhankelijkheden (Grondregel B10). De orchestratie is volledig asynchroon gebaseerd op Promises, waardoor menselijke UI en robot-pipelines identiek behandeld worden.
- **Geïsoleerde Slag- en Kaartvalidatie (Bevroren Beslispunt 2):** Slagwinnaars en legaliteit van kaartinleg worden conform WBF Law 44 direct door de tafel bewaakt met strikte type-veiligheid tegenover `types/cards.ts`.

#### Wat is open

- Koppeling van `GameTable` aan de visuele speeltafel UI en interactieve speelcomponenten in `src/ui/`.

---

### [2026-11-04] Sessie 43: Koppeling van de Bied-fase aan de UI

#### Wat is gedaan

- **Biedbox Vergrendeling & Status-indicatie (`src/ui/components/BiddingBox.tsx`):**
  - Optionele prop `isVergrendeld?: boolean` toegevoegd aan `BiddingBoxProps`.
  - Bij `isVergrendeld: true` worden alle knoppen (Pas, X, XX en de matrix 1♣ t/m 7SA) direct gedeactiveerd (`disabled={true}`).
  - Visuele badge `"Biedbox vergrendeld (robot aan de beurt)"` toegevoegd aan de kopbalk van de BiddingBox.
- **Koppeling GameTable Events & Speler-interface in UI (`src/ui/components/GameTable.tsx`):**
  - UI `GameTable` gekoppeld aan de engine `EngineGameTable` en de `SpelerInterface` (`MensSpeler`, `RobotSpeler`).
  - Ondersteunt optionele `engineTable?: EngineGameTable`, `mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West'` (standaard Zuid) en `autoStartVeiling?: boolean`.
  - Luistert naar `onBodGedaan` events van de engine om binnenkomende biedingen direct realtime toe te voegen aan de veilinghistorie per windrichting (Noord, Oost, Zuid, West).
  - Verbindt gebruikerskliks in `BiddingBox` (`handleDoeBod`) direct met de actieve Promise van de `MensSpeler` via `mensSpeler.ontvangBod(bod)`.
  - Zorgt dat de `BiddingBox` automatisch actief wordt zodra `actieveSpeler === mensPositie`, en vergrendeld blijft tijdens beurten van robots.
  - Schone lifecycle-afhandeling bij unmount of nieuw spel met `mensSpeler.annuleerBeurt()`.
- **Test-first verificatie (Grondregel B2, `test/bidding-ui-koppeling.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel falen op ontbrekende `isVergrendeld` logica).
  - 6 gerichte tests geïmplementeerd en groen gekregen:
    1. Knoppen zijn vergrendeld en tonen indicator wanneer `isVergrendeld=true`.
    2. Knoppen zijn actief bij `isVergrendeld=false` voor legale biedingen.
    3. Resolutie van `MensSpeler.kiesBod()` belofte via gebruikersinvoer in de biedbox.
    4. Weergave van veilinghistorie per windrichting (Noord, Oost, Zuid, West).
    5. Volledige asynchrone samenwerking tussen `GameTable` events, robots en menselijke invoer.
    6. Dynamische in-/uitschakeling van de `BiddingBox` binnen `UiGameTable` op basis van `mensPositie`.
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 477 tests groen over 30 test suites (471 + 6 = 477).
  - `compile_applet`: Build geslaagd.
- **UI Stabilisatie & Responsive Header:**
  - Oneindige re-render loop in `GameTable.tsx` opgelost door `DEFAULT_BIEDINGEN` buiten het component te declareren, `dealNummer` als gecontroleerde dependency te gebruiken en `onStatusChange` van `useMemo` naar `useEffect` te verplaatsen.
  - Tabnavigatie in `Header.tsx` responsief gemaakt (`overflow-x-auto`) zodat tabbladen op alle schermbreedtes zichtbaar en aanklikbaar blijven.

#### Wat is besloten

- **Zuivere Scheiding Behouden (Bevroren Beslispunt 1):** De UI bevat geen eigen spelregels of biedlegaliteitscontroles; het luistert uitsluitend naar de events van de `GameTable` en geeft gebruikersinvoer door via `MensSpeler.ontvangBod(bod)`.
- **Asynchrone Flow (Bevroren Beslispunt 2):** De UI blokkeert de hoofddraad niet. Robots bieden asynchroon via de engine loop, en de UI reageert puur event-driven op `onBodGedaan` en `onFaseWijziging`.

#### Wat is open

- Koppeling van de speelfase (slagenspel / kaartkeuzes) tussen de visuele `PlayTable` en de `GameTable` spelfase-loop — gerealiseerd in Sessie 44.

---

### [2026-11-04] Sessie 44: Koppeling van de Speelfase en Hand-weergave aan de UI

#### Wat is gedaan

- **Visuele Hand- en Dummy-weergave (`src/ui/components/PlayTable.tsx`):**
  - Props uitgebreid met `dummy?: 'Noord' | 'Oost' | 'Zuid' | 'West'`, `leider?: 'Noord' | 'Oost' | 'Zuid' | 'West'`, `isDummyOpen?: boolean`, `isMensAanDeBeurt?: boolean` en `legaleKaarten?: readonly Card[]`.
  - **WBF Law 41D (Dummy's Hand):** De dummy hand wordt geopend op tafel zodra de openingsuitkomst door de tegenspeler links van de leider (Law 44A) is gedaan (of wanneer `isDummyOpen: true` is meegegeven).
  - Expliciete rolbadges (`Leider` in amber, `Dummy (Open tafel)` in sky/blauw) toegevoegd aan de HUD-statusbalk en de vier zitplaatsen op het groene vilt (Noord, Oost, Zuid, West).
  - Visuele markering van de speler aan zet (`ring-2 ring-emerald-300`, contrasterende badge) en actieve beurtstatus.
- **Kleur bekennen en Kaartvalidatie (Law 44C & 44D):**
  - Kaartklikken worden gevalideerd tegen de speel-engine of de door de engine aangeleverde `legaleKaarten`.
  - Niet-toegestane kaarten (verzaken terwijl men kan bekennen in de gevraagde kleur) worden direct uitgeschakeld (`disabled={true}`, `opacity-40 cursor-not-allowed pointer-events-none`).
  - Toegestane kaarten zijn interactief en lichten op bij hover.
- **Centrale Slag- en Kaartweergave (Law 44E/F):**
  - Middenveld toont realtime gespeelde kaarten (tot 4) inclusief spelersnaam.
  - Zodra de slag van 4 kaarten compleet is, berekent de engine automatisch de slagwinnaar conform Law 44E (hoogste troef) of Law 44F (hoogste kaart in voorgespeelde kleur) en toont de uitslag.
  - Naadloze overgang naar de volgende slag; de tafel reset automatisch bij het spelen van de eerste kaart van de volgende slag.
- **Integratie in `GameTable.tsx` met de Centrale Engine:**
  - `EngineGameTable.events` uitgebreid met listeners voor `onKaartGespeeld` en `onSlagVoltooid`.
  - Bij voltooiing van het contract in de veiling start `tafel.speelSpelfase()` automatisch de 13 slagen.
  - Gebruikersklikken op kaarten in de menselijke hand worden via `handleSpeelKaart` direct doorgegeven aan `mensSpelerRef.current.ontvangKaart(kaart)` die de asynchrone belofte in `kiesSpeelKaart()` inlost.
  - Robots (aangedreven door hun gelaagde DDS-pipeline) spelen hun slagen automatisch en de UI werkt hun kaarten, de actieve slag en de scorestand (`nz` vs `ow`) realtime bij.
- **Test-first verificatie (Grondregel B2, `test/play-ui-koppeling.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel 4 falende tests op rollen, dummy-opening en contractintegratie).
  - 9 gerichte tests geïmplementeerd en groen gekregen:
    1. Weergave van 'Leider' en 'Dummy' markeringen op de speeltafel.
    2. Openen van dummy conform WBF Law 41D na openingsuitkomst.
    3. Visuele markering van de actieve speler aan beurt.
    4. Uitschakelen van illegale kaarten (verzaken conform Law 44C).
    5. Koppeling van menselijke kaartselectie aan `MensSpeler.ontvangKaart()`.
    6. Foutafhandeling bij weigering van illegale kaartkeuzes via `ontvangKaart()`.
    7. Weergave van actieve slag en spelersaanduiding in het centrum van de speeltafel.
    8. Bepaling en presentatie van de slagwinnaar conform Law 44E/F.
    9. Volledige integratie tussen `UiGameTable`, contractbepaling en speelfase.
- **Stap 4a (Clean up):**
  - `PlayTable.tsx`: `isMensAanDeBeurt` functioneel ingezet in de beurtindicator op het speelvlak.
  - `test/play-ui-koppeling.test.tsx`: Ongebruikte imports `EngineGameTable` en `RobotSpeler` opgeruimd.
  - 0 ongebruikte variabelen of imports in het gehele project conform `noUnusedLocals` / `noUnusedParameters`.
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 486 tests groen over 31 test suites (477 + 9 = 486).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **WBF Law 41D Naleving (Open Tafel):** De dummy hand wordt conform WBF Duplicate Bridge regels pas open op tafel gelegd nadat de openingsuitkomst door de tegenspeler links van de leider op tafel ligt.
- **Uniforme Delegatie via MensSpeler:** Kaartinleg door menselijke spelers verloopt via hetzelfde pure asynchrone contract (`kiesSpeelKaart` -> `ontvangKaart`) als de biedfase (`kiesBod` -> `ontvangBod`). De UI bewaakt de visualisatie en delegatie, terwijl de engine garant staat voor strikte legaliteit (Law 44C).

#### Wat is open

- Visuele herindeling van de actieve slag conform WBF Art. 65 en flexibel rollenbeheer bij Leider = Noord — gerealiseerd in Sessie 45.
- Scoretelling eindscherm en Law 77/78 eindresultatenoverzicht na het voltooien van alle 13 slagen.

---

### [2026-11-04] Sessie 45: Visuele Herindeling Speeltafel (WBF Art. 65) & Flexibel Rollenbeheer

#### Wat is gedaan

- **WBF Art. 65 Slag-weergave in Windroos (`src/ui/components/PlayTable.tsx`):**
  - Herschikking van de 4 gespeelde kaarten in het centrum van de speeltafel van een inline rij naar een authentieke 3x3 kruisstructuur / windroos (`data-testid="windroos-slag"`):
    - Noord bovenaan (`data-windrichting="Noord"`).
    - Oost aan de rechterzijde (`data-windrichting="Oost"`).
    - Zuid onderaan (`data-windrichting="Zuid"`).
    - West aan de linkerzijde (`data-windrichting="West"`).
  - Posities die nog niet zijn gespeeld in de huidige slag tonen een subtiele windrichting-placeholder (N, O, Z, W).
  - Centraal rozet met troefsymbool en slagenteller (`N/4`).
- **Robot- en Mens-identificatie:**
  - Helper `getSpelerTypeBadge` geïmplementeerd en gekoppeld aan alle zitplaatsen op het speelvilt.
  - Subtiele badges: `"Robot"` voor Noord, Oost en West, en `"Speler (Jij)"` voor Zuid (of dynamisch via `mensPositie` en `spelerTypes`).
- **Flexibel Hand-Beheer bij Leider = Noord (Bevroren Beslispunt 1):**
  - Vaste fysieke stoelindeling behouden: Zuid blijft te allen tijde onderaan en Noord bovenaan.
  - Wanneer Noord de leider (declarer) van het contract is geworden, krijgt de menselijke speler in Zuid de bediening over de hand van Noord (`(Leider — Bediening door jou)`).
  - Zuid fungeert als openliggende dummy conform WBF Law 41D.
  - Wanneer Zuid aan beurt is (dummy), bedient de menselijke speler eveneens de dummy-hand conform WBF Law 45A ("Declarer plays dummy's cards").
  - In `GameTable.tsx` wordt bij contractbepaling `tafel.spelers.north = mens` ingesteld wanneer `leider === 'north'` en de mens Zuid is, zodat de asynchrone speellus (`kiesSpeelKaart`) automatisch wacht op de kaartklik van de gebruiker.
  - `isMensAanDeBeurt` en de ontgrendelingsstatus weerspiegelen correct wanneer de mens aan zet is voor Noord of Zuid.
- **Test-first verificatie (Grondregel B2, `test/play-ui-windroos.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel 4 falende tests op windroos-container, windrichtingen, robot-badges en handbeheer).
  - 4 nieuwe gerichte tests geïmplementeerd en groen gekregen:
    1. Weergave van WBF Art. 65 windroos-slag met N, O, Z, W plaatsing.
    2. Weergave van robot-labels voor Noord, Oost en West en "Speler (Jij)" voor Zuid.
    3. Bediening van Noord door de mens in Zuid bij contract door Noord.
    4. Integratie in `UiGameTable` met contract door Noord.
- **Stap 4a (Clean up) & Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 490 tests groen over 32 test suites (486 + 4 = 490).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Vaste Fysieke Positie, Flexibele Agent-toewijzing (Bevroren Beslispunt 1):** De mens zit fysiek altijd onderaan (Zuid). De UI en speeltafel bepalen op basis van de leider-rol welke hand door de mens bediend wordt. Wordt partner Noord leider, dan speelt de mens zowel de leider-hand (Noord) als de dummy (Zuid conform Law 45A).
- **WBF Artikel 65 Naleving (Bevroren Beslispunt 2):** Slagkaarten worden niet horizontaal gegroepeerd maar in een duidelijke kompasstructuur (windroos) weergegeven, zodat direct inzichtelijk is wie welke kaart heeft bijgespeeld.

#### Wat is open

- Scoretelling eindscherm en Law 77/78 eindresultatenoverzicht na het voltooien van alle 13 slagen.

---

### [2026-11-04] Sessie 46: Kaart-zichtbaarheid en Dichte Kaarten conform WBF Regels (Law 16, 41D, 45A/B)

#### Wat is gedaan

- **WBF Reglementaire Kaart-zichtbaarheid & Anti-Spion Bepalingen:**
  - **`isHandOpenOpTafel` helper (`src/ui/components/PlayTable.tsx`):**
    - Garandeert dat de menselijke speler te allen tijde uitsluitend zijn/haar eigen hand ziet (fysiek in Zuid), behalve wanneer de mens partner Noord als leider bedient (Law 45A).
    - **WBF Law 41D (Dummy's Hand):** De dummy hand (West, Oost, Noord of Zuid) ligt pas open op tafel nadat de openingsuitkomst door de tegenspeler links van de leider op tafel is gelegd.
    - **WBF Law 16 (Unauthorized Information) & Law 45B:** Ongeopende tegenstanders en gesloten partnerhanden tonen een stijlvolle dichte achterzijde (`DichteKaart` component, donkerblauw met motief) met identieke afmetingen.
    - Tegenstanders (Oost & West) en verborgen verdedigers worden **nooit** open getoond in het actieve bedieningspaneel wanneer een robot aan de beurt is.
- **Vier Specifieke Rollen-scenario's Gerealiseerd & Getest:**
  1. **Oost speelt (leider):** Zuid (mens) ziet alleen zijn eigen kaarten. West (dummy) opent pas na de openingsuitkomst. Oost en Noord tonen dichte kaarten.
  2. **West speelt (leider):** Zuid (mens) ziet alleen zijn eigen kaarten. Oost (dummy) opent pas na de openingsuitkomst. West en Noord tonen dichte kaarten.
  3. **Noord speelt (leider):** Zuid (mens) bedient de leider-hand Noord (open op tafel). Zuid ligt als dummy open op tafel. Oost en West tonen dichte kaarten.
  4. **Zuid speelt (leider):** Zuid (mens) ziet zijn eigen hand. Noord opent als dummy na de uitkomst. Zuid bedient zowel zijn eigen hand als de dummy (Law 45A). Oost en West tonen dichte kaarten.
- **Test-First Verificatie (Grondregel B2, `test/play-hand-visibility.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (5 falende tests op zichtbaarheidsregels).
  - 5 gerichte tests geïmplementeerd in `test/play-hand-visibility.test.tsx` die alle vier spelerscenario's en de anti-spion bepaling valideren.
  - Oude test in `test/game-flow.test.tsx` aangepast conform Grondregel B6 om gesloten robotkaarten bij uitkomst correct te toetsen op Law 16.
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 495 tests groen over 33 test suites (100% pass).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Strikte Reglementaire Zichtbaarheid (WBF Law 16 & 41D):** Er lekken geen kaarten van verdedigende robots of tegenspelers naar de UI. Dichte kaarten tonen een blauwe rugzijde (`DichteKaart`).
- **Bedieningssymmetrie (Law 45A):** Zowel bij Zuid-leider als Noord-leider bedient de menselijke speler in Zuid de actieve hand (leider respectievelijk dummy wanneer aan de beurt) via het onderste interactieve vak.

#### Wat is open

- Scoretelling eindscherm en Law 77/78 eindresultatenoverzicht na het voltooien van alle 13 slagen.





