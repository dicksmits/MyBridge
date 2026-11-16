# MyBridge Desktop — Installatie- & Opstartgids

Deze handleiding beschrijft hoe je de desktopversie van **MyBridge** installeert en start op **Linux**, **Windows** en **macOS** vanuit de GitHub Actions build-artifacts (of een release-pakket).

> **Opmerking over beveiligingswaarschuwingen:**
>
> Omdat de test- en hobbybuilds nog niet zijn ondertekend met een betaald commercieel ontwikkelaarscertificaat, geven Windows en macOS bij de eerste keer starten een eenmalige beveiligingsmelding. Hieronder staat per besturingssysteem hoe je die eenmalig overslaat.

## 1. Linux (AppImage)

**Bestand:** `MyBridge-Linux-AppImage.zip` → bevat `MyBridge-<versie>.AppImage`

### Installeren & starten

Een AppImage hoeft niet geïnstalleerd te worden en draait direct als zelfstandig programma:

1. Pak het gedownloade `.zip`-bestand uit in een map naar keuze (bijvoorbeeld `~/Applications/`).

2. Geef het `.AppImage`-bestand uitvoeringsrechten en start het:

   ```
   chmod +x MyBridge-*.AppImage
   ./MyBridge-*.AppImage
   
   ```

   *(Grafisch alternatief op bijv. Linux Mint of Ubuntu: klik met de rechtermuisknop op het bestand → **Eigenschappen → Rechten → Uitvoeren als programma toestaan**, en dubbelklik daarna op het bestand.)*

### Veelvoorkomende melding op Ubuntu 22.04 / 24.04 & Linux Mint 21 / 22

Krijg je bij het starten de melding dat `libfuse.so.2` ontbreekt? Installeer dat pakket dan eenmalig via de terminal:

```
sudo apt update
sudo apt install libfuse2

```

## 2. Windows (Portable `.exe`)

**Bestand:** `MyBridge-Windows-Portable.zip` → bevat `MyBridge <versie>.exe`

### Installeren & starten

1. Pak het `.zip`-bestand uit in een map naar keuze (bijvoorbeeld `C:\Program Files\MyBridge\` of op je Bureaublad).

2. Dubbelklik op `MyBridge <versie>.exe`. Omdat dit een *portable* versie is, is er geen aparte installatiewizard nodig.

### Eenmalige Windows Defender SmartScreen-melding omzeilen

Bij de eerste keer openen toont Windows doorgaans een blauw venster met *"Windows heeft uw pc beschermd"*:

1. Klik in dat venster op **Meer informatie** (links onder de tekst).

2. Klik vervolgens op de knop **Toch uitvoeren** die onderaan verschijnt.

Hierna start MyBridge voortaan direct zonder melding.

## 3. macOS (`.zip` / `.app`)

**Bestand:** `MyBridge-macOS-Zip.zip` → bevat `MyBridge-<versie>-mac.zip` met daarin `MyBridge.app`

### Installeren

1. Pak het gedownloade artifact-bestand (`MyBridge-macOS-Zip.zip`) uit.

2. Dubbelklik op het binnenste archief (`MyBridge-<versie>-mac.zip`) zodat `MyBridge.app` verschijnt.

3. Sleep `MyBridge.app` naar de map **Programma's** (`Applications`).

### Eenmalige macOS Gatekeeper-melding omzeilen

Bij de eerste keer openen meldt macOS dat de ontwikkelaar niet kan worden geverifieerd:

1. **Via Systeeminstellingen (aanbevolen):**

   * Probeer `MyBridge.app` te openen en klik op **Gereed** (of **Annuleer**).

   * Open **Systeeminstellingen → Privacy en beveiliging**.

   * Scroll helemaal naar beneden tot de melding over *MyBridge* en klik op **Open toch**.

   * Bevestig met je Mac-wachtwoord (of Touch ID).

2. **Alternatief via Terminal:**
   Blijft macOS de app blokkeren (bijvoorbeeld na uitpakken via een andere tool)? Voer dan eenmalig uit in Terminal:

   ```
   xattr -cr /Applications/MyBridge.app
   
   ```

Daarna start `MyBridge.app` voortaan direct via dubbelklikken of Spotlight.