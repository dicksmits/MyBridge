# Handleiding voor de Wedstrijdleider (TD) — Online Toernooien (Alpha 2.0.0)

> **Conceptversie (NL)** — opgesteld als basis voor zowel het printbare naslagwerk als de interactieve **`? Handleiding`** in het TD-dashboard.

---

## 1. De rol van de TD (wedstrijdleider) in MyBridge Online

In MyBridge staat **TD** voor **wedstrijdleider** (*Tournament Director*). In een fysieke bridgeclub loopt de wedstrijdleider tussen de tafels door, let op het tempo, handelt arbitrale oproepen af en zorgt dat iedereen op tijd naar de volgende ronde wisselt. In **MyBridge Online** vervul je precies dezelfde rol, maar dan vanuit het **7-stappen TD-dashboard**:

- **Voor de zitting (Stap 1–4):** toernooi plannen, inschrijvingen beheren, loopschema en spellen klaarzetten, paren indelen (met indien nodig een **robotpaar** bij een stilzit).
- **Tijdens de zitting (Stap 5):** rondes volgen, live borduitslagen bekijken, de zaal pauzeren of hervatten, mededelingen sturen, **TD-oproepen** met live chat afhandelen en het spelersgedrag in het oog houden via discrete **integriteitssignalen**.
- **Na de zitting (Stap 6–7):** eindstand vaststellen, zitting eventueel koppelen aan een **competitie**, frequentietabellen bekijken en persoonlijke resultatenlinks of verrijkte `.pbn`-bestanden delen.

### Wat online niet kan voorkomen (en waar je wél voor wordt geroepen)
De software bewaakt de spelregels automatisch. Een aantal klassieke zaalproblemen komen online dus **niet** voor:
- **Niet mogelijk online:** verzaken, onvoldoende bod, bod buiten de beurt, aan de verkeerde kant uitkomen, per ongeluk een kaart laten zien (strafkaarten) en rekenfouten in contract of score.
- **Waarvoor je online wél wordt geroepen:** per ongeluk verkeerd geklikt bod of kaart (*Undo*), tempo of pauzes, onenigheid over een claim, alerterings-/uitlegvragen, een uitgevallen speler (*Stoel vervangen*) en lichte integriteitssignalen.

### Wanneer heb je de beheerder (superadmin) nodig?
Jij als TD beheert je eigen toernooien. Voor account- en systeemzaken ga je naar de **beheerder (superadmin)** van jouw MyBridge-omgeving:
- Een nieuw **TD-account aanmaken** (naam, e-mail en tijdelijk wachtwoord).
- Een **wachtwoord resetten** als je niet meer kunt inloggen.
- Een TD-account tijdelijk **blokkeren** of **verwijderen**.
- Een lopend of afgerond **toernooi overdragen** aan een andere TD (bijvoorbeeld bij ziekte, vakantie of overname).
- Toernooien definitief opruimen op serverniveau.

### Belangrijke uitgangspunten (privacy & veiligheid)
- **TD-account:** je logt in met je TD-account (e-mail + wachtwoord, aangemaakt door de beheerder/superadmin). Je sessietoken blijft alleen in het geheugen van het tabblad — bij afsluiten log je dus weer schoon in.
- **Herstelcode:** per toernooi krijg je eenmalig een `tdk_...`-token/herstelcode. Bewaar die even apart als je op een ander apparaat wilt overnemen.
- **Geen verplichte e-mailadressen van spelers:** paren krijgen een eigen persoonlijke link en/of herstelcode. Delen doe je via je eigen kanaal (bijv. Signal, WhatsApp of eigen e-mailprogramma).

---

## 2. Clubavond-checklist (snelstart)

Gebruik deze korte checklist voor elke online clubavond:

