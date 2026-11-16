# MyBridge Desktop-builds (Linux, Windows & macOS)

MyBridge draait naast de browser ook als zelfstandige desktopapplicatie via **Electron** (`electron/main.cjs`) en **electron-builder** (`electron-builder.yml`). De web-build (`npm run build`) en alle tests (`npx vitest run`) blijven ongewijzigd.

---

## 1. Lokaal testen op Linux Mint / Ubuntu

1. Zorg dat de dependencies geïnstalleerd zijn:
   ```bash
   npm ci
   ```
2. Bouw de Linux-AppImage in `release/`:
   ```bash
   npm run desktop:build:linux
   ```
3. Maak het `.AppImage`-bestand uitvoerbaar en start MyBridge:
   ```bash
   chmod +x release/MyBridge-*.AppImage
   ./release/MyBridge-*.AppImage
   ```

> **Tip (FUSE op Linux Mint/Ubuntu 22.04+)**: Als de AppImage meldt dat `libfuse.so.2` ontbreekt, installeer `libfuse2` of start tijdelijk met `--appimage-extract-and-run`:
> ```bash
> ./release/MyBridge-*.AppImage --appimage-extract-and-run
> ```

Overige lokale build-commando's (op het bijbehorende besturingssysteem):
- Windows: `npm run desktop:build:win` (maakt een portable `.exe` in `release/`)
- macOS: `npm run desktop:build:mac` (maakt een `.zip` in `release/`)

---

## 2. Automatische test-builds via GitHub Actions (Linux, Windows en macOS)

De workflow `.github/workflows/desktop-test-build.yml` draait parallel op `ubuntu-latest`, `windows-latest` en `macos-latest`.

### Starten in één klik
1. Open op GitHub het tabblad **Actions**.
2. Selecteer links de workflow **Desktop Test Build**.
3. Klik rechtsboven op **Run workflow** -> **Run workflow**.
4. Na afloop verschijnen onderaan de workflow-run drie downloadbare **Artifacts**:
   - `MyBridge-Linux-AppImage` (`.AppImage`)
   - `MyBridge-Windows-Portable` (`.exe`)
   - `MyBridge-macOS-Zip` (`.zip`)

*(De workflow start ook automatisch bij het pushen van een versie-tag zoals `v1.0.0`.)*

---

## 3. Niet-ondertekende hobby-builds openen

Omdat deze test-builds zonder betaalde code-signing certificaten worden gegenereerd (`sign: null` / `identity: null`), tonen Windows en macOS een beveiligingsmelding bij de eerste keer openen.

### Windows (Microsoft Defender SmartScreen)
1. Dubbelklik op het gedownloade `.exe`-bestand.
2. Verschijnt de blauwe melding *"Windows heeft uw pc beschermd"*:
   - Klik op **Meer informatie**.
   - Klik onderaan op **Toch uitvoeren**.

### macOS (Gatekeeper)
1. Pak het `.zip`-bestand uit zodat `MyBridge.app` zichtbaar is.
2. Open `MyBridge.app` via **Control-klik (of rechtermuisknop) -> Open** (niet met een gewone dubbelklik).
3. Klik in het pop-upvenster op **Open**.
4. Mocht macOS de app alsnog blokkeren (Apple Silicon / recente macOS-versies):
   - Ga naar **Systeeminstellingen -> Privacy en beveiliging**, scrol naar onderen bij *Beveiliging* en klik naast *"MyBridge is geblokkeerd"* op **Open toch**, of verwijder lokaal het quarantaine-attribuut via Terminal:
     ```bash
     xattr -cr MyBridge.app
     ```

### Linux Mint
- Maak de AppImage uitvoerbaar via **Rechtermuisknop -> Eigenschappen -> Rechten -> Toestaan dat bestand als programma wordt uitgevoerd** (of `chmod +x`).
