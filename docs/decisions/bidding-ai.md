---
domein: bidding-ai
omschrijving: Besluiten over biedmotor, handevaluatie, biedconventies en response trees
---

### BID-001 · 5-kaart Hoog Vóór 1SA
Status: actief
Bron: sessie 50
Besluit: In standaard bridge (Biedermeijer / SAYC) wordt een 5-kaart hoog altijd geopend, zelfs bij een 5-3-3-2 verdeling met 15-17 HCP, zodat de belangrijke hoge fit nooit verborgen blijft.

### BID-002 · Fit-afhankelijke Goren Distributie
Status: actief
Bron: sessie 50, 51
Besluit: Korte-kleurpunten worden alleen meegeteld als distributiepunten wanneer een fit bekend is (of specifiek in context van steun wordt berekend); zonder fit telt men uitsluitend HCP en lengtepunten. Bij steun aan een major worden de Goren korte-kleurpunten meegerekend om het juiste steunniveau (2, 3 of 4) te bepalen.

### BID-003 · Zar-telling als Distributieve Poortwachter
Status: actief
Bron: sessie 50
Besluit: Sterk verdeelde handen met minder dan 12 HCP kunnen dankzij de Zar-telling (>= 26) reglementair openen.

### BID-004 · Standaard Lage Kleuren Conventie
Status: actief
Bron: sessie 50
Besluit: Bij gelijke lengte in de lage kleuren zonder 5-kaart hoog of 1SA geldt: 4-4 -> 1♦, 3-3 -> 1♣.

### BID-005 · Strikte Volgorde-isolatie in BiedContext
Status: actief
Bron: sessie 51
Besluit: De engine leidt de fase (opening, eerste_antwoord, etc.) direct af uit het biedverloop en de relatieve spelersposities, zodat robots deterministisch weten welke rol zij vervullen.

### BID-006 · Prioriteit van Hoge Kleuren boven Minor Steun
Status: actief
Bron: sessie 51
Besluit: Bij een geopende minor biedt de bijbieder altijd eerst een 4-kaart hoog op 1-niveau (zoektocht naar de 4-4 major fit) alvorens minor-steun te overwegen.

### BID-007 · 3-Laags Declaratieve Biedsysteem-architectuur
Status: actief
Bron: sessie 52
Besluit: Niveau 3 (Biedsysteem) beheert globale parameters en bundels; Niveau 2 (Conventie Familie) verzorgt modulaire aan/uit-schakeling; Niveau 1 (Atomaire Biedregels) bevat zuivere condities en prioriteiten.

### BID-008 · Directe UI-Motor Synchronisatie
Status: actief
Bron: sessie 52
Besluit: Wijzigingen in ConventionManagerView updaten direct de actieve motorconfiguratie (setActiefBiedSysteem), zodat robots te allen tijde het door de gebruiker gekozen profiel volgen.

### BID-009 · Natuurlijke Fallback Garantie bij Uitschakelen Conventie
Status: actief
Bron: sessie 52
Besluit: Het uitschakelen van een familie verwijdert uitsluitend de conventionele betekenis; de motor valt automatisch en foutloos terug op het natuurlijke biedverloop.

### BID-010 · Alertplicht Stayman en Jacoby Transfers
Status: actief
Bron: sessie 53
Besluit: Stayman 2♣ en Jacoby Transfers 2♦/2♥ zijn alertplichtig (alert: true), terwijl de natuurlijke afwikkeling door de opener alertvrij is (alert: false) conform WBF Law 40.

### BID-011 · Prioriteitshiërarchie Conventionele Herbiedingen
Status: actief
Bron: sessie 53
Besluit: Conventionele herbiedingen van de opener (zoals transferacceptatie en Stayman-antwoorden) hebben prioriteit 125-130 en gaan daarmee te allen tijde voor op generieke herbiedingen of ongecontroleerde RKC Blackwood triggers.

### BID-012 · 5-Kaart Hoog Biedt Jacoby boven Stayman
Status: actief
Bron: sessie 53
Besluit: Handen met een 5-kaart hoog voeren een Jacoby transfer uit in plaats van Stayman, conform standaard Nederlands wedstrijdbridge.

### BID-013 · Strikt Voldoende Biedingen en Competitieve Drempels
Status: actief
Bron: sessie 54
Besluit: De biedmotor en atomaire regels verifiëren actief dat elk bod strikt hoger is in niveau of rangorde dan het voorafgaande bod aan tafel (WBF Law 18E & Law 27). Volgboden op niveau 1 vereisen minstens 10 HCP en een 5-kaart; op niveau 2 bij kwetsbaarheid minimaal 11 HCP.

### BID-014 · Expliciete LHO/RHO Context
Status: actief
Bron: sessie 54
Besluit: Bieders hebben via BiedContext direct inzicht in de acties van zowel linker- als rechtertegenstander, waardoor verdedigende reacties deterministisch en context-bewust zijn.

### BID-015 · Preempt Discipline op 3-Hoogte
Status: actief
Bron: sessie 55
Besluit: Preëmptieve openingen op 3-hoogte zijn obstructief van aard en worden uitsluitend geplaatst met minimaal een 7-kaart in de geboden kleur en zonder een 4-kaart in de andere hoge kleur (WBF Law 18A/18E).
Spec: docs/specs/03_TACTISCHE_HEURISTIEKEN_EN_PREEMPTS.md

### BID-016 · Dynamische Kwetsbaarheidsmodifier
Status: actief
Bron: sessie 55
Besluit: De biedmotor gebruikt vaste agressiemodifiers (-2 HCP bij gunstig, +1 HCP bij ongunstig) om de drempels voor risicovolle acties dynamisch aan te passen zonder dat conventieregels verveelvoudigd hoeven te worden.
Spec: docs/specs/03_TACTISCHE_HEURISTIEKEN_EN_PREEMPTS.md

### BID-017 · Wet van de Totale Slagen in Competitieve Steun
Status: actief
Bron: sessie 55
Besluit: In competitieve veilingen prevaleert de troeflengte (aantal troeven van het partnerschap) boven de absolute puntkracht voor het bepalen van het veilige biedniveau (8 troeven = niveau 2, 9 troeven = niveau 3).
Spec: docs/specs/03_TACTISCHE_HEURISTIEKEN_EN_PREEMPTS.md

### BID-018 · WBF Law 40 Alertverplichting en Robotbiedingen
Status: actief
Bron: sessie 56
Besluit: Conventionele biedingen dragen verplicht alert: true en een duidelijke uitleg. Robotspelers bieden direct via de biddingEngine en kiesBieding op basis van hun gedeelde kaarten, het actieve biedsysteem en de actuele BiedContext.
Spec: docs/specs/04_INTEGRATIE_BIED_AI_SPEELTAFEL.md

### BID-019 · Veilingtempo en Menselijke Controle
Status: actief
Bron: sessie 56
Besluit: Robots respecteren een instelbare vertraging (thinkingDelayMs) om het veilingverloop overzichtelijk te houden. De menselijke speler in Zuid behoudt volledige handmatige controle via de BiddingBox zodra deze aan zet is.
Spec: docs/specs/04_INTEGRATIE_BIED_AI_SPEELTAFEL.md

### BID-020 · Muiderberg Zwakke Twee Vereisten
Status: actief
Bron: sessie 62, 71
Besluit: Een Muiderberg 2-opening (2♥ of 2♠) vereist verplicht exact een 5-kaart in de geboden hoge kleur en minimaal een 4-kaart in een van de minors (Ruiten of Klaveren) met 6-10 HCP (WBF Law 18A/E). Bij een 6-kaart is het een zwakke 2 conform standaard Biedermeijer Rood.

### BID-021 · Bescherming van 5-3-3-2 Handen
Status: actief
Bron: sessie 62
Besluit: 5-3-3-2 handen met 6-10 HCP worden niet geopend met een zwakke twee; zonder opening van 12+ HCP of 26+ Zar-score wordt er reglementair gepast.

### BID-022 · Dwingend Informatiedoublet zonder Strafpas
Status: actief
Bron: sessie 68
Besluit: De partner van de doubler mag niet passen met 0-8 HCP; het informatiedoublet is dwingend voor 1 ronde en responder biedt altijd zijn langste ongeboden kleur.
Spec: docs/specs/06_MODULAIRE_CONVENTIES_EN_INFORMATIEDOUBLET.md

### BID-023 · Modulaire Response Tree Architectuur
Status: actief
Bron: sessie 68, 69
Besluit: Alle conventies draaien via gestructureerde modulaire bomen gebaseerd op de ModulaireConventie interface, met behoud van backwards compatibiliteit via her-exports.
Spec: docs/specs/06_MODULAIRE_CONVENTIES_EN_INFORMATIEDOUBLET.md

### BID-024 · Vierde Kleur Forcerend Wachtbod
Status: actief
Bron: sessie 70
Besluit: Wanneer de 4e kleur 2♠ is, mag opener partner's hartenkleur niet op 2-niveau steunen (onvoldoende bod conform WBF Law 18E); steun wordt op 3-hoogte (3♥) geboden. Vierde Kleur geldt uitsluitend in ongestoorde veilingen.

### BID-025 · Converterend Karakter van 3♣ na Muiderberg
Status: actief
Bron: sessie 71
Besluit: 3♣ door responder is een 'pass-of-corrigeer' bod dat steun toont voor de lage kleuren; opener past als zijn nevenkleur klaveren is, maar moet corrigeren naar 3♦ als zijn nevenkleur ruiten is.

### BID-026 · Landy en DONT tegen 1SA
Status: actief
Bron: sessie 75
Besluit: Landy en DONT bieden gestructureerde verdedigingsingangen tegen vijandelijke 1SA openingen via de responseTree-architectuur met duidelijke alerts.
Spec: docs/specs/11_VERDEDIGENDE_CONVENTIES_TEGEN_1SA_LANDY_EN_DONT.md

### BID-027 · Multi Landy tegen 1SA
Status: actief
Bron: sessie 76
Besluit: Multi Landy combineert Landy 2♣, Multi 2♦, Muiderberg 2♥/2♠ en Unusual 2SA tot één coherent verdedigingssysteem op 2-niveau tegen 1SA met alerts en antwoordtakken.
Spec: docs/specs/12_MULTI_LANDY_CONVENTIE_TEGEN_1SA.md

### BID-028 · Lebensohl Relais en Stopper-logica na 1SA
Status: actief
Bron: sessie 77, 78
Besluit: 2SA fungeert als kunstmatig wachtbod/relais naar 3♣ voor zwakke afzwaaiers. Directe 3-niveau boden ontkennen een stopper (Fast Denies), terwijl traag bieden via 2SA een stopper toont (Slow Shows Stopper).
Spec: docs/specs/13_LEBENSOHL_CONVENTIE_NA_1SA.md

### BID-029 · Leaping Lebensohl en 2SA Vraagbod na Zwakke Twee
Status: actief
Bron: sessie 79
Besluit: Sprongbieden naar 4♣ of 4♦ over een vijandelijke zwakke twee toont met 14+ HCP een 5-5+ tweekleurenspel met de geboden minor en de ongeboden hoge kleur. 2SA functioneert als vraagbod met stopper.
Spec: docs/specs/14_ZWAKKE_TWEE_STOORGEDRAG_EN_LEAPING_LEBENSOHL.md

