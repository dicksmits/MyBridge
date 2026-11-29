# UI-Ontwerpstandaard — MyBridge

Dit document legt de vaste, herbruikbare UI-principes vast die bindend gelden voor **alle** huidige en toekomstige schermen van MyBridge (Biedscherm, Speeltafel, Analysetafel, Handwerkplaats en overige schermen) op alle 5 ondersteunde viewports (Desktop, Tablet Portrait, Tablet Landscape, Mobile Portrait, Mobile Landscape).

> **Synchronisatie-afspraak:** Dit project gebruikt géén gekoppelde Git-repository in Google AI Studio. Synchronisatie tussen Google AI Studio en de lokale ontwikkelomgeving verloopt uitsluitend via **ZIP-exports**. Alle UI-componenten, documentatie en tests worden daarom altijd volledig consistent in de workspace bijgehouden.

---

## 1. Zero Layout Shift (harde eis)

Schermen mogen tijdens bieden, spelen, analyseren of wisselen van beurt **nooit** verspringen (geen Cumulative Layout Shift of reflow van omliggende containers):

- **Reserveer altijd vaste hoogtes en breedtes:** Geef dynamische meldingen, badges, slagwinnaar-indicatoren, kaartslots, veilinghistorie-containers en handrijen altijd expliciete vaste afmetingen (`min-h-[...]`, `h-[...]`, `w-[...]` of expliciete `style={{ width, height }}`), gelijk aan de maximale inhouds- of kaarthoogte — ook wanneer er `0` kaarten of `0` biedingen zijn.
- **Zichtbaarheid schakelen zonder DOM-reflow:** Verberg tijdelijke elementen (zoals beurt-indicatoren `Aan zet`, hints of slagwinnaar-acties) met `invisible` of `opacity-0` in plaats van ze voorwaardelijk uit de DOM te verwijderen (`{conditie && ...}`), of plaats ze in een container met een gegarandeerde vaste hoogte.
- **Constant box-model:** Wijzig bij hover, selectie of actieve status nooit `padding` of `border`-dikte. Gebruik uitsluitend `ring-2` en/of `transform` (`-translate-y-*`).
- **Verplichte `tabular-nums`:** Gebruik `tabular-nums` voor alle cijfers, tellers, slagenstanden, scores, HCP en spelnummers zodat cijferwisselingen geen horizontale verschuiving veroorzaken.

---

## 2. Rustige, contextuele bovenbalk

- **Eén enkele compacte regel:** Elke spelfase toont één compacte navigatie-/actiebalk (`42px`) zonder dubbele rijen.
- **Alleen fase-relevante acties:** Toon uitsluitend knoppen die bij de huidige spelfase horen:
  - *Tijdens het bieden:* `Terug`, compacte spel- & kwetsbaarheidspil, `Ongedaan maken`, `Hint` en het compacte instellingen-/menu-icoon (`Tandwiel`). Verberg afspeelknoppen zoals `Laatste slag` of `Claim` tijdens de veilingfase.
  - *Tijdens het afspelen:* `Terug`, actief contract, `Claim`, `Ongedaan maken`, `Hint`, `Laatste slag`, `Biedverloop` en het instellingen-/menu-icoon.

---

## 3. Kaartweergave & handspacing (gedeelde componenten)

- **Geen dubbele kaartkaders:** Gebruik `border-transparent` en `bg-transparent` op zowel de kaart-`<button>` als het `<img>`-element wanneer een SVG-kaartafbeelding actief is, en toon alleen een `ring-2` bij hover of selectie. Zo tekenen afgeronde SVG-kaarten direct op het groene laken zonder wit onderliggend rechthoekje.
- **Groepering per kleur (♠, ♥, ♦, ♣):** Groepeer kaarten in een hand altijd zichtbaar per kleur (`data-suit-group`):
  - Kaarten *binnen dezelfde kleur* staan dichter op elkaar (of dakpansgewijs overlappend op smalle schermen zodat de linker indexkolom met rang en kleursymbool scherp zichtbaar en aantikbaar blijft, zonder afgesneden hoekcijfers).
  - Tussen *verschillende kleuren* zit duidelijke extra tussenruimte zodat de kleurverdeling in één oogopslag leesbaar is op Biedscherm, Speeltafel, Analysetafel en HandView.
- **Rustige windlabels zonder overbodige metadata:** Toon geen ruisteksten zoals `13 kaarten`, `(STANDAARD)` of `HAND VAN ZUID (JOUW BEURT VOOR BOD)`. Gebruik rustige windlabels (`Noord`, `Oost`, `Zuid`, `West` of `N`, `O`, `Z`, `W`) met een subtiele beurt-indicator (`Aan zet` / `Your turn` / `À vous`, geschakeld met `invisible`).

---

## 4. Strikte scheiding Speler- vs. Trainer-profiel

- **Speler-profiel (`inspectieModus === 'off'`):** Toon tijdens het bieden en spelen **nooit** automatische trainertoelichtingen (`Trainertoelichting`) of spoilers over biedingen en slagen. Uitleg verschijnt uitsluitend op expliciet verzoek van de speler (bijvoorbeeld via de `Hint`-knop of het aantikken van een bod).
- **Trainer-profiel (`inspectieModus === 'trainer'`):** Toont wel directe didactische toelichtingen bij bied- en afspeelbeslissingen.
