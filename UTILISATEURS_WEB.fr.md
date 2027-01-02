# MyBridge — Guide pour les utilisateurs web

[Nederlands](WEB_GEBRUIKERS.md) | [English](WEB_USERS.en.md) | [Français](UTILISATEURS_WEB.fr.md)

> **Remarque :** ce guide s’applique uniquement à la **version web (et PWA)** de MyBridge (lorsque vous ouvrez MyBridge dans un navigateur sur ordinateur, smartphone ou tablette). Si vous utilisez l’**application de bureau Electron** sur Windows, macOS ou Linux, ces paramètres de navigateur ne vous concernent pas.

---

## 1. Stockage local des données de jeu (`localStorage`)

Lorsque vous utilisez MyBridge dans le navigateur, vos données locales sont enregistrées **sur votre propre appareil** dans le **`localStorage`** de votre navigateur. Pour le jeu en solo, l’entraînement et l’analyse, aucune donnée ni préférence n’est envoyée à un serveur externe. Ce n’est que lorsque vous utilisez volontairement les fonctions en ligne (tables libres à 4 joueurs, tournois/compétitions en ligne ou Daylong/Challenge) que les données de jeu et d’inscription nécessaires sont échangées via le backend `MyBridge-tables`.

Cela comprend notamment :
- les donnes jouées et en cours (historique) ;
- votre progression dans les exercices de club et de tournoi ;
- vos préférences personnelles (langue, style de cartes, thème et système d’enchères choisi) ;
- vos systèmes d’enchères personnalisés.

### Conseils importants sur la sauvegarde et la suppression
- **Reste local sur cet appareil :** les données enregistrées sur votre tablette ne sont pas automatiquement visibles sur un autre appareil ou dans un autre navigateur.
- **Fenêtre privée (navigation privée) :** dans une fenêtre privée, le navigateur supprime les données locales dès que vous fermez la fenêtre. Utilisez une fenêtre normale pour conserver votre progression.
- **Effacer les données du site :** si vous effacez les données de site ou les cookies/stockages pour MyBridge dans les paramètres du navigateur, vos donnes et préférences enregistrées seront également supprimées.
- **Jouer sans stockage :** au démarrage, vous pouvez aussi choisir de jouer uniquement pour la session en cours sans stockage persistant ; votre progression ne sera pas conservée après la fermeture du navigateur.

---

## 2. Installer MyBridge comme application (PWA) sur ordinateur et tablette

Vous pouvez installer la version web de MyBridge comme une **application PWA** (Progressive Web App) sur votre ordinateur, tablette ou smartphone. MyBridge s’ouvre alors dans sa propre fenêtre sans barre d’adresse et se met automatiquement à jour dès qu’une nouvelle version est disponible.

### Ordinateur (Windows, macOS, Linux)

#### Google Chrome / Microsoft Edge
1. Ouvrez MyBridge dans **Chrome** ou **Edge**.
2. Cliquez sur l’**icône d’installation** à droite de la barre d’adresse (écran avec flèche vers le bas / signe `+`), ou ouvrez le menu (`⋮` dans Chrome / `…` dans Edge) → **Installer MyBridge** (ou *Applications → Installer ce site en tant qu’application*).
3. Confirmez avec **Installer**.
4. MyBridge apparaît alors dans votre menu Démarrer, Dock ou liste d’applications et s’ouvre dans une fenêtre indépendante.

#### macOS (Safari)
1. Ouvrez MyBridge dans **Safari**.
2. Dans la barre des menus, choisissez **Fichier → Ajouter au Dock…**
3. Vérifiez le nom (**MyBridge**) et cliquez sur **Ajouter**.

> **Astuce :** Firefox sur ordinateur ne prend pas en charge l’installation directe de PWA ; utilisez de préférence Chrome, Edge, Safari (macOS) ou l’**application de bureau Electron** autonome (disponible sur la page GitHub Releases).

### iPad / iPhone (Safari)
1. Ouvrez MyBridge dans **Safari**.
2. Touchez le bouton **Partager** en haut (ou en bas) (carré avec une flèche vers le haut).
3. Faites défiler le menu de partage vers le bas et touchez **Sur l’écran d’accueil**.
4. Vérifiez le nom (**MyBridge**) et touchez **Ajouter** en haut à droite.

### Tablette / téléphone Android (Chrome)
1. Ouvrez MyBridge dans **Google Chrome**.
2. Touchez le **menu (`⋮`)** en haut à droite.
3. Choisissez **Ajouter à l’écran d’accueil** ou **Installer l’application**.
4. Confirmez le nom (**MyBridge**) et touchez **Ajouter** / **Installer**.

Une fois ajoutée, l’icône verte **MyBridge** apparaît directement sur votre écran d’accueil, menu Démarrer ou Dock.
