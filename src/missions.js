// Données réelles des véhicules, des combinaisons et des entrées atmosphériques.
// Sources : NASA (Saturn V, SLS, Apollo A7L, EMU, MSL, Galileo), SpaceX (Starship),
// ESA (Ariane), Wikipédia (NERVA, Venera, Huygens). Valeurs arrondies pour le jeu.
import { PLANET_DATA } from './planets.js';

// ---------------------------------------------------------------- Lanceurs
// dv : budget de vitesse de la mission depuis la base (km/s, pertes incluses).
// entryMax : vitesse d'entrée atmosphérique maximale supportée par le bouclier (km/s, 0 = aucun).
// landings : modes d'arrivée possibles (retro = rétrofusée, aero = bouclier + freinage, aerostat = ballon).
export const ROCKETS = {
  saturn5: {
    id: 'saturn5', name: 'Saturn V', pad: 'A', padName: 'Pas de tir A',
    tag: '3 étages · RP-1/LOX puis LH₂/LOX · 5 moteurs F-1',
    height: 110.6, diameter: 10.1, mass: '2 970 t', thrust: '34,5 MN',
    dv: 15.8, entryMax: 11.0, landings: ['retro', 'aero'],
    landingText: 'rétrofusée (vide), aérofreinage',
    desc: 'Le lanceur d’Apollo (1967-1973). Bouclier du module de commande : retour à 11 km/s, 2 760 °C.',
    color: 0xe8e9ec,
  },
  starship: {
    id: 'starship', name: 'Starship cargo', pad: 'B', padName: 'Pas de tir B',
    tag: 'méthane/LOX · 33 + 6 moteurs Raptor · réutilisable',
    height: 121.0, diameter: 9.0, mass: '5 000 t', thrust: '74 MN',
    dv: 17.2, entryMax: 8.0, landings: ['aero', 'aerostat'],
    landingText: 'aérofreinage, aérostat',
    desc: 'Version cargo sans atterrisseur lunaire. Tuiles thermiques : entrée limitée à 8 km/s.',
    color: 0xc6ccd4,
  },
  ntr: {
    id: 'ntr', name: 'SLS + NERVA', pad: 'C', padName: 'Pas de tir C',
    tag: 'nucléaire thermique LH₂ · Isp 900 s · 2 boosters solides',
    height: 122.0, diameter: 8.4, mass: '2 600 t', thrust: '39,1 MN + NTR',
    dv: 23.5, entryMax: 0, landings: ['retro', 'aerostat'],
    landingText: 'rétrofusée, aérostat',
    desc: 'Étage nucléaire NERVA (Isp 900 s) : le seul moyen réaliste d’atteindre les géantes. Pas de bouclier lourd : ne rentre pas dans une atmosphère.',
    color: 0xd7742a,
  },
};

export const ROCKET_ORDER = ['saturn5', 'starship', 'ntr'];

// ---------------------------------------------------------------- Combinaisons
export const SUITS = {
  emu: {
    id: 'emu', name: 'EMU (ISS / Lune)', short: 'EMU', mass: '127 kg', hours: '8 h',
    temp: '−180 à +130 °C', pressure: 'vide (0 bar)', bodies: ['earth', 'moon'],
    desc: 'Combinaison américaine de sortie dans le vide, refroidie par eau (LCVG).',
    colors: { suit: 0xf1f3f5, trim: 0xd93b2b, pack: 0xdfe3e8, visor: 0x0e1c30, visorMetal: 0.85, hose: 0x9aa3ad },
  },
  a7l: {
    id: 'a7l', name: 'Apollo A7L', short: 'A7L', mass: '35 kg', hours: '7 h',
    temp: '−180 à +130 °C', pressure: 'vide', bodies: ['moon'],
    desc: 'La combinaison des missions Apollo (1969-1972). Visière dorée contre le Soleil lunaire.',
    colors: { suit: 0xf2f2ee, trim: 0x2a5db0, pack: 0xe6e7e2, visor: 0xc9a23a, visorMetal: 0.95, hose: 0xb8bcc2 },
  },
  mars: {
    id: 'mars', name: 'Combinaison Mars Z-2', short: 'Z-2', mass: '55 kg', hours: '6 h',
    temp: '−140 à +20 °C', pressure: '0,006 bar (CO₂)', bodies: ['mars'],
    desc: 'Prototype NASA pour la surface de Mars : poussière, vent, CO₂. Ne convient pas au vide.',
    colors: { suit: 0xe6e2d8, trim: 0xe0702a, pack: 0xcfd3d8, visor: 0x5a3a1a, visorMetal: 0.72, hose: 0xc46a2a },
  },
  venus: {
    id: 'venus', name: 'Combinaison Vénus (concept)', short: 'Vénus', mass: '500 kg', hours: '2 h',
    temp: 'jusqu’à +470 °C', pressure: '92 bar', bodies: ['venus'],
    desc: 'Concept à refroidissement actif et coque pressurisée pour 464 °C et 92 bar.',
    colors: { suit: 0xb9b2a2, trim: 0x8a4a1a, pack: 0x9a9488, visor: 0x2a1a0a, visorMetal: 0.95, hose: 0x6a5a4a },
  },
  mercury: {
    id: 'mercury', name: 'Combinaison Mercure', short: 'Mercure', mass: '60 kg', hours: '4 h',
    temp: '−180 à +430 °C', pressure: 'vide (0 bar)', bodies: ['mercury'],
    desc: 'Surface réflective et bouclier solaire : vide, +427 °C au Soleil.',
    colors: { suit: 0xd8d2c4, trim: 0xc0c6cc, pack: 0xa8a294, visor: 0xc9a23a, visorMetal: 0.98, hose: 0x9a9488 },
  },
  cryo: {
    id: 'cryo', name: 'Combinaison cryogénique', short: 'Cryo', mass: '48 kg', hours: '5 h',
    temp: '−235 à −100 °C', pressure: '≤ 1 bar', bodies: ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'],
    desc: 'Isolation renforcée pour les géantes et Pluton (−108 °C à −229 °C).',
    colors: { suit: 0xe6eef5, trim: 0x2f7de0, pack: 0xbfd4e8, visor: 0x0c2238, visorMetal: 0.9, hose: 0x6a8aa8 },
  },
};

