# maak-spellenboekje.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Genereert een drukklaar A4-spellenboekje (2 spellen per pagina) in HTML- en optioneel PDF-formaat vanuit een `.rrs`- of `.pbn`-toernooibestand. Inclusief kaartdiagrammen met gekleurde kleursymbolen (♠ ♥ ♦ ♣), kwetsbaarheids- en HCP-windrozen, biedverloop, commentaar en frequentietabellen (automatisch in twee kolommen bij >16 rijen).

### Gebruik
```bash
node tools/maak-spellenboekje.mjs <bestand.rrs|bestand.pbn> [--taal nl|en|fr] [--pdf] [uitvoer.html]
```

### Opties
- `--taal nl|en|fr` (of `--lang`): Kiest de taal voor labels, kaartwaarden (`A H V B 10`, `A K Q J 10`, `A R D V 10`) en de commentaartekst (`comment_NL`, `comment_EN`, `comment_FR`) bij `.rrs`-bestanden. Standaard: `nl`.
- `--pdf`: Converteert de gegenereerde HTML direct naar een A4-PDF via een geïnstalleerde Chrome- of Chromium-browser.
- `[uitvoer.html]`: Optioneel uitvoerpad. Standaard wordt `<bestandsnaam>-<TAAL>.html` naast het invoerbestand aangemaakt.

### Voorbeelden
```bash
node tools/maak-spellenboekje.mjs toernooi.rrs --taal nl --pdf
node tools/maak-spellenboekje.mjs toernooi.rrs --taal fr --pdf
node tools/maak-spellenboekje.mjs wedstrijd.pbn --pdf
```

---

## English

Generates a print-ready A4 game booklet (2 boards per page) in HTML and optional PDF format from an `.rrs` or `.pbn` tournament file. Includes hand diagrams with colored suit symbols (♠ ♥ ♦ ♣), vulnerability and HCP compasses, bidding table, commentary, and frequency tables (automatically split into two columns when >16 rows).

### Usage
```bash
node tools/maak-spellenboekje.mjs <file.rrs|file.pbn> [--taal nl|en|fr] [--pdf] [output.html]
```

### Options
- `--taal nl|en|fr` (or `--lang`): Selects the language for labels, card ranks (`A H V B 10`, `A K Q J 10`, `A R D V 10`), and commentary fields (`comment_NL`, `comment_EN`, `comment_FR`) in `.rrs` files. Default: `nl`.
- `--pdf`: Directly converts the generated HTML into an A4 PDF using an installed Chrome or Chromium browser.
- `[output.html]`: Optional output path. Defaults to `<filename>-<LANG>.html` next to the input file.

### Examples
```bash
node tools/maak-spellenboekje.mjs tournament.rrs --taal en --pdf
node tools/maak-spellenboekje.mjs match.pbn --pdf
```

---

## Français

Génère un livret de donnes A4 prêt à imprimer (2 donnes par page) au format HTML et optionnellement PDF à partir d’un fichier de tournoi `.rrs` ou `.pbn`. Comprend les diagrammes avec symboles de couleur (♠ ♥ ♦ ♣), les roses des vents de vulnérabilité et de points H (HCP), les enchères, les commentaires et les tableaux de fréquences (automatiquement répartis sur deux colonnes au-delà de 16 lignes).

### Utilisation
```bash
node tools/maak-spellenboekje.mjs <fichier.rrs|fichier.pbn> [--taal nl|en|fr] [--pdf] [sortie.html]
```

### Options
- `--taal nl|en|fr` (ou `--lang`) : Choisit la langue des libellés, des hauteurs de cartes (`A H V B 10`, `A K Q J 10`, `A R D V 10`) et du commentaire (`comment_NL`, `comment_EN`, `comment_FR`) pour les fichiers `.rrs`. Par défaut : `nl`.
- `--pdf` : Convertit directement le fichier HTML généré en PDF A4 via Chrome ou Chromium.
- `[sortie.html]` : Chemin de sortie facultatif. Par défaut : `<nom>-<LANGUE>.html`.

### Exemples
```bash
node tools/maak-spellenboekje.mjs tournoi.rrs --taal fr --pdf
node tools/maak-spellenboekje.mjs tournoi.pbn --pdf
```