### BID-030 · NBB Biedermeijer Groen 1 Opener Herbieding
Status: actief
Bron: sessie 89
Besluit: Computer-tegenspelers en -partners bieden bij hun tweede beurt als opener strikt volgens de drie NBB krachtzones (12-14, 15-17, 18-19 HCP) en herkennen Reversebiedingen (16+ HCP) en Trialbods.

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### BID-S098-1
Status: actief
Bron: sessie 98
Besluit: De antwoordende hand volgt bij het tweede bijbod de NBB Biedermeijer Groen 2 richtlijnen voor voorkeur, valse voorkeur met doubleton, invitaties (10-11 HCP), 1SA/reverse-reacties en trialbod-evaluatie.
Reden: Garandeert didactisch verantwoorde en reglementaire NBB-standaardisering voor robots conform WBF Law 18E en Law 40B.

### BID-S099-1
Status: actief
Bron: sessie 99
Besluit: Volgbiedingen worden geëvalueerd op basis van speelslagenkracht en de regel van twee en drie volgens NBB Biedermeijer Groen 3 in plaats van louter blinde HCP's, met advancer-steun vanaf 3-kaart fit en cuebid als sterke vraag.
Reden: Garandeert realistische en didactisch correcte NBB-competitieve besluitvorming voor robots conform WBF Law 18A en Law 18E.

### BID-S100-1
Status: actief
Bron: sessie 100
Besluit: Het informatiedoublet (13+ punten, kort in openingskleur, tolerantie voor ongeboden kleuren) en het 1SA-volgbod (15-17 HCP, evenwichtig, met stop in de geopende kleur) worden conform NBB Biedermeijer Groen 4 geïntegreerd in de robot-biedmotor, met het cuebod als Stayman na 1SA-volgbod en als mancheforcing vraagbod na het informatiedoublet.
Reden: Garandeert didactisch zuivere en reglementaire NBB-competitieve besluitvorming conform WBF Law 18B en Law 40B.

### BID-S102-1
Status: actief
Bron: sessie 102
Besluit: De `BiddingTrace` datastructuur legt per robotbieding de geëvalueerde handkenmerken (HCP, distributie, speelslagenkracht, stops), de overwogen regels (inclusief redenen van afwijzing) en het geselecteerde bod vast conform de driedeling NBB-lesbrieven, verdedigende conventies en standaardregels.
Reden: Maakt de robot-biedmotor volledig transparant en traceerbaar voor de ontwikkelaar (Developer Mode) en de eindgebruiker (Trainer Mode) conform het Tracing Architecture document.

### BID-S102-2
Status: actief
Bron: sessie 102
Besluit: Tracing wordt uitsluitend berekend en gekoppeld wanneer `kiesBiedingMetTrace` of de `developerMode`/`trainerMode` vlag actief is.
Reden: Voorkomt overhead tijdens standaard spelsessies en toernooien en bewaart de zuivere scheiding van verantwoordelijkheden.

### BID-S103-1
Status: actief
Bron: sessie 103
Besluit: Robotbiedingen koppelen hun `BiddingTrace` direct aan het bod (`bod.trace`) via `kiesBiedingMetTrace`.
Reden: Zorgt voor end-to-end reproduceerbaarheid tussen de biedmotor en de visuele veilinghistorie.

### BID-S104-1
Status: actief
Bron: sessie 104
Besluit: ZAR-punten (`zarPoints`) worden standaard berekend en opgenomen in `HandEvaluationTrace` conform het bijgewerkte TRACING_ARCHITECTURE ontwerp.
Reden: ZAR-punten vormen een cruciale waardebepaling voor de robot bij distributieve en borderline openings- en volgbiedingen.

### BID-S105-1
Status: actief
Bron: sessie 105
Besluit: Biedregels, evaluatiemethodes en conventies worden centraal geregistreerd in `BiddingRuleCatalog` met expliciete status-indicaties (`implemented` vs `planned`).
Reden: Biedt de architect en cursist een transparant overzicht van aanwezige én toekomstige biedmotor-functionaliteiten.

### BID-S106-1
Status: actief
Bron: sessie 106
Besluit: Een `Pas` van de tegenstander telt nimmer als een openingsbod (`heeftTegenstanderGeopend` vereist dat de tegenstander een echt bod uitbracht).
Reden: Voorkomt dat openingsbiedingen in 2e/3e/4e hand na een of meer passen als volgbiedingen geëvalueerd worden.

### BID-S106-2
Status: actief
Bron: sessie 106
Besluit: De biedinspector trace (`tracing.ts`) moet `context.ronde` / `context.fase` uit de core biedmotor hanteren als Single Source of Truth.
Reden: Voorkomt drift en ontkoppeling tussen wat de biedmotor kiest en wat meegewogen regels toont.

### BID-S107-1
Status: actief
Bron: sessie 107
Besluit: `context.ronde` / `context.fase` uit de core `biddingEngine.ts` is de verplichte Single Source of Truth voor `tracing.ts`.
Reden: Garandeert dat de `BiddingInspector` exact dezelfde fase-interpretatie en regelselectie toont als de core biedmotor zelf.

### BID-S107-2
Status: actief
Bron: sessie 107
Besluit: Een tegenstander-opening (`heeftTegenstanderGeopend`) vereist dat een tegenstander een echt bod (`BodType.Bod`) heeft gedaan én de veilingronde `volgbod` of `competitief` is.
Reden: Sluit valse volgbied- en doublettraces bij openingsbiedingen in 2e, 3e en 4e hand na passen definitief uit.

### BID-S108-1
Status: actief
Bron: sessie 108
Besluit: 1SA-verdedigingsconventies (Landy, Multi-Landy, DONT) vereisen expliciet dat de veiling geopend is met 1SA (`is1NTOpeningAuction`).
Reden: Voorkomt dat verdedigende 1SA-conventies verkeerd triggeren op 1SA-herbiedingen of 1SA-antwoorden in de verdere veiling.

### BID-S109-1
Status: actief
Bron: sessie 109
Besluit: Gerber 4♣ is uitsluitend van toepassing op 1SA of 2SA openingen wanneer `useGerber` is ingeschakeld.
Reden: Voorkomt dat 4♣ op natuurlijke kleurenopeningen als Gerber wordt opgevat.

### BID-S109-2
Status: actief
Bron: sessie 109
Besluit: Kwantitatieve 4SA na 1SA opening vereist 16-18 HCP van de antwoorder. Opener accepteert 6SA met 17 HCP, of met 16 HCP én een 5-kaart.
Reden: Sluit aan bij de NBB Biedermeijer Groen Lesbrief 5 richtlijnen.

### BID-S109-3
Status: actief
Bron: sessie 109
Besluit: Cuebids worden uitsluitend geëvalueerd bij een expliciet bevestigde troeffit op 3- of 4-niveau.
Reden: Voorkomt interferentie met normale herbiedingen en inviterende bods.

### BID-S110-1
Status: actief
Bron: sessie 110
Besluit: Een opener reverse vereist minstens 16 HCP na een 1-over-1 antwoord en 15+ HCP na een 2-over-1 antwoord, met een 5-kaart in de openingskleur en een 4-kaart in een hogere kleur.
Reden: Conform NBB Biedermeijer Blauw Lesbrief 1 richtlijnen.

### BID-S110-2
Status: actief
Bron: sessie 110
Besluit: Antwoorder reverse vereist 12+ HCP met een 5-kaart in de eerste kleur en een 4-kaart in een hogere kleur op het 2-niveau, en is mancheforcing.
Reden: Standaard NBB Blauw conventie voor sterke tweekleurenspelen van de antwoorder.

### BID-S110-3
Status: actief
Bron: sessie 110
Besluit: RKC Blackwood (4SA) wordt uitgesloten na een invitational limit raise (3-niveau steun) op een opener reverse.
Reden: Een limit raise duidt op een manche-invitatie (24–28 HCP) en niet op slam-interesse (32+ HCP).

### BID-S110-4
Status: actief
Bron: sessie 110
Besluit: De verouderde `FAMILIE_SLEMCONVENTIES`-definitie in `biddingEngine.ts` is vervangen door `BLACKWOOD_CONVENTIE.naarConventieFamilie!()`.
Reden: Single Source of Truth met de modulaire Blackwood-conventie voorkomt dat de verouderde fallback-regel onterecht `4SA` afvuurt.

### BID-S110-5
Status: actief
Bron: sessie 110
Besluit: Gemengde controlebiedingen (cuebids) worden uitgesloten in `isCuebodSituation` na een opener reverse + limietbod op 3-niveau (`1♦ - 1♠ - 2♥ - 3♥`).
Reden: Antwoorder is gelimiteerd op 8–9 HCP; met 18–19 HCP ontbreekt slemkracht en moet openaar direct `4♥` bieden.

### BID-S128-1
Status: actief
Bron: sessie 128
Besluit: `dont` is als aparte JSON-familie met `standaardActief: false` opgenomen naast `multi-landy` (Blauw aan, Groen/ACOL uit).
Reden: Gebruikers kunnen DONT desgewenst activeren in `ConventionManagerView` zonder het standaard Multi-Landy profiel te verstoren.

### BID-S134-1
Status: actief
Bron: sessie 134
Besluit: In `src/engine/jsonBiddingEngine.ts` dwingt `controleerPerspectiefRollen` af dat de relatieve positie van openaar en doubleerder/volgbieder (`partner` vs. `lho`/`rho` tegenstander) overeenkomt met het perspectief van de regel.
Reden: voorkomt dat regex-patronen een bod van partner en tegenstander verwisselen.

### BID-S134-2
Status: actief
Bron: sessie 134
Besluit: In `overcalls.json` en `dont.json` is `-PAS$` verplicht gemaakt na partners doublet of volgbod, terwijl `responses.json` bij 1-kleuropeningen `(-(PAS|X))?$` ondersteunt.
Reden: maakt het onderscheid tussen `1D-X` en `1D-X-PAS` eenduidig.

### BID-S145-1
Status: actief
Bron: sessie 145
Besluit: Vier losse conventiefamilies (`rkcb`, `klassiek-blackwood`, `avarelli`, `gerber`) in aparte JSON-bestanden gemodelleerd in plaats van één gecombineerde `blackwood-rkc`-familie.
Reden: maakt onafhankelijke combinatie van Gerber met elk 4SA-systeem en schone wederzijdse uitsluiting tussen de drie 4SA-conventies mogelijk.

### BID-S145-2
Status: actief
Bron: sessie 145
Besluit: Backwards-compatibility voor `actieveFamilies["blackwood-rkc"]` in `isFamilieActiefVoorSysteem` afgehandeld zonder opgeslagen gebruikersprofielen destructief te herschrijven.
Reden: bestaande gebruikerssystemen in `localStorage` of geëxporteerde JSON-bestanden blijven direct foutloos werken als RKCB.

### BID-S146-1
Status: actief
Bron: sessie 146
Besluit: `zwakke-twee`, `zwakke-twee-5-6-ogust` en `muiderberg` ondergebracht in `exclusieveGroep: "twee-openingen"` terwijl `sterke-2klaver` onafhankelijk blijft.
Reden: voorkomt botsende 2♦/2♥/2♠-afspraken en maakt éénklikswissel mogelijk tussen de drie 2-openingstijlen.

### BID-S147-1
Status: actief
Bron: sessie 147
Besluit: `preempts` opgesplitst in `preempts-normaal` en `preempts-agressief` binnen `exclusieveGroep: "preempts"`, en legacy rule-ID's `preempt-3s-schoppen`, `preempt-3h-harten`, `preempt-3d-ruiten`, `preempt-3c-klaveren` behouden in `preempts-normaal.json`.
Reden: garandeert onderlinge uitsluiting zonder regressie op bestaande tests (`test/json-bidding-phase4.test.tsx`) of oude gebruikersprofielen.

