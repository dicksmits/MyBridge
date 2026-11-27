# bridgeplus-naar-rrs.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Haalt de publieke resultatenpagina van één Bridge+ toernooi (*Simultané du Roy René*) op aan de hand van de toernooicode (zoals `S202725`) en zet alle spellen, kaartverdelingen, par-scores, frequentietabellen en analyses om naar een `.rrs`-bestand.

> **Let op:** Respecteer de auteursrechten van Bridge+ op redactionele commentaren bij verdere verspreiding.

### Gebruik
```bash
node tools/bridgeplus-naar-rrs.mjs <TOERNOOI_ID> [uitvoer.rrs] [YYYY.MM.DD]
```

### Voorbeeld
```bash
node tools/bridgeplus-naar-rrs.mjs S202725
```

---

## English

Fetches the public results page of a single Bridge+ tournament (*Simultané du Roy René*) by its tournament ID (e.g. `S202725`) and converts all deals, par scores, frequency tables, and analyses into an `.rrs` file.

> **Note:** Please respect Bridge+ copyright on editorial commentary when redistributing files.

### Usage
```bash
node tools/bridgeplus-naar-rrs.mjs <TOURNAMENT_ID> [output.rrs] [YYYY.MM.DD]
```

### Example
```bash
node tools/bridgeplus-naar-rrs.mjs S202725
```

---

## Français

Récupère la page de résultats publics d’un tournoi Bridge+ (*Simultané du Roy René*) à partir de son identifiant (ex. `S202725`) et convertit l’ensemble des donnes, scores par, tables de fréquences et analyses en un fichier `.rrs`.

> **Remarque :** Veuillez respecter les droits d’auteur de Bridge+ sur les commentaires rédactionnels lors de toute redistribution.

### Utilisation
```bash
node tools/bridgeplus-naar-rrs.mjs <ID_TOURNOI> [sortie.rrs] [AAAA.MM.JJ]
```

### Exemple
```bash
node tools/bridgeplus-naar-rrs.mjs S202725
```
