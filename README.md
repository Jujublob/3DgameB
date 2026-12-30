# Mission Système solaire — 3DgameB

Jeu d'exploration 3D dans le système solaire (Three.js 0.170, sans build).
Explore librement 10 mondes : Mercure, Vénus, Terre, Lune, Mars, Jupiter, Saturne,
Uranus, Neptune et Pluton.

## Lancer

Sers le dossier avec un serveur statique, puis ouvre `index.html` :

```bash
python3 -m http.server 8080
```

Commandes : `ZQSD` / `WASD` pour marcher, `Maj` pour courir, `Espace` pour sauter,
clic sur l'écran pour capturer la souris (souris captive : elle pilote la caméra sans glisser, `Échap` pour la libérer),
`V` pour passer de la vue 3e personne à la vue depuis la tête du personnage, molette pour le zoom,
`E` pour agir (objectif de l'astre) ou utiliser le pupitre, `M` pour la carte, `F` pour tirer (Pluton).

## Missions d'exploration par astre

Chaque astre a sa propre activité. La ligne d'objectif en haut à gauche indique quoi faire.

- **Terre** : vérifie les 3 vannes de carburant autour des pas de tir (`E`).
- **Lune** : récupère le vaisseau lunaire abandonné.
- **Mercure** : installe les 3 panneaux de bouclier solaire.
- **Vénus** : collecte les 3 cartouches de refroidissement avant la surchauffe (60 s).
- **Mars** : gère la base (Oxygène, Eau, Énergie). Répare un module en panne avec `E` et garde les trois en marche 15 s.
- **Jupiter** : saut en parachute depuis le pont de saut (`E`), puis dirige-toi en l'air (ZQSD/WASD) vers la plateforme verte dans les nuages.
- **Saturne** : récupère les 3 sondes météo.
- **Uranus** : répare les 3 antennes du ballon.
- **Neptune** : fixe les 3 ancres avant la tempête (60 s).
- **Pluton** : bats 8 extraterrestres avec le rayon laser (`F` ou clic gauche quand la souris est captive). Tu as 3 points de bouclier.

## Fluidité

- Résolution adaptative : si le jeu rame, la résolution interne baisse ; elle remonte quand ça va vite.
- Ombres 1024 px, MSAA 2x, rayons volumétriques à 14 pas et seulement sur les astres avec atmosphère.
- Le flou de mouvement a été retiré (il coûtait un rendu plein écran).

## Exploration

- Aucun cristal : le but est d'explorer.
- **Aucun mur invisible** sur les planètes : le sol est une tuile de 240 m qui suit
  le joueur, le relief continue à l'infini.
- Sur les géantes (Jupiter, Saturne, Uranus, Neptune) il n'y a pas de sol : on explore
  une station aérostat posée sur le sommet des nuages (niveau 1 bar).
- Gravité, saut, luminosité, températures et pressions sont les valeurs réelles.
- Fiche astre à droite : diamètre, gravité, distance au Soleil, jour, année, température,
  luminosité (W/m²), pression, atmosphère, vitesse orbitale, reliefs.

## Mission : lanceur + combinaison

Ouvre la carte (`M` ou pupitre `E`), choisis une destination, puis prépare la mission.
Tu choisis un **lanceur** et une **combinaison spatiale**. Tu es responsable de tes choix :
un mauvais choix fait échouer la mission.

### Lanceurs (3 pas de tir sur Terre : A, B, C)

| Lanceur | Taille | Δv utile | Entrée max | Atterrissage | Rôle |
|---|---|---|---|---|---|
| Saturn V (pas A) | 110,6 m | 15,8 km/s | 11 km/s | rétrofusée, aérofreinage | Lune, Mars, Vénus |
| Starship cargo (pas B) | 121 m | 17,2 km/s | 8 km/s | aérofreinage, aérostat | Mars |
| SLS + NERVA (pas C) | 112 m | 23,5 km/s | aucune | rétrofusée, aérostat | Lune, Mercure, géantes, Pluton |

### Combinaisons

EMU (Terre, Lune) · Apollo A7L (Lune) · Mars Z-2 (Mars) · Vénus (concept, 464 °C, 92 bar) ·
Mercure (bouclier solaire) · Cryo (géantes, Pluton).

### Échecs possibles

- **Carburant** : Δv du lanceur inférieur au besoin de la destination → panne en route.
- **Entrée atmosphérique** : bouclier trop faible pour la vitesse d'entrée (ex. Starship vers Vénus).
- **Atterrissage** : mode d'arrivée incompatible (ex. SLS + NERVA vers Mars ou Vénus).
- **Combinaison** : sortie impossible (température, pression, milieu).

Après un échec, le bouton « Réessayer » ramène à la base de départ.

### Ce qui change à l'arrivée

Le véhicule d'arrivée est propre à la destination : module lunaire Apollo (LM),
étage de descente Mars (bouclier + grue), module Venera (sphère blindée),
atterrisseur Mercure à bouclier solaire, atterrisseur Pluton, capsule Apollo
pour le retour sur Terre, ou aérostat à ballon H₂ pour les géantes.

### Sortie et entrée d'atmosphère

- Décollage : Max-Q, séparation du 1er étage, sortie de l'atmosphère (100 km),
  puis voyage interplanétaire (distance réelle, durée réelle, durée compressée).
- Arrivée : entrée atmosphérique avec plasma et bouclier (vitesse et échauffement
  réels), puis freinage (rétrofusée, parachutes, grue ou ballon).

## Sons

Sons 100 % procéduraux (WebAudio) : ambiance par astre, pas, saut, atterrissage,
réacteur, séparation d'étage, voyage, alarme, explosion, interface. Bouton 🔊 pour couper.

## Fichiers

- `src/main.js` — boucle, joueur, caméra, carte, préparation de mission, phases de vol.
- `src/ui.js` — carte du système solaire, préparation de mission, touche E.
- `src/player.js`, `src/camera.js`, `src/flight.js` — déplacement, caméra, vol et voyage.
- `src/activities.js`, `src/parachute.js`, `src/aliens.js` — missions d'exploration par astre.
- `src/missions.js` — données des lanceurs, combinaisons, environnements, règles d'échec.
- `src/rocket.js` — véhicules 3D (lanceurs et véhicules d'arrivée), flammes, plasma, particules.
- `src/character.js` — astronaute en combinaison (6 combinaisons).
- `src/world.js` — sol infini, pas de tir, tours, décor, eau, stations, ciels.
- `src/bodies.js` — les 10 astres, reliefs, ciels et étalonnage.
- `src/planets.js` — mesures réelles, distances orbitales, durées.
- `src/surface.js`, `src/noise.js`, `src/space.js` — textures PBR et bruit procéduraux.
- `src/travel.js`, `src/postfx.js`, `src/particles.js`, `src/sound.js`.
