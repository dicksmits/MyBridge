# rrs-naar-pbn.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Converteert één of meerdere `.rrs`-toernooibestanden naar het universele Portable Bridge Notation (`.pbn`) formaat, inclusief kaartverdeling, biedverloop, uitkomst, resultaat, par-score, commentaar en frequentietabel (`[ScoreTable]`).

### Gebruik
```bash
node tools/rrs-naar-pbn.mjs <bestand.rrs> [uitvoer.pbn]
node tools/rrs-naar-pbn.mjs *.rrs
```

### Voorbeelden
```bash
node tools/rrs-naar-pbn.mjs S202725.rrs
node tools/rrs-naar-pbn.mjs S202725.rrs toernooi.pbn
```

---

## English

Converts one or more `.rrs` tournament files into standard Portable Bridge Notation (`.pbn`), preserving deals, auctions, opening leads, results, par scores, commentary, and frequency tables (`[ScoreTable]`).

### Usage
```bash
node tools/rrs-naar-pbn.mjs <file.rrs> [output.pbn]
node tools/rrs-naar-pbn.mjs *.rrs
```

### Examples
```bash
node tools/rrs-naar-pbn.mjs S202725.rrs
node tools/rrs-naar-pbn.mjs S202725.rrs tournament.pbn
```

---

## Français

Convertit un ou plusieurs fichiers de tournoi `.rrs` au format standard Portable Bridge Notation (`.pbn`), en conservant les donnes, les enchères, l’entame, le résultat, le par, les commentaires et la table de fréquences (`[ScoreTable]`).

### Utilisation
```bash
node tools/rrs-naar-pbn.mjs <fichier.rrs> [sortie.pbn]
node tools/rrs-naar-pbn.mjs *.rrs
```

### Exemples
```bash
node tools/rrs-naar-pbn.mjs S202725.rrs
node tools/rrs-naar-pbn.mjs S202725.rrs tournoi.pbn
```
