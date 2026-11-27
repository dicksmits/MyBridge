# pbn-naar-dlm.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Converteert een `.pbn`-bestand naar het **Jannersten Duplimate (`.dlm`)** formaat, zodat spellen direct kunnen worden ingeladen in een kaartdupliceermachine voor club- of thuiswedstrijden. Ondersteunt zowel Engelse (`A K Q J T`) als Nederlandse/Franse kaartnotaties in de invoer.

### Gebruik
```bash
node tools/pbn-naar-dlm.mjs <bestand.pbn> [uitvoer.dlm]
```

### Voorbeeld
```bash
node tools/pbn-naar-dlm.mjs clubavond.pbn
```

---

## English

Converts a `.pbn` file into the **Jannersten Duplimate (`.dlm`)** format so boards can be loaded directly into a dealing machine for club or home sessions. Supports both English (`A K Q J T`) and Dutch/French card rank notations in the source file.

### Usage
```bash
node tools/pbn-naar-dlm.mjs <file.pbn> [output.dlm]
```

### Example
```bash
node tools/pbn-naar-dlm.mjs club-session.pbn
```

---

## Français

Convertit un fichier `.pbn` au format **Jannersten Duplimate (`.dlm`)** afin de charger directement les donnes dans une machine à dupliquer. Prend en charge aussi bien la notation anglaise (`A K Q J T`) que néerlandaise ou française en entrée.

### Utilisation
```bash
node tools/pbn-naar-dlm.mjs <fichier.pbn> [sortie.dlm]
```

### Exemple
```bash
node tools/pbn-naar-dlm.mjs tournoi-club.pbn
```