### BID-S148-1
Status: actief
Bron: sessie 148
Besluit: Bestaande regel-ID's (`opening-1sa-15-17`, `opening-1sa-12-14`, `stayman-2c`, `jacoby-transfer-*`) en `legacyFamilieAliassen` behouden.
Reden: voorkomt dat bestaande gebruikersprofielen, `ruleOverrides` en `customRules` breken.

### BID-S149-1
Status: actief
Bron: sessie 149
Besluit: Bestaande regel-ID's `opening-1h-4krt`, `opening-1s-4krt` en `antw-1s-na-1cdh` behouden in `opening-1-vierkaart-hoog.json`, met `opening-1-kleur` in `legacyFamilieAliassen` en `isFamilieActiefVoorSysteem`.
Reden: backwards-compatibility voor opgeslagen gebruikersprofielen en bestaande custom rules zonder `disabledRuleIds`-hacks in standaardsystemen.

### BID-S150-1
Status: actief
Bron: sessie 150
Besluit: `strafdoublet-1sa`, `multi-landy` en `dont` delen `exclusieveGroep: "verdediging-1sa"`, met `standaardActief: false` op `strafdoublet-1sa` en prioriteit `88..84` op de 1SA-volgbiedingen.
Reden: bestaande profielen krijgen geen impliciet conflict en `jacoby-transfers` (92), `gerber` (90) en `kwantitatief-4sa` (89) blijven onaangetast bij 1-call tests zonder speler-tags.

### BID-S151-1
Status: actief
Bron: sessie 151
Besluit: `zwakke-sprongvolgbiedingen` en `intermediate-sprongvolgbiedingen` delen `exclusieveGroep: "sprongvolgbiedingen"`; intermediate vereist `11–14 HCP` of `9–14 HCP` met `zarPunten >= 26` en minstens 2 honneurs in de 6+/7+ kleur.
Reden: directe sprongvolgbiedingen op 2- en 3-niveau kunnen maar één betekenis hebben (zwak óf intermediate), en de combinatie HCP + Zar dekt zowel solide 11–14 handen als distributionele 9–10 HCP handen met Zar ≥ 26.

### BID-S152-1
Status: actief
Bron: sessie 152
Besluit: `uitkomenEnSignaleren` gebruikt de bestaande schema-velden `aanloopSignaal`, `afwerpSignaal` en `tellenSignaal`, en `actieveFamilies` gebruikt `"xy-sa"` (bestaande Two-Way Checkback familie-ID).
Reden: strikte naleving van `BiedSysteem` in `src/engine/biddingSchema.ts` en `src/data/bidding/families.json` zonder verzonnen sleutels (B7/B14).

### BID-S152-2
Status: actief
Bron: sessie 152
Besluit: `disabledRuleIds` schakelt uitsluitend botsende `inv-minor-*` en `1♣–1♦`-specifieke `rebids.json`-regels uit terwijl `inverted-minors`, `herbiedingen` en `xy-sa` actief blijven, en `btv-opening-1-amersfoort` / `btv-inverted-minors` krijgen `categorie: "1-niveau"`.
Reden: voorkomt dat standaard `1♣–1♦` (natuurlijk ruiten) of `inv-minor-rebid-2h-stopper`/`3sa` voorrang nemen op Amersfoort en Bridge TV Inverted Minors, terwijl hoofdstuk-1-indeling en 0 systeemconflicten behouden blijven.

### BID-S153-1
Status: actief
Bron: sessie 153
Besluit: `disabledRuleIds` uitgebreid met `rebid-opener-steun-3c/3d/3h-na-2c/2d/2h`, `rebid-opener-reverse-pas-3h` en `xy-sa-opener-2h/2s/2sa-na-2d-gf`.
Reden: voorkomt dat standaard `rebids.json` en `xy-sa.json` voorrang nemen op Bridge TV 2/1-herbiedingen, 15+ reverse-GF en Two-Way Checkback (Amersfoort + prioriteit voor 3-kaart steun), terwijl `detecteerSysteemConflicten` leeg blijft.

### BID-S153-2
Status: actief
Bron: sessie 153
Besluit: Custom families ingedeeld onder `categorie: "1-niveau"`.
Reden: sluit aan op `SYSTEEMKAART_HOOFDSTUKKEN[0].customCategorieen` in `src/engine/systemCardHelpers.ts`.

### BID-S154-1
Status: actief
Bron: sessie 154
Besluit: Conflicterende standaardregels (`rebid-stayman-na-2d-*`, `rebid-opener-jacoby-superaccept-*`, `minor-2s3c-*`) toegevoegd aan `disabledRuleIds` in `bridge-tv.json`.
Reden: geeft Bridge TV Smolen, agressieve `2♠→2SA` en `16–17` super-accepts prioriteit terwijl `detecteerSysteemConflicten` leeg blijft.

### BID-S154-2
Status: actief
Bron: sessie 154
Besluit: `btv-preempt-resp-3sa-na-3h` begrensd op `schoppen: { max: 4 }` en `btv-preempt-resp-3s/3h-nieuw-forcing` gezet op `prioriteit: 92`.
Reden: na een 3-niveau preëmpt moet een sterke 5+ kleur eerst forcing worden geboden boven `3SA`.

### BID-S155-1
Status: actief
Bron: sessie 155
Besluit: Standaardfamilies `michaels-unusual-2sa` en `multi-landy` op `false` gezet in `bridge-tv.json` en `overcall-2c/2d/2h` + `rkcb-6c/6d/6h/6s-heren` toegevoegd aan `disabledRuleIds`.
Reden: voorkomt botsingen met Bridge TV Michaels `(1♦)–3♦`, Landy `X`/`2♦`/`2♥`/`2♠`, de 6-kaart/14+ HCP-eis voor 2-niveau volgbiedingen en het van onderaf tonen van specifieke Heren na `5SA`, terwijl `detecteerSysteemConflicten` leeg blijft.

### BID-S155-2
Status: actief
Bron: sessie 155
Besluit: Advancer-cuebids (`(1♣)–1♥–(pas)–2♣` e.d.) in `btv-verdediging-competitief` voorzien van `biedFase: "volgbod"` en `prioriteit: 95`.
Reden: garandeert dat de vijandelijke kleur als fit-invite na een volgbod voorrang heeft boven algemene herbiedingsregels.

### BID-S156-1
Status: actief
Bron: sessie 156
Besluit: `setPaarBiedSystemen` gebruikt bij het hydrateren en instellen van actieve systeem-ID's in `UserPreferencesStore`.
Reden: werkt `systeemIdNZ` en `systeemIdOW` atomair bij zonder dat een tussenliggende `setActiefJsonSysteem`-aanroep het OW-systeem overschrijft.

### BID-S157-1
Status: actief
Bron: sessie 157
Besluit: `customFamilies` van het actieve `BiedSysteemProfiel` samengevoegd met `ALLE_BASIS_FAMILIES` in `bepaalBieding` en `vindMatchendeJsonRegel`, plus fallback naar `userBiddingSystemStore.haalSysteemOp(jsonId)` in `bridgeBiedSysteemDefinitieNaarJson`.
Reden: garandeert dat de speeltafel en biedengine alle custom families en regels van een extern systeem zoals Bridge TV (bijv. Amersfoort `1♣ – 1♦`) daadwerkelijk evalueren.

### BID-S158-1
Status: actief
Bron: sessie 158
Besluit: `BiddingTrace` en `createBiddingTrace` verrijkt met `systeemId`, `systeemNaam`, `isCustomSysteem`, `actieveFamilies` en resolutie tegen de samengestelde regel- en familieset (`voegSysteemRegelsSamen` + `customFamilies`).
Reden: garandeert dat elke trace weet onder welk systeem hij tot stand kwam en voorkomt dat een gematchte `customRule` (zoals Amersfoort `1♣ – 1♦`) in de trace wordt overschreven door een statisch `NBB_GROEN_*`-label of als kale ID wordt getoond.

### BID-S159-1
Status: actief
Bron: sessie 159
Besluit: Biedhints (`berekenBiedHint`) laten evalueren tegen het werkelijk actieve (custom) biedsysteem via `kiesBiedingMetTrace` en `voegSysteemRegelsSamen`.
Reden: garandeert dat hints onder Bridge TV conform Amersfoort/Transfer Walsh responderen (bijv. `1♦` op `1♣` met 4-kaart harten) in plaats van generieke standaardregels.

### BID-S161-1
Status: actief
Bron: sessie 161
Besluit: De dode procedurele functies in `biddingEngine.ts` worden pas in een latere dedicated opschoonsessie gesaneerd.
Reden: beheersbare diffs en strikte scheiding van scope conform Grondregel B3.

### BID-S162-1
Status: actief
Bron: sessie 162
Besluit: `normaliseerUitkomenEnSignaleren` garandeert 100% backwards compatibility voor oudere en externe JSON-bestanden door vrije tekst direct te parsen en omgekeerd gegenereerde tekst paraat te houden voor PDF-export.
Reden: voorkomt regressies bij import/export en bestaande toernooi-deals.

### BID-S164-1
Status: actief
Bron: sessie 164
Besluit: Alle dode procedurele biedfuncties zijn permanent verwijderd nu de modulaire JSON-biedengine (`bepaalBieding` / `bepaalBiedingMetJSON`) alle openingen, antwoorden en competitieve biedingen volledig dekt.
Reden: voorkomt dubbele code-paden en garandeert een schone, eenduidige declaratieve architectuur.

### BID-S164-2
Status: actief
Bron: sessie 164
Besluit: Tactische hulpfuncties zijn direct in `biddingEngine.ts` ondergebracht met ondersteuning voor kwetsbaarheid bij preëmpts.
Reden: behoudt robuuste ondersteuning voor natuurlijke openingen zonder externe legacy afhankelijkheden.

### BID-S165-1
Status: actief
Bron: sessie 165
Besluit: `berekenAgressieModifier` en `bepaalPreemptOpening` teruggebracht naar exact de drempels uit `docs/specs/03_TACTISCHE_HEURISTIEKEN_EN_PREEMPTS.md` (§2 & §3).
Reden: in Sessie 164 waren bij het inlinen vanuit het verwijderde `biddingTactics.ts` de gunstige `-2`-modifier en 4-kaart-hoog-controle weggevallen.

### BID-S168-1
Status: actief
Bron: sessie 168
Besluit: `smithEcho?: boolean` toegevoegd aan `UitkomenEnSignalerenConfig` (standaard `true` in NBB Biedermeijer Blauw en Bridge TV, `false` in Acol Standaard) en conform B6 de exacte object-assertion op `geimporteerd.uitkomenEnSignaleren` in `test/bridgeTvSystem.test.ts` uitgebreid met `smithEcho: true`.
Reden: die assertion verifieert de volledige genormaliseerde structuur van `bridge-tv.json`.

### BID-S175-1
Status: actief
Bron: sessie 175
Besluit: Het voorbeeldsysteem `examples/precision/precision.json` (`id: "modern-standard-precision"`, `basisSysteem: "vijfkaart-hoog"`) definieert zijn volledige Precision-structuur via 9 eigen `families` met hogere prioriteit dan de standaard 5-kaart hoog basisregels.
Reden: werkt zelfstandig in de modulaire JSON-biedengine zonder wijziging aan bestaande basisregels en vult alle 6 systeemkaart-hoofdstukken.

