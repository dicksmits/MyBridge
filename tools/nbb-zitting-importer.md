# NBB Zitting Importer voor MyBridge

Een zelfstandig lokaal command-line hulpmiddel voor clubbridgers om **één gespeelde clubzitting** van `uitslagen.bridge.nl` op een beleefde manier om te zetten naar een lokaal `.pbn`-bestand (PBN 2.1 inclusief `ScoreTable`), zodat u de spellen thuis op uw gemak kunt naspelen en analyseren in **MyBridge**.

> **Privacy & beleefd gebruik**: de tool haalt steeds maximaal **één zitting** per keer op met een rustige pauze tussen elke stap (standaard `800 ms`) en anonimiseert alle andere spelers naar paarnummers (`A01`, `B02`, enz.).

---

## Benodigdheden

- **Node.js 18.17 of nieuwer** (LTS aanbevolen)
- Eenmalige installatie van Playwright + Chromium in deze map (`examples/nbb-zitting-importer/`)

---

## Installatie & Gebruik op Windows (PowerShell / Windows Terminal)

1. **Installeer Node.js LTS** (indien nog niet geïnstalleerd):
   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```
   *(Herstart daarna uw PowerShell-venster zodat `node` en `npm` beschikbaar zijn.)*

2. **Installeer de dependencies van het voorbeeldscript**:
   ```powershell
   cd examples\nbb-zitting-importer
   npm install
   npx playwright install chromium
   ```

3. **Start de importer**:
   - **Interactieve keuzehulp** (vraagt stap-voor-stap om club, zitting en lijn):
     ```powershell
     node nbb-zitting-importer.mjs
     ```
   - **Direct met parameters** (bijv. club `22011`, datum `2026-11-12`, lijn `B`):
     ```powershell
     node nbb-zitting-importer.mjs --club 22011 --datum 2026-11-12 --lijn B
     ```
   - **Zoeken op clubnaam met eigen bestandsnaam**:
     ```powershell
     node nbb-zitting-importer.mjs --club "BC Utrecht" --datum 2026-11-12 --lijn A --output mijn-clubavond.pbn
     ```
   - **Alle opties bekijken**:
     ```powershell
     node nbb-zitting-importer.mjs --help
     ```

---

## Installatie & Gebruik op Linux (Ubuntu / Debian / Fedora)

1. **Installeer Node.js (18+) en npm**:
   - **Ubuntu / Debian**:
     ```bash
     sudo apt update && sudo apt install -y nodejs npm
     ```
   - **Fedora**:
     ```bash
     sudo dnf install -y nodejs npm
     ```

2. **Installeer de dependencies en uitvoeringsrechten**:
   ```bash
   cd examples/nbb-zitting-importer
   npm install
   npx playwright install chromium
   chmod +x nbb-zitting-importer.mjs
   ```

3. **Start de importer**:
   - **Interactieve keuzehulp**:
     ```bash
     ./nbb-zitting-importer.mjs
     ```
   - **Direct met parameters**:
     ```bash
     node nbb-zitting-importer.mjs --club 22011 --datum 2026-11-12 --lijn B
     ```
   - **Zoeken op clubnaam en optioneel uw eigen paarnaam herkenbaar houden**:
     ```bash
     node nbb-zitting-importer.mjs --club "Utrecht" --datum 2026-11-12 --lijn B --eigen "Smits" --output donderdag.pbn
     ```

---

## Beschikbare CLI-opties

| Optie | Betekenis | Standaard |
| --- | --- | --- |
| `--club <naam-of-id>` | NBB-clubnummer (bijv. `22011`) of zoekterm op clubnaam | Interactieve vraag |
| `--datum <JJJJ-MM-DD>` | Zittingsdatum (bijv. `2026-11-12`) | Interactieve lijst |
| `--lijn <lijn>` | Lijnletter (`A`, `B`, `C`, ...). Toont beschikbare lijnen als de lijn ontbreekt | Interactieve vraag |
| `--output <bestand.pbn>` | Doelbestand | `nbb-zitting-<club>-<datum>-lijn-<lijn>.pbn` |
| `--eigen <naam>` | Houdt uw eigen paarnaam herkenbaar in `Note` / spelerstags (overige paren blijven geanonimiseerd) | Uit (alles anoniem) |
| `--delay <ms>` | Beleefde pauze tussen paginastappen in milliseconden | `800` |
| `--zichtbaar` | Opent zichtbaar browservenster tijdens het ophalen | Headless (onzichtbaar) |
| `--help`, `-h` | Toont de volledige CLI-hulptekst | — |

---

## Inladen in MyBridge (3 korte stappen)

1. Open **MyBridge** en klik rechtsboven op **Importeer Spel** (of open de BestandsHub).
2. Kies uw gegenereerde `.pbn`-bestand (bijvoorbeeld `nbb-zitting-22011-2026-11-12-lijn-B.pbn`).
3. Klik op **Open in Toernooischerm** om het complete toernooi onder het tabblad **Toernooi** te bekijken, elk spel zelf na te spelen en uw score direct te vergelijken met de frequentiestaat van uw club.