export const SUIT_ORDER = ['emu', 'a7l', 'mars', 'venus', 'mercury', 'cryo'];

// ---------------------------------------------------------------- Environnement par destination
// dv : vitesse totale nécessaire depuis la base (km/s).
// entryKmS : vitesse d'entrée atmosphérique réelle ; entryTemp : échauffement du bouclier.
export const DEST = {
  moon: {
    dv: 15.6, landing: 'retro', landingLabel: 'Rétrofusée (vide)', entryKmS: 0, entryTemp: '—',
    arrive: 'lm', arriveName: 'Module lunaire Apollo (LM)',
    need: 'Vide · −173 à +127 °C · régolithe',
    science: 'Apollo : 9,4 km/s pour l’orbite + 3,2 km/s vers la Lune + 0,9 km/s en orbite lunaire + 2,1 km/s à l’atterrissage.',
  },
  venus: {
    dv: 13.5, landing: 'aero', landingLabel: 'Bouclier + parachute (92 bar)', entryKmS: 11.0, entryTemp: '≈ 2 500 °C au bouclier',
    arrive: 'venus', arriveName: 'Module de descente Venera',
    need: '464 °C · 92 bar · CO₂, acide sulfurique',
    science: 'Entrée à ≈ 11 km/s. Les sondes Venera étaient blindées pour 90 bar et ≈ 460 °C. Le parachute ne sert que dans les nuages : au sol, l’air est trop dense.',
  },
  earth: {
    dv: 11.0, landing: 'aero', landingLabel: 'Bouclier + parachutes', entryKmS: 11.0, entryTemp: '≈ 2 760 °C (Apollo)',
    arrive: 'capsule', arriveName: 'Capsule de retour Apollo',
    need: '1 bar · 15 °C · N₂/O₂',
    science: 'Retour de la Lune : ≈ 11 km/s, soit 7,8 km/s d’orbite + la vitesse de libération. Le bouclier perd 5 t de matière.',
  },
  mars: {
    dv: 15.4, landing: 'aero', landingLabel: 'Bouclier + grue volante', entryKmS: 5.9, entryTemp: '≈ 1 500 à 2 100 °C (MSL)',
    arrive: 'mars', arriveName: 'Étage de descente Mars (bouclier + grue)',
    need: '−63 °C · 6 mbar de CO₂ · poussière',
    science: 'Entrée MSL : 5,9 km/s. Le bouclier PICA atteint ≈ 2 000 °C, puis un parachute supersonique et une grue volante posent le rover.',
  },
  mercury: {
    dv: 17.4, landing: 'retro', landingLabel: 'Rétrofusée (vide)', entryKmS: 0, entryTemp: '—',
    arrive: 'mercury', arriveName: 'Atterrisseur Mercure à bouclier solaire',
    need: 'Vide · −173 à +427 °C · Soleil 6,7 × plus fort',
    science: 'Freinage entièrement propulsif : ≈ 17,4 km/s au total. Pas d’atmosphère pour freiner.',
  },
  jupiter: {
    dv: 18.6, landing: 'aerostat', landingLabel: 'Aérostat (pas de sol)', entryKmS: 0, entryTemp: 'sonde Galileo : 47,8 km/s',
    arrive: 'aerostat', arriveName: 'Aérostat Jupiter (ballon H₂ + nacelle)',
    need: 'Pas de surface solide · −108 °C à 1 bar · H₂/He · vents ≈ 600 km/h',
    science: 'Aucun sol : la station est un ballon à 1 bar. La sonde Galileo est entrée à 47,8 km/s et a été écrasée vers 22 bar.',
  },
  saturn: {
    dv: 19.6, landing: 'aerostat', landingLabel: 'Aérostat (pas de sol)', entryKmS: 0, entryTemp: '—',
    arrive: 'aerostat', arriveName: 'Aérostat Saturne (ballon H₂ + nacelle)',
    need: 'Pas de surface solide · −139 °C à 1 bar · H₂/He · vents ≈ 1 500 km/h',
    science: 'Nuages d’ammoniac, aucune croûte solide. Le ballon flotte au niveau de 1 bar ; la gravité (10,44 m/s²) est proche de celle de la Terre.',
  },
  uranus: {
    dv: 21.2, landing: 'aerostat', landingLabel: 'Aérostat (pas de sol)', entryKmS: 0, entryTemp: '—',
    arrive: 'aerostat', arriveName: 'Aérostat Uranus (ballon H₂/He + nacelle)',
    need: 'Pas de surface solide · −195 °C à 1 bar · H₂ 83 %, He 15 %, CH₄ 2 % · vents ≈ 900 km/h',
    science: 'Géante de glace inclinée à 97,8°. Le méthane donne la couleur bleu-vert ; pas de sol, seulement des océans supercritiques très profonds.',
  },
  neptune: {
    dv: 21.8, landing: 'aerostat', landingLabel: 'Aérostat (pas de sol)', entryKmS: 0, entryTemp: '—',
    arrive: 'aerostat', arriveName: 'Aérostat Neptune (ballon H₂/He + nacelle)',
    need: 'Pas de surface solide · −201 °C à 1 bar · vents jusqu’à 2 100 km/h',
    science: 'Les vents les plus rapides du système solaire. La station dérive à 1 bar, dans la brume de méthane.',
  },
  pluto: {
    dv: 22.0, landing: 'retro', landingLabel: 'Rétrofusée (atmosphère 1 Pa)', entryKmS: 0, entryTemp: '—',
    arrive: 'pluto', arriveName: 'Atterrisseur Pluton (RTG, patins)',
    need: '−229 °C · atmosphère d’azote à 1 Pa · glace d’azote',
    science: 'Atmosphère quasi nulle : atterrissage propulsif à ≈ 22 km/s. New Horizons est passé à 13,8 km/s sans s’arrêter.',
  },
};

