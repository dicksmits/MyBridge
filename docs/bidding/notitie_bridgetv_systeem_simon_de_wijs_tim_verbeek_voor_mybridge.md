# Notitie — BridgeTV Systeem (Simon de Wijs & Tim Verbeek) voor MyBridge

**Datum:** 14 november 2026  
**Status:** Referentie & Toekomstig Voorbeeldprofiel (nog niet meeleveren in distributie zonder toestemming)

---

## 1. Achtergrond & Bron

* **Document:** *Systeem Bridge TV* (versie 1.12, december 2020), opgesteld door **Simon de Wijs & Tim Verbeek** ten behoeve van hun online bridgeworkshops tijdens de coronaperiode (zie ook [BridgeWijs](https://bridgewijs.nl/)).
* **Achtergrondweetje ("Amersfoort"):** Tim Verbeek noemt Transfer Walsh na `1♣` in dit systeem gekscherend **"Amersfoort"** (zijn toenmalige woonplaats) als knipoog en tegenhanger naar het onder Nederlandse clubbridgers populaire *"Montreal"*, dat hij zelf geen goede conventie vindt. Functioneel betekent dit na een `1♣`-opening:
  * **`1♦`** = 4+ kaart `♥` (minstens 4-kaart harten)
  * **`1♥`** = 4+ kaart `♠` (minstens 4-kaart schoppen)
  * **`1♠`** = ontkent 4-kaart hoge kleur

---

## 2. Technische Geschiktheid voor MyBridge (JSON-biedengine)

Het systeem betreft een compleet en modern **2-over-1 mancheforcing** systeem met 5-kaart hoog, een sterke `1SA` (15–17) en zwakke twee-openingen. Qua opbouw sluit de structuur naadloos aan bij de 5-fasen systeemkaart en de declaratieve JSON-architectuur van MyBridge.

### Kernonderdelen en Conventies

| Categorie | Systeemafspraken & Specificaties |
| :--- | :--- |
| **Openingen** | Regel van 20; **`1♣`** (2+, alleen 2 met exact `4♠-4♥-3♦-2♣`); **`1♦`** (4+); **`1♥`/`1♠`** (5+); **`1SA`** (15–17, 5-kaart hoog mogelijk); **`2♣`** (mancheforcing, 9 slagen / 20+ HCP); zwakke **`2♦`/`2♥`/`2♠`** (kwetsbaarheidsafhankelijke kwaliteitseisen); **`2SA`** (20–22); **Gambling `3SA`**. |
| **Antwoorden & Vervolg** | **Amersfoort** (Transfer Walsh na `1♣`); **Inverted Minors** na `1♣`/`1♦`; **2/1 mancheforcing**; **`1SA` forcing/semi-forcing** (6–11) na `1♥`/`1♠`; **`2SA` Jacoby/fit-invite** (10–11 of 8–9 met 4-kaart); **3e en 4e kleur mancheforcing**; **Two-Way Checkback Stayman** na `1SA`-rebid; **Checkback Stayman** na `2SA`-rebid; **Lebensohl** na reverse. |
| **Na `1SA` en `2SA`** | **Na `1SA`:** Stayman met Smolen, Jacoby transfers, lage-kleur transfers (`2♠` → `♣`, `3♣` → `♦`), redoublet-afspraken na doublet op `1SA`.<br>**Na `2SA`:** Niemeijer (`3♣`) en dubbele transfers op 4-niveau. |
| **Slem & Competitief** | Controlebiedingen vanaf 4-niveau (`3♠` na `♥`-fit); **RKC Blackwood** (0143/1430 via `5♣` = 1/4, `5♦` = 0/3) met troefvrouw- en herenvraag; **negatief doublet** t/m `4♥`; **Landy** en **Michaels** tegen `1SA`/1-opening van tegenpartij; **Lebensohl** na `(2x) - Doublet`. |

### Meerwaarde voor MyBridge

* **Kant-en-klaar voorbeeldprofiel:** Uitstekend inzetbaar als extern `.json`-bestand buiten de development tree, rechtstreeks te laden via `UserBiddingSystemStore`.
* **Praktijktest Biedsysteem-editor:** Dient als uitgelezen casus voor de evaluatie van de Biedsysteem-editor uit Fase 8, inclusief specifieke uitzonderingen (zoals het verplichte aannemen van de transfer op `1♣` met een 3-kaart, behalve met een 18–19 gebalanceerde verdeling).

---

## 3. Auteursrecht, Attributie & Distributieplan

* **Juridisch kader:** Biedregels en conventies als spelmechaniek zijn vrij toepasbaar. De letterlijke documentteksten, de naam *"BridgeTV"* en de namen van de auteurs vallen onder auteurs- en naamsrechten.
* **Licentiestatus:** In het originele document geven Simon de Wijs en Tim Verbeek lezers expliciet toestemming om onderdelen vrij te kopiëren en te gebruiken.

### Aanpak & Timing

1. **Ontwikkelingsfase (buiten de dev-tree):** Tijdens de ontwikkeling en het eigen gebruik wordt het systeem als los JSON-bestand getest en verfijnd in de lokale gebruikersopslag (eventueel onder een neutrale werknaam zoals *"2-over-1 Transfer Walsh"*), en niet in `src/data/bidding/systems/` opgenomen.
2. **Publieke Distributie (Voorbereiding):** Vlak voordat MyBridge gereed is voor publieke uitrol worden Simon de Wijs en Tim Verbeek benaderd met een werkende demo en schermafbeeldingen. Hierbij wordt expliciet toestemming gevraagd voor opname onder de naam *"BridgeTV"* (inclusief bronvermelding en link naar [BridgeWijs](https://bridgewijs.nl/), met de verduidelijking dat het een implementatie betreft op basis van hun systeem).
3. **Terugvaloptie:** Mocht naamsvermelding om welke reden dan ook niet gewenst zijn door de auteurs, dan kan het JSON-profiel zonder enige codewijziging worden aangeboden onder de algemene benaming *"2-over-1 Transfer Walsh"*.