# 3DgameB

Un jeu 3D d'exploration dans le navigateur : **Mission Système solaire**.

## Le jeu

- **Explore les 10 astres** : Mercure, Vénus, la Terre, la Lune, Mars, Jupiter, Saturne, Uranus, Neptune et Pluton.
  Il n'y a rien à ramasser : le but est d'explorer.
- **Carte du système solaire** (touche `M` ou pupitre `E`) : choisis ta destination.
  La distance affichée est calculée avec les positions orbitales réelles à la date du jour.
- **Voyage interplanétaire** : compte à rebours, décollage, vol vers l'astre (taille relative réelle),
  atterrissage motoré. Le panneau indique distance réelle, vitesse de croisière, durée réelle et durée du vol.
- **Fiche astre** : diamètre, gravité, distance au Soleil, jour, année, température,
  luminosité (W/m² et × Terre), pression, atmosphère, vitesse orbitale, reliefs réels.
- **Sons procéduraux** : ambiance propre à chaque astre (vent, poussière, silence spatial, gaz des géantes),
  pas sur chaque sol, saut, atterrissage, réacteur, voyage, interface. Bouton 🔊 pour couper le son.

## Rendu

- **Bruit procédural** (value noise, fbm, ridged, Worley) pour les reliefs, les nuages et les textures.
- **Cartes de relief** (normales), **rugosité** et **occlusion ambiante** générées pour chaque sol.
- **Ciel HDRI procédural** : carte d'environnement calculée depuis le ciel de chaque astre (PMREM).
- **Ombres douces** (PCF soft, rayon 3,5).
- **Réflexion planaire** : lac de la Terre (miroir Reflector + vagues + transparence).
- **Translucidité** : eau, atmosphères des planètes, brume et couches de nuages des géantes, anneaux.
- **Particules** : poussière, sable, brume d'acide, neige de méthane, traînées de vitesse en vol.
- **Lumière volumétrique** : rayons du soleil par diffusion radiale à l'écran.
- **Flou de mouvement** : AfterimagePass (plus fort au décollage et pendant le voyage).
- **Étalonnage** : exposition, contraste, saturation, balance chaude/froide, virage des ombres, vignettage, grain.

## Les astres et leurs mesures réelles

| Astre | Diamètre | Gravité | Distance au Soleil | Jour | Température | Luminosité | Pression |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mercure | 4 879 km | 3,70 m/s² | 57,9 M km | 58,6 j | −173 à +427 °C | 9 083 W/m² (6,7 ×) | ≈ 0 |
| Vénus | 12 104 km | 8,87 m/s² | 108,2 M km | 243 j | 464 °C | 2 601 W/m² (1,9 ×) | 92 bar |
| Terre | 12 742 km | 9,81 m/s² | 149,6 M km | 23 h 56 min | 15 °C | 1 361 W/m² | 1,01 bar |
| Lune | 3 474 km | 1,62 m/s² | 384 400 km de la Terre | 27,3 j | −173 à +127 °C | 1 361 W/m² | ≈ 0 |
| Mars | 6 779 km | 3,71 m/s² | 227,9 M km | 24 h 37 min | −63 °C | 590 W/m² (0,43 ×) | 6,1 mbar |
| Jupiter | 139 820 km | 24,79 m/s² | 778,5 M km | 9 h 56 min | −108 °C | 50 W/m² (0,037 ×) | 1 bar |
| Saturne | 116 460 km | 10,44 m/s² | 1,43 Md km | 10 h 42 min | −139 °C | 15 W/m² (0,011 ×) | 1 bar |
| Uranus | 50 724 km | 8,87 m/s² | 2,87 Md km | 17 h 14 min | −195 °C | 3,7 W/m² (0,0027 ×) | 1 bar |
| Neptune | 49 244 km | 11,15 m/s² | 4,50 Md km | 16 h 06 min | −201 °C | 1,5 W/m² (0,0011 ×) | 1 bar |
| Pluton | 2 377 km | 0,62 m/s² | 5,91 Md km | 6,39 j | −229 °C | 0,9 W/m² (0,00065 ×) | 1 Pa |

La gravité change la physique : plus elle est faible, plus le saut est long et flottant.
Le saut suit la formule réelle `v = racine(2 × g × h)`.

### Paysages

- **Terre** : prairies, collines, lac avec réflexion, arbres, tour de lancement, PNJ.
- **Lune** : régolithe, cratères, drapeau, antenne, module lunaire, la Terre dans le ciel.
- **Mercure** : croûte très cratérisée, bassin Caloris, falaises, sonde posée, Soleil 2,6 × plus grand.
- **Vénus** : brume orange épaisse, dômes volcaniques plats, basaltes, atterrisseur, Soleil voilé.
- **Mars** : dunes, cratères, canyon type Valles Marineris, volcan type Olympus Mons, dômes, rover, Phobos et Deimos.
- **Jupiter, Saturne, Uranus, Neptune** : station dérivante au-dessus d'une mer de nuages, lunes visibles
  (Io, Europe, Ganymède, Callisto ; Titan et Encelade ; Titania et Obéron ; Triton), anneaux dans le ciel de Saturne et d'Uranus.
- **Pluton** : plaine d'azote gelé en cellules, montagnes de glace d'eau, sonde, Charon dans le ciel.

Les géantes n'ont pas de sol : on explore depuis une station flottante au sommet des nuages.

## Contrôles

| Action | Touche |
| --- | --- |
| Se déplacer | `ZQSD` / `WASD` ou flèches |
| Courir | `Maj` |
| Sauter | `Espace` |
| Regarder autour | glisser la souris |
| Zoom | molette |
| Pupitre de navigation | `E` (à côté du pupitre) |
| Carte du système solaire | `M` |
| Couper / activer le son | bouton 🔊 |

## Lancer le jeu

Le jeu n'a pas de build. Sers simplement le dossier avec un serveur statique :

```bash
python3 -m http.server 8080
```

Puis ouvre `http://localhost:8080` dans un navigateur récent (WebGL 2).
Three.js est chargé depuis un CDN, donc une connexion Internet est nécessaire.

## Structure

```
index.html        page + HUD + fiche astre + carte + panneau de voyage
style.css         interface
src/main.js       boucle de jeu, joueur, caméra, carte, voyage, post-traitement
src/planets.js    mesures réelles des 10 astres, positions orbitales, distances
src/bodies.js     reliefs, ciels, ambiances, étalonnage, particules par astre
src/noise.js      bruit procédural (value, fbm, ridged, Worley)
src/surface.js    textures procédurales : albédo, normales, rugosité, occlusion
src/space.js      textures des planètes, anneaux, nuages, étoiles, halos
src/world.js      sol, pas de tir, plateforme, pupitre, lac, décors, particules
src/travel.js     scène de voyage interplanétaire (taille relative réelle, anneaux, traînées)
src/postfx.js     lumière volumétrique, flou de mouvement, étalonnage
src/particles.js  particules d'atmosphère
src/sound.js      sons procéduraux (WebAudio)
src/character.js  personnage stylisé + animations procédurales
src/rocket.js     fusée, flammes, fumée, décollage, atterrissage
```

## Limites connues

- Les distances entre astres sont approchées (orbites circulaires, positions moyennes).
- L'exposition et l'intensité des lumières sont ajustées pour rester lisibles ; la luminosité réelle est affichée dans la fiche.
- Les tailles des planètes en vol sont réelles mais compressées pour tenir à l'écran.
- Non testé : mobile tactile.

## Licence

MIT — voir `LICENSE`.
