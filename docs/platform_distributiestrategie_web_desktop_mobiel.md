# Platform- & Distributiestrategie: Bouw- en Distributieafwegingen

Dit document vat de technische en praktische afwegingen samen om **MyBridge** vanuit één centrale codebase (`src/` $\rightarrow$ `dist/`) uit te rollen naar **Web**, **Desktop** (Linux, Windows, macOS) en **Mobiel** (Android, iOS/iPadOS).

---

## 1. Kernprincipe: Eén broncode (`dist/`), meerdere verpakkingen

MyBridge is opgebouwd als een zelfstandige client-side applicatie (React, TypeScript, Vite en een lokale WebAssembly Double Dummy Solver). Omdat alle bridge-logica, biedsystemen en spelanalyses lokaal in de browser-engine draaien, hoeft de kernapplicatie (`src/`) **niet herschreven te worden** voor andere platforms.

### Drie gouden architectuurregels
1. **Houd `src/` 100% platform-neutraal:** Importeer nergens in `src/` rechtstreeks Node-modules (`fs`, `path`), Electron-API's (`window.require`) of mobiele SDK's.
2. **Behandel `dist/` als het universele eindproduct:** Elke platform-wrapper (Web, Electron, Tauri of Capacitor) verpakt exact dezelfde gecompileerde map `dist/`.
3. **Gebruik standaard web-API's als basis:** `localStorage`, JSON/PBN `Blob`-downloads en WebAssembly werken standaard over vrijwel alle moderne runtimes heen.

---

## 2. Overzicht per Platform

| Platform | Aanbevolen aanpak | Ontwikkelinspanning | Externe kosten | Belangrijkste aandachtspunten |
| :--- | :--- | :--- | :--- | :--- |
| **Web & Tablet (Browser)** | Statische hosting (`dist/`) + **PWA** | Laag (basis staat al) | € 0,- (bijv. GitHub Pages, Netlify, Cloudflare Pages) | Direct bruikbaar op elk OS; met een PWA-manifest ook offline installeerbaar op iPad & Android. |
| **Desktop — Fase 1 (Test & Hobby)** | **Electron** + `electron-builder` via GitHub Actions | Laag (geen codewijzigingen in `src/`) | € 0,- (GitHub Actions biedt gratis Linux-, Windows- & macOS-runners) | Grote bundel (~100 MB), maar 100% Chromium-compatibel (WASM, downloads en PDF-print werken direct). |
| **Desktop — Fase 2 (Lichtgewicht)** | **Tauri v2** (optionele latere overstap) | Gemiddeld (vervangt alleen `electron/` door `src-tauri/`) | € 0,- | Zeer kleine bundel (~10–15 MB); vereist aandacht voor OS-specifieke WebViews (WASM CSP & bestand-dialogen). |
| **Mobiel — Laagdrempelig** | **PWA** (*Zet op beginscherm*) | Zeer laag | € 0,- | Geen App Store-keuring nodig; ideaal voor iPad en Android-tablets aan de bridgetafel. |
| **Mobiel — Native Stores** | **Capacitor** (verpakt `dist/` in `.apk` / `.ipa`) | Gemiddeld (UI-aanpassing voor kleine schermen) | Android: **$ 25** eenmalig<br>Apple: **$ 99 / jaar** | Voor iOS-builds is een Mac (of `macos-latest` runner) vereist; Apple stelt strenge eisen aan native meerwaarde. |

---

## 3. Diepgaande Afwegingen per Doelplatform

### A. Web & Progressive Web App (PWA) — *Hoogste bereik, nul frictie*
* **Hoe het werkt:** De gebouwde map `dist/` wordt gehost als statische website. Door een `manifest.webmanifest` en Service Worker toe te voegen, kunnen gebruikers de app op hun startscherm plaatsen en volledig offline gebruiken.
* **Voordelen:**
  * Eén versie voor alle apparaten (Windows, Mac, Linux, Chromebook, iPad, Android).
  * Nieuwe versies en biedsystemen zijn direct beschikbaar zonder dat gebruikers iets hoeven te downloaden.
  * Geen code-signing certificaten of app-store-goedkeuringen nodig.

### B. Desktop: Linux, Windows en macOS
Omdat ontwikkeling plaatsvindt op Linux Mint, is **GitHub Actions** de aangewezen manier om geautomatiseerd en reproduceerbaar builds te draaien voor alle drie de besturingssystemen tegelijk (`ubuntu-latest`, `windows-latest`, `macos-latest`).

#### 1. Electron (Huidige keus voor snelle multi-OS testbuilds)
* **Waarom nu:** Verpakt Chromium en Node samen in één uitvoerbaar bestand (`AppImage` voor Linux, portable `.exe` voor Windows, `.zip`/`.dmg` voor macOS). Alles wat in Chrome werkt — inclusief DDS WebAssembly, JSON/PBN-exports en PDF-afdrukken van de systeemkaart — werkt zonder aanpassingen.
* **Zonder commerciële certificaten testen:**
  * *Linux:* Direct uitvoerbaar na `chmod +x`.
  * *Windows:* SmartScreen toont een waarschuwing bij onbekende uitgevers (*Meer informatie $\rightarrow$ Toch uitvoeren*).
  * *macOS:* Gatekeeper blokkeert niet-ondertekende apps bij dubbelklikken (*Rechtermuisklik / Ctrl-klik $\rightarrow$ Open*).

#### 2. Tauri v2 (Toekomstige optie voor kleine distributie)
* **Wanneer overstappen:** Als de bestandsgrootte (~100 MB) van Electron een bezwaar wordt en de functionaliteit stabiel is.
* **Hoe de overstap verloopt:** Omdat Electron strikt geïsoleerd staat in de map `electron/`, kan die map later worden verwijderd en vervangen door `src-tauri/` (`npx tauri init`). De map `src/` blijft behouden; alleen voor bestandsopslag (`@tauri-apps/plugin-fs`) en de CSP-instelling voor WebAssembly (`'wasm-unsafe-eval'`) is een kleine aanpassing nodig.

### C. Mobiel: Android en iOS / iPadOS
* **Tablets eerst:** Voor bridge is een **iPad of Android-tablet** het meest natuurlijke mobiele formaat. Controleer nieuwe schermen (zoals de *Biedsystemen-manager* en *Speeltafel*) regelmatig op tablet-resoluties ($1024 \times 768$).
* **Store-drempels:**
  * **Android (Google Play):** Eenmalige registratie ($ 25); `.apk`-testbestanden zijn bovendien vrij te delen buiten de store om.
  * **iOS / iPadOS (Apple App Store):** Jaarlijks lidmaatschap ($ 99/jaar), verplichte distributie van testversies via *TestFlight* (max. 90 dagen geldig per build), en strenge controle op *App Store Guideline 4.2* (een app moet meer bieden dan alleen een ingepakte website).

---

## 4. Aanbevolen Uitrolvolgorde

1. **Stap 1 — Web & PWA (Nu / Eerste livegang):** Publiceer `dist/` op een statische host en voeg PWA-ondersteuning toe voor offline gebruik op laptop en tablet.
2. **Stap 2 — Desktop Testbuilds via Electron (Verificatie):** Draai via GitHub Actions een test-build voor Linux, Windows en macOS om bestandsopslag, PDF-systeemkaart en DDS-prestaties op elk OS te valideren.
3. **Stap 3 — Tauri of Capacitor (Optioneel, bij brede vraag):** Stap pas over naar Tauri (kleinere desktop-installer) of Capacitor (native Android/iOS-stores) wanneer er concrete vraag is vanuit clubs of spelers die de web-/PWA-versie niet voldoende vinden.