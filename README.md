# 3DgameB

Un jeu 3D dans le navigateur : **Mission Lancement**.

## Le jeu

- Un monde 3D réaliste : ciel physique, soleil avec ombres, sol texturé, collines, pas de tir en béton, tour de lancement et caisses.
- Un personnage stylisé animé (course, marche, saut, repos) que tu contrôles à la 3e personne.
- Deux personnages secondaires animés près du pas de tir (l'un salue, l'autre saute de joie).
- Objectif : ramasser les **5 cellules d'énergie** autour du site, puis activer le **pupitre de lancement** (touche `E`).
- **La fusée décolle** : compte à rebours, flammes, fumée (particules), bras de la tour qui s'écarte, caméra cinématique et vibration.

## Contrôles

| Action | Touche |
| --- | --- |
| Se déplacer | `ZQSD` / `WASD` ou flèches |
| Courir | `Maj` |
| Sauter | `Espace` |
| Regarder autour | glisser la souris |
| Zoom | molette |
| Utiliser le pupitre | `E` |

## Lancer le jeu

Le jeu n'a pas de build. Sers simplement le dossier avec un serveur statique :

```bash
python3 -m http.server 8080
```

Puis ouvre `http://localhost:8080` dans un navigateur récent (WebGL 2).
Three.js est chargé depuis un CDN, donc une connexion Internet est nécessaire.

## Structure

```
index.html        page + HUD + menu
style.css         interface
src/main.js       boucle de jeu, joueur, caméra, objectifs
src/world.js      ciel, lumières, sol, pas de tir, tour, cellules
src/character.js  personnage stylisé + animations procédurales
src/rocket.js     fusée, flammes, fumée, décollage
```

## Licence

MIT — voir `LICENSE`.
