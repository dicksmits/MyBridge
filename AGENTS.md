# AGENTS.md — MyBridge Werkafspraken & Architectuurregels

Dit document bevat de vaste project- en ontwikkelafspraken voor alle sessies in MyBridge.

## 1. Sync-workflow (ZIP-exports)

- Dit project gebruikt **géén gekoppelde Git-repository** in Google AI Studio.
- Synchronisatie tussen Google AI Studio en de lokale ontwikkelomgeving verloopt uitsluitend via **ZIP-exports**.
- Werk altijd vanuit de actuele staat in de workspace en houd bestanden, tests en documentatie volledig consistent voor export.

## 2. Bindend Ontwikkelprotocol

- Lees en volg **`docs/protocol/PROTOCOL.md`** (Deel B t/m Deel E zijn bindend):
  - **Test-first (B2):** eerst een falende test schrijven en draaien, daarna pas implementeren.
  - **Nooit een test verzwakken (B6):** bij een falende test eerst de implementatie controleren; alleen een aantoonbaar verouderde test bewust en met vermelding in `docs/sessions/S###.md` (`## Besluiten`) bijwerken.
  - **Volledige meertaligheid (B16):** elke UI-tekst en bridgeterm in NL, EN en FR bijhouden.
  - **Versienummer (B17):** werk aan het eind van elke sessie `src/config/version.ts` (`APP_SESSION`, `APP_VERSION`, `APP_BUILD_DATE`) en `test/version.test.ts` bij.
  - **Sessiedocumentatie (B1/B8):** schrijf `docs/sessions/S###.md` (inclusief het opgegeven release-label in zowel de H1-titel als de frontmatter-`titel`, bijv. `# Sessie 303 (na alpha v0.302.0) — ...`, vanaf Sessie 303) en draai `npm run docs && npm run docs:check`.
  - **Poortwachters (B4):** `tsc --noEmit` moet altijd schoon zijn. Gebruik tijdens dagelijkse sessies een slimme teststrategie: `npm run test:changed` (plus het domein-script zoals `npm run test:network` en `npm run test:docs`) en `npm run build` bij codewijzigingen; draai de volledige `npm test` bij engine-wijzigingen of vóór een merge/release naar `main`.

## 3. Harde UI-architectuurregel & UI-Ontwerpstandaard (`docs/ui-standaard.md`)

- Lees en volg bij elke UI-wijziging **`docs/ui-standaard.md`** (geldend voor Biedscherm, Speeltafel, Analysetafel en overige schermen op alle 5 viewports: Desktop, Tablet Portrait/Landscape, Mobile Portrait/Landscape):
  - **Zero Layout Shift:** schermen mogen nooit verspringen.
  - **Rustige, contextuele bovenbalk:** één enkele regel met alleen acties die bij de huidige spelfase horen.
  - **Kaartweergave & handspacing:** `border-transparent` / `bg-transparent` bij actieve SVG-kaarten, groepering per kleur (♠, ♥, ♦, ♣) met extra ruimte tussen verschillende kleuren, en rustige windlabels (`Zuid` met subtiele gouden beurt-indicatie wanneer de speler **aan de beurt** is, zonder extra tekstbadge, `13 kaarten` of `(STANDAARD)`).
  - **Strikte scheiding Speler- vs. Trainer-profiel:** in het **Speler**-profiel worden nooit automatische trainertoelichtingen of spoilers getoond.

Bij élke huidige en toekomstige UI-wijziging in MyBridge geldt de strikte eis dat schermen tijdens spelen, bieden, analyseren of navigeren **nooit** verspringen (geen Cumulative Layout Shift / reflow van omliggende containers):

1. **Vaste maten reserveren:** geef dynamische meldingen, badges, slagwinnaar-indicatoren, kaartslots, kleurrijen en handcontainers altijd expliciete vaste hoogtes en/of breedtes (`min-h-[...]`, `h-[...]`, `w-[...]`, of expliciete `style={{ width, height }}`), gelijk aan de maximale/kaarthoogte — ook wanneer er `0` kaarten over zijn.
2. **Zichtbaarheid schakelen zonder reflow:** verberg tijdelijke meldingen, knoppen of lege slots bij voorkeur met `invisible` / `opacity-0` in plaats van conditioneel renderen (`{conditie && <Element />}`) wanneer aan- of afwezigheid de layout verschuift, of plaats ze binnen een container met gegarandeerde vaste hoogte.
3. **Geen veranderend box-model bij selectie, hover of winnaar:** voeg bij selectie, hover of slagwinnaar-markering nooit extra `padding` of dikkere `border`-breedte toe; gebruik uitsluitend `ring-2` en/of `transform` (`-translate-y-*`) op een constant `border`-kader (`border-transparent` bij actieve kaart-SVG).
4. **`tabular-nums` verplicht:** gebruik altijd `tabular-nums` voor tellers, scores, slagen, HCP en kaartnummers zodat cijferwisselingen geen horizontale shift veroorzaken.
5. **Controle bij elke UI-sessie:** verifieer voor Speeltafel en Analysetafel expliciet dat het vullen/legen van 13 → 0 kaarten, het wisselen van beurt en het tonen/verbergen van slagwinnaar-indicatoren nul pixels layout-verschuiving oplevert.
