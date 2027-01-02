# MyBridge — Handleiding voor webgebruikers

[Nederlands](WEB_GEBRUIKERS.md) | [English](WEB_USERS.en.md) | [Français](UTILISATEURS_WEB.fr.md)

> **Let op:** Deze handleiding geldt uitsluitend voor de **webversie (en PWA)** van MyBridge (wanneer je MyBridge opent via een webbrowser op desktop, smartphone of tablet). Gebruik je de **Electron desktop-app** op Windows, macOS of Linux, dan gelden deze browser-instellingen niet voor jou.

---

## 1. Lokale opslag van spelgegevens (`localStorage`)

Wanneer je MyBridge in de browser gebruikt, worden je lokale gegevens **op je eigen apparaat** opgeslagen in de **`localStorage`** van je browser. Bij solo spelen, oefenen en analyseren worden geen spelgegevens of voorkeuren naar een externe server verstuurd. Alleen wanneer je bewust kiest voor online functies (4-persoons netwerktafels, online toernooien/competities of Daylong/Challenge) worden de benodigde spel- en inschrijfgegevens via de `MyBridge-tables`-backend uitgewisseld.

Het gaat onder andere om:
- gespeelde en lopende spellen (spelgeschiedenis);
- voortgang in club- en toernooioefeningen;
- je persoonlijke voorkeuren (taal, kaartstijl, thema en gekozen biedsysteem);
- eigen aangepaste biedsystemen.

### Belangrijke tips over bewaren en wissen
- **Blijft lokaal op dit apparaat:** gegevens die je op je tablet opslaat, zijn niet automatisch zichtbaar op een ander apparaat of in een andere browser.
- **Privévenster (incognitomodus):** in een privévenster verwijdert de browser lokaal opgeslagen gegevens zodra je het venster sluit. Gebruik een normaal browservenster als je je voortgang wilt bewaren.
- **Browser- of sitegegevens wissen:** als je via de browserinstellingen de sitegegevens of cookies/opslag voor MyBridge wist, worden ook je opgeslagen spellen en voorkeuren gewist.
- **Zonder opslag spelen:** bij het opstarten kun je er ook voor kiezen om alleen voor de huidige sessie zonder permanente opslag te spelen; je voortgang wordt dan niet bewaard na het sluiten van de browser.

---

## 2. MyBridge als app (PWA) installeren op tablet en desktop

Je kunt de webversie van MyBridge als handige **PWA-app** (Progressive Web App) installeren op je tablet, smartphone of desktopcomputer. MyBridge opent dan in een eigen venster zonder adresbalk en wordt automatisch bijgewerkt zodra er een nieuwe versie beschikbaar is.

### Desktop (Windows, macOS, Linux)

#### Google Chrome / Microsoft Edge
1. Open MyBridge in **Chrome** of **Edge**.
2. Klik rechts in de adresbalk op het **installatie-icoon** (beeldschermpje met pijltje omlaag / `+`-teken), of open het menu (`⋮` in Chrome / `…` in Edge) → **MyBridge installeren** (of *Apps → Deze site als app installeren*).
3. Bevestig met **Installeren**.
4. MyBridge verschijnt nu in je startmenu, Dock of toepassingenlijst en opent als zelfstandig venster.

#### macOS (Safari)
1. Open MyBridge in **Safari**.
2. Kies in de menubalk **Archief → Zet in Dock…**
3. Controleer de naam (**MyBridge**) en klik op **Voeg toe**.

> **Tip:** Firefox op desktop ondersteunt geen directe PWA-installatie; gebruik daarvoor bij voorkeur Chrome, Edge, Safari (macOS) of de losse **Electron desktop-app** (zie de GitHub Releases-pagina).

### iPad / iPhone (Safari)
1. Open MyBridge in **Safari**.
2. Tik bovenin (of onderin) op de **Deelknop** (het vierkant met het pijltje omhoog).
3. Scrol omlaag in het deelmenu en tik op **Zet op beginscherm**.
4. Controleer de naam (**MyBridge**) en tik rechtsboven op **Voeg toe**.

### Android-tablet / telefoon (Chrome)
1. Open MyBridge in **Google Chrome**.
2. Tik rechtsboven op het **menu (`⋮`)**.
3. Kies **Toevoegen aan startscherm** of **App installeren**.
4. Bevestig de naam (**MyBridge**) en tik op **Toevoegen** / **Installeren**.

Na het toevoegen verschijnt het groene **MyBridge**-icoon direct op je beginscherm, startmenu of Dock.