- [ ] Ingelogd in het **TD-dashboard**.
- [ ] Vaste spelers/paren bijgewerkt in het **Lokaal TD-adresboek** (en indien nodig een recente JSON-back-up opgeslagen).
- [ ] **Stap 1:** Toernooi aangemaakt (datum, tijd, MP/IMP, aantal ronden, spellen per ronde, eventuele toegangscode).
- [ ] **Stap 1:** Alle paren goedgekeurd — let op de teller **`X / Y paren`** (en eventuele `+1 robot`-badge).
- [ ] **Stap 2:** Loopschema gekozen en **opgeslagen** naar de server (Howell, Mitchell, Multiplex of eigen/NBB-schema).
- [ ] **Stap 3:** Spellen klaargezet (automatisch gedeeld of `.pbn` geïmporteerd, optioneel met DD-analyse) en **opgeslagen**.
- [ ] **Stap 4:** Paren ingedeeld (handmatig of via **Opnieuw willekeurig indelen**). Bij oneven aantal: eventueel **Robotpaar inzetten op stilzit**.
- [ ] **Stap 4:** Indeling **opgeslagen** en op **Toernooi starten** geklikt.
- [ ] **Stap 5:** Tijdens het spelen: let op de **amber badge** bij TD-oproepen en de teller van **live borduitslagen**.
- [ ] **Stap 6:** Na de laatste ronde op **Toernooi definitief afronden** geklikt (en optioneel gekoppeld aan een **Competitie**).
- [ ] **Stap 7:** Totaalstand en **frequentietabellen** gecontroleerd; links en/of `.pbn` gedeeld met de paren.

---

## 3. De 7 stappen uitgelegd

### Stap 1 — Plannen & Inschrijven
- Maak een nieuw toernooi aan met titel, datum/starttijd, telling (**MP** of **IMP**), aantal ronden, spellen per ronde en eventueel een maximaal aantal paren.
- Kies de toelating:
  - **Open inschrijving:** aangemelde paren staan direct op de lijst.
  - **Goedkeuring door TD vereist:** aanmeldingen komen eerst op *In afwachting* te staan totdat jij ze goedkeurt of weigert.
- **Besloten clubavond?** Vul een toegangscode in. Laat het veld leeg als iedereen zich mag inschrijven.
- **Bovenbalk-tellers:** bovenaan het TD-paneel zie je altijd het aantal **echte** goedgekeurde paren (`X / Y paren`), eventuele `+1 robot`-badge en het aantal *wachtende* aanmeldingen.
- **Zelf paren toevoegen:** gebruik **+ Paar toevoegen** (of schrijf in één keer een hele groep uit je **TD-adresboek** in). Bij driemanschappen kun je direct de **2-uit-3** opstelling voor die avond kiezen.
- **Status:** klaar met inschrijven? Zet de status op **Gesloten**, zodat spelers zelf niets meer kunnen wijzigen.