### BID-S175-2
Status: actief
Bron: sessie 175
Besluit: In `test/precisionSystem.test.ts` (Test 3) is `opener18Bal` gecorrigeerd van `♣ HV3` (21 HCP) naar `♣ V73` (exact 18 HCP).
Reden: rekenfout in de nieuw opgestelde testhand voor een 18 HCP `1♣`-opening (conform Grondregel B6).

### BID-S183-1
Status: actief
Bron: sessie 183
Besluit: `evaluerenConditie` delegeert direct naar `evalueerConditieMetReden(...).matched` zodat beslislogica en afwijzingsdiagnostiek één codepad vormen.
Reden: voorkomt logische drift tussen evaluatie en trace-uitleg.

### BID-S183-2
Status: actief
Bron: sessie 183
Besluit: `distributionPoints` en `totalPoints` op `HandEvaluationTrace` zijn optioneel op het TypeScript-interface (maar altijd gevuld door `evaluateHandForTrace`).
Reden: behoudt volledige type-compatibiliteit met bestaande testfixtures.

### BID-S189-1
Status: actief
Bron: sessie 189
Besluit: Het systeem heet **`NBB Standaard Hoog`** (`naam: "NBB Standaard Hoog"`, subtekst: `"Systeem met 5-kaart hoog openingen en 15-17 HCP SA"`, zonder extra attributieblok) en is onderdeel van `INGEBOUWDE_JSON_SYSTEMEN` in `src/data/bidding/index.ts` (en verwijderd uit `VOORBEELD_BIEDSYSTEMEN`).
Reden: de naam Standaard Hoog is copyright NBB en het systeem hoort als vast ingebouwd standaardsysteem op exact hetzelfde niveau en in dezelfde opmaak als `NBB Biedermeijer Groen` en `NBB Biedermeijer Blauw`.

### BID-S189-2
Status: actief
Bron: sessie 189
Besluit: In `bidding-systems/standaard-vijfkaart-hoog.json` openen 4-4 en 3-3 in `♣/♦` met `1♣` en opent `1♦` uitsluitend wanneer `♦ >= 4` én `♦ > ♣`.
Reden: conform het NBB systeemvoorschrift voor `NBB Standaard Hoog` opent zowel 3-3 als 4-4 in de lage kleuren (en 4-4-4-1 met singleton niet in `♣`) met `1♣`.

### BID-S189-3
Status: actief
Bron: sessie 189
Besluit: Smolen (`3♥`/`3♠` na `1SA – 2♣ – 2♦`) is ondergebracht als optionele conventiemodule `svh-smolen` in `customFamilies`.
Reden: maakt Smolen modulair in- en uitschakelbaar via `actieveFamilies["svh-smolen"]`.

### BID-S189-4
Status: actief
Bron: sessie 189
Besluit: De `2SA`-antwoorden op Zwakke Twee tonen bij 8–10 HCP zowel een Feature (`A`/`K`) als een Singleton (`max: 1`) in een zijkleur; Negatief Doublet geldt t/m `2♠`, `System On` t/m `2♣` na `1SA`, en RKC 1430 geldt op `4SA` en `5SA`.
Reden: overeenstemming met de `NBB Standaard Hoog` systeemkaart.

### BID-S191-1
Status: actief
Bron: sessie 191
Besluit: Checkback Stayman (`2♣` na `1x – 1♥/1♠ – 1SA`) is ondergebracht in `customFamilie` `club-checkback-stayman` (zonder `exclusieveGroep`), terwijl `checkback-uit`, `checkback-nmf` en `xy-sa` op `false` staan.
Reden: voorkomt een `exclusieveGroep`-conflict op de systeemkaart.

### BID-S191-2
Status: actief
Bron: sessie 191
Besluit: Landy `2♣` tegen `1SA` zit binnen `strafdoublet-1sa` (`strafdoublet-1sa-2c` uitgeschakeld, `club-landy-*` custom regels).
Reden: laat strafdoublet (`15+` HCP) en `2♣` (`2♦`-relais) conflictvrij samenwerken en passeert `controleerPerspectiefRollen`.

### BID-S191-3
Status: actief
Bron: sessie 191
Besluit: RKC Blackwood gebruikt `variant: "3041"` (0314), met prioriteit `96–97` voor 3-/4-niveau cuebids boven `rkcb-4sa-vraag` (`95`) en `club-rkcb-4sa-na-cuebid` (`98`).
Reden: voorkomt dat `4SA` directe cuebids op 3- en 4-niveau overschrijft vóór sleminteresse is uitgewisseld.

### BID-S196-1
Status: actief
Bron: sessie 196
Besluit: `multi2d-opening-sterke-sa` kreeg prioriteit `97` (boven `opening-2c-sterk` `95`) en `multi2d-opening-semiforcing-d`/`c` prioriteit `93`/`92`, alle geconditioneerd op `familieOptie`.
Reden: Alleen wanneer een gebruiker de optionele uitbreiding inschakelt opent 23–24 SA of semiforcing `♣`/`♦` als `2♦`; anders valt de engine automatisch terug op `2♣` sterk of een natuurlijke 1-opening.

### BID-S196-2
Status: actief
Bron: sessie 196
Besluit: `multi2d-resp-3h-converteerbaar` eist minstens 4-3 in `♥`/`♠` in plaats van 3-3.
Reden: Vlakke 4-3-3-3 handen met 0–10 HCP moeten via `2♥` (pass-or-correct) op het 2-niveau blijven en niet naar het 3-niveau springen.

### BID-S197-1
Status: actief
Bron: sessie 197
Besluit: Na `2♥`/`2♠` – `2SA` geldt het Nederlandse **Schema A**: `3♣` = minimum (`6–7 HCP`, onbekende minor; `3♦` vraagt minor, `3♥`/`3♠` NF sign-off), `3♦` = max (`8–10 HCP`) met `4+ ♦`, `3♥` = max (`8–10 HCP`) met `4+ ♣` (zowel na `2♥` als `2♠`).
Reden: Bevestigd door de domeinexpert conform Nederlandse clubstandaard.

### BID-S197-2
Status: actief
Bron: sessie 197
Besluit: Voor `4-4` in `♣/♦` is `sterksteLageKleur` als declaratieve `BiedConditie` toegevoegd (langste minor wint; bij `4-4` hoogste HCP; gelijk = `♦`).
Reden: Herbruikbaar in JSON-regels zonder code-workarounds.

### BID-S197-3
Status: actief
Bron: sessie 197
Besluit: Het `10 HCP`-gat is gedicht via `3♥`/`3♠` (`0–10 HCP`), `4♥`/`4♠` (`11–14 HCP` `3+` of distributioneel) en natuurlijke 6+-kaart `3♦`/`3♥`/`3♠` (`6–14 HCP`, NF).
Reden: Bevestigd door de domeinexpert (B15).

### BID-S197-4
Status: actief
Bron: sessie 197
Besluit: `FAMILIE_TWEEKLEUREN` blijft metadata-only (`regels: []`) en kernregels staan bovenaan `muiderberg.json`.
Reden: Backwards-compatibiliteit met `STANDAARD_BIEDERMEIJER_ROOD` en volledige weergave op de PDF-systeemkaart.

### BID-S197-5
Status: actief
Bron: sessie 197
Besluit: Twee nieuwe testasserties in `test/muiderbergConventie.test.ts` zijn hersteld: taalvariatie getest op `regel.beschrijving` i.p.v. eigennaam `"Muiderberg 2♥"`, en test-family `'eigen-twee'` geregistreerd in `customFamilies`.
Reden: Testopzet-correctie zonder domeineisen te verzwakken (B6).

### BID-S198-1
Status: actief
Bron: sessie 198
Besluit: `verdediging-multi-muiderberg` is geregistreerd met `standaardActief: false` en prioriteiten `110–115`.
Reden: Bestaande systeemprofielen blijven ongewijzigd totdat de speler de module activeert, en bij activatie krijgen de specifieke Multi/Muiderberg-verdedigingsregels voorrang boven generieke volgbiedingen.

### BID-S198-2
Status: actief
Bron: sessie 198
Besluit: Directe `2♥`/`2♠`-volgbiedingen op Multi `2♦` vereisen `honourKwaliteit: { minHonneurs: 2 }` (`prioriteit: 113`) vóór `vmm-multi-direct-x` (`prioriteit: 112`).
Reden: Conform Biedermeijer Rood 3 wordt een mottige 5-kaart hoog geweigerd voor `2♥`/`2♠`, terwijl een gebalanceerde `5332` hand (`13–15 HCP`) met een mottige 5-kaart hoog terugvalt op het dubbelzinnige doublet.

### BID-S199-1
Status: actief
Bron: sessie 199
Besluit: De conflictmatrix (`CONVENTIE_CONFLICT_MATRIX`) en catalogusopbouw (`bouwConventieCatalogus`) zijn gecentraliseerd in `src/engine/systemCardHelpers.ts`.
Reden: Zowel het Conventiescherm als `docs/bidding/CONVENTIE_CATALOGUS.md` gebruiken exact dezelfde conflictmatrix en groepering.

### BID-S199-2
Status: actief
Bron: sessie 199
Besluit: Een regressietest in `test/nbbRoodMultiMuiderbergSpellen.test.ts` verifieert dat `docs/bidding/CONVENTIE_CATALOGUS.md` identiek is aan `genereerConventieCatalogusMarkdown('nl')`.
Reden: Documentatie en JSON-regelset blijven gegarandeerd 100% synchroon zonder handmatig onderhoud.

### BID-S215-1
Status: actief
Bron: sessie 215
Besluit: `biddingAnalysis.ts` lokaliseert statische JSON-biedregels (`src/data/bidding/rules/*.json`) in runtime via `JSON_REGEL_VERTALINGEN` en gelokaliseerde familienamen en bewaart `taal` op `BiedAnalyse` voor taalveilige caching.
Reden: voorkomt Nederlandse lekken in EN/FR zonder bestaande JSON-bestanden te breken.

### BID-S218-1
Status: actief
Bron: sessie 218
Besluit: De advancer biedt na een informatiedoublet van partner altijd een kleur of SA (ook als passed hand en met 0–11 HCP), tenzij voldaan is aan een expliciete strafpasregel (10+ HCP met 5+ kaart en minimaal 2 honneurs in de vijandelijke kleur).
Reden: een informatiedoublet vraagt partner dwingend om een ongeboden kleur te kiezen; een passieve fallback-pas laat de tegenpartij onbedoeld een maakbaar gedoubleerd deelcontract (`1♥X`) spelen.

### BID-S218-2
Status: actief
Bron: sessie 218
Besluit: `info-double-antwoord-2d` (en `heropenings-doublet-antw-2d`) gebruikt `sterksteLageKleur: "ruiten"` op prioriteit 76 vóór `info-double-antwoord-2c` (prioriteit 75).
Reden: bij 4-4 in de lage kleuren kiest de advancer zo de sterkste lage kleur (`2♦` met `♦AKV6 ♣8652`, `2♣` met `♦9652 ♣AH84`).

### BID-S219-1
Status: actief
Bron: sessie 219
Besluit: Strikte uitsluiting van een neven-Aas of neven-Heer is in `gambling-3sa.json` gerealiseerd door `honourKwaliteit` (`A`, `H`, `V`, `B`/`T` in de lage kleur) te combineren met `aantalAzen: { min: 1, max: 1 }` en `aantalHeren: { min: 1, max: 1 }` in 1e/2e hand (`max: 2` Heren in 3e/4e hand).
Reden: omdat Aas en Heer verplicht in de dichte lage kleur zitten, garandeert het handtotaal wiskundig nul neven-Azen/-Heren in de overige kleuren.

