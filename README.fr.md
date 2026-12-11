# MyBridge

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

Un système de bridge moderne et professionnel en TypeScript pur, conçu comme un environnement avancé d'entraînement et de jeu pour les joueurs humains comme pour les robots.

## Statut

En développement actif (`Alpha 0.355`). Actuellement doté d'un moteur de jeu entièrement testé, d'un Double Dummy Solver (DDS) en WebAssembly, de la prise en charge des formats PBN et RRS, de systèmes d'enchères configurables en JSON, du support PWA et d'un pipeline d'IA en couches pour les enchères et le jeu de la carte.

## Ce qu'est MyBridge

Une plateforme de bridge côté client qui relie un moteur de règles rigoureux à un environnement d'entraînement complet :

* **Moteur pur :** Gestion réglementaire complète des enchères, du jeu de la carte, de l'obligation de fournir à la couleur et du décompte des points.

* **Double Dummy Solver (DDS) en WASM :** Intégration du solveur C++ de Bo Haglund pour un jeu du déclarant et une défense mathématiquement optimaux.

* **Prise en charge PBN & RRS + Tournois d'exemple :** Lecture et écriture fluides de donnes et de séances de club (notamment PBN et RRS), avec des tournois d'exemple intégrés.

* **Web, PWA & Bureau :** Fonctionne dans le navigateur (y compris sous des sous-chemins GitHub Pages), s'installe comme PWA sur mobile/tablette avec prise en charge hors ligne de base, et existe en version bureau pour Linux, Windows et macOS.

* **IA en couches & abstraction des joueurs :** Prise en charge uniforme des joueurs humains et des robots, dont l'IA s'appuie sur un pipeline structuré (règles légales, heuristiques classiques du bridge et analyse DDS approfondie).

* **Aucun serveur requis :** Exécuté à 100 % côté client en TypeScript et WebAssembly.

## Ce que n'est pas MyBridge

* Ce n'est pas un service commercial de bridge en ligne (comme BBO ou Stepbridge, bien que l'architecture soit préparée pour une future extension réseau).

* Ce n'est pas un logiciel commercial assorti de garanties ; il est avant tout conçu à des fins pédagogiques et d'entraînement sérieux.

## Démarrage rapide, PWA & Bureau

```bash
npm install
npm run dev        # Lance le serveur local sur http://localhost:3000
npm run build      # Compile le bundle de production dans dist/
npm test           # Exécute tous les tests unitaires et d'intégration
```

* **Web & PWA :** Ouvrez l'application web dans votre navigateur et utilisez **Installer l'application** (ou *Ajouter à l'écran d'accueil*) pour installer MyBridge sur mobile, tablette ou bureau.

* **Téléchargements bureau :** Les paquets prêts à l'emploi pour Linux (`.AppImage`), Windows (portable `.exe`) et macOS (`.zip`) sont disponibles sur la page **Releases** de GitHub. La compilation locale est décrite dans `docs/DESKTOP_BUILD.md`.

* **Outils CLI :** Pour convertir, traduire et imprimer des fichiers de tournoi (livrets de donnes, séances NBB, etc.), consultez `tools/README.md`.

## Développement & Architecture

Toutes les décisions de conception et directives techniques sont consignées dans la documentation du projet :

* `docs/protocol/PROTOCOL.md` — Règles fondamentales et protocoles « test-first ».

* `docs/architecture/` — Architecture système, vision réseau et conception en couches pour le jeu de la carte et l'IA.