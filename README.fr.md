# MyBridge

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

Un système de bridge moderne et professionnel en TypeScript pur, conçu comme un environnement avancé d'entraînement et de jeu pour les joueurs humains comme pour les robots.

## Statut

En développement actif (`Alpha 2.0.0`). Doté d'un moteur de jeu entièrement testé, d'un Double Dummy Solver (DDS) en WebAssembly, de la prise en charge des formats PBN et RRS, de systèmes d'enchères configurables en JSON, du support PWA, d'un pipeline d'IA en couches et du jeu en réseau en direct (tables libres à 4 joueurs, tournois en ligne encadrés par un arbitre/TD, compétitions et Daylong/Challenge).

## Ce qu'est MyBridge

Une plateforme de bridge moderne reliant un moteur de règles rigoureux à l'entraînement hors ligne et au jeu en direct :

* **Moteur pur :** Gestion réglementaire complète des enchères, du jeu de la carte, de l'obligation de fournir à la couleur et du décompte des points (MP/IMP).

* **Tables en direct & Tournois en ligne :** Jouez entre amis à des tables libres à 4 joueurs (avec robots en option), participez à des tournois et compétitions dirigés par un arbitre (TD) (avec tables de fréquences, export PBN par paire/séance et appels/chat TD), ou jouez le Daylong/Challenge quotidien.

* **Double Dummy Solver (DDS) en WASM :** Intégration du solveur C++ de Bo Haglund pour un jeu du déclarant et une défense mathématiquement optimaux.

* **Prise en charge PBN & RRS + Tournois d'exemple :** Lecture et écriture fluides de donnes et de séances de club (notamment PBN et RRS), avec des tournois d'exemple intégrés.

* **Web, PWA & Bureau :** Fonctionne dans le navigateur (y compris sous des sous-chemins GitHub Pages), s'installe comme PWA sur mobile/tablette avec prise en charge hors ligne de base, et existe en version bureau pour Linux, Windows et macOS.

* **IA en couches & abstraction des joueurs :** Prise en charge uniforme des joueurs humains et des robots, dont l'IA s'appuie sur un pipeline structuré (règles légales, heuristiques classiques du bridge et analyse DDS approfondie).

* **Hors ligne d'abord, backend optionnel :** Le jeu en solo, l'entraînement, l'atelier de mains et l'analyse tournent à 100 % côté client. Seuls les tables en direct, tournois, compétitions et Daylong/Challenge utilisent le backend léger Cloudflare Worker `MyBridge-tables` (voir `mybridge_frontend_readme_koppeling.md`).

## Ce que n'est pas MyBridge

* Ce n'est pas un service commercial de bridge en ligne (comme BBO ou Stepbridge).

* Ce n'est pas un logiciel commercial assorti de garanties ; il est avant tout conçu pour les clubs, la pédagogie et l'entraînement sérieux.

## Démarrage rapide, PWA & Bureau

```bash
npm install
npm run dev        # Lance le serveur local sur http://localhost:3000
npm run build      # Compile le bundle de production dans dist/
npm run check      # Exécute le typecheck et tous les tests unitaires et d'intégration
```

* **Web & PWA :** Ouvrez l'application web dans votre navigateur et utilisez **Installer l'application** (ou *Ajouter à l'écran d'accueil*) pour installer MyBridge sur mobile, tablette ou bureau.

* **Téléchargements bureau :** Les paquets prêts à l'emploi pour Linux (`.AppImage`), Windows (portable `.exe`) et macOS (`.zip`) sont disponibles sur la page **Releases** de GitHub. La compilation locale est décrite dans `docs/DESKTOP_BUILD.md`.

* **Outils CLI :** Pour convertir, traduire et imprimer des fichiers de tournoi (livrets de donnes, séances NBB, etc.), consultez `tools/README.md`.

## Développement & Architecture

Toutes les décisions de conception et directives techniques sont consignées dans la documentation du projet :

* `docs/protocol/PROTOCOL.md` — Règles fondamentales et protocoles « test-first ».

* `docs/architecture/` — Architecture système, vision réseau et conception en couches pour le jeu de la carte et l'IA.

* `docs/handleiding/TD-HANDBOEK.md` — Manuel de l'arbitre (TD) pour les tournois en ligne (néerlandais).

* `docs/handleiding/ALPHA-2.0.0-CHANGELOG.md` — Résumé de la version Alpha 2.0.0.