# Projectfilosofie — Vakmanschap, Openheid & Lichte Community

**Datum:** 15 november 2026  
**Status:** Leidend principe voor ontwerp, communicatie en eventuele openbare deling

---

## 1. Kernvisie: Kwaliteit boven Commercie

MyBridge wordt gebouwd vanuit **liefde voor het bridgespel, vakmanschap en intellectuele nieuwsgierigheid** — nadrukkelijk **niet** als commercieel product of bedrijf.

* **Hoge kwaliteitslat, nul commerciële druk:** De code, biedengine en documentatie worden professioneel en doordacht opgezet, maar er zijn geen commerciële deadlines, abonnementen of winstoogmerken.
* **Geen helpdesk- of supportverplichtingen:** Als soloproject (door een 72-jarige bridge- en softwareliefhebber) is 24/7 ondersteuning of het afhandelen van supporttickets niet haalbaar en niet wenselijk. Gebruikers kunnen de applicatie vrij gebruiken *zoals deze is* (*as-is*).
* **Sympathieke positie richting auteurs & bonden:** Bij afstemming met bridge-auteurs (zoals Simon de Wijs & Tim Verbeek over het BridgeTV-systeem) of bij het gebruik van open formaten (verrijkte PBN) staat voorop dat het om een niet-commercieel liefhebbersproject gaat.

---

## 2. Zelfredzame Community (Zonder Community Manager-rol)

Uitwisseling tussen bridgers is waardevol, maar mag nooit leiden tot een dagtaak aan moderatie of beheer. Daarom wordt gekozen voor **architecturale zelfredzaamheid** en **één rustig centraal kanaal**:

1. **Delen via open formaten in plaats van centrale goedkeuring:**
   * Biedsystemen zijn losse `.json`-bestanden die spelers zelf kunnen exporteren, aanpassen en importeren (`UserBiddingSystemStore`).
   * Club- en toernooispellen werken via standaard `.pbn`- en `.lin`-bestanden (inclusief verrijkte PBN's met `[ScoreTable]`).
   * Hierdoor kunnen bridgers onderling systemen en spelverdelingen uitwisselen zonder tussenkomst of codewijzigingen van de maker.
2. **Eén rustige verzamelplek (bij openbare deling):**
   * **GitHub Discussions** als enige plek voor uitwisseling, met drie overzichtelijke categorieën:
     * *Biedsystemen delen (JSON)*
     * *Spelervaringen & Ideeën*
     * *Foutjes melden*
   * Geen losse chatkanalen, Discord-servers of e-mailhelpdesk; de maker leest en reageert uitsluitend op eigen tempo.
3. **Eenvoudige meertalige bijdragen (NL / EN / FR):**
   * Door taalbestanden (`src/i18n/locales/`) en meertalige JSON-labels te scheiden van de programmacode kunnen geïnteresseerde Engelse of Franse bridgers desgewenst zelf vertalingen aanvullen zonder aan de logica te hoeven sleutelen.

---

## 3. Waardering Ontvangen Zonder Gedoe

Voor gebruikers die hun waardering willen uitspreken of iets willen terugdoen, gelden twee volledig vrijblijvende opties zonder administratieve last of tegenprestaties:

* **Vrijwillige bijdrage voor kosten (AI-credits / hosting):** Een bescheiden, vrijblijvende knop (bijv. *GitHub Sponsors* of *Buy Me a Coffee*) in het *Over MyBridge*-scherm als fooi voor gemaakte AI- en ontwikkelkosten — zonder beloftes, SLA's of exclusieve functies.
* **Inhoudelijke bijdragen:** Het terugdelen van een mooi uitgewerkt JSON-biedsysteem, een interessante oefenhand of een vertaalverbetering waar alle gebruikers plezier aan beleven.

---

## 4. Tekstvoorstel voor het *Over MyBridge*-scherm / README

> **Over MyBridge**  
> MyBridge is een niet-commercieel liefhebbersproject, gebouwd uit passie voor het bridgespel en software-architectuur. Je kunt vrij spelen, handen analyseren en je eigen JSON-biedsystemen maken of delen met je partner en club.  
>  
> Omdat dit project door één persoon in vrije tijd wordt onderhouden, kan er geen persoonlijke ondersteuning of garantie worden geboden. Heb je een mooi biedsysteem gemaakt of een suggestie? Deel het gerust via GitHub Discussions!