### BID-S222-1
Status: actief
Bron: sessie 222
Besluit: De benchmark-runner normaliseert zowel Nederlandse (`3SA`, `4♠`, `5R`, `6K`, `Pas`, `Rondgepast`) als PBN-notaties (`3NT`, `4S`, `5D`, `6C`, `Pass`) naar canonieke PBN-strings en bepaalt het eindcontract via `isContractCompleted` en `extractFinalContract` (WBF Law 22 & Law 40).
Reden: garandeert eenduidige vergelijking tussen de bied-engine en PBN-referentiespellen.

### BID-S222-2
Status: actief
Bron: sessie 222
Besluit: Een `law-18a-pas-fallback` wordt in de benchmark als onbedoelde fallback geregistreerd wanneer een speler in de openingsfase met 12+ HCP past, wanneer een speler zonder tussenbod van RHO past op een forcing bod (`forcing-1-ronde` / `manche-forcing`) of doublet (`X`) van partner, of wanneer een antwoorder met 6+ HCP zonder tussenbod op een 1-niveau kleuropening past.
Reden: onderscheidt echte regelgaten in het biedsysteem van reguliere afsluitende passen aan het einde van de veiling.

### BID-S222-3
Status: actief
Bron: sessie 222
Besluit: De nulmeting-drempelwaarde in `test/biddingBenchmark.test.ts` is ingesteld op de gemeten nulmeting (`17/90` = 18.9% voor `NBB Standaard Hoog` en `22/90` = 24.4% voor `5-kaart Hoog / 2/1`).
Reden: borgt dat `npm test` groen blijft en voorkomt regressies terwijl de drempel in vervolgsessies stapsgewijs wordt verhoogd.

### BID-S223-1
Status: actief
Bron: sessie 223
Besluit: Een structureel forcing-vangnet (`forcing-vangnet-*`) vangt forcing-situaties op voordat `law-18a-pas-fallback` wordt gekozen en wordt volledig meertalig (NL/EN/FR) geregistreerd in `biddingRuleCatalog.ts`.
Reden: voorkomt onrealistische passen op `forcing-1-ronde` en `manche-forcing` biedingen zonder tussenbod.

### BID-S223-2
Status: actief
Bron: sessie 223
Besluit: Generieke RKCB-vervolgpatronen (`-3H-PAS`, `-3S-PAS`, `-4C/4D-PAS`) staan in `rkcb-4sa-vraag-vervolg` op prioriteit 92 met verplicht afsluitend `-PAS` en uitsluiting van directe tegenbiedingen.
Reden: voorkomt botsing met Bridge TV controlebiedingen (prio 93–96) en competitieve tussenbiedingen (zoals Maximaal Doublet).

### BID-S223-3
Status: actief
Bron: sessie 223
Besluit: `lightner-doublet` wordt in `controleerPerspectiefRollen` expliciet getoetst op een tegenstander (`lho`/`rho`) als laatste niet-pas bieder.
Reden: Lightner Doublet heeft `biedFase: "slem"` maar richt zich altijd op vijandelijke slemcontracten.

### BID-S224-1
Status: actief
Bron: sessie 224
Besluit: Strafdoubletten tegen `1SA` vereisen minimaal `16` HCP en kleurvolgboden op `1SA` vereisen 6+ kaart of 5-5 met kwetsbaarheidsafhankelijke honneurseis (NV `1+`, kwetsbaar `10+` HCP & `2+` honneurs).
Reden: voorkomt kansloze strafdoubletten met 15 HCP (zoals `BM-075`) en te lichte verstoringen op `1SA`.

### BID-S224-2
Status: actief
Bron: sessie 224
Besluit: `rkcb-4sa-vraag-vervolg` en de RKCB-antwoordregels sluiten Stayman/Jacoby `3♥`/`3♠`-invites, `1SA–2♣–2♦–4SA` kwantitatief en Zwakke 2 + `2SA`-relais uit.
Reden: voorkomt dat RKCB (prio 92) 15-HCP minimum-passes kaapt of kwantitatieve `4SA` als azenvraag behandelt.

### BID-S224-3
Status: actief
Bron: sessie 224
Besluit: Alle nieuwe en gewijzigde regels bevatten `{ nl, en, fr }` `naam` en `beschrijving` conform Grondregel B16 (`SA` in NL/FR, `NT` in EN).
Reden: directe 100% meertalige bieduitleg en systeemkaarten.

### BID-S225-1
Status: actief
Bron: sessie 225
Besluit: Ruitenbiedingen in `biedverloopPatroon` accepteren voortaan `(2R|2D)` / `(3R|3D)`.
Reden: `formatBiedverloop` formatteert ruiten als `R`, waardoor `2D`-regexen tijdens live-simulatie niet matchten.

### BID-S225-2
Status: actief
Bron: sessie 225
Besluit: Toevoegen van `comp-pas-na-straf-x` (`NL`/`EN`/`FR`) na `comp-straf-x-na-5c`.
Reden: een pas na partners strafdoublet op `5♣` (`BM-050`) is bewust strafpassen en geen ontbrekende regel (`law-18a-pas-fallback`).

### BID-S225-3
Status: actief
Bron: sessie 225
Besluit: Testdrempel voor `fit_hoog` in `test/sessie225BiddingUpgrade.test.ts` (regels 164–165) gecorrigeerd van `12` naar `7` conform B6.
Reden: `bidding-benchmark-100.json` bevat slechts 7 `fit_hoog`-spellen (`7/7` = 100%), waardoor `>= 12` wiskundig onmogelijk was door een kopieerfout vanuit `preempt`.

### BID-S225-4
Status: actief
Bron: sessie 225
Besluit: Alle nieuwe en gewijzigde regels zijn direct voorzien van `{ nl, en, fr }` vertalingen conform B16 (`SA` in NL/FR, `NT` in EN).
Reden: volledige meertalige bieduitleg aan tafel.

### BID-S226-1
Status: actief
Bron: sessie 226
Besluit: `rebid-opener-*`, `rebid-responder-*` en `btv-leb-reverse-*` perspectiefmatig afgeschermd op `openerRol`.
Reden: in competitieve veilingen zoals `1♦–(1♥)` of `1♦–Pas–1♠–(2♥)` matchte de regex voor een ongestoorde opener/responder-rebid op de verkeerde speler (`BM-078`, `BM-081`, `BM-087`).

### BID-S226-2
Status: actief
Bron: sessie 226
Besluit: In `standaard-vijfkaart-hoog.json` mogen Zwakke 2-openingen (`2♦`/`2♥`/`2♠`) met 6–9 HCP ook bij `Zar >= 26` openen mits er geen 4-kaart zijkleur is.
Reden: een 6-3-3-1 hand met 9 HCP (`BM-082`) viel anders tussen Zwakke 2 (`Zar <= 25`) en 1-opening (`10+ HCP`), terwijl een 6-4 hand (`BM-022`) terecht passeert voor een latere 1-opening.

### BID-S226-3
Status: actief
Bron: sessie 226
Besluit: `BM-077` (5 HCP 4-3-3-3 tegenover 1♣), `BM-082`, `BM-083` (4x Pass referentie in PBN tegenover 12 HCP 1♠-opening) en `BM-088` (15+9=24 HCP `5♣`) niet geforceerd in `bidding-benchmark-100.json`.
Reden: het verlagen van de 6 HCP antwoordgrens of 16 HCP invite-acceptatie zou standaard bieddiscipline op alle overige `1SA`- en 1-kleurspellen schaden.

### BID-S226-4
Status: actief
Bron: sessie 226
Besluit: Alle 20 nieuwe basisregels en 3 systeem-overrides zijn direct voorzien van `{ nl, en, fr }` vertalingen conform B16 (`SA` in NL/FR, `NT` in EN).
Reden: volledige meertalige bieduitleg en systeemkaartweergave.

### BID-S236-1
Status: actief
Bron: sessie 236
Besluit: `standaardActief: false` gebruikt voor `truscott-jordan-2sa`, actief gezet in `nbb-biedermeijer-blauw.json` en `false` in `nbb-biedermeijer-groen.json`, `acol-standaard.json`, `standaard-vijfkaart-hoog.json` en `nbb-standaard-hoog-clubspelers.json`.
Reden: behoudt ongewijzigd standaardgedrag voor basis-/clubprofielen (`club-truscott` en geen Truscott in SVH) terwijl Truscott overal schakelbaar is.

### BID-S236-2
Status: actief
Bron: sessie 236
Besluit: Enumreferenties (`BodType.Double`/`Redouble`), hand-HCP's (`12`/`15`/`16` HCP) en `bouwSysteemkaartPdfData`-aanroep (`{ taal }` + `families`) in `test/truscottConvention.test.ts` gecorrigeerd (Grondregel B6).
Reden: initiële testschets gebruikte niet-bestaande enum-/API-velden en te lage hand-HCP's.

### BID-S242-1
Status: actief
Bron: sessie 242
Besluit: Prioriteiten van het Montreal 4432 rebid-schema na `1♣ - 1♦` (`montreal-rebid-2c`: 89, `montreal-rebid-1sa`: 88) boven `rebid-opener-steun-2d-na-1c` (86) en `rebid-opener-sprongsteun-3d-na-1c` (87) geplaatst.
Reden: `1♦` is in Montreal 4432 een kunstmatige relay en belooft geen ruiten, waardoor opener nooit natuurlijk `2♦` mag steunen.

### BID-S242-2
Status: actief
Bron: sessie 242
Besluit: Vlakke `4333`-verdeling uitgesloten bij `rebid-opener-steun-2d-na-1c` en `rebid-opener-sprongsteun-3d-na-1c` in `rebids.json`.
Reden: buiten Montreal verkiest een gebalanceerde `4-3-3-3` hand na `1♣ - 1♦` het natuurlijke `1SA`-rebid boven een vlakke ruitenverhoging.

### BID-S244-1
Status: actief
Bron: sessie 244
Besluit: Distributionele opwaardering via `berekenEffectieveHcp` (vanaf 11 HCP met ≥ 28 Zar voor 1-openingen en 13–14 HCP met ≥ 31 Zar voor controlebiedingen) behoudt strikte vangrails voor 1SA en Zwakke Twee.
Reden: verbetert deelname op distributionele handen zonder evenwichtige of zwakke grenzen te verstoren.

### BID-S245-1
Status: actief
Bron: sessie 245
Besluit: Biedregels, JSON-condities en engine-code (`evaluator.ts`, `biddingEngine.ts`, `jsonBiddingEngine.ts`) ongemoeid gelaten en uitsluitend overzichts-/helpteksten in NL/EN/FR en aanvullende voorbeeldborden toegevoegd.
Reden: de Zar-weging was al op `Alpha 0.244` gevalideerd en bestaande voorbeelden mochten niet worden overschreven.

### BID-S246-1
Status: actief
Bron: sessie 246
Besluit: `landy`, `cappelletti` en `drury` toegevoegd met `standaardActief: false` en `landy`/`cappelletti` opgenomen in `VERDEDIGING_1SA_FAMILIE_IDS` én `CONVENTIE_CONFLICT_MATRIX`.
Reden: bestaande NBB/Acol-profielen blijven ongewijzigd en gebruikers kunnen per 1SA-verdediging exclusief kiezen.

