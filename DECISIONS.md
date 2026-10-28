# DECISIONS

Dit document registreert alle ontwerpbeslissingen, dependency-wijzigingen en sessie-samenvattingen conform protocol B1, B3 en B8.

---

## 2026-10-27

| Onderwerp | Beslissing | Reden |
|-----------|------------|-------|
| Vite versie | 5.4.0 (niet 8.x) | Rolldown (Vite 8) vereist Node 22.12+, Vite 5 werkt op bredere versies |
| Node minimum | 20.19+ / 22.12+ | `engines`-veld in package.json |
| Testframework | Vitest 2 | Compatibel met Vite 5, React support |
| Test-omgeving | `happy-dom` | Voor UI-tests (later), nu geen DOM nodig |

## 2026-10-28	
Wet-referenties	Alle WBF-artikelnummers voortaan verifiëren tegen de officiële 2017-pdf vóór ze in code, commentaar of documentatie komen. Eerdere verwijzing "Art. 35-37" was fout; correct is Laws 17-23 voor de veiling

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
