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
  - *Tijdens het afspelen:* Links uitsluitend `Terug` (geen dubbele contract- of spelnummerpil in de donkere balk; spelnummer, kwetsbaarheid en contract+leider staan gecombineerd in één rustig blok linksboven op het groene laken, bijv. `#4 · Allen kwetsbaar · 2♠ Z`). Rechts alleen de rustige donkere `Claim`-knop, `Ongedaan maken`, `Hint`, `Systeemkaart` (on-demand robot-systeemkaart, niet permanent op het groene laken) en het instellingen-/menu-icoon (`Tandwiel`). `Laatste slag`, `Biedverloop` en `DEV Trace` worden tijdens het spelen niet in de donkere balk getoond voor het Speler-profiel. Op Desktop verbergt de witte hoofdheader tijdens actief spelen secundaire detailacties (`Over & Spelregels`, `Importeer Spel`) en toont alleen de hoofdnavigatie + `Nieuwe Deal`.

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
- **Compacte `Tafel-instellingen` modal:** Gebruikt `max-h-[85dvh] overflow-y-auto`, strakke verticale marges en een 3-koloms grid (`sm:grid-cols-3`) voor `Biedbox-weergave` zodat de modal op alle viewports (ook Mobile Landscape) comfortabel past.


