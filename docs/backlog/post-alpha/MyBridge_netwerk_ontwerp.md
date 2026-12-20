# MyBridge netwerktoernooien — ontwerp en fasering

Status: concept v0.1 · Taal: Nederlands · Doel: beslissingsdocument vóór de bouw

---

## 1. Doel

MyBridge moet toernooien kunnen faciliteren met mensen en robots, over het internet, tegen lage kosten:

- **Paren en viertallen (teams)**, beide in een **Zwitserse (Swiss) indeling** over meerdere ronden.
- Deelnemers sluiten aan via **uitnodigingslinks** die de centrale MyBridge-server verstuurt.
- Per toernooi is er een relay (verbindingspunt); robots kunnen in de browser van een speler meedraaien, maar ook elders.
- Een **volledig nieuwe implementatie**, naar gebruikelijke werkwijze: een autoritatieve server, een deterministische regelkern en een eventlog. Het Blue Chip Bridge-protocol en Bridge Moniteur dienen als referentie, niet als basis.

### Uitgangspunten

1. De server is de enige autoriteit over regels, giffen en uitslag. Clients vragen en tonen alleen.
2. De regelkern is puur (geen I/O) en draait overal: server, browser, tests, robots.
3. Alles wat gebeurt is een **event**; de toestand is af te leiden uit de eventlog. Herstel na een verbroken verbinding is daardoor eenvoudig.
4. Eén eigen protocol voor eigen clients, plus een **adapter** voor het Blue Chip-protocol voor externe robots.
5. Zo weinig vaste kosten als mogelijk: geen server die draait zonder dat er gespeeld wordt.

### Buiten scope (voorlopig)

- Ranglijsten over toernooien heen, ELO of clubadministratie.
- Betalingen en inschrijfgeld.
- Biedsystemen en robot-intelligentie zelf (alleen de koppeling).
- Mobiele apps; browser eerst.

---

## 2. Referentiemateriaal

### 2.1 Blue Chip Bridge Table Manager protocol (spec v18, 2005)

Eén tafel, vier spelers, één Table Manager (TM). Platte ASCII-regels over TCP, afgesloten met CRLF. De TM deelt, bewaakt de regels en houdt de score bij. Een speler krijgt alleen zijn eigen hand; dummy volgt na de eerste uitkomst. Streng lockstep: na elke zet volgt één antwoord, en spelers melden "ready for …" om te synchroniseren.

**Overnemen:** de volgorde van een spel (verbinden, teams, gift, bieden, spelen), het idee dat de TM de gift uitdeelt en elke speler alleen eigen informatie ziet, en het alertmodel (de partner ziet de alert niet).

**Niet overnemen:** lockstep-synchronisatie, TCP als enige transport, het ontbreken van tijdsbeheer, herverbinden, claimen en toernooistructuur.

### 2.2 Bridge Moniteur v1.7 (Gérard Joyez, REBOL)

Een werkende TM en speler-interface met PBN-invoer en -log, matches, hervatten, gift overslaan met strafpunten, remote display en alert-pauzes.

**Observaties uit de code (`bm17.r`):**

- Verbinden: `Connecting "naam" as "stoel" using protocol version 17|18`; "Any" geeft de eerste vrije stoel; een volle tafel krijgt "Log-on rejected".
- Geen controle op teamnaam: er is geen authenticatie.
- Een stoel komt vrij bij verbreking; bij heraansluiten worden handen hersteld als dummy open lag.
- Illegale bieding of kaart geeft alleen een foutbericht.
- Eén TM is één tafel en één proces per poort; meerdere tafels vragen meerdere installaties.
- Er is een toeschouwersrol ("Remote Display") met meelezen van de geschiedenis.

**Overnemen:** de lijst met toernooifuncties (hervatten, overslaan, pauze, toeschouwer, PBN-log). **Niet overnemen:** de bestandsgebonden werking en de verbindingsopzet via IP en poort.

> Licentie: de documentatie zegt "open source", maar er is geen licentietekst gevonden. Gebruik de code als referentie en schrijf alles opnieuw. Vraag de auteur om toestemming als er toch delen worden overgenomen.

---

## 3. Architectuur

