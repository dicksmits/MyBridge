# MyBridge Desktop — Guide d'installation et de démarrage

Ce guide explique comment installer et lancer la version bureau de **MyBridge** sur **Linux**, **Windows** et **macOS** à partir des artefacts générés par GitHub Actions (ou d'une archive de distribution).

> **Remarque concernant les avertissements de sécurité :**  
> Les versions de test n'étant pas encore signées avec un certificat développeur commercial payant, Windows et macOS affichent une alerte de sécurité lors du premier lancement. Suivez les étapes ci-dessous selon votre système d'exploitation pour autoriser l'application une fois pour toutes.

---

## 1. Linux (AppImage)

**Fichier :** `MyBridge-Linux-AppImage.zip` → contient `MyBridge-<version>.AppImage`

### Installation et démarrage
Un fichier AppImage ne nécessite aucune installation système et s'exécute directement :

1. Extrayez l'archive `.zip` téléchargée dans le dossier de votre choix (par exemple `~/Applications/`).
2. Rendez le fichier `.AppImage` exécutable et lancez-le :
   ```bash
   chmod +x MyBridge-*.AppImage
   ./MyBridge-*.AppImage
   ```
   *(Alternative graphique sous Linux Mint ou Ubuntu : clic droit sur le fichier → **Propriétés → Permissions → Autoriser l'exécution du fichier comme un programme**, puis double-cliquez dessus.)*

### Dépannage sous Ubuntu 22.04 / 24.04 et Linux Mint 21 / 22
Si le lancement échoue en indiquant que la bibliothèque `libfuse.so.2` est introuvable, installez `libfuse2` une seule fois dans le terminal :

```bash
sudo apt update
sudo apt install libfuse2
```

---

## 2. Windows (Portable `.exe`)

**Fichier :** `MyBridge-Windows-Portable.zip` → contient `MyBridge <version>.exe`

### Installation et démarrage
1. Extrayez l'archive `.zip` dans un dossier de votre choix (par exemple `C:\Program Files\MyBridge\` ou sur le Bureau).
2. Double-cliquez sur `MyBridge <version>.exe`. S'agissant d'une version portable, aucun assistant d'installation n'est nécessaire.

### Contourner l'avertissement unique Windows Defender SmartScreen
Lors de la première ouverture, Windows affiche généralement une fenêtre bleue *« Windows a protégé votre ordinateur »* :

1. Cliquez sur **Informations complémentaires** (sous le texte principal).
2. Cliquez ensuite sur le bouton **Exécuter quand même** qui apparaît en bas.

MyBridge démarrera ensuite directement lors des prochains lancements.

---

## 3. macOS (`.zip` / `.app`)

**Fichier :** `MyBridge-macOS-Zip.zip` → contient `MyBridge-<version>-mac.zip` renfermant `MyBridge.app`

### Installation
1. Décompressez l'archive téléchargée depuis GitHub (`MyBridge-macOS-Zip.zip`).
2. Double-cliquez sur l'archive interne (`MyBridge-<version>-mac.zip`) pour extraire `MyBridge.app`.
3. Glissez `MyBridge.app` dans le dossier **Applications**.

### Contourner l'avertissement unique macOS Gatekeeper
Lors de la première ouverture, macOS indique que le développeur ne peut pas être vérifié :

1. **Via Réglages Système (recommandé) :**
   - Essayez d'ouvrir `MyBridge.app`, puis cliquez sur **OK** (ou **Annuler**).
   - Ouvrez **Réglages Système → Confidentialité et sécurité**.
   - Faites défiler vers le bas jusqu'au message concernant *MyBridge* et cliquez sur **Ouvrir quand même**.
   - Confirmez avec votre mot de passe Mac (ou Touch ID).
2. **Alternative via le Terminal :**
   Si macOS continue de bloquer l'application, supprimez son attribut de quarantaine une seule fois dans le Terminal :
   ```bash
   xattr -cr /Applications/MyBridge.app
   ```

Par la suite, `MyBridge.app` s'ouvrira normalement par double-clic ou via Spotlight.