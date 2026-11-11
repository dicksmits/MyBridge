## BUGS opgelost/historie

### [2026-11-02] Sessie 33: Correctiesessie Gameflow & Speeltafel (Fixes op basis van BUGS.md)

- **2026-11-02 | Biedbox / Veiling | Zichtbaarheid van kaarten tijdens de veiling | Ernst: 1**

  - *Probleem*: De overgang naar de tafel toonde momenteel alleen de bidding box en géén kaarten, terwijl een biedproces onmogelijk is zonder dat de speler zijn of haar hand kan inzien.
  - *Oplossing*: Handweergave van de actieve bieder (`Hand van ${actieveSpeler}`) toegevoegd in `GameTable.tsx` tijdens de biedfase (`fase === 'bidding'`), inclusief kaart- en handaantallen.
  - *Status*: Opgelost en getest in `test/game-flow.test.tsx`.

- **2026-11-02 | Speeltafel / Card | Visuele weergave / Kaartimages vs. Symbolen | Ernst: 1**

  - *Probleem*: De speeltafel laadt direct zware kaartimages (SVG's) op een moment dat de volledige asset-mapping nog niet stabiel is.
  - *Oplossing*: Schone tekstuele weergave met zuivere UTF-8 symbolen (♠, ♥, ♦, ♣) en rangen (A, H, V, B, 10...) via `Card.tsx` gehandhaafd zonder afhankelijkheid van externe beeldbestanden.
  - *Status*: Opgelost en geverifieerd via component- en snapshot-tests.

- **2026-11-02 | Speeltafel / PlayTable | Uitkomstbeurt & Engine-koppeling (niet geforceerd Zuid) | Ernst: 1**

  - *Probleem*: Het scherm wees wel de juiste windrichting aan voor de uitkomst, maar de logica dwong af dat alleen Zuid kon beginnen.
  - *Oplossing*: De actieve speelhand in `PlayTable.tsx` dynamisch gekoppeld aan `aanDeBeurt` (`{aanDeBeurt} (Aan de beurt)`), zodat de formele uitkomer (linker tegenstander van de leider conform WBF Law 44A) als eerste de kaart kan uitspelen, ongeacht windrichting (Noord, Oost, Zuid of West).
  - *Status*: Opgelost en gedekt door integratietests.

- **2026-11-02 | Speeltafel / PlayTable | Sortering van alle handen (Noord, Oost, Zuid, West) | Ernst: 2**

  - *Probleem*: Alleen de hand van Zuid werd gesorteerd; de overige handen aan de tafel bleven ongesorteerd.
  - *Oplossing*: `sorteerKaarten()` structureel toegepast op alle vier de windrichtingen (`gefilterdeAlleHanden.Noord`, `Oost`, `Zuid`, `West`) in `PlayTable.tsx` en `generateNewDeal()` in `GameTable.tsx`.
  - *Status*: Opgelost en geverifieerd conform bridge-sort (Schoppen > Harten > Ruiten > Klaveren, hoog naar laag).

---

### [2026-10-30] Sessie 13: PBN Dash-notatie bij claims

- **2026-10-30 | Engine / play-record | Dash-notatie (-) en ongelijke kaartaantallen bij claims | Ernst: 4**
  - *Probleem*: In PBN-bestanden veroorzaakte dash-notatie (`-`) bij claims een Error (`Ongelijk aantal gespeelde kaarten: ...`) in `reconstrueerSlagen()`.
  - *Oplossing (Sessie 13)*: `parsePlayTags()` skipt dashes (`-`) als markering voor claims/niet-gespeelde kaarten. `reconstrueerSlagen()` ondersteunt nu ongelijke kaartaantallen, reconstrueert partiële slagen (`partieel: true`, `kaarten.length < 4`) en markeert het verloop met `volledig: false` en `geclaimd: true`. Invariant `ns + ew === slagen.length` blijft 100% gegarandeerd.
  - *Status*: Volledig opgelost en gedekt door 20+ tests over 11 suites.

**[2026-10-29] |## Play-tag: onvolledige slagen**

**Beschrijving**  
De PBN 2.1 spec staat toe dat een `[Play]`-verloop midden in een slag stopt ("just stop writing"), met `-` voor niet-gespeelde kaarten. Huidige `reconstrueerSlagen()` werpt een `Error` als spelers ongelijk aantal kaarten hebben gespeeld.

**Rede voor beperking**  
Even aantal kaarten vereist voor reconstructie van volledige slagen via Law 44G (winnaar van vorige slag leidt volgende). Ongelijke aantallen kunnen niet worden omgezet naar complete slagen.

**Impact**  

- Afgebroken partijen of eindspel-analyses (< 13 slagen) worden **geweigerd** indien niet alle vier dezelfde kaartaantal hebben gespeeld.
- Volledige slagen (4 kaarten per slag) worden correct verwerkt — zie test 17 (`optimum_play.pbn`).

**Voorkeur**  
Accepteren met `volledig: false` en het aantal gereconstrueerde slagen teruggeven (bijvoorbeeld 3 volle slagen + 1 partiële). Dit vereist extra logica: partiële slagen markeren, `slagenPerPartij` op basis van winnaars alleen.

**Oplossing**  

- Laag risico: geen nieuwe features, alleen tolerantie voor afgebroken data
- Prioriteit: laag (geen blokkende issue voor sessie 13)
- Status: open

**Referenties**  

- PBN 2.1 spec: "just stop writing" clause
- Law 44G (Lead to Next Trick)
- Test 17: `reconstrueerSlagen` met 4 volle slagen — groen | 4

------------------------------

**[2026-10-29] |## Play-record tests: ontbrekende edge cases**

**Beschrijving**  
Twee eisen uit sessie 12-opdracht zijn niet expliciet getest:

1. `volledig: false` wanneer minder dan 13 slagen
2. `slagenPerPartij.ns` + `slagenPerPartij.ew` = aantal slagen

**Status**  
Impliciet gedekt in test 17 (fixture-validatie), maar geen losse tests.

**Impact**  
Rood bij regressie in tellingen of `volledig`-flag.

**Prioriteit**  
Laag — geen blokkend issue. Aanvullende tests nemen ≈ 10 min.

**Oplossing**  
Twee aanvullende tests voor sessie 13 als tijd beschikbaar is.  | 3

---

| Datum              | beschrijvng                                                                                                                 | wat ik zag/oplossingsrichting                                                                                                                      | Status                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 2026-11-05         | Bridge bugs uit speeltafel halen                                                                                            | - kaarten dicht voor uitkomst<br/>- Dummy en eigen hand open<br/>- de juiste volgorde spelen<br/>- kaarten neerleggen na slag conform slagenteller | Fixed in sessie 47/48/49                                                                                    |
| 2026-11-05         | Delay na slag niet in te stellen                                                                                            | geen UI element. Toevoegen                                                                                                                         | Fixed in sessie 47/48/49                                                                                    |
| 2026-11-06			<br/> | Biedmotor: robot opent een hand met 10 HCP en 5 schoppen (5-3-3-2) met 2♠ met alert en uitleg “4 schoppen en geen 4 harten” | Moet gedebugged worden                                                                                                                             | Fixed in sessie 62                                                                                          |
| 2026-11-06         | Afspel AI: de robot als derde man doet wat hij kan, altijd, zelfs als de slag zeker aan de partner blijft                   | Logica versterken, onthouden wat er al uit is, kijken naar de dummy                                                                                | Fixed in sessie 64                                                                                          |
| 2026-11-07         | Afspel AI: dummy troefde en de robot onderttroefde daarna terwijl hij nog een vuiltje kon weggooien                         | Logica versterken, geen waardevolle kaarten wegdoen in een verloren slag                                                                           | Fixed in sessie 67 (kiesLaagsteVuiltje en troefbehoud in playPipeline.ts, test test/play-ai-trumps.test.ts) |
|                    |                                                                                                                             |                                                                                                                                                    |                                                                                                             |