### BID-S246-2
Status: actief
Bron: sessie 246
Besluit: `drury-opener-*` in `jsonBiddingEngine.ts` en `landy-*`/`cappelletti-*`/`drury-*` in `tracing.ts` expliciet gekoppeld.
Reden: openaar-herbiedingen na Drury mogen uitsluitend voor de openaar gelden en de Biedinspector toont zo de daadwerkelijke conventieregel i.p.v. het generieke volgbod-label.

### BID-S247-1
Status: actief
Bron: sessie 247
Besluit: `transfer-walsh-1c` en `twee-over-een-gf` toegevoegd met `standaardActief: false` en unieke `exclusieveGroep`-waarden.
Reden: ingebouwde NBB/Acol-profielen blijven ongewijzigd groen terwijl externe 2/1-profielen deze direct vanuit de standaardbibliotheek kunnen activeren.

### BID-S247-2
Status: actief
Bron: sessie 247
Besluit: Openaar-acceptaties `tw1c-rebid-*`, `2o1-jacoby-rebid-*`, `niemeijer-na-4c-4d` en `niemeijer-na-4d-4h` expliciet afgeschermd op `openerRol === 'eigen'` in `jsonBiddingEngine.ts` en behouden in `tracing.ts`.
Reden: voorkomt dat tegenstanders of antwoorder openaar-rebids triggeren en behoudt de exacte conventie-uitleg in de Biedinspector.

### BID-S248-1
Status: actief
Bron: sessie 248
Besluit: `sef-sterke-opening`, `benji-2c-2d` en `sterke-2klaver` samengebracht in `exclusieveGroep: "sterke-2-openingen"` (en `roudi` in `"checkback-1sa"`).
Reden: voorkomt dat twee sterke 2-openingssystemen of checkback-conventies elkaar overlappen wanneer externe SEF- of Benji-profielen geactiveerd worden.

### BID-S248-2
Status: actief
Bron: sessie 248
Besluit: Schakeloptie `twee-over-een-gf.opties.kracht` geïmplementeerd als conditionele override in `voegSysteemRegelsSamen` in plaats van aparte duplicaatregels.
Reden: houdt de 16 basisregels in `twee-over-een-gf.json` eenduidig en garandeert één bron van waarheid voor zowel MF (12+) als Acol 1-ronde-forcing (10+).

### BID-S249-1
Status: actief
Bron: sessie 249
Besluit: Alle 7 systeem-JSON's gestandaardiseerd op `customRules` (`schemaVersie: 1`) en overtollige `customFamilies` vervangen door de 66 standaardbibliotheekfamilies + `ruleOverrides`.
Reden: elimineert gedupliceerde conventieregels en borgt één bron van waarheid.

### BID-S252-1
Status: actief
Bron: sessie 252
Besluit: Inventarisatie van alert- en systeemteksten vastgelegd als basis voor Sessie 253.
Reden: Grondregel B16 vereist volledige meertaligheid (NL, EN, FR) zonder hardcoded Nederlandse strings in de biedmotor.

### BID-S253-1
Status: actief
Bron: sessie 253
Besluit: Built-in conventies en alerts in biddingEngine.ts 3-talig gemaakt via MeertaligeBiedTekst { nl, en, fr }.
Reden: garandeert dat alert-uitleg aan tafel consistent meeschakelt naar de gebruikerstaal (NL/FR: SA, EN: NT) conform Grondregel B16.

### BID-S253-2
Status: actief
Bron: sessie 253
Besluit: Canoniek BiedSysteem-schema gehandhaafd met naam (string) + naamI18n ({ nl, en, fr }) in alle 7 systeem-JSONs, en test/sessie253 bewust gecorrigeerd (Grondregel B6).
Reden: UserBiddingSystemStore.importeerSysteemUitJson en bestaande systeemtests vereisen naam als niet-lege string; naamI18n verzorgt de 3-talige UI/PDF-weergave.

### BID-S253-3
Status: actief
Bron: sessie 253
Besluit: Stayman 2♣ uitleg in stayman-klassiek.json behoudt "Stayman 2♣" in NL/EN/FR.
Reden: borgt herkenbare conventienaam in biedanalyse en tafelalerts.

### BID-S253-4
Status: actief
Bron: sessie 253
Besluit: formatBiedverloop, controleerPerspectiefRollen en bepaalBiederRol ondersteunen zowel Bieding-objecten als strings.
Reden: robuuste evaluatie van biedverlopen ongeacht het dataformaat.

### BID-S296-1
Status: actief
Bron: sessie 296
Besluit: `valideerNbbBscHom2025` in `src/engine/bidding/nbbBscHomValidator.ts` filtert actieve JSON-regels op effectieve `familieKeuzes` (met fallback naar `BiedFamilie.opties[].standaard`) en toetst het 2025 1♣-criterium tegen de volledige prioriteitsgesorteerde 1-niveau openingstabel.
Reden: voorkomt fout-positieven op inactieve Multi-opties en op standaard Better Minor / Montreal / Bridge TV 1♣-openingen waar 1♦/1♥/1♠ hogere prioriteit hebben.

### BID-S312-1
Status: actief
Bron: sessie 312
Besluit: `opening-2c-sterk` uitgebreid met speelkracht-tak (`hcp >= 16`, `7+ ♠/♥`, `speelslagen >= 9`, `verliezers <= 4`, `aantalAzen >= 2`), vervolg-cuebids na `4♣`/`4♦` toegevoegd en de RKCB groot-slemladder uitgebreid met `rkcb-5sa-herenvraag-alle-keycards` en `6♥` derde-ronde vraag (`7♠` bij `♥V` of `≤ 2 ♥`, anders `6♠`).
Reden: laat sterke 1-kleurenspelers via `2♣` openen en voorkomt passieve `4♠`/`6♠`-afsluitingen.

### BID-S313-1
Status: actief
Bron: sessie 313
Besluit: Na `1♥ - 4♦` (splinter) waardeert een openaar met 13–16 HCP, 6+ ♥ (Zar ≥ 30, ≤ 6 LTC), ♣-controle (`♣A`/`♣H`) en zonder verspilde `♦H`/`♦V` zijn hand op naar een `5♣`-controlebod richting `6♥`.
Reden: alle honneurs van de openaar werken op volle kracht tegenover partners singleton ruiten, zodat klein slem `6♥` niet gemist mag worden door de 8–14 HCP afzwaai.

### BID-S314-1
Status: actief
Bron: sessie 314
Besluit: Na een 2-niveau volgbod (`1♥ – 2♦ – Pas`) biedt advancer met 6–9 HCP en een 6+-kaart hoog (min. 1 honneur) `2♠` of `2♥` (`advancer-nieuwe-kleur-2s-6kaart` / `2h-6kaart`), waarna de volgbieder met 14+ HCP en 3+-kaart steun naar `4♠` verhoogt (`overcall-rebid-4s-na-advancer-2s`) —
Reden: Een 6-kaart hoge kleur heeft voldoende speelkracht om op 2-niveau getoond te worden boven passen of `2SA`.

### BID-S314-2
Status: actief
Bron: sessie 314
Besluit: Na een informatiedoublet (`1♣/1♦/1♥ – X – Pas`) springt antwoorder met 6–10 HCP en een 6+-kaart ♠ inviterend naar `3♠` (`info-double-antwoord-sprong-3s-6kaart`) en verhoogt de doubleerder met 13+ HCP en 3+ ♠ naar `4♠` (`info-double-opener-4s-na-3s`) —
Reden: De speelkracht van een 6-kaart ♠ rechtvaardigt `3♠` boven een passief `1SA`-antwoord.

### BID-S314-3
Status: actief
Bron: sessie 314
Besluit: In `bepaalPartnerForcingStatus` en `bepaalForcingVangnetBieding` worden `openingsantwoord`-regels gefilterd als de tegenpartij opende en worden 6+-kaart kleuren uitgesloten van `isSemiGebalanceerd` —
Reden: Voorkomt dat een niet-forcing `2♦`-volgbod als forcing 2/1-antwoord wordt behandeld en dat een `6-2-2-3`-hand in `2SA` (`forcing-vangnet-sa`) belandt.

### BID-S316-1
Status: actief
Bron: sessie 316
Besluit: `opening-2c-sterk` gebruikt speelslagen en verliezers (`7+` kaart met `>= 9` PT / `<= 4` LTC of `6-5` met `>= 8.5` PT / `<= 3` LTC, `>= 2` Azen) —
Reden: dit generaliseert sterke verdelingshanden symmetrisch naar beide hoge kleuren en voorkomt oprekken naar reguliere `18 HCP` `5/6`-kaarthanden.

### BID-S316-2
Status: actief
Bron: sessie 316
Besluit: `rkcb-6h/6s-geen-buitenheer-na-5sa` (`prioriteit: 95`) toegevoegd voor systemen met specifieke heren-antwoorden op `5SA` —
Reden: in systemen die het algemene aantal heren niet op `5SA` tonen (zoals `5-kaart Hoog / 2/1` op `BM-061`), voorkomt dit dat antwoorder op het forcerende `5SA`-bod past.

### BID-S318-1
Status: actief
Bron: sessie 318
Besluit: Centrale default voor app én benchmark-runner vastgelegd op `nbb-standaard-hoog-clubspelers` met `actiefInlineJsonSysteem = null` —
Reden: elimineert stille divergentie tussen `actiefSysteemIdNZ` en legacy inline-systeem en zet beide op moderne 5-kaart hoog (1SA 15–17, sterke 2♣, zwakke tweeën, splinters, RKCB).

