# Browser- en Platform-Agnostische Profiel- & Voorkeurenopslag

## Overzicht

De opslaglaag van MyBridge bewaart alle persoonlijke gebruikersvoorkeuren, het actief gekozen biedsysteem (algemeen, NZ en OW) en alle zelf aangemaakte of extern geïmporteerde biedsystemen (zoals `Bridge TV`) browser- en platform-agnostisch:

- **Webbrowsers**: Firefox, Safari, Chrome, Edge.
- **Desktop-builds**: Linux, Windows en macOS (Electron / Tauri / WebView).

Er worden geen browser-specifieke API's zoals de File System Access API vereist.

## 1. Universele Storage-abstractie (`src/services/persistentStorage.ts`)

- **Primaire opslag**: Standaard **IndexedDB** (`mybridge_user_data` database, object store `profiel_en_systemen`) zodat er geen 5 MB `localStorage`-limiet geldt bij meerdere grote JSON-biedsystemen.
- **Persistente opslag-aanvraag**: Roept bij initialisatie veilig `navigator.storage?.persist?.()` aan (indien ondersteund) om automatische opruiming bij schijfruimtekrapte te voorkomen.
- **Automatische fallback & migratie**:
  - Valt automatisch terug op `localStorage` (en in-memory opslag) wanneer IndexedDB niet beschikbaar is (bijvoorbeeld in restrictieve privacy-modi of test-runners).
  - Migreert bij het opstarten eenmalig bestaande `localStorage`-sleutels (`mybridge_user_bidding_systems`, `mybridge_player_preferences`, `mybridge_user_preferences`, `mybridge_active_system_ids`) naar IndexedDB.
- **Synchrone write-through cache**: Houdt een synchrone in-memory cache bij zodat synchrone lezers (`getStoredPreferences()`, `userBiddingSystemStore.laadAlleGebruikersSystemen()`) zonder vertraging werken.

## 2. Centrale Voorkeuren & Systemen Store (`src/stores/userPreferencesStore.ts`)

Synchroniseert alle sessie-overstijgende instellingen (debounced ~250 ms, plus directe `flush()`):

- Actief gekozen `systeemId` (`actiefSysteemId`, `systeemIdNZ`, `systeemIdOW`) gekoppeld aan `biddingEngine.ts`.
- Alle opgeslagen/geïmporteerde `BiedSysteemProfiel`-profielen gekoppeld aan `userBiddingSystemStore.ts`.
- Visuele en UI-voorkeuren gekoppeld aan `playerPreferences.ts` en `i18n`:
  - Kaartbeelden (`kaartSet`), kaartstijl (`kaartStijl`: `'klassiek' | 'vierkleuren' | 'groot_contrast'`) en kaartrug (`kaartRug`).
  - Taal (`'nl' | 'en' | 'de' | 'fr'`), animatiesnelheid (`'langzaam' | 'normaal' | 'snel' | 'instant'`), geluid (`geluidAan`, `geluidVolume`), standaard-kwetsbaarheid en spelerspositie.

## 3. Volledige Profiel Export & Herstel (`mybridge-profiel.json`)

Via **Systeemkaart & Conventiebeheer** (`ConventionManagerView.tsx`) zijn twee universele acties beschikbaar op basis van `<a download="mybridge-profiel.json">` en `<input type="file" accept=".json,application/json">`:

1. **Volledig profiel & voorkeuren exporteren (.json)**: Bundelt `versie: 1`, `geexporteerdOp`, `actiefSysteemId`, `systeemIdNZ`, `systeemIdOW`, `voorkeuren` en `systemen` in één JSON-bestand.
2. **Profiel & voorkeuren herstellen (.json)**: Valideert de bundel en alle ingesloten biedsystemen en herstelt deze naar keuze via **samenvoegen** (`'samenvoegen'`) of **overschrijven** (`'overschrijven'`).
