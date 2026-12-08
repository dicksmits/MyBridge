# vertaal-rrs.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

## Nederlands

Vertaalt Franse spelanalyses (`comment_FR`) in `.rrs`-toernooibestanden via de Gemini API in batches (standaard en maximaal 40 spellen per aanroep, met retry-backoff en automatische fallback per spel) tegelijk naar idiomatisch Nederlands bridge-jargon (Ko Vijn-terminologie: *introeven*, *snit*, *Heer*, *Vrouw*, *Boer*, *SA*) én Engels bridge-jargon. Daarnaast worden oude `.rrs`-kleurcodes (`$`, `#`, `@`, `!`) in `comment_FR`, `comment_NL` en `comment_EN` omgezet naar `♠`, `♥`, `♦`, `♣`.

### Vereisten

* Een geldige `GEMINI_API_KEY` in je `.env`-bestand (in de hoofdmap van het project of de huidige werkmap).
* Optioneel `GEMINI_MODEL` in `.env` (standaard `gemini-3.1-flash-lite`).

### Gebruik

```bash
node tools/vertaal-rrs.mjs [bestand.rrs|map] [--force] [--fix-fr] [--batch-size=<n>] [--model=<naam>]
```

### Opties

* `[bestand.rrs|map]`: Eén bestand of een hele map met `.rrs`-bestanden (standaard `../toernooien`).
* `--force`: Vertaalt ook borden die al een `comment_NL` en `comment_EN` bevatten opnieuw.
* `--fix-fr`: Schoont uitsluitend de kleursymbolen in bestaande regels op, zonder API-aanroepen uit te voeren.
* `--batch-size=<n>`: Aantal spellen per gebundelde API-aanroep (standaard `40`, maximum `40`).
* `--model=<naam>`: Te gebruiken Gemini-model (standaard `gemini-3.1-flash-lite`, overschrijft `GEMINI_MODEL` uit `.env`).

### Voorbeelden

```bash
node tools/vertaal-rrs.mjs ./toernooien
node tools/vertaal-rrs.mjs ./toernooien --model=gemini-3.1-flash-lite --batch-size=20
node tools/vertaal-rrs.mjs ./toernooien --fix-fr
```

## English

Translates French deal analyses (`comment_FR`) in `.rrs` tournament files via the Gemini API in batches (default and maximum of 40 deals per request, with retry backoff and automatic per-deal fallback) simultaneously into idiomatic Dutch bridge terminology and natural English bridge terminology. It also normalizes legacy `.rrs` suit codes (`$`, `#`, `@`, `!`) into `♠`, `♥`, `♦`, `♣` across `comment_FR`, `comment_NL`, and `comment_EN`.

### Requirements

* A valid `GEMINI_API_KEY` set in your `.env` file (in the project root or current working directory).
* Optionally `GEMINI_MODEL` in `.env` (defaults to `gemini-3.1-flash-lite`).

### Usage

```bash
node tools/vertaal-rrs.mjs [file.rrs|folder] [--force] [--fix-fr] [--batch-size=<n>] [--model=<name>]
```

### Options

* `[file.rrs|folder]`: Single `.rrs` file or a directory of `.rrs` files (defaults to `../toernooien`).
* `--force`: Re-translates boards that already have `comment_NL` and `comment_EN`.
* `--fix-fr`: Only normalizes suit symbols in existing lines locally without making API calls.
* `--batch-size=<n>`: Number of deals bundled per API call (default `40`, maximum `40`).
* `--model=<name>`: Gemini model to use (defaults to `gemini-3.1-flash-lite`, overrides `GEMINI_MODEL` from `.env`).

### Examples

```bash
node tools/vertaal-rrs.mjs ./tournaments
node tools/vertaal-rrs.mjs ./tournaments --model=gemini-3.1-flash-lite --batch-size=20
node tools/vertaal-rrs.mjs ./tournaments --fix-fr
```

## Français

Traduit les analyses françaises (`comment_FR`) des fichiers de tournoi `.rrs` via l’API Gemini par lots (40 donnes par défaut et au maximum par requête, avec relance progressive et repli automatique donne par donne) simultanément vers le jargon bridge néerlandais idiomatique et vers le jargon bridge anglais. Convertit également les anciens codes couleur `.rrs` (`$`, `#`, `@`, `!`) en `♠`, `♥`, `♦`, `♣` dans `comment_FR`, `comment_NL` et `comment_EN`.

### Prérequis

* Une clé `GEMINI_API_KEY` valide dans votre fichier `.env` (à la racine du projet ou dans le répertoire courant).
* Optionnellement `GEMINI_MODEL` dans `.env` (`gemini-3.1-flash-lite` par défaut).

### Utilisation

```bash
node tools/vertaal-rrs.mjs [fichier.rrs|dossier] [--force] [--fix-fr] [--batch-size=<n>] [--model=<nom>]
```

### Options

* `[fichier.rrs|dossier]` : Un fichier `.rrs` ou un dossier entier (par défaut `../toernooien`).
* `--force` : Retraduit également les donnes possédant déjà `comment_NL` et `comment_EN`.
* `--fix-fr` : Nettoie uniquement les symboles de couleur dans les lignes existantes localement, sans appel API.
* `--batch-size=<n>` : Nombre de donnes regroupées par appel API (`40` par défaut, maximum `40`).
* `--model=<nom>` : Modèle Gemini à utiliser (`gemini-3.1-flash-lite` par défaut, remplace `GEMINI_MODEL` dans `.env`).

### Exemples

```bash
node tools/vertaal-rrs.mjs ./tournois
node tools/vertaal-rrs.mjs ./tournois --model=gemini-3.1-flash-lite --batch-size=20
node tools/vertaal-rrs.mjs ./tournois --fix-fr
```