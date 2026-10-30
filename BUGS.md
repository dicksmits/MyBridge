# BUGS

Formaat: `[datum] | [scherm] | [wat ik zag] | [ernst 1-5]`

*Geen gemelde bugs op dit moment.*
[2026-10-28] | docs/ | twee protocolbestanden met verschillende namen (NL/EN), Naamgeving moet worden aangepast | 2

---------------------------------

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

------------------------------

## Play-tag: dash-notatie

**Beschrijving**
Dash (`-`) wordt gebruikt om niet-gespeelde kaarten aan te geven. In de corpus van 1000 borden komen 20.723 dash-tekens voor — gemiddeld 20 per bord.

**Huidige staat**


**[OPGELOST]** Sessie 13 — `reconstrueerSlagen()` accepteert nu partiële verlopen en dash-notatie.


**Impact**
Zonder dash-ondersteuning zijn 998/1000 borden niet bruikbaar.

**Prioriteit**
Hoog — blokkerend voor end-to-end validatie.

**Oplossing**
Analyseer eerst de context van de dash in één bestandsample:

1. Staat de dash altijd in dezelfde kolom?
2. Komt een dash voor in het midden van een slag, of alleen aan het begin/einde?
3. Is de dash consistent (altijd 4 kolommen met soms dash)? | 4

   
   - *Probleem*: In PBN-bestanden veroorzaakte dash-notatie (-) bij claims een Error (Ongelijk aantal gespeelde kaarten: ...) in reconstrueerSlagen().
   - *Oplossing (Sessie 13)*: parsePlayTags() skipt dashes (-) als markering voor claims/niet-gespeelde kaarten. reconstrueerSlagen() ondersteunt nu ongelijke kaartaantallen, reconstrueert partiële slagen (partieel: true, kaarten.length < 4) en markeert het verloop met volledig: false en geclaimd: true. Invariant ns + ew === slagen.length blijft 100% gegarandeerd.

    

   - *Status*: Volledig opgelost en gedekt door 20+ tests over 11 suites.
