# 3DgameB

Un jeu 3D dans le navigateur : **Mission Lune & Mars**.

## Le jeu

- Un monde 3D réaliste : ciels physiques, soleils avec ombres, sols texturés, étoiles, astres visibles.
- Un personnage stylisé animé (course, marche, saut, repos) que tu contrôles à la 3e personne.
- Deux personnages secondaires animés sur Terre (l'un salue, l'autre saute de joie).
- Objectif : sur chaque astre, ramasser les **5 cellules**, puis activer le **pupitre de lancement** (touche `E`).
- **La fusée décolle** : compte à rebours, flammes, fumée (particules), bras de la tour qui s'écarte, caméra cinématique et vibration.
- **Voyage interplanétaire** : Terre → Lune → Mars → retour sur Terre.
  - Scène de vol : la fusée file vers la planète, qui grossit à l'écran.
  - Atterrissage motoré en douceur sur le pas de tir du nouvel astre.
  - Panneau de voyage : destination, distance, vitesse et temps restant.

## Les astres et leur gravité

| Astre | Gravité | Décor | Ciel |
| --- | --- | --- | --- |
| Terre | 9,81 m/s² | herbe, collines, tour de lancement, caisses | ciel physique, soleil chaud |
| Lune | 1,62 m/s² | régolithe gris, cratères, drapeau, antenne | ciel noir, étoiles, Terre visible |
| Mars | 3,72 m/s² | sol rouille, dunes, dômes d'habitat, panneaux solaires | ciel butterscotch, poussière, Phobos et Deimos |

La gravité change la physique : plus elle est faible, plus le saut est long et flottant.
Le saut suit la formule réelle `v = racine(2 × g × h)`.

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
index.html        page + HUD + menu + panneau de voyage
style.css         interface
src/main.js       boucle de jeu, joueur, caméra, objectifs, voyage
src/bodies.js     Terre / Lune / Mars : reliefs, ciels, astres, gravité
src/space.js      étoiles, textures de planètes, halos, dôme de ciel
src/world.js      sol, pas de tir, tour, pupitre, cellules, décor
src/travel.js     scène de voyage interplanétaire
src/character.js  personnage stylisé + animations procédurales
src/rocket.js     fusée, flammes, fumée, décollage, atterrissage
```

## Licence

MIT — voir `LICENSE`.
