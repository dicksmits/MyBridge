# MyBridge — Toekomstvisie en Strategische Roadmap

> Strategische en architecturale routekaart voor MyBridge vanaf de huidige ontwikkelstand op `develop` (`Alpha 1.0.0-dev.382+`) richting `Alpha 1.1.0`, `Alpha 1.2.0`, `Alpha 2.0.0`, `Beta 1.0.0` en `Version 1.0`.

---

## 1. Uitgangspunten

* **Gebruiker centraal:** Ondersteuning voor zowel serieuze wedstrijdspelers (strikte wedstrijdmodus, nauwkeurige bied- en speelsterkte, toernooien) als lerende bridgers (uitleg, analyse, eigen conventies en trainingshulpmiddelen).
* **Eerst kern & leesbaarheid, dan netwerk & schaal:** Eerst de single-player bridge-engine, conventies, bied-/speelsterkte en schermindeling op orde brengen voordat multiplayer en toernooi-orkestratie op de kern worden gebouwd.
* **Drietaligheid (NL / EN / FR):** Nieuwe UI-teksten, meldingen en biedregels sluiten aan op de bestaande meertalige opzet (`nl`, `en`, `fr`) en correcte bridge-notatie per taal.
* **Release-discipline:** `develop` loopt door met ontwikkelversies en sessienummers, terwijl release-branches en tags de stabiele mijlpalen markeren.

---

## 2. Release-ladder en Mijlpalen

| Mijlpaal | Focus | Belangrijkste onderdelen & opleverpunten |
| :--- | :--- | :--- |
| **Doorlopend op `develop`** | Lopende ontwikkeling na Alpha 1.0.0 | Kleinere functionele puntjes post-Alpha (zoals partner-bieduitleg bij wedstrijdmodus UIT en het toevoegen van **Le SEF**) en afronden van `TODO_CONVENTIES` |
| **AI & UI-verbetering** | Sterkte & schermweergave | Meerdere rondes bied- en spelsterkte verbeteren tegen benchmarks; grondige UI-ronde voor betere zichtbaarheid op desktop, mobiel en kleinere tablets |
| **Alpha 1.1.0** | Sterke single-player & UI | Volwassen bied- en speel-AI, conventies bijgewerkt, en een rustige, goed leesbare UI op alle schermformaten |
| **Netwerkplay** | Realtime meerpersoonsspel | Client-server architectuur voor spelen met anderen aan tafel, veilige kaart-/staatverdeling en opvang bij verbindingsverlies |
| **Alpha 1.2.0** | Speelbare multiplayer | Stabiele netwerkpartijen met meerdere spelers en robots |
| **Toernooi-orkestratie** | Meerdere tafels & wedstrijdvormen | Begeleiden van rondes, spellenverdeling, scores/klassementen en wedstrijdverloop over meerdere tafels |
| **Alpha 2.0.0** | Toernooi-mijlpaal | Werkende toernooi-orkestratie bovenop de multiplayer- en spelbasis |
| **Gebruikers & groei** | Uitnodigen & word-of-mouth | Laagdrempelig uitnodigen, delen met clubgenoten en bekenden, en feedback verzamelen van nieuwe gebruikers |
| **Beta 1.0.0** | Publieke testfase | Stabiliseren onder echt gebruik, onboarding verfijnen en knelpunten uit de praktijk oplossen |
| **Version 1.0** | Eerste volledige versie | Volwaardig, stabiel en breed inzetbaar MyBridge-platform |

---

## 3. Gefaseerde Uitwerking

### Fase A — Post-Alpha Puntjes & `TODO_CONVENTIES`
* Oppakken van gerichte post-Alpha verbeteringen (waaronder bieduitleg van robotpartner in het biedscherm wanneer wedstrijdmodus UIT staat en het toevoegen van **Le SEF** als standaard systeem).
* Systematisch wegwerken van openstaande punten in `TODO_CONVENTIES`.

### Fase B — Bied- en Spelsterkte tegen Benchmarks
* Meerdere iteratierondes gericht op biedkwaliteit, afspel, tegenspel en verdedigende/aanvallende beslissingen.
* Toetsen tegen vaste benchmarkspellen en -situaties om regressies te voorkomen en zwakke plekken gericht te verbeteren.

### Fase C — Grondige UI-ronde (Desktop, Mobiel & Kleine Tablets)
* Verbeteren van zichtbaarheid, indeling, contrast en bedienbaarheid op desktop én op kleinere schermen (telefoons en kleinere tablets).
* Voorkomen van krappe layouts, overlappende elementen of onleesbare labels bij biedverloop, kaarten en analyse-/speelschermen.
* Afronding van deze fase vormt de basis voor **Alpha 1.1.0**.

### Fase D — Netwerkplay → `Alpha 1.2.0`
* Ontwerpen en bouwen van de netwerklaag voor live spelen met andere mensen (en waar nodig robots als aanvulling of vervanging).
* Zorgen voor betrouwbare synchronisatie van biedingen, kaarten, slagen en scores, inclusief netwerkveiligheid en foutafhandeling.

### Fase E — Toernooi-orkestratie → `Alpha 2.0.0`
* Uitbouwen naar georkestreerde toernooien met meerdere tafels, rondenindeling, spellenwisseling en scoreverwerking.

### Fase F — Groei, Uitnodigen, `Beta 1.0.0` & `Version 1.0`
* Inrichten van uitnodigingsstromen en deelbare momenten om nieuwe spelers en clubleden te betrekken.
* Via **Beta 1.0.0** toewerken naar een stabiele **Version 1.0**.

---

## 4. Historische Notitie (Eerdere Kaders en Fasering)

In eerdere fases van het project (onder meer rond sessies 75–133 en de modulaire conventie-/engine-stappen richting sessie 382) zijn een aantal kaders en faseringen vastgelegd die als achtergrondinformatie bewaard blijven:

* **Vroege ontwikkelafspraken:** Destijds werd onder meer gewerkt met een richtlijn voor maximaal vijf opeenvolgende conventiesessies, een verplichte i18n-regel voor nieuwe UI- en regelteksten, en een eerdere indeling in zes brede domein-/routefasen (fundament & AI, data-interoperabiliteit/PBN/analyse, biedsysteembeheer & systeemkaarten, competitievormen & historische toernooien, netwerk/multiplatform en distributie/juridisch/branding).
* **Reeds gerealiseerde bouwstenen uit eerdere fases:** Onder meer verdedigende conventies, claim-/DDS-ondersteuning, toernooi- en loopschema-import (`.rrs`, `.pbn`, `.lin`, NBB/JSON), het i18n-fundament, modulaire eigen conventies via JSON en variabele reken-/tijdbudgetten voor robots zijn in eerdere sessies opgezet.
* **Externe bondsuitslagen via verrijkte PBN:** Eerder is vastgelegd dat externe toernooi-/uitslagbronnen bij voorkeur via losse hulpmiddelen naar verrijkte PBN worden omgezet in plaats van met ingebouwde landspecifieke scrapers in de kern.

*(Voor exacte sessie- en besluitendetails per nummer: zie `docs/log/SESSIONS.md` en `docs/decisions/`.)*