# MyBridge

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

Un système de bridge moderne et professionnel en TypeScript pur, conçu comme un environnement avancé d'entraînement et de jeu pour les joueurs humains comme pour les robots.

## Statut

En développement actif. Actuellement doté d'un moteur de jeu entièrement testé, d'un Double Dummy Solver (DDS) en WebAssembly, de la prise en charge du format PBN, de systèmes d'enchères configurables en JSON et d'un pipeline d'IA en couches pour les enchères et le jeu de la carte.

## Ce qu'est MyBridge

Une plateforme de bridge côté client qui relie un moteur de règles rigoureux à un environnement d'entraînement complet :

- **Moteur pur :** Gestion réglementaire complète des enchères, du jeu de la carte, de l'obligation de fournir à la couleur et du décompte des points.

- **Double Dummy Solver (DDS) en WASM :** Intégration du solveur C++ de Bo Haglund pour un jeu du déclarant et une défense mathématiquement optimaux.

- **Import & Export PBN :** Lecture et écriture fluides de donnes individuelles et de séances de club (compatible NBB / Bridge-It).

- **IA en couches & abstraction des joueurs :** Prise en charge uniforme des joueurs humains et des robots, dont l'IA s'appuie sur un pipeline structuré (règles légales, heuristiques classiques du bridge et analyse DDS approfondie).

- **Aucun serveur requis :** Exécuté à 100 % côté client en TypeScript et WebAssembly.

## Ce que n'est pas MyBridge

- Ce n'est pas un service commercial de bridge en ligne (comme BBO ou Stepbridge, bien que l'architecture soit préparée pour une future extension réseau).

- Ce n'est pas un logiciel commercial assorti de garanties ; il est avant tout conçu à des fins pédagogiques et d'entraînement sérieux.

## Démarrage rapide & Bureau

```bash
npm install
npm run dev        # Lance le serveur local sur http://localhost:3000
npm run build      # Compile le bundle de production dans dist/
npm test           # Exécute tous les tests unitaires et d'intégration
```

Pour générer des versions autonomes de bureau (Linux AppImage, Windows portable `.exe`, macOS `.zip`), consultez `docs/DESKTOP_BUILD.md`.

## Développement & Architecture

Toutes les décisions de conception et directives techniques sont consignées dans la documentation du projet :

- `docs/protocol/PROTOCOL.md` — Règles fondamentales et protocoles « test-first ».

- `docs/architecture/` — Architecture système, vision réseau et conception en couches pour le jeu de la carte et l'IA.