```
        browser / robots                      externe robots
   (native JSON over WebSocket)         (Blue Chip tekstprotocol, TCP)
              │                                    │
              │                         WS↔TCP-brug bij de eigenaar
              │                                    │
              ▼                                    ▼
      ┌─────────────────────────────────────────────────────┐
      │  Edge: Worker (wss, token-controle, routering)      │
      │  + Blue Chip-adapter (tekstregels ↔ commando/event) │
      └──────────────┬───────────────────────┬──────────────┘
                     │                       │
            ┌────────▼────────┐     ┌────────▼─────────┐
            │ Tafel-autoriteit│     │ Toernooi-        │
            │ (1 per tafel)   │◄───►│ autoriteit       │
            │ eventlog+status │     │ (1 per toernooi) │
            └────────┬────────┘     └────────┬─────────┘
                     │                       │
                     └─────────┬─────────────┘
                               ▼
                      Regelkern (puur TS)
          bieden · spelen · giffen · score · Swiss-indeling
```

Plus een **centrale MyBridge-server** voor toernooien aanmaken, uitnodigingen uitgeven en accountkoppeling. Die kan in dezelfde Worker zitten.

### 3.1 Aanbevolen hosting

**Cloudflare Workers + Durable Objects**: één object per tafel en één per toernooi. Een object dat niets te doen heeft kost vrijwel niets (WebSocket Hibernation). Controleer vóór de bouw de actuele limieten en prijzen, want die veranderen.

**Alternatieven:** een kleine VPS met Node en `ws` (voorspelbaar, maar u beheert alles zelf); WebRTC peer-to-peer (geen relay-kosten, maar een host-browser als enkel punt van falen en TURN-kosten); eigen homelab met een tunnel (prima voor ontwikkeling).

> De regelkern en het protocol zijn onafhankelijk van de hosting. Alleen de dunne laag die sockets en opslag aanbiedt verschilt per platform.

---

## 4. Domeinmodel

| Begrip | Betekenis |
|---|---|
| **Tournament** | Een toernooi: type (paren of teams), aantal ronden, instellingen, status. |
| **Entrant** | Een deelnemende eenheid: een *paar* (2 personen) of een *team* (4–6 personen, 4 aan tafel). |
| **Participant** | Een persoon of robot; heeft een rol en een identiteit (token). |
| **Round** | Eén ronde: de indeling (wie tegen wie) en de te spelen borden. |
| **Match** | Een ontmoeting tussen twee entrants in een ronde. Paren: 1 tafel. Teams: **2 tafels** (open en gesloten kamer). |
| **Table** | Eén fysieke tafel met 4 stoelen, een lijst borden en een eigen eventlog. |
| **Board** | Een gift: nummer, dealer, voorgift, handen. Is voor alle tafels in een ronde gelijk. |
| **Result** | Contract, leider, uitkomst en score van één bord aan één tafel. |

### Spelstatus per tafel

```
WACHT_OP_SPELERS → KLAAR_VOOR_BORD → BIEDEN → UITKOMST → SPELEN → BORD_KLAAR
        ▲                                                              │
        └──────────── volgend bord / einde ronde ◄─────────────────────┘
        (naast elke toestand: PAUZE door de toernooileider, STOEL_LEEG)
```

---

## 5. Regelkern en tafel

Pure TypeScript-bibliotheek, zonder netwerk of opslag.

- `apply(status, commando) → { status, events } | fout`
- **Commando's:** `Bied(stoel, bod, alert?)`, `Speel(stoel, kaart)`, `Claim`, `Pauzeer`, `Hervat`, `OverslaanBord`, `VervangSpeler` …
- **Events:** `BordGestart`, `GiftOpgegeven(stoel)`, `BodGedaan`, `UitkomstGedaan`, `DummyGetoond`, `SlagGewonnen`, `BordAfgerond`, `SpelerVerbonden`, `SpelerVerbroken`, …
- **Weergave per stoel:** een functie die uit de volledige status afleidt wat die stoel mag zien (eigen hand, dummy zodra open, openbare events). Wat een stoel niet mag zien, verlaat de server nooit.
- Volgnummers op events, zodat clients missers detecteren en kunnen bijpraten.
- Tijdsbeheer is een commando-/eventlaag: klokken per bord of per ronde, met een coulanceperiode bij verbreken.

### Verbreken en herstellen

Een verbroken speler houdt zijn stoel gereserveerd gedurende een instelbare periode. Daarna kan de toernooileider de stoel aan een robot of invaller geven. Opnieuw verbinden = de weergave van die stoel ophalen plus de gemiste events.

