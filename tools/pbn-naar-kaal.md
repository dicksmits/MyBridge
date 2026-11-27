# pbn-naar-kaal.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Stript alle commentaarblokken (`{ ... }`), biedverlopen, uitslagen en overtollige tags uit een `.pbn`-bestand en bewaart uitsluitend de vijf basistags per spel: `Event`, `Board`, `Dealer`, `Vulnerable` en `Deal`. Ideaal om schone oefensets zonder voorkennis voor spelers te maken.

### Gebruik
```bash
node tools/pbn-naar-kaal.mjs <bestand.pbn> [uitvoer.pbn]
```

### Voorbeeld
```bash
node tools/pbn-naar-kaal.mjs wedstrijd-met-analyse.pbn oefenset-kaal.pbn
```

---

## English

Strips all commentary blocks (`{ ... }`), auctions, results, and extra tags from a `.pbn` file, keeping only the five core board tags: `Event`, `Board`, `Dealer`, `Vulnerable`, and `Deal`. Ideal for creating clean practice sets without spoilers.

### Usage
```bash
node tools/pbn-naar-kaal.mjs <file.pbn> [output.pbn]
```

### Example
```bash
node tools/pbn-naar-kaal.mjs annotated-match.pbn clean-practice.pbn
```

---

## Français

Supprime tous les blocs de commentaires (`{ ... }`), les séquences d’enchères, les résultats et les balises superflues d’un fichier `.pbn`, en ne conservant que les cinq balises essentielles par donne : `Event`, `Board`, `Dealer`, `Vulnerable` et `Deal`. Idéal pour préparer des séries d’entraînement sans spoilers.

### Utilisation
```bash
node tools/pbn-naar-kaal.mjs <fichier.pbn> [sortie.pbn]
```

### Exemple
```bash
node tools/pbn-naar-kaal.mjs match-commente.pbn entrainement-vierge.pbn
```
