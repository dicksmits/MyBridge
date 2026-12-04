# MyBridge Desktop CLI Tools

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Command-line hulpmiddelen voor het converteren, vertalen, voorbereiden voor dupliceermachines en afdrukken van bridge-toernooibestanden (`.rrs`, `.pbn`, `.dlm`).

### Node.js installeren (eenmalig, versie 18 of hoger)

De meeste tools draaien direct onder **Node.js** zonder extra npm-packages (alleen `nbb-zitting-importer.mjs` gebruikt daarnaast eenmalig Playwright + Chromium; zie [nbb-zitting-importer.md](nbb-zitting-importer.md)). Kies je besturingssysteem:

* **Windows:**
  1. Ga naar [nodejs.org](https://nodejs.org/) en download de **LTS-versie** (`.msi` installer) — of open PowerShell en voer uit:
     ```powershell
     winget install OpenJS.NodeJS.LTS
     ```
  2. Start je terminal (PowerShell of Opdrachtprompt) opnieuw op en controleer met `node -v`.
* **macOS:**
  1. Download de **LTS-versie** (`.pkg` installer) via [nodejs.org](https://nodejs.org/) — of installeer via Homebrew in Terminal:
     ```bash
     brew install node
     ```
  2. Controleer in Terminal met `node -v`.
* **Linux (Ubuntu / Debian / Linux Mint):**
  1. Open een terminal en installeer Node.js (bij voorkeur LTS via NodeSource of je pakketbeheerder):
     ```bash
     curl -fsSL [https://deb.nodesource.com/setup_lts.x](https://deb.nodesource.com/setup_lts.x) | sudo -E bash -
     sudo apt-get install -y nodejs
     ```
  2. Controleer met `node -v`.

*(Tip voor PDF-uitvoer met `maak-spellenboekje.mjs --pdf`: zorg dat Google Chrome of Chromium geïnstalleerd is, of open de gegenereerde `.html` in een willekeurige browser en kies **Afdrukken → Opslaan als PDF**.)*

### Overzicht van de tools

| Script | Beschrijving | Handleiding |
| :--- | :--- | :--- |
| `maak-spellenboekje.mjs` | Genereert een drukklaar A4 spellenboekje (HTML & PDF) uit `.rrs` of `.pbn` | [maak-spellenboekje.md](maak-spellenboekje.md) |
| `vertaal-rrs.mjs` | Vertaalt Franse `.rrs`-analyses naar Nederlands (Ko Vijn-jargon) en Engels | [vertaal-rrs.md](vertaal-rrs.md) |
| `rrs-naar-pbn.mjs` | Converteert `.rrs`-toernooibestanden naar standaard `.pbn` | [rrs-naar-pbn.md](rrs-naar-pbn.md) |
| `pbn-naar-dlm.mjs` | Converteert `.pbn` naar Jannersten Duplimate `.dlm`-formaat | [pbn-naar-dlm.md](pbn-naar-dlm.md) |
| `pbn-naar-kaal.mjs` | Stript commentaar en extra tags uit een `.pbn` tot een schoon basisbestand | [pbn-naar-kaal.md](pbn-naar-kaal.md) |
| `bridgeplus-naar-rrs.mjs` | Haalt één Bridge+ Roy René-toernooi op en zet het om naar `.rrs` | [bridgeplus-naar-rrs.md](bridgeplus-naar-rrs.md) |
| `sync-bridgeplus.mjs` | Synchroniseert meerdere Bridge+ Roy René-toernooien in bulk | [sync-bridgeplus.md](sync-bridgeplus.md) |
| `nbb-zitting-importer.mjs` | Haalt één gespeelde clubzitting van `uitslagen.bridge.nl` geanonimiseerd op naar PBN 2.1 | [nbb-zitting-importer.md](nbb-zitting-importer.md) |

---

## English

Command-line utilities for converting, translating, preparing for dealing machines, and printing bridge tournament files (`.rrs`, `.pbn`, `.dlm`).

### Installing Node.js (one-time setup, version 18 or higher)

Most tools run directly on **Node.js** with zero external npm dependencies (only `nbb-zitting-importer.mjs` additionally requires a one-time Playwright + Chromium setup; see [nbb-zitting-importer.md](nbb-zitting-importer.md)). Choose your operating system:

* **Windows:**
  1. Download the **LTS installer** (`.msi`) from [nodejs.org](https://nodejs.org/) — or run in PowerShell:
     ```powershell
     winget install OpenJS.NodeJS.LTS
     ```
  2. Reopen PowerShell or Command Prompt and verify with `node -v`.
* **macOS:**
  1. Download the **LTS installer** (`.pkg`) from [nodejs.org](https://nodejs.org/) — or install via Homebrew in Terminal:
     ```bash
     brew install node
     ```
  2. Verify in Terminal with `node -v`.
* **Linux (Ubuntu / Debian / Linux Mint):**
  1. Open a terminal and install Node.js LTS:
     ```bash
     curl -fsSL [https://deb.nodesource.com/setup_lts.x](https://deb.nodesource.com/setup_lts.x) | sudo -E bash -
     sudo apt-get install -y nodejs
     ```
  2. Verify with `node -v`.

*(Tip for PDF output with `maak-spellenboekje.mjs --pdf`: make sure Google Chrome or Chromium is installed, or simply open the generated `.html` file in any browser and choose **Print → Save as PDF**.)*

### Available tools

| Script | Description | Guide |
| :--- | :--- | :--- |
| `maak-spellenboekje.mjs` | Generates a print-ready A4 game booklet (HTML & PDF) from `.rrs` or `.pbn` | [maak-spellenboekje.md](maak-spellenboekje.md) |
| `vertaal-rrs.mjs` | Translates French `.rrs` analyses into Dutch and English bridge terminology | [vertaal-rrs.md](vertaal-rrs.md) |
| `rrs-naar-pbn.mjs` | Converts `.rrs` tournament files into standard `.pbn` | [rrs-naar-pbn.md](rrs-naar-pbn.md) |
| `pbn-naar-dlm.mjs` | Converts `.pbn` files into Jannersten Duplimate `.dlm` format | [pbn-naar-dlm.md](pbn-naar-dlm.md) |
| `pbn-naar-kaal.mjs` | Strips commentary and extra tags from a `.pbn` file down to bare essentials | [pbn-naar-kaal.md](pbn-naar-kaal.md) |
| `bridgeplus-naar-rrs.mjs` | Fetches a single Bridge+ Roy René tournament and converts it to `.rrs` | [bridgeplus-naar-rrs.md](bridgeplus-naar-rrs.md) |
| `sync-bridgeplus.mjs` | Batch-synchronizes multiple Bridge+ Roy René tournaments | [sync-bridgeplus.md](sync-bridgeplus.md) |
| `nbb-zitting-importer.mjs` | Fetches a single club session from `uitslagen.bridge.nl` (anonymized) into PBN 2.1 | [nbb-zitting-importer.md](nbb-zitting-importer.md) |

---

## Français

Utilitaires en ligne de commande pour convertir, traduire, préparer pour les dupliqueuses et imprimer des fichiers de tournois de bridge (`.rrs`, `.pbn`, `.dlm`).

### Installer Node.js (une seule fois, version 18 ou supérieure)

La plupart des outils fonctionnent directement avec **Node.js**, sans paquets npm supplémentaires (seul `nbb-zitting-importer.mjs` nécessite une installation unique de Playwright + Chromium ; voir [nbb-zitting-importer.md](nbb-zitting-importer.md)). Choisissez votre système :

* **Windows :**
  1. Téléchargez la **version LTS** (`.msi`) sur [nodejs.org](https://nodejs.org/) — ou exécutez dans PowerShell :
     ```powershell
     winget install OpenJS.NodeJS.LTS
     ```
  2. Redémarrez votre terminal et vérifiez l’installation avec `node -v`.
* **macOS :**
  1. Téléchargez la **version LTS** (`.pkg`) sur [nodejs.org](https://nodejs.org/) — ou installez via Homebrew dans le Terminal :
     ```bash
     brew install node
     ```
  2. Vérifiez dans le Terminal avec `node -v`.
* **Linux (Ubuntu / Debian / Linux Mint) :**
  1. Ouvrez un terminal et installez Node.js LTS :
     ```bash
     curl -fsSL [https://deb.nodesource.com/setup_lts.x](https://deb.nodesource.com/setup_lts.x) | sudo -E bash -
     sudo apt-get install -y nodejs
     ```
  2. Vérifiez avec `node -v`.

*(Astuce pour l’export PDF avec `maak-spellenboekje.mjs --pdf` : assurez-vous que Google Chrome ou Chromium est installé, ou ouvrez simplement le fichier `.html` généré dans votre navigateur puis choisissez **Imprimer → Enregistrer au format PDF**.)*

### Liste des outils

| Script | Description | Manuel |
| :--- | :--- | :--- |
| `maak-spellenboekje.mjs` | Génère un livret de donnes A4 prêt à imprimer (HTML & PDF) depuis `.rrs` ou `.pbn` | [maak-spellenboekje.md](maak-spellenboekje.md) |
| `vertaal-rrs.mjs` | Traduit les commentaires français `.rrs` en néerlandais et en anglais | [vertaal-rrs.md](vertaal-rrs.md) |
| `rrs-naar-pbn.mjs` | Convertit des fichiers de tournoi `.rrs` au format standard `.pbn` | [rrs-naar-pbn.md](rrs-naar-pbn.md) |
| `pbn-naar-dlm.mjs` | Convertit un fichier `.pbn` au format Jannersten Duplimate `.dlm` | [pbn-naar-dlm.md](pbn-naar-dlm.md) |
| `pbn-naar-kaal.mjs` | Supprime les commentaires et balises superflues d’un fichier `.pbn` | [pbn-naar-kaal.md](pbn-naar-kaal.md) |
| `bridgeplus-naar-rrs.mjs` | Télécharge un tournoi Bridge+ Roy René et le convertit en `.rrs` | [bridgeplus-naar-rrs.md](bridgeplus-naar-rrs.md) |
| `sync-bridgeplus.mjs` | Synchronise en lot plusieurs tournois Bridge+ Roy René | [sync-bridgeplus.md](sync-bridgeplus.md) |
| `nbb-zitting-importer.mjs` | Télécharge une séance de club depuis `uitslagen.bridge.nl` (anonymisée) vers PBN 2.1 | [nbb-zitting-importer.md](nbb-zitting-importer.md) |