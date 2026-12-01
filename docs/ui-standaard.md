# UI-Ontwerpstandaard — MyBridge

Dit document legt de vaste, herbruikbare UI-principes vast die bindend gelden voor **alle** huidige en toekomstige schermen van MyBridge (Biedscherm, Speeltafel, Analysetafel, Handwerkplaats en overige schermen) op alle 5 ondersteunde viewports (Desktop, Tablet Portrait, Tablet Landscape, Mobile Portrait, Mobile Landscape).

> **Synchronisatie-afspraak:** Dit project gebruikt géén gekoppelde Git-repository in Google AI Studio. Synchronisatie tussen Google AI Studio en de lokale ontwikkelomgeving verloopt uitsluitend via **ZIP-exports**. Alle UI-componenten, documentatie en tests worden daarom altijd volledig consistent in de workspace bijgehouden.

---

## 1. Zero Layout Shift (harde eis)

Schermen mogen tijdens bieden, spelen, analyseren of wisselen van beurt **nooit** verspringen (geen Cumulative Layout Shift of reflow van omliggende containers):

- **Reserveer altijd vaste hoogtes en breedtes:** Geef dynamische meldingen, badges, slagwinnaar-indicatoren, kaartslots, veilinghistorie-containers en handrijen altijd expliciete vaste afmetingen (`min-h-[...]`, `h-[...]`, `w-[...]` of expliciete `style={{ width, height }}`), gelijk aan de maximale inhouds- of kaarthoogte — ook wanneer er `0` kaarten of `0` biedingen zijn.
- **Zichtbaarheid schakelen zonder DOM-reflow:** Verberg tijdelijke elementen (zoals beurt-indicatoren voor wie **aan de beurt** is, hints of slagwinnaar-acties) met `invisible` of `opacity-0` in plaats van ze voorwaardelijk uit de DOM te verwijderen (`{conditie && ...}`), of plaats ze in een container met een gegarandeerde vaste hoogte.
- **Constant box-model:** Wijzig bij hover, selectie of actieve status nooit `padding` of `border`-dikte. Gebruik uitsluitend `ring-1` / `ring-2` en/of `transform` (`-translate-y-*`).
- **Verplichte `tabular-nums`:** Gebruik `tabular-nums` voor alle cijfers, tellers, slagenstanden, scores, HCP en spelnummers zodat cijferwisselingen geen horizontale verschuiving veroorzaken.

---

## 2. Rustige, contextuele bovenbalk

- **Eén enkele compacte regel:** Elke spelfase toont één compacte navigatie-/actiebalk (`42px`) zonder dubbele rijen.
- **Alleen fase-relevante acties (geen dubbele metadata):** Toon uitsluitend knoppen die bij de huidige spelfase horen:
  - *Tijdens het bieden:* `Terug`, `Ongedaan maken`, `Hint` en het compacte instellingen-/menu-icoon (`Tandwiel`). Omdat `Spel # · Kwetsbaarheid · Gever` al in de kop van de **Veilinghistorie** staat, wordt in de donkere subbalk tijdens het bieden geen dubbele spel-/kwetsbaarheidspil getoond, en blijven afspeelknoppen zoals `Laatste slag` of `Claim` verborgen.
  - *Tijdens het afspelen:* Links uitsluitend `Terug` (geen dubbele contract- of spelnummerpil in de donkere balk; spelnummer, kwetsbaarheid en contract+leider staan gecombineerd in één rustig blok linksboven op het groene laken, bijv. `#4 · Allen kwetsbaar · 2♠ Z`). Rechts alleen de rustige donkere `Claim`-knop, `Ongedaan maken`, `Hint` en het instellingen-/menu-icoon (`Tandwiel`). `Systeemkaart` staat niet als losse knop in de bovenbalk, maar als interactieve tooltip/popover op de tegenstander-indicatoren (`West`/`Oost`, hover op desktop + tik/klik op touch). `Laatste slag`, `Biedverloop` en `DEV Trace` worden tijdens het spelen niet in de donkere balk getoond voor het Speler-profiel. Op Desktop verbergt de witte hoofdheader tijdens actief spelen secundaire detailacties (`Over & Spelregels`, `Importeer Spel`) en toont alleen de hoofdnavigatie + `Nieuwe Deal`.

