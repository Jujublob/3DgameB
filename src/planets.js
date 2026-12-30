// Données réelles du système solaire : tailles, gravités, distances, durées,
// températures, luminosité (irradiance solaire), atmosphères, reliefs.
// Sources : NASA Planetary Fact Sheet (valeurs arrondies).

export const AU_KM = 149597870.7;

export const PLANET_DATA = {
  mercury: {
    id: 'mercury', name: 'Mercure', travelName: 'Mercure', type: 'Planète tellurique', rank: 1,
    diameterKm: 4879, gravity: 3.70, au: 0.387, distSun: '57,9 M km', day: '58,6 jours', year: '88,0 jours',
    temp: '−173 °C à +427 °C', irradiance: 9083, lumX: '6,7 × Terre', pressure: '≈ 0 (vide)',
    atmosphere: 'Exosphère : sodium, oxygène, hydrogène', orbitalKmS: 47.4,
    place: 'Bassin Caloris (1 550 km)',
    reliefs: ['Cratère Caloris, 1 550 km de large', 'Falaises de 1 à 3 km de haut', 'Plaines volcaniques lisses'],
    cruiseKmH: 60000,
  },
  venus: {
    id: 'venus', name: 'Vénus', travelName: 'Vénus', type: 'Planète tellurique', rank: 2,
    diameterKm: 12104, gravity: 8.87, au: 0.723, distSun: '108,2 M km', day: '243 jours (rétrograde)', year: '224,7 jours',
    temp: '464 °C (moyenne)', irradiance: 2601, lumX: '1,9 × Terre', pressure: '92 bar',
    atmosphere: 'CO₂ 96,5 %, azote 3,5 %, nuages d’acide sulfurique', orbitalKmS: 35.0,
    place: 'Plaines de Lakshmi',
    reliefs: ['Nuages d’acide sulfurique à 50 km', 'Dômes volcaniques plats (pancakes)', 'Basaltes craquelés, chaleur étouffante'],
    cruiseKmH: 58000,
  },
  earth: {
    id: 'earth', name: 'Terre', travelName: 'la Terre', type: 'Planète tellurique', rank: 3,
    diameterKm: 12742, gravity: 9.81, au: 1.0, distSun: '149,6 M km', day: '23 h 56 min', year: '365,25 jours',
    temp: '15 °C (moyenne)', irradiance: 1361, lumX: '1 × Terre', pressure: '1,01 bar',
    atmosphere: 'N₂ 78 %, O₂ 21 %, argon 0,9 %', orbitalKmS: 29.8,
    place: 'Cap Canaveral, Floride',
    reliefs: ['Lac d’eau liquide (réflexion réelle)', 'Collines, prairies, arbres', 'Lune visible dans le ciel'],
    cruiseKmH: 58000,
  },
  moon: {
    id: 'moon', name: 'Lune', travelName: 'la Lune', type: 'Satellite naturel', rank: 4,
    diameterKm: 3474, gravity: 1.62, au: 1.0, distSun: '384 400 km de la Terre', day: '27,3 jours', year: '27,3 jours (autour de la Terre)',
    temp: '−173 °C à +127 °C', irradiance: 1361, lumX: '1 × Terre', pressure: '≈ 0 (vide)',
    atmosphere: 'Aucune (vide)', orbitalKmS: 1.02,
    place: 'Mer de la Tranquillité',
    reliefs: ['Mers basaltiques sombres', 'Cratères de 1 m à 300 km', 'Régolithe épais de 4 à 5 m'],
    cruiseKmH: 39500,
  },
  mars: {
    id: 'mars', name: 'Mars', travelName: 'Mars', type: 'Planète tellurique', rank: 5,
    diameterKm: 6779, gravity: 3.71, au: 1.524, distSun: '227,9 M km', day: '24 h 37 min', year: '687 jours',
    temp: '−63 °C (moyenne)', irradiance: 590, lumX: '0,43 × Terre', pressure: '6,1 mbar (0,006 bar)',
    atmosphere: 'CO₂ 95 %, azote 2,8 %, argon 2 %', orbitalKmS: 24.1,
    place: 'Cratère Jezero',
    reliefs: ['Olympus Mons, 21,9 km de haut', 'Valles Marineris, 4 000 km de long', 'Dunes et poussière d’oxyde de fer'],
    cruiseKmH: 58000,
  },
  jupiter: {
    id: 'jupiter', name: 'Jupiter', travelName: 'Jupiter', type: 'Géante gazeuse', rank: 6,
    diameterKm: 139820, gravity: 24.79, au: 5.204, distSun: '778,5 M km', day: '9 h 56 min', year: '11,86 ans',
    temp: '−108 °C (à 1 bar)', irradiance: 50, lumX: '0,037 × Terre', pressure: '1 bar (sommet des nuages)',
    atmosphere: 'H₂ 90 %, hélium 10 %', orbitalKmS: 13.1,
    place: 'Station dérivante — sommet des nuages',
    reliefs: ['Grande Tache Rouge, ~16 000 km', 'Bandes de nuages zonales, vents de 500 km/h', 'Lunes visibles : Io, Europe, Ganymède, Callisto'],
    cruiseKmH: 58000,
  },
  saturn: {
    id: 'saturn', name: 'Saturne', travelName: 'Saturne', type: 'Géante gazeuse', rank: 7,
    diameterKm: 116460, gravity: 10.44, au: 9.583, distSun: '1,43 Md km', day: '10 h 42 min', year: '29,46 ans',
    temp: '−139 °C (à 1 bar)', irradiance: 15, lumX: '0,011 × Terre', pressure: '1 bar (sommet des nuages)',
    atmosphere: 'H₂ 96 %, hélium 3 %, traces de méthane', orbitalKmS: 9.7,
    place: 'Station dérivante — sommet des nuages',
    reliefs: ['Anneaux larges de 270 000 km', 'Division de Cassini (4 700 km)', 'Hexagone polaire de 30 000 km', 'Titan, lune à atmosphère épaisse'],
    cruiseKmH: 61000,
  },
  uranus: {
    id: 'uranus', name: 'Uranus', travelName: 'Uranus', type: 'Géante de glace', rank: 8,
    diameterKm: 50724, gravity: 8.87, au: 19.19, distSun: '2,87 Md km', day: '17 h 14 min (rétrograde)', year: '84,0 ans',
    temp: '−195 °C (à 1 bar)', irradiance: 3.7, lumX: '0,0027 × Terre', pressure: '1 bar (sommet des nuages)',
    atmosphere: 'H₂ 83 %, hélium 15 %, méthane 2 %', orbitalKmS: 6.8,
    place: 'Station dérivante — sommet des nuages',
    reliefs: ['Axe incliné à 97,8° (roule sur son orbite)', 'Méthane bleu-vert, brume glacée', 'Anneaux fins presque verticaux', 'Lunes : Titania, Obéron'],
    cruiseKmH: 61500,
  },
  neptune: {
    id: 'neptune', name: 'Neptune', travelName: 'Neptune', type: 'Géante de glace', rank: 9,
    diameterKm: 49244, gravity: 11.15, au: 30.07, distSun: '4,50 Md km', day: '16 h 06 min', year: '164,8 ans',
    temp: '−201 °C (à 1 bar)', irradiance: 1.5, lumX: '0,0011 × Terre', pressure: '1 bar (sommet des nuages)',
    atmosphere: 'H₂ 80 %, hélium 19 %, méthane 1,5 %', orbitalKmS: 5.43,
    place: 'Station dérivante — sommet des nuages',
    reliefs: ['Vents les plus rapides : 2 100 km/h', 'Grande Tache Sombre, ~ 13 000 km', 'Nuages de méthane blancs', 'Triton, lune glacée à −235 °C'],
    cruiseKmH: 61500,
  },
  pluto: {
    id: 'pluto', name: 'Pluton', travelName: 'Pluton', type: 'Planète naine', rank: 10,
    diameterKm: 2377, gravity: 0.62, au: 39.48, distSun: '5,91 Md km', day: '6,39 jours', year: '248 ans',
    temp: '−229 °C (moyenne)', irradiance: 0.9, lumX: '0,00065 × Terre', pressure: '1 Pa (≈ 0,00001 bar)',
    atmosphere: 'Azote, méthane, CO (fines couches)', orbitalKmS: 4.74,
    place: 'Sputnik Planitia',
    reliefs: ['Plaine d’azote gelé (cellules de 20 à 30 km)', 'Montagnes de glace d’eau, 3 à 5 km', 'Charon, lune de 1 212 km', 'Glaces rouges de tholins'],
    cruiseKmH: 58500,
  },
};

