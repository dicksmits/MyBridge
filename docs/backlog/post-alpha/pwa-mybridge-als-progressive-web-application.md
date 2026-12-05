📄 **Uitwerking / Prompt:** [post-alpha/pwa-ondersteuning.md](post-alpha/pwa-ondersteuning.md)

---

## Volledige specificatie & AI Studio-prompt (`docs/backlog/post-alpha/pwa-ondersteuning.md`)

# Post-Alpha Item — PWA-ondersteuning voor MyBridge (Web)

## 1. Context & Doel
Na de alpha-releases (`v0.302.0+`) krijgt de browser-gebaseerde webversie van **MyBridge** ondersteuning voor **Progressive Web App (PWA)**. Waar de desktopversie via Git-tags (`v...`) wordt gebouwd als Electron-pakketten (Windows `.exe` en Linux `.AppImage`), biedt de webversie met PWA-ondersteuning een snelle, installeerbare app-ervaring op mobiel, tablet en desktop — zonder dat gebruikers een aparte installer nodig hebben.

Omdat bied-, tegenspel- en UI-verbeteringen elkaar snel opvolgen, moet de caching zo worden ingericht dat spelers niet stilletjes op een verouderde build blijven hangen.

---

## 2. Scope & Uitgangspunten

### Wat zit wel in dit item
- **Web App Manifest (`manifest.webmanifest`):** Appnaam (`MyBridge`), korte naam, start-URL (`./` of root van de webbuild), weergavemodus (`standalone`), thema- en achtergrondkleur en app-iconen in geschikte formaten (`192x192`, `512x512`, eventueel `maskable`).
- **Service Worker & update-strategie:** Caching van statische web-assets met een strategie die nieuwe builds vlot en voorspelbaar laat binnenkomen (bijv. *network-first* voor HTML/navigatie of expliciete update-melding / herlaadactie bij een nieuwe versie).
- **Behoud van bestaande web-functionaliteit:** Bestaande `localStorage`-opslag en mobiele UI-weergave blijven volledig intact.
- **Scheiding met Electron:** PWA-ondersteuning is uitsluitend bedoeld voor de webbuild; Electron-specifieke onderdelen (`process.resourcesPath`, gebundelde desktop-tools) blijven buiten de PWA.

### Wat valt bewust buiten dit item
- Volledige offline bied-/speelgarantie voor nog niet geladen assets of toekomstige netwerk-/multiplayer-functies.
- Automatische synchronisatie van `localStorage`-data tussen verschillende apparaten of tussen web en desktop.

---

## 3. Technische Aanpak

1. **Manifest & `<link>`-koppeling in de web-entry:**
   - Voeg `manifest.webmanifest` toe aan de public/web-assets en koppel deze via `<link rel="manifest" href="...">` en bijbehorende meta/apple-touch-icon tags in de HTML-entrypoint.
   - Zorg voor duidelijke **MyBridge**-iconen (met ♠ / ♥ herkenbaarheid) die ook op mobiel en iOS/Android netjes tonen.
2. **Service Worker met veilige cache-invalidering:**
   - Gebruik een versie- of build-gebonden cache-naam zodat bij een nieuwe webbuild oude caches netjes worden opgeruimd in de `activate`-fase.
   - Voorkom dat HTML of app-bundles eindeloos uit een stokoude cache worden geserveerd zonder dat de gebruiker de nieuwe logica krijgt.
3. **Testen op webbuild & mobiele/desktop viewport:**
   - Controleer installatieprompt / *"Zet op beginscherm"* gedrag, standalone vensterweergave en cache-verversing na een nieuwe build.

---

## 4. Acceptatiecriteria
1. De webversie van **MyBridge** heeft een geldig `manifest.webmanifest` en geschikte app-iconen zonder console- of manifestfouten.
2. De app is installeerbaar op desktop- en mobiele browsers en opent in `standalone`-modus.
3. Na een nieuwe webbuild wordt de cache opgeschoond/ververst zodat spelers niet op een verouderde app-versie blijven hangen.
4. `localStorage`-voorkeuren/spellen en bestaande tests (`npm test`) en web-builds blijven ongewijzigd werken.