---

## 3. Kaartweergave & handspacing (gedeelde componenten)

- **100% ondoorzichtige speelkaarten zonder wit achtergrondschild of dubbel kader:** De SVG-kaartafbeelding zelf tekent het ondoorzichtige witte kaartvlak met afgeronde hoeken. De `<button>` of wrapper rond de SVG (`Card.tsx` en `HandView.tsx`) is daarom altijd `bg-transparent border-0 p-0 opacity-100` (zonder `bg-white`, zonder extra buitenkader; `border-transparent` geldt alleen waar een kader gereserveerd wordt) en toont uitsluitend een subtiele `ring-2 ring-amber-400` bij hover of actieve kaartselectie. Gebruik nooit `opacity-40` of semi-transparantie op speelkaarten (ook niet voor niet-speelbare kaarten; gebruik hooguit een ondoorzichtig filter zoals `brightness-[0.82]`), zodat overlappende kaarten nooit door elkaar heen schijnen.
- **Groepering per kleur (♠, ♥, ♦, ♣) & proportionele pasvorm:** Groepeer kaarten in een hand altijd zichtbaar per kleur (`data-suit-group`) in een volledig transparante flex-rij zonder `bg-white`, `border`, `rounded` of schaduw zodat kaarten direct op het groene tafelkleed liggen:
  - Kaarten *binnen dezelfde kleur* staan dichter op elkaar (of dakpansgewijs overlappend op smalle schermen zodat de linker indexkolom met rang en kleursymbool scherp zichtbaar en aantikbaar blijft, zonder afgesneden hoekcijfers).
  - Tussen *verschillende kleuren* zit duidelijke extra tussenruimte zodat de kleurverdeling in één oogopslag leesbaar is op Biedscherm, Speeltafel, Analysetafel en HandView.
  - Op Tablet en Mobile wordt de kaartbreedte en horizontale overlap proportioneel berekend inclusief de tussenruimtes tussen de vier kleurgroepen, zodat alle 13 kaarten altijd 100% binnen de schermbreedte passen zonder afgesneden buitenste kaarten.
- **Rustige windlabels met subtiele visuele beurt-indicatie (NBB-term "beurt"):** Toon geen ruisteksten zoals `13 kaarten`, `(STANDAARD)`, `HAND VAN ZUID (JOUW BEURT VOOR BOD)`, `DUMMY (OPEN TAFEL)`, `(AAN DE BEURT)`, `LEIDER`, `Robot` of een losse tekstbadge achter het windlabel. Gebruik overal de NBB-term **beurt** (*aan de beurt*) en geef de beurt-indicatie subtiel op het windlabel (`Noord`, `Oost`, `Zuid`, `West`, of `Noord (Dummy)` / `Zuid (Dummy)` voor de open hand) zelf: warm goud (`text-amber-300 font-bold`) met een klein goud statuspuntje ervoor (`opacity-100` vs. `opacity-0`) en een subtiele `ring-1 ring-amber-400/50` (`ring-transparent` wanneer een andere speler aan de beurt is).

---

## 4. Strikte scheiding Speler- vs. Trainer-profiel

- **Speler-profiel (`inspectieModus === 'off'`):** Toon tijdens het bieden en spelen **nooit** automatische trainertoelichtingen (`Trainertoelichting`), debug/trace-knoppen (`Bied- & Speelplan Trace` / `>_`), `Biedverloop & Traces` in `Tafel-instellingen` of spoilers over biedingen en slagen. Uitleg verschijnt uitsluitend op expliciet verzoek van de speler (bijvoorbeeld via de `Hint`-knop of het aantikken van een bod).
- **Trainer-profiel (`inspectieModus === 'trainer'`):** Toont wel directe didactische toelichtingen bij bied- en afspeelbeslissingen.

---

## 5. Speeltafel-conventies (alle 5 viewports)