/**
 * Vérifie une mission. Retourne le premier échec (ou ok:true).
 * stage : dv (en route) | entry (entrée atmosphérique) | landing (atterrissage) | suit (sortie).
 */
export function checkMission(rocketId, suitId, destId) {
  const r = ROCKETS[rocketId];
  const s = SUITS[suitId];
  const d = DEST[destId];
  const b = PLANET_DATA[destId];
  if (!r || !s || !d || !b) return { ok: false, stage: 'dv', reason: 'Choix de mission incomplet.' };

  if (r.dv < d.dv) {
    return {
      ok: false, stage: 'dv',
      reason: `Panne de carburant : le ${r.name} fournit ${r.dv.toFixed(1).replace('.', ',')} km/s, mais il faut ≈ ${d.dv.toFixed(1).replace('.', ',')} km/s pour atteindre ${b.travelName} et s’y poser. Le moteur s’éteint en route et le vaisseau dérive.`,
    };
  }
  if (!r.landings.includes(d.landing)) {
    return {
      ok: false, stage: 'landing',
      reason: `Atterrissage impossible : il faut « ${d.landingLabel} » sur ${b.name}. Le ${r.name} ne sait faire que : ${r.landingText}.`,
    };
  }
  if (d.landing === 'aero' && r.entryMax < d.entryKmS) {
    return {
      ok: false, stage: 'entry',
      reason: `Le bouclier thermique du ${r.name} est limité à ${r.entryMax.toFixed(1).replace('.', ',')} km/s. L’entrée dans l’atmosphère de ${b.name} se fait à ${d.entryKmS.toFixed(1).replace('.', ',')} km/s : le bouclier éclate et la capsule brûle (${d.entryTemp}).`,
    };
  }
  if (!s.bodies.includes(destId)) {
    const okSuits = SUIT_ORDER.filter((id) => SUITS[id].bodies.includes(destId)).map((id) => SUITS[id].name).join(', ');
    return {
      ok: false, stage: 'suit',
      reason: `Alerte combinaison : la ${s.name} est prévue pour ${s.temp}, ${s.pressure}. Sur ${b.name} : ${d.need}. Sortie annulée. Combinaison adaptée : ${okSuits}.`,
    };
  }
  return { ok: true };
}
