# sync-bridgeplus.mjs

**Taal / Language / Langue:** [Nederlands](#nederlands) | [English](#english) | [Français](#français)

---

## Nederlands

Scant de overzichtspagina’s van Bridge+ (*Simultanés* en *École de Bridge du Roy René*), controleert welke toernooien nog niet in de doelmap staan en downloadt deze automatisch als `.rrs`-bestand (en optioneel ook direct als `.pbn`).

### Gebruik
```bash
node tools/sync-bridgeplus.mjs [uitvoermap] [--pbn]
```

### Opties
- `[uitvoermap]`: Map waarin de toernooibestanden worden opgeslagen (standaard de huidige map).
- `--pbn`: Converteert elk nieuw gedownload `.rrs`-bestand direct ook naar `.pbn` via `rrs-naar-pbn.mjs`.

### Voorbeeld
```bash
node tools/sync-bridgeplus.mjs ./toernooien --pbn
```

---

## English

Scans the Bridge+ index pages (*Simultanés* and *École de Bridge du Roy René*), checks which tournaments are not yet present in the target folder, and downloads them automatically as `.rrs` files (and optionally converts them to `.pbn`).

### Usage
```bash
node tools/sync-bridgeplus.mjs [output_folder] [--pbn]
```

### Options
- `[output_folder]`: Directory where tournament files are saved (defaults to the current directory).
- `--pbn`: Also converts every newly downloaded `.rrs` file to `.pbn` using `rrs-naar-pbn.mjs`.

### Example
```bash
node tools/sync-bridgeplus.mjs ./tournaments --pbn
```

---

## Français

Analyse les pages d’index de Bridge+ (*Simultanés* et *École de Bridge du Roy René*), vérifie quels tournois ne sont pas encore présents dans le dossier cible et les télécharge automatiquement au format `.rrs` (avec conversion optionnelle vers `.pbn`).

### Utilisation
```bash
node tools/sync-bridgeplus.mjs [dossier_sortie] [--pbn]
```

### Options
- `[dossier_sortie]` : Répertoire dans lequel les fichiers de tournoi sont enregistrés (par défaut le répertoire courant).
- `--pbn` : Convertit également chaque nouveau fichier `.rrs` téléchargé au format `.pbn` via `rrs-naar-pbn.mjs`.

### Exemple
```bash
node tools/sync-bridgeplus.mjs ./tournois --pbn
```
