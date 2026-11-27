# vertaal-rrs.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Vertaalt Franse spelanalyses (`comment_FR`) in `.rrs`-toernooibestanden via de Gemini API tegelijk naar idiomatisch Nederlands bridge-jargon (Ko Vijn-terminologie: *introeven*, *snit*, *Heer*, *Vrouw*, *Boer*, *SA*) én Engels bridge-jargon. Daarnaast worden oude `.rrs`-kleurcodes (`$`, `#`, `@`, `!`) in `comment_FR`, `comment_NL` en `comment_EN` omgezet naar `♠`, `♥`, `♦`, `♣`.

### Vereisten
- Een geldige `GEMINI_API_KEY` in je `.env`-bestand (in de hoofdmap van het project of de huidige werkmap).

### Gebruik
```bash
node tools/vertaal-rrs.mjs [bestand.rrs|map] [--force] [--fix-fr]
```

### Opties
- `[bestand.rrs|map]`: Eén bestand of een hele map met `.rrs`-bestanden (standaard `../toernooien`).
- `--force`: Vertaalt ook borden die al een `comment_NL` en `comment_EN` bevatten opnieuw.
- `--fix-fr`: Schoont uitsluitend de kleursymbolen in bestaande `comment_FR`-regels op, zonder API-aanroepen uit te voeren.

### Voorbeelden
```bash
node tools/vertaal-rrs.mjs ./toernooien
node tools/vertaal-rrs.mjs ./toernooien --fix-fr
```

---

## English

Translates French deal analyses (`comment_FR`) in `.rrs` tournament files via the Gemini API simultaneously into idiomatic Dutch bridge terminology and natural English bridge terminology. It also normalizes legacy `.rrs` suit codes (`$`, `#`, `@`, `!`) into `♠`, `♥`, `♦`, `♣` across `comment_FR`, `comment_NL`, and `comment_EN`.

### Requirements
- A valid `GEMINI_API_KEY` set in your `.env` file (in the project root or current working directory).

### Usage
```bash
node tools/vertaal-rrs.mjs [file.rrs|folder] [--force] [--fix-fr]
```

### Options
- `[file.rrs|folder]`: Single `.rrs` file or a directory of `.rrs` files (defaults to `../toernooien`).
- `--force`: Re-translates boards that already have `comment_NL` and `comment_EN`.
- `--fix-fr`: Only normalizes suit symbols in existing `comment_FR` lines locally without making API calls.

### Examples
```bash
node tools/vertaal-rrs.mjs ./tournaments
node tools/vertaal-rrs.mjs ./tournaments --fix-fr
```

---

## Français

Traduit les analyses françaises (`comment_FR`) des fichiers de tournoi `.rrs` via l’API Gemini simultanément vers le jargon bridge néerlandais idiomatique et vers le jargon bridge anglais. Convertit également les anciens codes couleur `.rrs` (`$`, `#`, `@`, `!`) en `♠`, `♥`, `♦`, `♣` dans `comment_FR`, `comment_NL` et `comment_EN`.

### Prérequis
- Une clé `GEMINI_API_KEY` valide dans votre fichier `.env` (à la racine du projet ou dans le répertoire courant).

### Utilisation
```bash
node tools/vertaal-rrs.mjs [fichier.rrs|dossier] [--force] [--fix-fr]
```

### Options
- `[fichier.rrs|dossier]` : Un fichier `.rrs` ou un dossier entier (par défaut `../toernooien`).
- `--force` : Retraduit également les donnes possédant déjà `comment_NL` et `comment_EN`.
- `--fix-fr` : Nettoie uniquement les symboles de couleur dans les lignes `comment_FR` existantes, sans appel API.

### Exemples
```bash
node tools/vertaal-rrs.mjs ./tournois
node tools/vertaal-rrs.mjs ./tournois --fix-fr
```
