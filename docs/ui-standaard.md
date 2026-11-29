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
  - *Tijdens het afspelen:* `Terug`, actief contract, `Claim`, `Ongedaan maken`, `Hint`, `Laatste slag`, `Biedverloop` en het instellingen-/menu-icoon.

---

## 3. Kaartweergave & handspacing (gedeelde componenten)

- **Geen dubbele kaartkaders:** Gebruik `border-transparent` en `bg-transparent` op zowel de kaart-`<button>` als het `<img>`-element wanneer een SVG-kaartafbeelding actief is, en toon alleen een `ring-2` bij hover of selectie. Zo tekenen afgeronde SVG-kaarten direct op het groene laken zonder wit onderliggend rechthoekje.
- **Groepering per kleur (♠, ♥, ♦, ♣) & proportionele pasvorm:** Groepeer kaarten in een hand altijd zichtbaar per kleur (`data-suit-group`):
  - Kaarten *binnen dezelfde kleur* staan dichter op elkaar (of dakpansgewijs overlappend op smalle schermen zodat de linker indexkolom met rang en kleursymbool scherp zichtbaar en aantikbaar blijft, zonder afgesneden hoekcijfers).
  - Tussen *verschillende kleuren* zit duidelijke extra tussenruimte zodat de kleurverdeling in één oogopslag leesbaar is op Biedscherm, Speeltafel, Analysetafel en HandView.
  - Op Tablet en Mobile wordt de kaartbreedte en horizontale overlap proportioneel berekend inclusief de tussenruimtes tussen de vier kleurgroepen, zodat alle 13 kaarten altijd 100% binnen de schermbreedte passen zonder afgesneden buitenste kaarten.
- **Rustige windlabels met subtiele visuele beurt-indicatie (NBB-term "beurt"):** Toon geen ruisteksten zoals `13 kaarten`, `(STANDAARD)`, `HAND VAN ZUID (JOUW BEURT VOOR BOD)` of een losse tekstbadge achter het windlabel. Gebruik overal de NBB-term **beurt** (*aan de beurt*) en geef de beurt-indicatie subtiel op het windlabel (`ZUID`) zelf: warm goud (`text-amber-300 font-bold`) met een klein goud statuspuntje ervoor (`opacity-100` vs. `opacity-0`) en een subtiele `ring-1 ring-amber-400/50` (`ring-transparent` wanneer een andere speler aan de beurt is).

---

## 4. Strikte scheiding Speler- vs. Trainer-profiel

- **Speler-profiel (`inspectieModus === 'off'`):** Toon tijdens het bieden en spelen **nooit** automatische trainertoelichtingen (`Trainertoelichting`) of spoilers over biedingen en slagen. Uitleg verschijnt uitsluitend op expliciet verzoek van de speler (bijvoorbeeld via de `Hint`-knop of het aantikken van een bod).
- **Trainer-profiel (`inspectieModus === 'trainer'`):** Toont wel directe didactische toelichtingen bij bied- en afspeelbeslissingen.
