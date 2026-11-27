**MyBridge — Uitgangspunten & AI-protocol**

*Project: MyBridge Eigenaar: B.A.A. Smits Status: Bindend voor alle ontwikkelsessies* 

Versie: 1.0.0
Hoe dit document te gebruiken
<u>Deel	Gebruik</u>
Deel A — Uitgangspunten	Lees jezelf één keer goed door. Dit is de meetlat voor             ontwerpbeslissingen. Plak het niet in elke sessie — te lang.
Deel B — Grondregels	Bindend. Plak dit in elke AI Studio-sessie, of verwijs ernaar als het bestand in de repo staat.
Deel C — Sessietemplate	Kopieer en vul in bij de start van elke sessie.
Deel D — Definition of Done	De poortwachter. Niets is af zonder dit.
Deel E — Invarianten	Mag nooit breken. Bij twijfel: hier eerst kijken.

# *Deel A — Uitgangspunten*

### A1. Doel van het project

MyBridge is een oefening in AI-ondersteunde softwareontwikkeling, met bridge als domein. Het is geen product, wordt niet uitgebaat, en wordt niet ondersteund. Het kan publiek beschikbaar worden gesteld of weggegeven.

Dat verandert de prioriteiten wezenlijk:

- Niet: marktaandeel, gebruikerswerving, concurrentie met bestaande bridgeprogramma's.

- Wel: vakmanschap. Correctheid, transparantie, testbaarheid, documentatie, licentiehygiëne.

- Meetlat: zou een professionele reviewer dit zonder wenkbrauwfronsen kunnen overnemen?

De naam "MyBridge" is een werknaam. Er is geen merkenrechtelijk onderzoek gedaan en dat is bewust: het project is niet commercieel. Wordt het ooit publiek, dan is een korte check alsnog verstandig.

## A2. Ontwerpfilosofie

Vijf principes, in volgorde van gewicht:

1. Transparantie boven efficiëntie. Geen black boxes. Elke beslissing die het programma neemt — een bod, een kaart, een score — moet herleidbaar zijn tot leesbare, deterministische logica. Als een robot een kaart speelt, moet het programma kunnen uitleggen welke regel daartoe leidde.

2. Zuivere engine, domme UI. De bridge-engine is 100% gescheiden van de presentatie. Engine-modules zijn pure functies: geen DOM, geen netwerk, geen localStorage, geen impliciete tijd of willekeur. Daardoor zijn ze los te testen en te reproduceren.

3. Correctheid is bewijsbaar. Bridge is deterministisch: gegeven een deal en een biedverloop is er één juist antwoord. Dat maakt het domein ideaal voor tests. Waar iets niet testbaar is, is het ontwerp meestal verkeerd.

4. Klein en begrijpelijk boven slim en compact. Liever tien leesbare functies dan één elegante. Liever expliciet dan impliciet. De lezer is een toekomstige versie van jezelf.

5. Regelgetrouw. De engine volgt de officiële spelregels en toernooistandaarden. Waar het programma afwijkt, wordt dat expliciet gedocumenteerd als keuze — niet stilzwijgend.

   ## A3. Technische kaders

   | Aspect      | Keuze                                          | Reden                                                        |
   | ----------- | ---------------------------------------------- | ------------------------------------------------------------ |
   | Taal        | Typescript, strict: true                       | Typeveiligheid is de eerste verdedigingslinie tegen AI-drift |
   | Frontend    | React + Vite                                   | Snel, gangbaar, minimale configuratie                        |
   | Backend     | Géén                                           | Alles client-side; geen server om te onderhouden             |
   | Desktop     | Later: Tauri                                   | Lichtgewicht alternatief voor Electron                       |
   | Distributie | Statische hosting (GitHub Pages) + PWA         | Offline-first, geen infrastructuur                           |
   | Opslag      | localStorage / IndexedDB                       | Lokaal, geen accounts                                        |
   | Verboden    | any, @ts-ignore, eval, verborgen globale state | Elke uitzondering ondermijnt de typeveiligheid               |

Afhankelijkheden: elke nieuwe dependency moet gerechtvaardigd worden in het sessierecord — wat het oplost, waarom zelf schrijven niet beter is, en onder welke licentie het valt. Standaard is: niet toevoegen.

## A4. Regelgeving en correctheid