- **Eén gecombineerd spel-, kwetsbaarheids- en contractblok linksboven op de tafel:** Spelnummer, kwetsbaarheid en compact contract + leider (bijv. `#4 · Allen kwetsbaar · 2♠ Z` in NL, `#4 · All Vul · 2♠ S` in EN, `#4 · Tous vulnérables · 2♠ S` in FR) worden uniform over alle 5 viewports gecombineerd in één rustig vakje linksboven op het groene laken.
- **Identieke, royale kaartmaat voor Noord, Zuid en het middenvierkant:** Noord, Zuid en de gespeelde kaarten (inclusief de lege kaartslots) in het centrale slag-kruis gebruiken op alle 5 viewports exact dezelfde ruime, vaste kaartafmetingen (op Desktop `90×128px`, op Tablet en Mobile proportioneel berekend — o.a. `~60×85px` op Mobile Portrait — zodat alle 13 kaarten, 4 kleurgroepen en het centrale slag-kruis 100% binnen het viewport passen zonder afsnijden of overlap).
- **Compacte gesloten handen (tegenstanders):** Gesloten handen worden weergegeven als een strakke, compacte kaartstapel met een vaste `tabular-nums`-teller voor het aantal resterende kaarten in plaats van 13 losse kaartruggen.
- **Uniforme, vaste slagenteller:** De slagenteller staat op alle 5 viewports (inclusief Mobile Portrait) op een vaste zichtbare positie in de bovenste HUD-strook met `tabular-nums` en uniforme paarnotatie (`NZ: X | OW: Y` in NL, `NS: X | EW: Y` in EN, `NS: X | EO: Y` in FR).
- **Rustige slagwinnaar-indicatie (Zero Layout Shift):** De winnende kaart in het centrale slag-kruis wordt rustig gemarkeerd met een subtiele gouden ring (`ring-2 ring-amber-400/75`) zonder felle achtergronddoos (`bg-amber-400/20`) en zonder verticaal opwippen (`translateY` / `-translate-y-*`).
- **Dummy zonder kleursymbolen & vaste kaartmaat (ook 2 slagen voor het eind):** Dummy-rijen (`West (Dummy)` / `Oost (Dummy)` / `Noord (Dummy)` / `Zuid (Dummy)`) tonen geen kleine kleursymbolen of streepjes (`-`) naast rijen en gebruiken altijd exact dezelfde kaartmaat (`speelKaartDims`) en 100% ondoorzichtige weergave als Zuid's hand — ook bij 1 of 2 resterende kaarten. Elke kleurrij in de OW-dummy behoudt een vaste minimale hoogte en breedte (Zero Layout Shift) in Law 41D-volgorde.
- **Symmetrische tafelbalans:** De linkerzijde (`West`) en rechterzijde (`Oost`) rond het centrale slag-kruis zijn horizontaal en verticaal symmetrisch uitgelijnd (gelijke `1fr`-kolommen, gelijke afstand tot het middenvierkant en gecompenseerde verticale uitlijning t.o.v. de gereserveerde actiestrook onder de slagkaarten).
- **Interactieve systeemkaart-popover bij tegenstanders:** De bot-systeemkaart (NL / EN / FR) is direct bereikbaar via hover (desktop) of klik/tap (touch) op de tegenstander-indicator (`West` / `Oost`) en hun kaartstapel in een compacte `absolute` popover zonder layout-shift.
- **Schone eindfase zonder `Geen kaarten meer in hand` of vage `0`:** Lege handen tonen geen tekst (`Geen kaarten meer in hand` is verwijderd) en bij gesloten handen met `0` kaarten verdwijnen zowel de `0`-teller als het spookkader volledig met behoud van de vaste gereserveerde afmetingen (Zero Layout Shift); na de laatste slag blijft het middenvierkant rustig zonder zwevende elementen over de slagkaarten (`Bekijk resultaat` staat in de vaste strook onder het slag-kruis; eindscore blijft op het aparte `ScoreScreen`).
- **Compacte `Tafel-instellingen` modal & `Speel singleton automatisch`:** Gebruikt `max-h-[85dvh] overflow-y-auto`, strakke verticale marges, een 3-koloms grid (`sm:grid-cols-3`) voor `Biedbox-weergave` en de voorkeursoptie **`Speel singleton automatisch`** (`Ja` / `Nee`, voor het na `~400 ms` automatisch bijspelen van een gedwongen singleton bij kleur bekennen voor eigen hand én dummy) zodat de modal op alle viewports (ook Mobile Landscape) comfortabel past.
- **Biedscherm — Zero-shift biedhint & 5 tot 6 biedrondes in het biedverloop:** Het opvragen van een biedhint (`learning-bidding-hint-card`) verschijnt op alle viewports als een compact zwevend `absolute` popover-venster (`z-30`) met sluitknop over de biedbox zonder de biedbox of kaarten omlaag te duwen (Zero Layout Shift). De scrollcontainer van het biedverloop (`BiddingHistory`, `bidding-history-scroll-container`) heeft voldoende zichtbare hoogte (`h-64 sm:h-72` op Desktop, `h-44 sm:h-60` op Tablet) zodat minstens **5 tot 6 biedrondes** direct zonder scrollbalk leesbaar zijn.