---

## 6. Protocollen

### 6.1 Native (WebSocket, JSON)

Elk bericht: `{ v, seq, type, … }`. Clients sturen commando's, de server stuurt events en weergaven. De server accepteert alleen berichten van de stoel die bij de verbinding hoort.

### 6.2 Blue Chip-adapter (voor externe robots)

De adapter vertaalt tekstregels naar commando's en events en handelt de "ready for …"-synchronisatie af, zodat de kern er niets van merkt. Berichtnamen die in `bm17.r` voorkomen, en dus eerst tegen de officiële spec (v17/18) te verifiëren zijn:

| Blue Chip | Intern |
|---|---|
| `Connecting "naam" as "stoel" using protocol version N` | Verbind(stoel, token) |
| `… seated` | StoelBevestigd |
| `ready for teams` / `Teams : …` | Teaminformatie sturen |
| `Start of Board` / `Ready for Deal` / `Dealer …` | BordGestart / GiftOpgegeven |
| bod (en alert) | Bied |
| `Dummy's cards : …` / `ready for dummy` | DummyGetoond |
| `<Stoel> plays <kaart>` / `To trick …` | Speel / SlagGewonnen |
| `Illegal bid` / `Illegal card` | Fout van de regelkern |
| `End of session` | Toernooi-/tafelafsluiting |

Externe robots zijn TCP-programma's. Ze verbinden via een kleine **WS↔TCP-brug** die de eigenaar zelf draait. Daardoor hoeft de server geen TCP te kunnen.

---

## 7. Toernooilaag

### 7.1 Giffen

- Giffen worden **op de server** gegenereerd en komen nooit van een client.
- Per ronde dezelfde borden voor alle tafels. Een seed per toernooi, bij voorkeur vooraf vastgelegd via een hash, zodat achteraf te controleren is dat niets is bijgesteld.
- Import en export in **PBN** (zoals Bridge Moniteur), met ondersteuning voor eigen of kant-en-klare gifsets.

### 7.2 Swiss-indeling

Beide vormen gebruiken dezelfde motor: een **pure functie** `volgendeRonde(stand, geschiedenis, instellingen) → indeling`, volledig te testen met gesimuleerde toernooien.

**Algemene regels** (te bevestigen in fase 3):

1. Ronde 1: willekeurig of op rangorde (instelbaar).
2. Daarna: sorteer op scoretotaal (VP), vorm groepen met gelijke of vergelijkbare scores en deel binnen elke groep in.
3. **Geen herhaalde ontmoetingen**; als dat niet kan, kies de minste kwaad.
4. Bij een oneven aantal krijgt één entrant een **bye** (gemiddelde score of een instelbaar aantal VP), niet tweemaal dezelfde.
5. Tie-breaks: onderlinge ontmoeting, daarna totaal-IMP-verschil of een gelijkwaardige maat.
6. Deterministisch gegeven dezelfde invoer, en bij gelijke keuze een vaste seed.
7. De toernooileider kan een ronde handmatig bijstellen (afwezigen, uitgevallen spelers) vóór de start.

### 7.3 Swiss-paren

- Een match is **één tafel**: paar A (NZ) tegen paar B (OW), op een reeks borden (bijv. 2–4, instelbaar).
- De score van de reeks wordt gewaardeerd op een van deze manieren (instelbaar, **keuze open**): *IMP tegen het veld* (cross-IMP of datum) of matchpunten, omgezet naar **VP** per ronde.
- Omdat alle tafels dezelfde borden spelen, komt de vergelijking met het veld uit de gelijke giffen.

### 7.4 Swiss-viertallen (teams)

- Een match is **twee tafels**: team A zit NZ aan tafel 1 en OW aan tafel 2; team B andersom. Beide tafels spelen dezelfde borden (de "gesloten kamer").
- De uitslag is een **IMP-match**: IMP-verschil per bord over beide tafels, opgeteld, omgezet naar **VP** met een schaal (bijv. 20–0; schaal vastleggen in fase 4).
- Elk team heeft 4 spelers aan tafel (reserves mogelijk). Beide tafels moeten klaar zijn voordat een bord als afgerond geldt; de toernooilaag houdt de ontmoeting bij.
- Teams kunnen uit mensen en robots bestaan, bijvoorbeeld "twee mensen en twee robots" of een compleet robotteam.