Het programma volgt de officiële spelregels en toernooistandaarden. Inhoudelijk relevant zijn in elk geval:

    Bekenningsplicht — een speler met kaarten in de voorgespeelde kleur mag die kleur niet verzaken.
    Onherroepelijkheid van biedingen — in wedstrijdmodus is een uitgebracht bod bindend.
    Claimreglement — het openleggen van kaarten met een claim op resterende slagen.
    Biedlegaliteit — een bod moet hoger zijn dan het voorgaande bod.
    Alertplicht — conventionele biedingen moeten gemarkeerd kunnen worden.
    Scoringsschaal — contractwaarde, premies, slembonussen, downslagen, kwetsbaarheid.
    Wedstrijdvormen — paren (matchpunten), viertallen (IMP's), Butler (datumscore).
    
    Regel: artikelnummers worden nooit uit het hoofd geciteerd. Verwijs naar het officiële WBF- of NBB-reglement en controleer het nummer in de brontekst voordat het in code, commentaar of documentatie belandt. Een verkeerd wetsartikel in een professioneel project is erger dan geen artikel.

**Praktische werkwijze.** Elke functie die een wettelijke regel implementeert,
draagt het artikelnummer in een commentaar. Dat maakt de code auditbaar: je
kunt naast de officiële pdf zitten en regel voor regel controleren of de
implementatie klopt.

Het is tegelijk een rem op het model. Een artikelnummer noemen dwingt tot een
expliciete bewering, en een expliciete bewering kun je falsificeren. "Iets
bridge-achtigs" kun je niet falsificeren — en dat is precies waar drift
ontstaat.

A5. Voorgestelde modulestructuur

Dit is een voorstel, geen erfenis. Bevestig of wijzig het in sessie 1 en leg het vast in DECISIONS.md.

Engine (puur, geen I/O):

# Module	Kern

1	Kaarten & decks	Types, sortering, rang-mapping per taal
2	Delen & schudden	CSPRNG, audithash, reproduceerbaarheid
3	Bestandsformaten	PBN, BBO LIN, RRS/HTML — importeren en exporteren
4	Handevaluatie	HCP, lengte- en kortepunten, vorm
5	Biedmotor	Declaratieve regels, conventielagen, prioriteit
6	Veiling & legaliteit	Biedverloop, onvoldoende bod, contractbepaling
7	Slagenspel	Bekenningsplicht, slagwinnaar, beurtwisseling
8	Claims	Validatie van claims en concessies
9	Scoring	Contractscore, matchpunten, IMP's, Butler
10	Toernooivergelijking	Frequentiestaten, zaalvergelijking
11	Double dummy	Externe solver-integratie, par-score
12	Robotregels	Verklaarbare beslissingen, prioriteitsmatrix
13	Netwerkprotocol	Later, optioneel

Applicatielaag: state/dispatch, i18n, persistentie. Presentatielaag: speeltafel, biedbox, conventiebeheer, toernooizaal.

Vuistregel voor de grens: de engine mag nooit iets weten van de UI, en de UI mag nooit legaliteit afdwingen. Als de UI een illegale zet kan forceren, zit de fout in de engine.
A6. Externe componenten en attributie

Wordt een externe component gebruikt, dan geldt:

    Licentie controleren vóór integratie, niet erna.
    Attributie opnemen in een LICENSES/-map met de volledige licentietekst en de vereiste copyrightvermelding.
    Herkomst vastleggen — welke versie, welke bron, welke datum.
    Compatibiliteit met de eigen licentie expliciet nagaan.

Bekend aandachtspunt: de Bo Haglund double dummy solver is vrijgegeven onder Apache 2.0 (bron: de DDS-repository). Bij gebruik van de WebAssembly-build hoort de Apache-tekst plus de copyrightvermelding van de auteurs in LICENSES/ te staan.
A7. Data en licenties

Bundel geen toernooidata. Simultaanbestanden, uitslagen en analyses van derden zijn auteursrechtelijk beschermd materiaal. De applicatie levert alleen de importers; de gebruiker laadt zijn eigen bestanden. Daarmee is de rechtspositie van de data niet het probleem van dit project.

Hetzelfde geldt voor systeemkaarten en conventiebeschrijvingen van anderen: herformuleren in eigen woorden, bron vermelden, niets letterlijk overnemen.
A8. Te beslissen in sessie 1
Beslissing	Opties	Overweging
Eigen licentie	MIT / Apache-2.0 / GPL-3.0	MIT = maximaal vrij, simpel. GPL-3.0 = verbeteringen blijven open. Voor een oefening die weggegeven wordt is MIT verdedigbaar; GPL past bij het openheidsideaal. Kies en leg vast.
Testframework	Vitest / dependency-vrij script	Vitest is de professionele standaard (watch mode, coverage, TS-native). Een eigen harness heeft nul dependencies maar minder gereedschap.
Repo-indeling	Monorepo / enkele app	Bij een pure engine naast een UI is een src/engine + src/ui splitsing meestal voldoende.
CI	GitHub Actions	npm test + tsc --noEmit bij elke push. Goedkoop, en het maakt regressies zichtbaar zonder dat jij iets hoeft te doen.

<!-- BEGIN SECTIE_B -->

# Deel B — Grondregels

Bindend. Bij conflict met een andere instructie wint dit document. 

### B1. Sessie-isolatie

- Één taak per gesprek. Nooit doorwerken op een lang gesprek.

- Context = alleen wat nodig is. Nooit het hele project aanleveren.

- Sluit elke sessie af met een sessierecord in docs/sessions/S###.md, in het formaat van het vorige record: wat is gedaan, wat is besloten, wat is open. Draai daarna npm run docs.

### B2. Test-first, verplicht

De volgorde is niet onderhandelbaar:

Een test die faalt. Toon hem en toon waarom hij faalt.
Implementatie die hem laat slagen.
Niets anders. Geen extra features, geen opruimwerk, geen "meteen ook even".

### B3. Scope

- Maximaal één module per sessie.

- Maximaal één bestand aanpassen, tenzij expliciet anders afgesproken.

- Geen refactoring zonder testdekking op de code die je aanraakt.

- Geen nieuwe dependency zonder rechtvaardiging in het sessierecord (sectie Besluiten).

### B4. Verificatie als poortwachter

- `tsc --noEmit` moet schoon zijn, inclusief **Stap 4a (Clean up)**: nul ongebruikte variabelen of parameters (`noUnusedLocals` en `noUnusedParameters` zijn strikt ingeschakeld).
- Bij falende tests of typefouten: alleen fixen, niet doorbouwen.

### B5. Diff-only

 Vraag alleen gewijzigde code, nooit hele bestanden. Hele bestanden terugkrijgen is hoe je ongemerkt regressies importeert.
Grote wijzigingen opsplitsen in meerdere kleine patches.

### B6. Nooit een test verzwakken

Dit is de belangrijkste regel van het hele document.

Een falende test betekent één van twee dingen: de implementatie is fout, of de test is fout. Nooit wordt een test aangepast, versoepeld, overgeslagen of verwijderd om een implementatie groen te krijgen.

Is de test werkelijk fout, dan:

1. Stop.

2. Leg uit waarom de test fout is.

3. Pas de test aan als bewuste, aparte wijziging, met vermelding in het sessierecord (sectie Besluiten).

Een test die stilletjes meebeweegt met de code is geen test. Dit is precies het mechanisme waarmee eerdere trajecten zijn ontspoord.

### B7. Geen verzonnen API's

- Gebruik uitsluitend functies, types en exports die daadwerkelijk bestaan in de aangeleverde bestanden.

- Weet je een signatuur niet? Vraag erom in plaats van te gokken.

- Verzin nooit bestandsnamen, functienamen, veldnamen of configuratie-opties.

- Bij twijfel: zeg dat je het niet weet. Dat is altijd beter dan een plausible gok.

### B8. Documentatieplicht

- Nieuwe module → nieuw document in /docs.

- Gewijzigde functionaliteit → bestaand document bijwerken.

- Elke ontwerpbeslissing → sessierecord, sectie Besluiten, met reden. Elke besluitregel begint met het domein tussen blokhaken, bijvoorbeeld [ui].

- Elke spelregelkeuze → expliciet benoemd, met bronverwijzing.

Documentatie is geen nabewerking. Het is deel van de oplevering.

### B9. UI-bevriezing

       UI-irritaties gaan naar docs/backlog/BUGS.md, niet naar de editor.
        De UI-bevriezing is formeel opgeheven met Sessie 28.

### B10. Codekwaliteit

    strict: true, geen any, geen @ts-ignore, geen eval.
    Engine-functies zijn puur: geen mutatie van input, geen I/O, geen DOM.
    Willekeur en tijd worden geïnjecteerd, niet impliciet opgehaald. Anders is niets reproduceerbaar en niets testbaar.
    Foutafhandeling expliciet: liever een duidelijke throw dan een stille undefined.
    Namen in het Nederlands waar het domein Nederlands is (bridge-terminologie), Engels waar het technisch is. Consistent, niet wisselend.

### B11. Git en CI

    Kleine, beschrijvende commits — één logische wijziging per commit.
    Commitboodschap zegt wat en waarom, niet hoe.
    CI draait npm test en tsc --noEmit bij elke push.
    Nooit committen met falende tests.

### B12. Rollen

| Rol          | Wie      | Verantwoordelijkheid                                                   |
| ------------ | -------- | ---------------------------------------------------------------------- |
| Architect    | Mens     | Bepaalt wat er gebouwd wordt, keurt ontwerp goed, bewaakt dit document |
| Bouwer       | AI       | Implementeert binnen de scope, schrijft tests, rapporteert eerlijk     |
| Poortwachter | Tests+CI | Objectief oordeel of iets werkt                                        |

### B13. Wetreferenties

- Elke implementatie van een spelregel draagt een commentaar met het
  wetartikel, in de vorm `// Law 18E: rank of the denominations`.
- Artikelnummers worden **altijd** geverifieerd tegen de officiële brontekst
  (Laws of Duplicate Bridge 2017) voordat ze in code, commentaar of
  documentatie komen. Nooit uit het hoofd.
- Verwijst de AI naar een artikel dat niet in de brontekst terug te vinden is,  dan is dat een **drift-signaal**: stop de sessie en corrigeer de referentie voordat je verder bouwt.
- Geldt alleen waar de code daadwerkelijk een wettelijke regel implementeert. Datastructuren, naamgeving en prestatie-optimalisaties hebben geen wetartikel nodig.
- **Canonieke editie.** Alle wetverwijzingen gebruiken de Engelstalige
    WBF Laws of Duplicate Bridge 2017. Vertalingen worden gebruikt om te
    begrijpen, nooit om te citeren.
- **Vorm van de verwijzing.** Nummer plus sectiekop, bijvoorbeeld
  `// Law 6E4 (Dealing Procedures)`. De kop identificeert de passage ook
  wanneer een editie de letterindeling wijzigt.
- **Bekende afwijkingen.** De Nederlandse NBB-vertaling (3e druk) voegt
  Law 6E2 en 6E3 samen en nummert 6E4 als 6E3. Wie de Nederlandse regels
  naast de code legt, ziet daardoor een verschil dat geen fout is.

### B14.

Detecteert de bouwer een discrepantie tussen spec en repo, dan is de **spec verdacht tot het tegendeel is aangetoond** — niet de repo. De spec-auteur heeft de last van het bewijs.

### B15. Domeinexpert eerst vragen

Bij vragen over bridgelogica: niet zelf zoeken of uitwerken. Eerst aan de architect vragen. Reden: de architect kent het spel en speelt het veel in wedstrijdverband. Zijn antwoord is sneller en betrouwbaarder dan een AI-zoekopdracht en voorkomt foutieve inferenties.

- ❌ "Law 44D zegt dat een renonce elke kaart mag spelen, maar wat als er een double is?" → zelf zoeken
- ✅ "Mag je na een double vrij kiezen bij een renonce?" → aan de architect vragen

De AI neemt geen ontwerpbeslissingen die buiten de opdracht vallen. Ziet de AI een beter alternatief, dan meldt hij dat — hij voert het niet ongevraagd door.

### B16. Volledige meertaligheid (NL / EN / FR) vanaf Sessie 214

- Alle nieuwe en aangepaste UI-elementen, labels, knoppen, tooltips, meldingen, modals en bridgetermen (`N/O/Z/W` & `SA` in NL · `N/E/S/W` & `NT` in EN · `N/E/S/O` & `SA` in FR) worden altijd direct voor alle drie de talen (**NL**, **EN** en **FR**) geïmplementeerd.
- Bij onduidelijkheden over deze regel of de juiste vertaling wordt eerst de architect geraadpleegd voordat aannames worden gedaan of half-vertaalde teksten worden geplaatst.

### B17. Automatisch versienummer bijwerken per sessie

- Werk bij elke afgeronde sessie in `src/config/version.ts` het versienummer (`APP_VERSION = 'Alpha 0.<sessienummer>'`) en de datum (`APP_BUILD_DATE = 'YYYY-MM-DD'`) bij naar het actuele sessienummer en de huidige datum (zonder `vite.config.ts` of `package.json` te wijzigen).

<!-- END SECTIE_B -->

# Deel C — Sessietemplate

Kopieer dit aan het begin van elke sessie.

CONTEXT

- Project: MyBridge
- Bindend protocol: docs/protocol/PROTOCOL.md (Deel B)
- Relevante spec: [ALLEEN het betreffende fragment]
- Bestaande interfaces: [ALLEEN de betreffende type-definities]

OPDRACHT

- Implementeer [functie/module] zodat test/[bestand].test.ts slaagt.
- Raak geen andere bestanden aan.

WERKWIJZE

1. Toon eerst de tests die falen, en waarom ze falen.
2. Toon daarna alleen de gewijzigde code (diff), geen hele bestanden.
3. Sluit af met de output van `npm test` en `tsc --noEmit`.

VERBODEN

- Tests aanpassen, versoepelen of overslaan.
- Bestanden buiten de opdracht wijzigen.
- Nieuwe dependencies toevoegen.
- Functies, types of bestanden verzinnen die niet zijn aangeleverd.
- Refactoren zonder testdekking.
- Verwijzen naar wetartikelen zonder verificatie tegen de officiële brontekst
- Wetartikelen in commentaar plaatsen bij code die geen wettelijke regel
  implementeert

DEFINITIE VAN KLAAR

- npm test is groen.
- tsc --noEmit is schoon.
- Geen bestanden buiten de opdracht gewijzigd.
- Sessierecord docs/sessions/S###.md geschreven en npm run docs gedraaid.

# Deel D — Definition of Done

Een taak is af als alle punten waar zijn:

- Er was eerst een falende test.

- De test slaagt nu, en is niet aangepast om dat te bereiken.

- npm test is volledig groen — niet alleen de nieuwe test.

- tsc --noEmit is schoon.

- Geen bestanden buiten de opdracht gewijzigd.

- Geen nieuwe dependency zonder vermelding in het sessierecord.

- Betreffende documentatie bijgewerkt.

- Invarianten uit Deel E zijn niet geschonden.

- De wijziging is in één commit vastgelegd met een beschrijvende boodschap.
  Elke geïmplementeerde spelregel draagt een geverifieerd wetartikel in het commentaar.

# Deel E — Invarianten

Deze mogen nooit breken. Bij elke wijziging aan de engine: controleer ze.

Kaarten en deals

    Een deal bevat exact 52 unieke kaarten.
    Elke hand bevat exact 13 kaarten.
    Geen enkele kaart komt dubbel voor over de vier handen.
    Gever en kwetsbaarheid volgen het officiële rotatiepatroon.

Bieden

    Elk bod is hoger dan het voorgaande bod, of is pas/doubleer/redoubleer.
    Een contract wordt pas vastgesteld na de vereiste opeenvolgende passen.
    De leider is de eerstgenoemde speler van het paar dat het contract won.

Spelen

    Een slag bevat maximaal vier kaarten, één per speler, in klokrichting.
    Bekenningsplicht: wie de voorgespeelde kleur bezit, mag die niet verzaken.
    De slagwinnaar is de hoogste kaart in de voorgespeelde kleur, of de hoogste troef.
    Er worden exact 13 slagen gespeeld.

Scoring

    De contractscore volgt de officiële schaal, inclusief kwetsbaarheid en doublures.
    Matchpunten, IMP's en Butler volgen de officiële omrekeningstabellen.

Architectuur

    De engine muteert nooit zijn input.
    De engine doet geen I/O en kent de UI niet.
    Willekeur komt uitsluitend uit de CSPRNG-module, en is injecteerbaar voor tests.
    De UI kan nooit een illegale zet forceren. Legaliteit wordt in de engine afgedwongen.

**E14 — Constante tabellen in specs dragen hun verificatie bij zich.**

Elke tabel met normatieve constanten in een sessie-opdracht vermeldt expliciet:

(a) **Conventie** — ondergrens/bovengrens, inclusief/exclusief, welke kant de index opgaat.
(b) **Bron** met versie (bijv. "WBF Laws 2017, Law 78B, PDF versie 2017-03-xx").
(c) **Verificatiestatus** — welke cellen daadwerkelijk tegen de brontekst zijn gezien en welke uit de standaardtabel zijn overgenomen zonder celverificatie.

Een spec die een tabel voorschrijft zonder deze drie is onbruikbaar als opdracht.

Slot

De winst van dit protocol zit niet in betere prompts. De winst zit hierin:

    De spec staat extern in documenten, niet in een gespreksgeschiedenis.
    De spec is bevroren; wijzigingen gaan via het sessierecord.
    De spec wordt gehandhaafd door tests die rood worden. Dat is een hard signaal, geen kwestie van oplettendheid.
    De scope is klein: één module, één bestand, één sessie.

Daarmee is een afwijking niet langer iets wat je achteraf merkt. Ze is detecteerbaar op het moment dat ze ontstaat.