---

## 6. Resultaatscherm & Claim-flow (Licht thema, rolbewust Slagenoverzicht & Zero Layout Shift)

- **Licht, rustig kaartthema:** De hoofdkaart van het Resultaatscherm (`ScoreScreen`, inclusief de laken-eindscore-overlay op Tablet/Mobile) gebruikt het lichte MyBridge-thema (`bg-white border-slate-200 text-slate-900` met donkere variant voor dark mode), vaste uitlijning en `tabular-nums` op alle cijfers, slagen en scores (Zero Layout Shift).
- **Opgeschoonde bovenbalk & geïntegreerde claim-status:** Zodra het Resultaatscherm actief is, verdwijnt de overbodige knop `Bekijk resultaat` / `View result` uit de bovenbalk. Een geaccepteerde claim wordt rustig als badge en toelichting in het kopblok van het resultaat geïntegreerd; de losse groene claim-banner onderaan de pagina wordt op het Resultaatscherm onderdrukt.
- **Robot-claim zonder tafel-verschuiving:** Wanneer een robot claimt, verschijnt de melding met `Accepteer claim & naar score` en `Weiger & speel uit` als rustige, lichte, gecentreerde `absolute`-overlay over het speelveld (`speeltafel-stage-wrapper`), zodat het tafelkleed op geen enkele viewport omlaag schuift en alle vier open handen volledig zichtbaar blijven zonder afgesneden kaarten onderaan.
- **Claim-terminologie & `Slagen claimen`-modal:** Gebruik overal **`scheidsrechter`** (`DDS-scheidsrechter` in NL, `DDS arbiter` in EN, `arbitre DDS` in FR) in plaats van `adjudicator`. De `Slagen claimen`-modal toont geen losse gele `Speeltafel`-badge naast de titel en gebruikt strakke, rustige eindpuntlabels (`0 (Afstaan)` en `N (Alles)` met `tabular-nums`) onder de slider.
- **Rolbewust rechterpaneel (Speler vs. Trainer/Developer):**
  - *Speler-profiel (`inspectieModus === 'off'`):* Toont een rustig, contrastrijk **Slagenoverzicht** (`ResultaatSlagenOverzicht`, `border-slate-300`, duidelijke koprij, subtiele zebra-rijen, heldere `ring-inset` winnaarmarkering, `table-fixed` met vaste kolombreedtes voor `#`, `Uit`, `N/O/Z/W` en `Win`, kleursymbolen `♠♥♦♣`, gelokaliseerde honneurletters met volledige honneurnamen `Heer`/`Vrouw`/`Boer` in NL, `King`/`Queen`/`Jack` in EN en `Roi`/`Dame`/`Valet` in FR) zonder rol-kiezers, sub-tabs of DDS-analyse. Onderaan staan uitsluitend **`Nieuw Spel`** en **`Analyse`** (plus `Terug naar Toernooioverzicht` in toernooimodus).
  - *Trainer- / Developer-profiel (`inspectieModus === 'trainer' | 'developer'`):* Behoudt de uitgebreide `AnalyseSidebar` met bied-, speel- en inspectietabs en de knop `Bekijk laatste slag`.

---

## 7. Analysetafel (Rustige header, werkplek-navigatie, rolbewuste analyse & ruim speelvlak)

