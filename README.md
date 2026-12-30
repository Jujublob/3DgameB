# 3DgameB — Mission Système solaire

Jeu d'exploration 3D dans le système solaire (Three.js 0.170, sans build).

## Lancer le jeu

Ouvre `index.html` avec un serveur local (par exemple `python3 -m http.server`) puis ouvre la page dans un navigateur.

## But

Explore la Terre, puis pars pour les 8 planètes, la Lune et Pluton. Chaque astre a sa vraie gravité, sa vraie luminosité, ses vrais reliefs et son ambiance propre (ciel, brouillard, particules, ombres).

Sur chaque astre, tu peux marcher sans limite : le sol suit le joueur. Sur les géantes gazeuses, il n'y a pas de sol : tu explores une station au-dessus de la mer de nuages.

## Commandes

- `ZQSD` / `WASD` ou flèches : marcher
- `Maj` : courir
- `Espace` : sauter
- Clic sur l'écran : capturer la souris (souris captive : elle pilote la caméra sans glisser, `Échap` pour la libérer)
- `V` : passer de la vue 3e personne à la vue depuis la tête du personnage
- Molette : zoom
- `E` : pupitre de navigation (carte du système solaire)
- `M` : carte du système solaire

## Missions

Avant chaque départ, choisis un lanceur et une combinaison spatiale :

- 3 lanceurs sur 3 pas de tir (Terre) : Saturn V (pas A), Starship (pas B), SLS + NERVA (pas C).
- 6 combinaisons : EMU, A7L, Z-2 (Mars), Vénus, Mercure, cryogénique (géantes).
- Chaque destination a des besoins réels (vitesse totale, entrée atmosphérique, température, mode d'atterrissage).
- Le véhicule d'arrivée dépend de la destination (module lunaire, atterrisseur Mars, Venera, sonde, aérostat, capsule).
- Un mauvais choix peut faire échouer la mission : carburant, entrée atmosphérique, atterrissage ou combinaison.

## Technique

- Three.js 0.170 chargé par CDN (import map dans `index.html`).
- Rendu PBR, ciel procédural, ombres, post-traitement (lumière volumétrique, flou de mouvement, étalonnage).
- Textures procédurales (canvas). Sons synthétisés par Web Audio.
- 1 unité = 1 mètre.

## Fichiers

- `index.html` — page, HUD, panneaux (carte, préparation, échec).
- `style.css` — styles.
- `src/main.js` — boucle, joueur, caméra (3e personne, vue tête, cinématiques), carte, préparation de mission, phases de vol.
- `src/missions.js` — données réelles des lanceurs, des combinaisons et des destinations ; règle `checkMission`.
- `src/rocket.js` — classe `Rocket` (décollage, étagement, voyage, entrée, atterrissage, particules).
- `src/vehicle-kit.js`, `src/launchers.js`, `src/landers.js`, `src/vehicles.js` — modèles 3D des véhicules.
- `src/character.js` — astronaute et combinaisons.
- `src/bodies.js` — les 10 astres : reliefs, ciels, lumières, réglages.
- `src/world.js` — construction du monde, sol infini, pas de tir et stations.
- `src/towers.js`, `src/decor.js` — mâts de lancement et décor propre à chaque astre.
- `src/travel.js` — voyage interplanétaire.
- `src/space.js`, `src/planets.js`, `src/surface.js`, `src/particles.js`, `src/postfx.js`, `src/noise.js` — espace, planètes, textures, effets.
- `src/sound.js` — sons Web Audio.