### 7.5 Toernooileider

Pauzeren en hervatten van tafels, een bord overslaan (met of zonder strafpunten), een speler vervangen of door een robot laten vervangen, de ronde handmatig bijstellen, een tafel sluiten, de stand en de speelgeschiedenis inzien, PBN exporteren.

---

## 8. Robots

Eén interface: een robot is een **client op één stoel** die het native protocol spreekt (of via de adapter). Drie plaatsingen, instelbaar per toernooi:

| Plaatsing | Wanneer | Let op |
|---|---|---|
| **In de browser van een speler** (Web Worker) | Casual toernooien, laagste kosten | De hand van de robot staat in die browser; een speler kan hem in principe inzien. Eerlijk melden. |
| **Extern** (via de adapter, eigen machine) | Serieuze toernooien, bestaande engines | De eigenaar draait de WS↔TCP-brug. |
| **Op de server** | Later, als er reken- en kostenruimte is | CPU-limieten van het platform controleren. |

Robots krijgen **alleen** wat een mens op die stoel ook zou zien.

---

## 9. Identiteit, uitnodigingen en fair play

- De centrale server geeft per deelnemer een **uitnodigingstoken**: toernooi, rol (speler, robot, toeschouwer), entrant en eventueel stoel, met een einddatum en ondertekend (HMAC of JWT).
- De link verwijst naar de statische MyBridge-pagina en bevat het token in het **fragment** (`#…`), dat nooit naar een server gaat. Bij het verbinden stuurt de client het token als eerste bericht en niet als queryparameter.
- De relay controleert alleen de handtekening en hoeft verder niets te onthouden.
- Tokens zijn herroepbaar (toernooileider) en eenmalig voor een stoel tegelijk; een tweede verbinding op dezelfde stoel vervangt de eerste.
- **Toeschouwers** krijgen alleen openbare events, bij voorkeur met vertraging.
- Beperk berichtfrequentie en berichtgrootte per verbinding.
- Eerlijk spelen: alle giffen en uitslagen komen van de server; de eventlog is de bron van waarheid; elk toernooi kan achteraf als PBN worden geëxporteerd en gecontroleerd.

---

## 10. Fasering

Elke fase heeft een duidelijk eindpunt. Ga pas door als de **acceptatiecriteria** gehaald zijn.

### Fase 0 — Besluiten en opzet *(klein)*

- Leg de open vragen uit §12 vast als korte beslissingen.
- Kies de repositorystructuur: kern, tafel, toernooi, edge, client als aparte pakketten.
- Zet het testframework en de CI klaar.
- **Klaar als:** de beslissingen staan op papier en het lege skelet bouwt en test.

### Fase 1 — Regelkern en tafel, zonder netwerk

- Biedregels, speelregels, voorgift, giffen, scoreberekening voor duplicate.
- Eventlog, toestandsmachine en weergave per stoel.
- PBN import en export.
- Robots als eenvoudige testspelers.
- **Klaar als:** duizenden gesimuleerde borden verlopen zonder regelfouten, scores kloppen tegen referentiegegevens (bijv. PBN-logs en een double-dummy-oplosser voor controle van uitkomsten) en een bord is volledig te herspelen uit zijn eventlog.

### Fase 2 — Netwerktafel

- Tafel-autoriteit als Durable Object, native protocol over WebSocket, uitnodigingstokens.
- Vier mensen in browsers spelen een bord aan één tafel; één speler vervangen door een robot in een Web Worker.
- Verbreken en herstellen, pauze, klokken.
- **Klaar als:** vier mensen (of drie mensen en een robot) spelen een reeks borden over het internet, en een verbroken verbinding is binnen de coulanceperiode zonder verlies te herstellen.

### Fase 3 — Swiss-paren

- Toernooi-autoriteit, tafelverdeling, borden per ronde, Swiss-motor (§7.2), scorewaardering en VP-omzetting voor paren (§7.3).
- Uitnodigingen, inschrijflobby en stand.
- Toernooileiderfuncties (§7.5), voor zover nodig.
- **Klaar als:** een toernooi met 8 of meer paren (waaronder robots) loopt van inschrijving tot einduitslag, en de Swiss-motor levert in simulaties met 1000 toernooien geen herhaalde ontmoetingen en geen onverklaarde byes.

