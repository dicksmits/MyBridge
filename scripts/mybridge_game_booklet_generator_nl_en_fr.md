# MyBridge Spellenboekje Generator (`maak-spellenboekje.mjs`)

> **Taal / Language / Langue:** [🇳🇱 Nederlands](#nederlands) · [🇬🇧 English](#english) · [🇫🇷 Français](#français)

---

## Nederlands

### Overzicht
Met het CLI-script `scripts/maak-spellenboekje.mjs` genereer je lokaal een printklaar spellenboekje (HTML en optioneel PDF) vanuit een **`.rrs`**- of **`.pbn`**-toernooibestand. De lay-out is geoptimaliseerd voor **2 spellen per A4-pagina** en bevat per spel:
- De toernooikop, spelnummer, gever en kwetsbaarheid.
- Het 4-handendiagram met windroos, voorbeeldcontract, uitkomst, resultaat, Par-score en datumscore.
- Het 4-koloms biedverloop, eventueel spelcommentaar en de frequentiestaat (veldresultaten).

### Vereisten
- **Node.js** (v18 of hoger).
- *(Optioneel voor directe `--pdf`-export)*: Google Chrome of Chromium geïnstalleerd op het systeem. Zonder Chrome kun je het gegenereerde `.html`-bestand altijd openen in elke webbrowser en via **Afdrukken → Opslaan als PDF** omzetten.

### Gebruik

```bash
node scripts/maak-spellenboekje.mjs <bestand.rrs|bestand.pbn> [--taal nl|en|fr] [--pdf] [uitvoer.html]
```

#### Opties
| Optie | Beschrijving |
| :--- | :--- |
| `<bestand.rrs\|bestand.pbn>` | Pad naar het bronbestand (`.rrs` of `.pbn`). |
| `--taal nl\|en\|fr` | *(Alleen bij `.rrs`)* Kiest de taal voor commentaar (`comment_NL` / `comment_FR` / `comment_EN`), kaartwaarden (`H V B` / `K Q J` / `R D V`) en kopjes (`SA` / `NT`). Standaard: `nl`. Wordt bij `.pbn` genegeerd. |
| `--pdf` | Genereert naast het `.html`-bestand automatisch een `.pdf`-bestand via headless Chrome/Chromium. |
| `[uitvoer.html]` | *(Optioneel)* Eigen bestandsnaam/pad voor de uitvoer. Standaard wordt `<bestandsnaam>-<TAAL>.html` (bij `.rrs`) of `<bestandsnaam>.html` (bij `.pbn`) gebruikt. |

#### Voorbeelden
```bash
# Nederlands spellenboekje (HTML + PDF) vanuit een .rrs-bestand
node scripts/maak-spellenboekje.mjs toernooien/E202702.rrs --taal nl --pdf

# Frans spellenboekje (alleen HTML) vanuit een .rrs-bestand
node scripts/maak-spellenboekje.mjs toernooien/E202702.rrs --taal fr

# Spellenboekje vanuit een .pbn-bestand
node scripts/maak-spellenboekje.mjs toernooien/clubavond.pbn --pdf
```

---

## English

### Overview
The CLI script `scripts/maak-spellenboekje.mjs` locally generates a print-ready hand record booklet (HTML and optionally PDF) from a **`.rrs`** or **`.pbn`** tournament file. The layout is formatted for **2 boards per A4 page** and includes for each deal:
- Tournament header, board number, dealer, and vulnerability.
- 4-hand diagram with compass, sample contract, opening lead, result, Par score, and datum score.
- 4-column bidding table, deal commentary (if present), and frequency table (traveller results).

### Requirements
- **Node.js** (v18 or higher).
- *(Optional for direct `--pdf` export)*: Google Chrome or Chromium installed on your system. Without Chrome, you can open the generated `.html` file in any browser and use **Print → Save as PDF**.

### Usage

```bash
node scripts/maak-spellenboekje.mjs <file.rrs|file.pbn> [--taal nl|en|fr] [--pdf] [output.html]
```

#### Options
| Option | Description |
| :--- | :--- |
| `<file.rrs\|file.pbn>` | Path to the input file (`.rrs` or `.pbn`). |
| `--taal nl\|en\|fr` | *(Applies to `.rrs` only)* Selects the language for commentary (`comment_NL` / `comment_FR` / `comment_EN`), honor cards (`H V B` / `K Q J` / `R D V`), and labels (`SA` / `NT`). Default: `nl`. Ignored for `.pbn` files. |
| `--pdf` | Automatically creates a `.pdf` file alongside the `.html` output using headless Chrome/Chromium. |
| `[output.html]` | *(Optional)* Custom output file path. Defaults to `<filename>-<LANG>.html` (for `.rrs`) or `<filename>.html` (for `.pbn`). |

#### Examples
```bash
# English booklet (HTML + PDF) from an .rrs file
node scripts/maak-spellenboekje.mjs toernooien/E202702.rrs --taal en --pdf

# Dutch booklet (HTML only) from an .rrs file
node scripts/maak-spellenboekje.mjs toernooien/E202702.rrs --taal nl

# Booklet from a .pbn file
node scripts/maak-spellenboekje.mjs toernooien/club_session.pbn --pdf
```

---

## Français

### Présentation
Le script en ligne de commande `scripts/maak-spellenboekje.mjs` génère localement un livret de donnes prêt à imprimer (HTML et PDF en option) à partir d'un fichier de tournoi **`.rrs`** ou **`.pbn`**. La mise en page est optimisée pour **2 donnes par page A4** et affiche pour chaque donne :
- L'en-tête du tournoi, le numéro de donne, le donneur et la vulnérabilité.
- Le diagramme des 4 mains avec la rose des vents, le contrat type, l'entame, le résultat, le score Par et la moyenne (datum).
- Le tableau des enchères sur 4 colonnes, les commentaires de jeu (si disponibles) et la feuille de route / fréquences.

### Prérequis
- **Node.js** (v18 ou supérieur).
- *(Optionnel pour l'export direct `--pdf`)* : Google Chrome ou Chromium installé sur le système. Sans Chrome, vous pouvez ouvrir le fichier `.html` généré dans n'importe quel navigateur et choisir **Imprimer → Enregistrer au format PDF**.

### Utilisation

```bash
node scripts/maak-spellenboekje.mjs <fichier.rrs|fichier.pbn> [--taal nl|en|fr] [--pdf] [sortie.html]
```

#### Options
| Option | Description |
| :--- | :--- |
| `<fichier.rrs\|fichier.pbn>` | Chemin vers le fichier source (`.rrs` ou `.pbn`). |
| `--taal nl\|en\|fr` | *(Uniquement pour `.rrs`)* Définit la langue des commentaires (`comment_NL` / `comment_FR` / `comment_EN`), des honneurs (`H V B` / `K Q J` / `R D V`) et des libellés (`SA` / `NT`). Par défaut : `nl`. Ignoré pour les fichiers `.pbn`. |
| `--pdf` | Génère automatiquement un fichier `.pdf` en plus du fichier `.html` via Chrome/Chromium en mode headless. |
| `[sortie.html]` | *(Optionnel)* Nom ou chemin personnalisé pour le fichier de sortie. Par défaut : `<nom>-<LANGUE>.html` (pour `.rrs`) ou `<nom>.html` (pour `.pbn`). |

#### Exemples
```bash
# Livret en français (HTML + PDF) depuis un fichier .rrs
node scripts/maak-spellenboekje.mjs toernooien/E202702.rrs --taal fr --pdf

# Livret en anglais (HTML uniquement) depuis un fichier .rrs
node scripts/maak-spellenboekje.mjs toernooien/E202702.rrs --taal en

# Livret depuis un fichier .pbn
node scripts/maak-spellenboekje.mjs toernooien/tournoi_club.pbn --pdf
```