### BID-S319-1
Status: actief
Bron: sessie 319
Besluit: Acceptatiedrempel op onbetwiste limit-raise (`1M–3M`) op **28+ Zar** (of 14+ HCP / 6+ troef / ≤6 verliezers) gezet —
Reden: houdt vlakke 12 HCP 5-3-3-2 handen met twee azen (27 Zar, `BM-012`) in 3M terwijl distributieve 12 HCP handen (Bord #12) wél 4M bieden.

### BID-S319-2
Status: actief
Bron: sessie 319
Besluit: Alle nieuwe regels in de gedeelde modulaire regelsets geplaatst i.p.v. systeem-overrides —
Reden: werkt uniform door over NBB Standaard Hoog en verwante 5-kaart-hoog-profielen zonder bord-specifieke hacks.

### BID-S320-1
Status: actief
Bron: sessie 320
Besluit: Systeemkenmerken afleiden uit de effectieve systeemkaart i.p.v. systeem-ID's —
Reden: werkt automatisch voor elk ingebouwd en extern JSON-systeem.

### BID-S320-2
Status: actief
Bron: sessie 320
Besluit: `klassiek-blackwood-6c/6d-afronding` `hcp.min` verlaagd van `14` naar `12` (conform `rkcb.json`) —
Reden: distributieve 13 HCP handen na `4♣/4♦–4SA` vallen niet stil op 5-niveau.

### BID-S321-1
Status: actief
Bron: sessie 321
Besluit: `rebid-2c-2d-3d-3s/3h` op prioriteit `91` (onder `4♦`-slemfit op `92`, boven `5♦` op `90`) —
Reden: behoudt `BM-037` (`7♦`) terwijl zwakke 5-kaart ♠-handen zonder Aas niet blind `5♦` springen.

### BID-S321-2
Status: actief
Bron: sessie 321
Besluit: `overcall-2s/2h-na-zwak` op 6+ kaart en `advancer-comp-*` zonder `X` —
Reden: voorkomt overbieden van vlakke 5-3-3-2 handen (`BM-002`) en behoudt negatief-doublet-lijnen (`BM-021`, `BM-078`).

### BID-S324-1
Status: actief
Bron: sessie 324
Besluit: Sandwich-advancerregels gebruiken prefix `volg-sandwich-advancer-*` i.p.v. `advancer-*` —
Reden: `jsonBiddingEngine.ts` vereist bij `advancer-*` dat het eerste niet-pasbod van partner komt, wat bij een sandwich-volgbod niet geldt.

### BID-S324-2
Status: actief
Bron: sessie 324
Besluit: `rebid-opener-accept-limit-4s/4h` behoudt `zarPunten >= 28` zonder `5332`-uitsluiting —
Reden: behoudt de bestaande Sessie-320 systeemkaartcontracten (B6) zonder regressie op `1♠–3♠`.

### BID-S325-1
Status: actief
Bron: sessie 325
Besluit: `kwantitatief-4sa` behoudt prioriteit `89` onder `gerber-4c-sa` (`90`) —
Reden: wanneer Gerber actief is gaat `4♣` azenvraag vanaf 15 HCP voor; zonder Gerber of onder 15 HCP (na `2SA`) fungeert `4SA` als kwantitatieve slemuitnodiging.

### BID-S325-2
Status: actief
Bron: sessie 325
Besluit: `cuebid-vervolg-4s-na-4cd` boven `4♥` vereist `11+ HCP`, `10 HCP met ≤7 verliezers`, `2+ Azen` of een `2♣`-opening —
Reden: een controlebod boven `4♥` dwingt naar het 5-niveau en wordt met een vlakke `4333` 10 HCP minimumhand (8 verliezers) afgewezen naar `4♥`.

### BID-S328-1
Status: actief
Bron: sessie 328
Besluit: `tweeOverEenForcing` en `eenSaBereik` sturen de 2/1-manchegrens en Jacoby-invitatiegrens direct vanuit de actieve systeemkaart —
Reden: volledig systeemkaart-onafhankelijk.

### BID-S328-2
Status: actief
Bron: sessie 328
Besluit: `takeout-double-sterk-17plus` vereist `max 4` in beide hoge kleuren en `rebid-responder-accept-3s/3h-na-1sa` behoudt `7+ HCP` met `2+` troef —
Reden: voorkomt regressie op `BM-041` en S310.

### BID-S329-1
Status: actief
Bron: sessie 329
Besluit: `rebid-responder-3s/3h-slem-na-2o1` afschermen op `tweeOverEenForcing: "manche-forcing"` —
Reden: in `1-ronde-forcing` blijft `3M` eenduidig inviterend zodat vlakke minima kunnen passen zonder `15+ HCP`-manches te missen.

### BID-S329-2
Status: actief
Bron: sessie 329
Besluit: Sterk informatiedoublet (`18+ HCP`) met 5-kaart hoog beperken tot uitpaspositie (`-PAS-PAS`) —
Reden: verhelpt uitpas-passes na `1♣–Pas–Pas` zonder `BM-041` in directe positie te verstoren.

### BID-S330-1
Status: actief
Bron: sessie 330
Besluit: 2/1 Vierde Kleur beperken tot `15+ HCP` (met fitte slem-interesse) of handen zonder alternatieve manchekeuze (`12+ HCP`), plus forcing-borging in `bepaalPartnerForcingStatus` —
Reden: behoudt snelle `4♠` bij `12–14 HCP` en voorkomt pas op `2♥`.

### BID-S330-2
Status: actief
Bron: sessie 330
Besluit: Biedinspector-regelmatching op `selectedBid` tegen `kandidaatRegels` —
Reden: voorkomt verkeerde toeschrijving (`4♠`) bij een afwijkend menselijk conventiebod (`2♥`).

### BID-S333-1
Status: actief
Bron: sessie 333
Besluit: Jacoby 2SA-kortteherbiedingen uitsluiten uit generieke RKCB-vervolgregels (`rkcb-4sa-vraag-vervolg`, `club-rkcb-4sa-na-cuebid`) —
Reden: verspilde-honneur-controle in dedicated Jacoby-vervolgregels voorkomt overbieden met H/V tegenover partners singleton.

### BID-S339-1
Status: actief
Bron: sessie 339
Besluit: `rebid-responder-2h-forcing-na-1c-1d-2c` en `rebid-responder-2d-forcing-na-1c-1hs-2c` als `1`-ronde forcing zonder `transfer-walsh-1c` —
Reden: voorkomt passen door `12+`/`16+` HCP handen op `2♣` terwijl `6–9` HCP en Transfer Walsh behouden blijven.

### BID-S339-2
Status: actief
Bron: sessie 339
Besluit: `bepaalVastgesteldeTroef` negeert `4♥`/`4♠` cuebids na tweezijdige `♣`/`♦`-fit + 4-niveau slembod en `rkcb-queen-resp-*` vereist `troefKleur` —
Reden: voorkomt dat cuebids vóór `4SA` de troefkleur of Queen Ask kapen.

### BID-S340-1
Status: actief
Bron: sessie 340
Besluit: Competitieve `2♠`-vervolgregels (`comp-opener-*-na-2s-vrij` / `comp-resp-*-na-2s-3*`) met aparte `4♣`/`4♦`-slemsteun (`16+` HCP) en `3SA`/`3♠`/`Pas`-grenzen —
Reden: bereikt slem op `db3` #9 zonder zwakke vrijbiedingen (`9–10` HCP) of stoppers op te jagen.

### BID-S340-2
Status: actief
Bron: sessie 340
Besluit: `rebid-responder-accept-3s-4s-na-sprong` / `3h-4h` naar `8+` HCP + `13–14` HCP / `31+` Zar cuebids en Queen Ask —
Reden: dicht het `12–14` HCP-gat zonder niet-slemwaarden naar 5-niveau te duwen.

### BID-S351-1
Status: actief
Bron: sessie 351
Besluit: `bepaalPartnerForcingStatus` filtert `condities.troefKleur` tegen `bepaalVastgesteldeTroef` —
Reden: voorkomt dat RKCB-antwoorden voor een andere troefkleur (`5♠` voor ♦) het `forcing-vangnet` op een `5♠`-signoff activeren.

### BID-S351-2
Status: actief
Bron: sessie 351
Besluit: Alle nieuwe en bijgewerkte JSON-biedregels zijn voorzien van volledige NL/EN/FR-teksten (`NT` in EN, `SA` in NL/FR) —
Reden: verplichte meertaligheid conform Grondregel B16.

### BID-S351-3
Status: actief
Bron: sessie 351
Besluit: Testaanpassingen (B6): in `sessie351BiedVerbeteringen.test.ts` twee synthetische testinvoerfouten hersteld (`AJ63`→`AQ63` met 9 biedingen; `T94`→`J94` voor 10 HCP), en in `sessie341CommunicatieOphoudenEnGevaarlijkeHand.test.ts` `s321` Bord #31 losgekoppeld van de historische `3SA`-biedfout via expliciete `GameTable.startBiedfase`-veiling —
Reden: het PBN-referentiecontract is `4♠` (West) en wordt sinds S351 correct geboden, terwijl de `3SA`-kaartspelcontrole onverzwakt behouden blijft.

### BID-S352-1
Status: actief
Bron: sessie 352
Besluit: Checkback `2♣`-antwoorden in `nbb-standaard-hoog-clubspelers.json` onder `customRules` opgenomen i.p.v. het globale `checkback-nmf.json` aan te passen —
Reden: behoudt de bestaande NMF-conventie voor overige systeemkaarten zonder ongewenste neveneffecten.

### BID-S352-2
Status: actief
Bron: sessie 352
Besluit: 2-over-1 `3♠`/`3♥` slemtry op `17+` HCP (`hogeKleurLengte: 5`) resp. `18+` (`4`) en `forcing-vangnet` 4-kaart-eis beperkt tot `niveau <= 2` —
Reden: voorkomt overbieden met 16 HCP en borgt zowel `sessie320`/`sessie330` als `1♥–3♥–3♠` cuebids (`sessie337`).

### BID-S352-3
Status: actief
Bron: sessie 352
Besluit: Volledige NL/EN/FR-meertaligheid (`NT` in EN, `SA` in NL/FR) en `CONVENTIE_CATALOGUS.md` synchroon bijgewerkt —
Reden: verplichte meertaligheid en documentatiesync conform Grondregel B16 en B8.

### BID-S353-1
Status: actief
Bron: sessie 353
Besluit: `rebid-responder-3h-slem-na-2o1-2h` en `3s` gekoppeld gehouden aan `tweeOverEenForcing: "manche-forcing"` —
Reden: in 1-ronde-forcing systemen is `1M–2m–2M–3M` inviterend (`sessie329`), terwijl `1M–1♠/2m–3M` in alle systemen sleminteresse met `4SA` toelaat.

### BID-S353-2
Status: actief
Bron: sessie 353
Besluit: `rebid-opener-3sa-na-1h-1s-2d-3c` op prioriteit `89` gezet onder `fsf-opener-3h-na-1h-1s-2d-3c` (`91`) en `rebid-opener-4s-na-1h-1s-2d-3c` (`90`) —
Reden: behoudt 4e-kleur-prioriteit (`BM-026` -> `6♦`) en voorkomt passen zonder 4e kleur.

### BID-S353-3
Status: actief
Bron: sessie 353
Besluit: Volledige NL/EN/FR-meertaligheid (`NT` in EN, `SA` in NL/FR) en `CONVENTIE_CATALOGUS.md` synchroon bijgewerkt —
Reden: conform Grondregel B16 en B8.

### BID-S354-1
Status: actief
Bron: sessie 354
Besluit: Vlakke 5332/4432/4333 handen met 13 HCP en 7 verliezers passen op limit-raise `1M–3M` —
Reden: voorkomt overbieden op vlakke minima waar Zar 28 uitsluitend door azen werd bereikt.

### BID-S354-2
Status: actief
Bron: sessie 354
Besluit: `openaar14Hcp` in `sessie320` hersteld naar daadwerkelijk 14 HCP (`♦V` i.p.v. `♦B`) conform functienaam en commentaar —
Reden: per B6, de hand telde 13 HCP en leunde op Zar 28, wat botste met het passen van vlakke 13 HCP-minima.

### BID-S354-3
Status: actief
Bron: sessie 354
Besluit: RKCB 4SA na `2SA–3♣–3♥/3♠` eenduidig ontkoppeld van kwantitatieve 4SA na `3♦` —
Reden: na een gevonden 4-4 fit in een hoge kleur is 4SA altijd RKCB, geen invité voor 6SA.

### BID-S354-4
Status: actief
Bron: sessie 354
Besluit: Volledige NL/EN/FR-meertaligheid voor alle regels (`NT` in EN, `SA` in NL/FR) synchroon vastgelegd —
Reden: conform Grondregel B16 en B8.

### BID-S359-1
Status: actief
Bron: sessie 359
Besluit: `rkcb-7s-na-5sa-heren` en `rkcb-7h-na-5sa-heren` reageren nooit op `6M` en `rkcb-7h` vereist `19+ HCP` na `6♦` —
Reden: `6M` kan in specifieke-heren-systemen (`BM-061`/`BM-068`) "geen buitenheer" zijn en `db1 #13` moet met `17 HCP` en enkele `♠K` in `6♥` blijven.

### BID-S359-2
Status: actief
Bron: sessie 359
Besluit: Quantitative `4SA` na `1♥–1♠–2♣–2♦–2♥` expliciet uitgesloten van RKCB-antwoorden —
Reden: voorkomt verwarring van kwantitatief `4SA` met Blackwood (`db1 #26`).

### BID-S359-3
Status: actief
Bron: sessie 359
Besluit: Versie bijgewerkt naar `Alpha 0.359` (`2026-12-12`) —
Reden: verplichte sessie-versieverhoging conform B16 en B17.

### BID-S378-1
Status: actief
Bron: sessie 378
Besluit: `APP_VERSION` blijft `Alpha 1.0.0` terwijl `APP_SESSION` doortelt naar `378` (B17) —
Reden: Fase 1 werkt richting `Alpha 1.1.0` en behoudt groene regressietests totdat de volledige 1.1.0-feature (incl. UI-fase) gereed is.

### BID-S378-2
Status: actief
Bron: sessie 378
Besluit: Totaalpunten in `customConventionsEvaluator.ts` gebruiken `hcp + lengtepunten + distributiepunten` —
Reden: 100% consistent met `jsonBiddingEngine.ts`.

### BID-S378-3
Status: actief
Bron: sessie 378
Besluit: Voorafgaande passen vóór de opening worden genegeerd bij `auctionSequence`-matching tenzij de regel zelf met `Pass` begint —
Reden: conventies zoals Stayman (`["1NT", "Pass"]`) werken zo ongeacht de positie van de opener.

### BID-S378-4
Status: actief
Bron: sessie 378
Besluit: Regressietest-fixture in `test/sessie378ModulaireConventies.test.ts` bewust gecorrigeerd (B6) —
Reden: een 5-3-3-2 met 15 HCP opent in NBB Standaard Hoog correct `1SA`; beide gevallen (`1SA` voor 5-3-3-2 en `1♠` voor ongebalanceerde 5-4-3-1) worden nu getoetst.

### BID-S380-1
Status: actief
Bron: sessie 380
Besluit: `negeerActieveCustomConventions?: boolean` toegevoegd aan `NatuurlijkBiedOpties` —
Reden: garandeert dat de sandbox-terugval naar de standaard biedengine 100% geïsoleerd is van de globale sessie-conventies.

### BID-S382-1
Status: actief
Bron: sessie 382
Besluit: Competitieve opener-rebidregels ondergebracht in `overcalls.json` (`familieId: "volgbieden"`, prefix `comp-opener-`) —
Reden: Precision schakelt `herbiedingen` uit, terwijl `volgbieden` in alle 7 systeemkaarten draait en `controleerPerspectiefRollen` op `openerRol === 'eigen'` filtert.

### BID-S382-2
Status: actief
Bron: sessie 382
Besluit: `sterkeEenKlaver: false` op natuurlijke `1♣` 2-niveau SA-/3♣-regels —
Reden: behoudt onafhankelijkheid van Precision's kunstmatige sterke `1♣`.

### BID-S385-1
Status: actief
Bron: sessie 385
Besluit: `le-sef` geregistreerd onder `categorie: "internationaal"` (`secundair: true`) met basisfamilies, `ruleOverrides` en 25 SEF-`customRules` —
Reden: naadloze aansluiting op het modulaire JSON-biedsysteem zonder bestaande systeemkaarten aan te raken.

### BID-S385-2
Status: actief
Bron: sessie 385
Besluit: `valideerNbbBscHom2025` accepteert natuurlijke `1♣`/`1♦`-openingen vanaf 3 gegarandeerde kaarten in eigen kleur —
Reden: Le SEF `1♦` (4+ ♦ of `4-4-3-2`) garandeert altijd minstens 3 ruiten.

### BID-S386-1
Status: actief
Bron: sessie 386
Besluit: `controlsMin` en `controlsMax` (`0..12`) toegevoegd aan `ConventionRuleWhen` in `src/types/customConventions.ts` en geëvalueerd op `beoordeling.controls` —
Reden: Aas = 2 / Heer = 1 laat zich zonder dubbeltelling en zonder aparte regel per Aas/Heer-combinatie exact uitdrukken en blijft ook bruikbaar voor andere gebruikerconventies.

### BID-S387-1
Status: actief
Bron: sessie 387
Besluit: `Biedagressiviteit` past alleen drempels aan voor vrijwillige 1-niveau kleuropeningen, krappe 1-/2-niveau kleurvolgbiedingen en uitpas-heropeningen, en doet exact niets bij `'normal'` —
Reden: duidelijke handen, SA-bereiken, conventies en bestaande regressietests blijven 100% ongewijzigd.

### BID-S388-1
Status: actief
Bron: sessie 388
Besluit: Nieuwe biedregels (Power Double, Jacoby tweekleuren, `1M-(3X)`, RKCB `♦/♣`) drietalig (`nl`/`en`/`fr`) en systeem-agnostisch toegevoegd —
Reden: B16-compliance zonder regressie op `bidding-benchmark-100.json`.

### BID-S389-1
Status: actief
Bron: sessie 389
Besluit: Kwantitatieve 4SA en accept/pas na 2SA Stayman beperkt tot `(3R|3D)` en antwoorder met 11+ HCP zonder fit biedt direct `6SA` (`BM-062`); `test/sessie336MiddenspelStripPimcEnSlag4Dds.test.ts` accepteert `[4, 6]` (B6) —
Reden: herstelt BM-062 en behoudt 4SA RKCB na 3♥/3♠ (`db1 #18`).

### BID-S392-1
Status: actief
Bron: sessie 392
Besluit: `distributie: "laag-hoog-even"` behouden naast `tellenStijl: "laag-even"` —
Reden: canonieke engine-enum in `biddingSchema.ts`/`playPipeline.ts` voor laag = even.

### BID-S392-2
Status: actief
Bron: sessie 392
Besluit: `test/bridgeTvSystem.test.ts` (B6) bijgewerkt van `smithEcho: true` naar `false` —
Reden: Smith Echo staat niet in Bridge TV v1.12.

### BID-S392-3
Status: actief
Bron: sessie 392
Besluit: Landy `(1SA)-X` op `min: 16` HCP gehouden (conform BM-075 in `sessie224OneNtUpgrade.test.ts`) en Gambling 3SA op `aantalAzen: 1, aantalHeren: 1` (totaal in hand = AK in dichte lage kleur, 0 zij-A/H) —
Reden: conform engine-semantiek en B6.

### BID-S393-1
Status: actief
Bron: sessie 393
Besluit: `GAMBLING_3NT_OPEN_C` op expliciete zij-A/H uitsluiting (`not.anyOf`) gezet i.p.v. `aantalAzen: 1`/`aantalHeren: 1` —
Reden: directe weergave van "geen zij-Aas of -Heer".

### BID-S393-2
Status: actief
Bron: sessie 393
Besluit: `'laag-even'` ondersteund in `UitkomstDistributieSignaal` en `test/sessie392BridgeTvAudit.test.ts` (B6) bewust bijgewerkt van `'laag-hoog-even'` naar `'laag-even'` —
Reden: expliciete afstemming op Bridge TV v1.12 ("laag is even").

### BID-S393-3
Status: actief
Bron: sessie 393
Besluit: Verdedigingsconventies opgesplitst naar `landy`, `michaels-unusual-2sa`, `lebensohl`, `negatief-doublet` en `volgbieden` met behoud van `btv-verdediging-competitief` na eigen opening —
Reden: herkenbare losse conventies zonder regressie in systeemkaart-compatibiliteit.

### BID-S395-1
Status: actief
Bron: sessie 395
Besluit: `sterke-2d-relais` zonder `exclusieveGroep` geregistreerd (vrij combineerbaar met `sterke-2klaver` en `zwakke-twee` voor `2♥`/`2♠`) met gerichte conflictcheck tegen andere kunstmatige `2♦`-conventies (`multi-2d`, `benji-2c-2d`, `sef-sterke-opening`, `zwakke-twee-5-6-ogust`) —
Reden: spelers kunnen Sterke 2♦ direct bovenop een standaardsysteem met sterke 2♣ en zwakke 2♥/2♠ aanzetten zonder ongewenst conflict.

### BID-S395-2
Status: actief
Bron: sessie 395
Besluit: Opening op `speelslagen: { min: 8, max: 9.5 }` en `hcp: { max: 21 }` zonder hoge HCP-ondergrens met prioriteit `94` (direct onder sterke `2♣` op `95`) —
Reden: dekt 13 HCP handen met 8–9 speelslagen (zoals ♠ AHVT974 / ♣ A) terwijl 22+ HCP en GF-2♣ handen ongewijzigd `2♣` openen.

### BID-S395-3
Status: actief
Bron: sessie 395
Besluit: Verplicht `2♥`-relais voor alle krachtniveaus (0–37 HCP) en inviterende herbiedingen (`2♠`/`3♣`/`3♦`/`3♥`) —
Reden: antwoorder kent openaars kleur nog niet na `2♦` en kan daarna pas gericht uitstappen (`Pas`) of doorgaan naar `4♥`/`4♠` of `3SA`.

### BID-S396-1
Status: actief
Bron: sessie 396
Besluit: Misfit-drempel verhoogd naar `13+ HCP` voor `heropenings-doublet-x-1c/1d/1h/1s` na `1x – Pas – 1y/1SA – Pas – Pas`, terwijl `1x – Pas – Pas` vanaf `8 HCP` behouden blijft —
Reden: voorkomt licht heropenen in misfit-veilingen ("zij geen fit, wij ook geen fit") zonder bestaande 4e-hand-heropeningen te verstoren.

### BID-S396-2
Status: actief
Bron: sessie 396
Besluit: Uitneemregels (`4♠`, `5♣`, `5♦` en Unusual `4SA`) beperkt tot gunstige kwetsbaarheid (`kwetsbaarheid: ["zij"]`), kortheid in de vijandelijke hoge kleur (`≤ 1`) en maximaal `1` defensief Aas —
Reden: sluit strak aan bij NBB Blauw 6 en voorkomt dure redbiedingen bij ongunstige kwetsbaarheid of defensieve handen.

### BID-S397-1
Status: actief
Bron: sessie 397
Besluit: `optimistischZar` begrensd op ca. 45% boven `middenZar` richting `maxZar` in plaats van het absolute maximum —
Reden: voorkomt overbieden zoals waargenomen bij `aggressive` in de S394-benchmarks en houdt grensgeval-promoties disciplinair op de Zar-schaal.

### BID-S397-2
Status: actief
Bron: sessie 397
Besluit: Zar-tie-breaker in `jsonBiddingEngine.ts` uitsluitend actief gemaakt als naloop op niet-forcerende, niet-gealerteerde grensgevallen (`hcpMinDelta ±1 / zarMinDelta ±2`) terwijl `normal` 100% ongewijzigd blijft —
Reden: garandeert nul regressies op bestaande systeemregels, harde conventies en het S396-liftprincipe.

### BID-S402-1
Status: actief
Bron: sessie 402
Besluit: RKCB-regels op `5♣`-antwoorden en `5SA–6♦`-herenvraag strikt op `troefKleur`, RKCB-variant (`3041`/`1430`) en eigen buitenheren begrensd —
Reden: voorkomt verkeerde troefkleur (`7♦` in ♥-fit), gemiste Troefvrouw-vragen (`5♥` met 5 keycards) en kansloze groot slems met 2 ontbrekende buitenheren.

### BID-S402-2
Status: actief
Bron: sessie 402
Besluit: Directe fit na sterke `2♣`-opening niet overschrijven met `3SA` en 4e-hand informatiedoublet toestaan over zwakke `2M–Pas–3M` —
Reden: behoudt slemverkenning na vastgestelde hoge fit en voorkomt weggegeven 3-niveau spercontracten.
<!-- END GENERATED DECISIONS -->