### Fase 4 — Swiss-viertallen

- Match = twee tafels, IMP-match, VP-schaal, entrant met 4–6 personen.
- Synchronisatie tussen de twee tafels van één match.
- **Klaar als:** een toernooi met 6 of meer teams loopt van begin tot eind, inclusief een team met robots.

### Fase 5 — Externe robots

- Blue Chip-adapter en de WS↔TCP-brug.
- Verifieer de berichten tegen de officiële specificatie.
- Test tegen bestaande clients (bijv. Bridge Moniteur als speler-interface en een bestaande robot).
- **Klaar als:** een externe robot speelt een volledig toernooi via de adapter, en de adapter wijst fouten (illegale zetten, stilvallen) correct af.

### Fase 6 — Robuustheid en beheer

- Volledige toernooileiderfuncties (vervangen, overslaan met straf, bijstellen).
- Toeschouwers, tijdsbeheer, herstel na het wegvallen van een tafel of toernooi.
- Belastingtest, kostenmeting, beveiligingsrondes (rate limits, tokenmisbruik).
- **Klaar als:** een toernooi met meer dan 40 deelnemers draait, met opzettelijk verbroken verbindingen, binnen de gestelde kostengrens.

### Fase 7 — Afwerking en open bèta

- Gebruikerservaring, documentatie voor toernooileiders en robot-eigenaren, meertaligheid.
- Besloten bèta met echte spelers, daarna open.

> **Volgorde-opmerking:** de volgorde 1 → 2 → 3 → 4 laat steeds iets werkends zien. Fase 5 kan eerder als je externe robots al vroeg wilt testen; hij hangt alleen af van fase 2.

---

## 11. Kwaliteit en testen

- **Regelkern:** eigenschappen-tests (willekeurige borden, elke legale zet is toegestaan, elke illegale wordt geweigerd), referentiegiffen, score-tabellen.
- **Swiss-motor:** simulaties met veel toernooien en gevarieerde aantallen (even, oneven, uitvallers); controle op herhalingen, byes en determinisme.
- **Protocol:** conformiteitstests tegen opgenomen Blue Chip-sessies.
- **Netwerk:** chaostests (verbreken, dubbele verbindingen, vertraging, volgorde verwisseld).
- **Kosten:** meet berichten en objecttijd per toernooi en extrapoleer.

---

## 12. Risico's en open vragen

| # | Vraag of risico | Waarom het ertoe doet |
|---|---|---|
| 1 | **Scorewaardering voor Swiss-paren**: IMP tegen het veld of matchpunten, en welke VP-schaal? | Bepaalt de stand en de Swiss-indeling. |
| 2 | **VP-schaal voor teams** en aantal borden per ronde. | Idem. |
| 3 | **Hoe streng is fair play?** Robot in een spelersbrowser is acceptabel voor casual toernooien, niet voor serieuze. | Bepaalt of server- of externe robots eerder nodig zijn. |
| 4 | **Licentie Bridge Moniteur** en gebruik van het Blue Chip-protocol. | Juridisch; vraag de rechthebbenden. |
| 5 | **Verificatie van de Blue Chip-spec** (v17 en v18 verschillen). | De adapter moet kloppen met echte robots. |
| 6 | **Platformlimieten en kosten** van Durable Objects (verbindingen, CPU, opslag). | Controleer actuele limieten voor fase 2 en meet in fase 6. |
| 7 | **Claimen, terugnemen, alertregels** en regelvarianten (bv. NBB-regels). | Bepaalt de regelkern. |
| 8 | **Accounts en identiteit**: hoeveel moet de centrale server van spelers kennen? | Privacy en beheer. |
| 9 | **Wat gebeurt er bij langdurig wegvallen** van een tafel of toernooi? | Moet voor de toernooileider bruikbaar zijn. |
| 10 | **Schaal**: hoeveel gelijktijdige toernooien en deelnemers worden verwacht? | Stuurt hosting en kostenmodel. |

---

## 13. Eerstvolgende stappen

1. Beantwoord vraag 1–3 uit §12 (of kies een voorlopige waarde).
2. Zet fase 0 op: repostructuur, tests en CI.
3. Begin fase 1 met de regelkern en PBN-uitwisseling; dit levert meteen herbruikbare code op voor alle volgende fasen.