- **Rustige bovenste header & permanente subnavigatiebalk:** Op de Analysetafel (`/#analyse/kaartentafel`) worden `Over & Spelregels` (staat al in de voettekst), `Importeer Spel`, `Wedstrijdregels` en de systeemkaart-pil uit de bovenste header verwijderd (ook op Tablet/Mobile in `AppShell`). Direct onder de hoofdheader van `Analyse` staat een rustige, slanke subnavigatiebalk (`analyse-werkplek-balk`) voor directe toegang tot **Analysetafel**, **Spelgeschiedenis** en **Handwerkplaats**. De technische `Fisher-Yates CSPRNG / BigDeal`-auditbanner is volledig verwijderd.
- **Één geconsolideerde kopstrook met zitting-navigatie & gecombineerde PBN-actie (Sessie 271):** Spelkeuze met directe navigatieknoppen (**`‹ Vorig spel`** `analysetafel-vorig-spel-btn`, een compacte **`Spel X / N`**-kiezer `spelhistorie-selector` met `tabular-nums`, en **`Volgend spel ›`** `analysetafel-volgend-spel-btn`), contract + leider + kwetsbaarheid, score (`tabular-nums`) en één gecombineerde PBN-actiegroep (`analysetafel-pbn-actie-groep` met **`Importeer PBN`** `import-pbn-btn`, **`Exporteer PBN`** `export-pbn-btn`, en een zwevende `absolute` popover `analysetafel-pbn-popover` voor bestand/tekst-import van een enkel spel of hele zitting, zitting-export en rustige foutmelding `analysetafel-pbn-foutmelding` zonder layout-shift) staan gebundeld in één rustige kopstrook boven de werkruimte (`analysetafel-kopstrook`).
- **Ruim speelvlak, beter leesbaar middenvierkant & eerlijke slag-navigatie:** Rond de vier handen worden overbodige micro-statistieken (`Evenwichtig`, `Onregelmatig`, `Lengte`, `ZAR`, kaarttelling-suffixen) weggelaten. Het groene tafelkleed krijgt meer breedte t.o.v. de rechterkolom (`max-w-[1440px]` en `xl:grid-cols-[minmax(0,1.95fr)_minmax(340px,380px)]`) en het centrale middenvierkant (`actieve-slag-arena`, `248px`–`264px` breed, `h-[236px] md:h-[264px]`) gebruikt beter leesbare `size="md"` kaarten (`w-10 h-14 mybridge-card-fluid-md`) in vaste slots (Zero Layout Shift). De voortgangsteller onder de slagbalk toont het werkelijke aantal gespeelde slagen en kaarten (`Slag X van N · Kaart Y/M`, met `tabular-nums`, dus `13` / `52` bij volledig spel en bijv. `10` / `40` na claim) en gebruikt consequent **`Aan de beurt`** in plaats van `Aan zet`.
- **Rolbewuste analyse (`Speler` vs. `Trainer` vs. `Developer`):**
  - *Speler (`analyseModus === 'speler'`):* Rustig analyseoverzicht met uitsluitend **Bieden** en **Slagen** (wie speelde welke kaart en wie won de slag, met `♠♥♦♣` en volledige honneurnamen `Heer`/`Vrouw`/`Boer` in NL, `King`/`Queen`/`Jack` in EN, `Roi`/`Dame`/`Valet` in FR), zonder toegang tot Double Dummy (`DDS`), `Nog te gaan (DDS)`, DDS-toggle onder de slagbalk, kaartbadges of technische traces. Een subtiel vast info-icoontje (`speler-dds-hint-trigger`) naast de analysetitel toont via een `absolute` tooltip (0px layout-shift) dat open-kaartenanalyse (DDS) beschikbaar is in de **Trainer**-rol.
  - *Trainer / Developer (`analyseModus === 'trainer' | 'developer'`):* Toont wel de uitgebreide analyse met Double Dummy (`DDS`), Par-contract, live DDS-slagentelling, kaartbadges en didactische trainings- (Trainer) of technische regel- en trace-inzichten (Developer).
- **Desktop-prioriteit & compacte Tablet/Mobile-opbouw:** De 2-koloms splitsing geldt vanaf Desktop (`xl:`) en stapelt op Tablet (Portrait én Landscape) en Mobile netjes verticaal (`grid-cols-1`) zonder overlap of gepropte zijkolommen.