/** Ordre d'affichage dans la carte du système solaire. */
export const PLANET_ORDER = ['mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

// Éléments orbitaux simplifiés (J2000) : longitude moyenne L0, période en jours, demi-grand axe en UA.
const ORBIT = {
  mercury: { L0: 252.25, period: 87.97, au: 0.38710 },
  venus: { L0: 181.98, period: 224.70, au: 0.72333 },
  earth: { L0: 100.46, period: 365.256, au: 1.00000 },
  mars: { L0: 355.45, period: 686.98, au: 1.52368 },
  jupiter: { L0: 34.40, period: 4332.59, au: 5.20260 },
  saturn: { L0: 49.94, period: 10759.22, au: 9.55491 },
  uranus: { L0: 313.23, period: 30685.4, au: 19.21845 },
  neptune: { L0: 304.88, period: 60189, au: 30.11039 },
  pluto: { L0: 238.93, period: 90560, au: 39.48 },
};

const J2000 = Date.UTC(2000, 0, 1, 12);
const D2R = Math.PI / 180;

/** Position héliocentrique approchée (UA) à une date donnée, orbites circulaires. */
export function helioPosition(id, dateMs = Date.now()) {
  const key = id === 'moon' ? 'earth' : id;
  const o = ORBIT[key] || ORBIT.earth;
  const days = (dateMs - J2000) / 86400000;
  const L = (o.L0 + (360 * days) / o.period) * D2R;
  return { x: o.au * Math.cos(L), y: o.au * Math.sin(L) };
}

/** Distance réelle approchée (km) entre deux astres à la date du jour. */
export function legDistanceKm(from, to, dateMs = Date.now()) {
  if (!from || !to || from === to) return 0;
  if ((from === 'moon' && to === 'earth') || (from === 'earth' && to === 'moon')) return 384400;
  const a = helioPosition(from, dateMs);
  const b = helioPosition(to, dateMs);
  return Math.round(Math.hypot(a.x - b.x, a.y - b.y) * AU_KM);
}

/** Durée réelle d'un trajet (texte lisible) pour une vitesse de croisière donnée. */
export function fmtRealDuration(km, kmh) {
  const hours = km / kmh;
  if (hours < 48) return `${hours.toFixed(1).replace('.', ',')} h`;
  const days = hours / 24;
  if (days < 400) return `${Math.round(days).toLocaleString('fr-FR')} jours`;
  const years = days / 365.25;
  return `${years.toFixed(1).replace('.', ',')} ans`;
}

/** Temps de vol compressé pour le jeu (6 à 11 s). */
export function compressedDuration(km) {
  if (km <= 0) return 6;
  return Math.min(11, 6 + Math.max(0, Math.log10(km / 384400)) * 0.95);
}

/** Trajet complet : distance, vitesse, durée réelle, durée affichée. */
export function makeLeg(from, to, dateMs = Date.now()) {
  const km = legDistanceKm(from, to, dateMs);
  const data = PLANET_DATA[to] || PLANET_DATA.earth;
  const kmh = to === 'moon' ? 39500 : data.cruiseKmH;
  return { from, to, km, kmh, real: fmtRealDuration(km, kmh), dur: compressedDuration(km) };
}