### Stap 2 — Loopschema kiezen & opslaan
- Kies het passende schema voor het aantal paren: **Howell**, **Mitchell**, **Multiplex (NBB 93)** of een eigen schema (**Eigen loopschema's** / JSON / NBB-import).
- **Belangrijk:** sla het schema altijd op naar de server voordat je doorgaat naar de indeling (de stappenbalk geeft met een stippellijn aan wanneer een voorwaarde nog ontbreekt).
- Bij een oneven aantal paren heeft het schema een **stilzit (`BYE`)**. In Stap 4 kun je daar desgewenst een robotpaar op zetten.

### Stap 3 — Spellen klaarzetten
- Kies **Automatisch genereren** of importeer een bestaand **`.pbn`-bestand**.
- **Double-dummy (DD)-resultaten** worden automatisch berekend en meegenomen voor analyse achteraf.
- Sla de spellen op naar de server.

### Stap 4 — Spelers indelen & starten
- Controleer of alle goedgekeurde paren in de lijst staan (het scherm toont altijd `max(schema, aantal paren)` slots).
- Gebruik **Opnieuw willekeurig indelen** om alle paren in één klik te husselen. *(Ook weer beschikbaar als je een toernooi tijdelijk hebt teruggezet van Lopend naar Gesloten.)*
- **Stilzit (`BYE`)?** Klik op **Robotpaar inzetten op stilzit**. Het robotpaar (`Robot 1 / Robot 2`) speelt automatisch mee, zodat niemand hoeft stil te zitten.
  - Robotparen krijgen **géén eindstand** en tellen niet mee in het aantal echte paren (`15 / 16 paren` + `+1 robot`).
  - Meldt zich op het laatste moment toch nog een echt paar? Klik naast het robotpaar op **Robot verwijderen** en zet het echte paar erin.
- Tevreden? Klik op **Indeling opslaan** en daarna op **Toernooi starten**.

### Stap 5 — Spelen & Leiding (de zaal live beheren)
Dit is je werkscherm tijdens de avond:
- **Ronde-overzicht & Live borduitslagen:** bekijk in de matrix wie waar zit en hoeveel spellen al binnen zijn.
- **Pauzeer / Hervat (tafel of hele zaal):** blokkeert tijdelijk het bieden en spelen en toont een pauze-banner op de betrokken tafels.
- **Bericht naar alle tafels (broadcast):** stuur een korte mededeling (max. 280 tekens) naar alle spelers. Met **Bericht wissen** trek je het actieve bericht op alle tafels tegelijk weer in.
- **Toernooi herstarten:** zodra er minimaal 1 speler verbonden is, kun je het toernooi niet zomaar stil afbreken. Herstarten kan alleen met een verplichte boodschap aan alle spelers.
- **Speler vervangen:** vervang een uitgevallen speler direct aan tafel (ook handig bij een **reserve uit een driemanschap**).
- **Scheidsrechter / Review-flags:** hier zie je zowel speler-oproepen als eigen arbiter-notities. Klik op **Oplossen** om een oproep af te handelen (de oproepbanner verdwijnt dan ook direct op de spelerstafel).
- **Integriteit / Let op (standaard dichtgeklapt):** rustige TD-only meldingen (zie hoofdstuk 5).
- **Volgende ronde starten:** ga naar de volgende ronde zodra alle tafels klaar zijn (of met bevestiging als een tafel nog bezig is).

### Stap 6 — Uitslag & Afronden
- Controleer de **berekende eindstand** (`MP %` of `IMP`) en de **Live borduitslagen**.
- Optioneel open je **Frequentietabellen per spel** (travellers met contract, leider, score NZ, aantal en MP%).
- Klik op **Toernooi definitief afronden** om de status op **Afgerond (`FINISHED`)** te zetten. Vanaf dat moment kunnen spelers zelf ook de frequentietabellen zien (tijdens het spelen nooit!).
- **Zittings-PBN downloaden:** exporteert alle spellen verrijkt met `[ScoreTable]` (frequentietabellen).
- **Competitie-blok:** koppel deze afgeronde zitting eventueel direct aan een lopende competitie.

### Stap 7 — Totaalstand & Resultaten delen
- Bovenaan staat de **volledige totaalstand**.
- Per paar kun je:
  - de persoonlijke **resultatenlink kopiëren**, en
  - de **Paar-PBN downloaden** (inclusief eigen `[Contract]`/`[Declarer]`/`[Score]` én de volledige `[ScoreTable]`-frequentietabel per spel).
- Ook hier is het paneel **Frequentietabellen per spel** beschikbaar.

---

## 4. Praktijksituaties — "Wat doe ik als…?"

### Een speler roept de TD aan tafel
1. Bovenaan het TD-paneel verschijnt een amber badge (**Open oproepen**). Klik erop om naar Stap 5 te springen.
2. Klik bij de oproep op **Ga naar tafel**. De speeltafel opent als TD (read-only op kaarten, mét live **Tafelchat** direct geopend).
3. Bespreek de situatie in de chat (je berichten krijgen een gouden `TD`-label).
4. Indien nodig kun je een **laatste bod** of **laatste kaart** terugdraaien (`Undo`).
5. Klaar? Klik op **Oproep afhandelen** op de tafel óf op **Oplossen** in Stap 5.

### Oneven aantal paren (stilzit)
- Klik in Stap 4 op **Robotpaar inzetten op stilzit**.
- De robots bieden en spelen automatisch tegen het paar dat anders stil zou zitten.
- Het robotpaar komt **niet** in de eindstand en **niet** in competitiestanden.
- Komt er vóór de start alsnog een echt paar bij? Klik op **Robot verwijderen**.

### Een driemanschap (3 spelers voor 1 paarplek)
- Sla het driemanschap op in het **TD-adresboek** (met *3e speler / driemanschap*).
- Kies bij inschrijven de 2-uit-3 opstelling voor deze zitting. Een eenmalige 2-uit-3 opstelling wordt **niet** per ongeluk als apart vast paar in je adresboek opgeslagen.
- Voor een **competitie** over meerdere zittingen voeg je het driemanschap als **team** toe in het **Competities**-paneel (met 1 klik uit het adresboek), zodat de scores van alle wisselende combinaties netjes bij elkaar worden opgeteld.

### Een speler valt weg of wisselt tussendoor
- Open **Stap 5** en kijk in de tabel **Actieve tafels**.
- Klik in de rij van de betreffende tafel op **`Acties`**.
- Onder de tabel klapt het tafelpaneel open: kies **Stoel vervangen**, selecteer de stoel (`N`/`O`/`Z`/`W`), typ een naam (of kies uit je adresboek) en klik op **Vervangen**.
- Zit er een 3e speler in een driemanschap? Die verschijnt daar direct als 1-klik knop.

### De hele zaal moet even stoppen
- Gebruik **Pauzeer zaal** in Stap 5. Bieden en spelen worden aan alle tafels geblokkeerd met een duidelijke pauze-banner.
- Stuur zo nodig een korte **mededeling naar alle tafels**.
- Klik op **Hervat zaal** om verder te spelen.

### Iemand is zijn TD- of deelnemerslink kwijt
- **Deelnemer:** spelers kunnen via **Online toernooien → Ik heb een herstelcode** hun toegang zelf herstellen.
- **TD:** als je wisselt van apparaat en de `tdk_...`-herstelcode hebt bewaard, kun je die invoeren om het beheer over te nemen. De beheerder (superadmin) kan een toernooi ook overdragen aan een ander TD-account.

---

## 5. Lichte Integriteitssignalen (Anti-cheat)

In **Stap 5** staat onderaan (standaard dichtgeklapt) het paneel **Integriteit / Let op**. Dit is **volledig onzichtbaar voor spelers**, blokkeert niemand automatisch en slaat **geen ruwe IP-adressen** op.

| Melding | Betekenis | Hoe te interpreteren |
| :--- | :--- | :--- |
| **Zelfde browser** (`high`) | Twee verschillende spelers (ook partners!) verbinden vanuit exact hetzelfde browserprofiel. | Kan betekenen dat iemand twee tabbladen open heeft. Even checken — bij een echt test-duo op 1 laptop is het onschuldig. |
| **Vergelijkbaar apparaat** (`low`) | Dezelfde grove browser/scherm/tijdzone-hash (bijv. incognito-venster op hetzelfde apparaat). | Zacht signaal: kan ook twee identieke iPads in één huis zijn. |
| **Focusverlies tijdens beurt** (`low`) | Speler heeft tijdens zijn eigen beurt het tabblad ≥ 3× of ≥ 5 seconden verlaten. | Puur een aandachtspunt (een binnenkomend appje telt ook). Kijk vooral naar *herhalende* patronen over meerdere spellen. |

> **Gouden regel:** gebruik een melding nooit als automatisch bewijs. Het is een rustig seintje zodat jij als TD eventueel even kunt meekijken.

---

## 6. Lokaal TD-adresboek & Competities

### Lokaal TD-adresboek (zelfstandige kaart op het TD-dashboard)
- Beheer **Spelers**, **Paren / Driemanschappen**, **Groepen** en **Import / Export** los van individuele toernooien.
- Maak eerst losse spelers aan en combineer ze later eenvoudig tot paren.
- Verwijder je een speler die nog in een paar of groep zit? MyBridge waarschuwt en helpt netjes om eerst het paar uit de groep te halen / te verbreken (cascade).
- **Let op:** het adresboek wordt **lokaal in je browser** bewaard. Maak regelmatig een JSON-export/back-up.

### Competities (meerdere zittingen)
- Bundel meerdere afgeronde zittingen in één **Competitie** (MP of IMP).
- Stel per competitie de regels in:
  - **Min. zittingen voor eindstand:** paren met minder opkomst blijven zichtbaar onderaan met rang `—` en de badge **buiten mededinging**.
  - **Vaste score bij afwezigheid (%):** optionele compensatiescore wanneer een gekwalificeerd paar een zitting mist.
  - **Driemanschappen / teams:** koppel driemanschappen uit het adresboek zodat wisselende opstellingen als één paar meetellen.
