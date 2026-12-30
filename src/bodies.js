import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { makeStars, sunSprite, planetTexture, gradientDome, glowTexture, ringMesh } from './space.js';
import { PLANET_DATA } from './planets.js';
import { fbm2, ridged2, worley2 } from './noise.js';

export const PAD_RADIUS = 24; // grand pas de tir (1 unité = 1 m : Saturn V = 110 m)
export const PAD_HEIGHT = 0.3;
export const MOUNT_TOP = PAD_HEIGHT + 0.5; // le véhicule est posé ici
export const DECK_RADIUS = 17.6; // plateforme des stations aériennes (géantes)
export const CLOUD_Y = -7.5; // niveau de la mer de nuages sous les stations

// Trois pas de tir sur Terre : A (Saturn V), B (Starship), C (SLS + NERVA).
export const EARTH_PADS = [
  { id: 'saturn5', label: 'A', x: 0, z: 0 },
  { id: 'starship', label: 'B', x: 66, z: 0 },
  { id: 'ntr', label: 'C', x: -66, z: 0 },
];
export function padAt(id) {
  return EARTH_PADS.find((p) => p.id === id) || EARTH_PADS[0];
}

const smooth = THREE.MathUtils.smoothstep;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = THREE.MathUtils.lerp;

// ---------------------------------------------------------------- Reliefs

/** Cratères : [x, z, rayon, profondeur] → cuvette + bourrelet. */
function craterField(x, z, list) {
  let h = 0;
  for (let i = 0; i < list.length; i++) {
    const [cx, cz, rad, dep] = list[i];
    const dx = x - cx;
    const dz = z - cz;
    const d2 = dx * dx + dz * dz;
    const R = rad * 1.32;
    if (d2 < R * R) {
      const d = Math.sqrt(d2) / rad;
      if (d < 1) h -= dep * (1 - d * d);
      h += dep * 0.32 * Math.exp(-Math.pow((d - 1) / 0.13, 2));
    }
  }
  return h;
}

/** Dômes volcaniques plats (Vénus) : [x, z, rayon, hauteur]. */
function domeField(x, z, list) {
  let h = 0;
  for (let i = 0; i < list.length; i++) {
    const [cx, cz, rad, hh] = list[i];
    const d = Math.hypot(x - cx, z - cz);
    if (d < rad) h += hh * smooth(rad - d, 0, rad * 0.3);
  }
  return h;
}

/** Pics de glace (Pluton) : [x, z, rayon, hauteur]. */
function peakField(x, z, list) {
  let h = 0;
  for (let i = 0; i < list.length; i++) {
    const [cx, cz, rad, hh] = list[i];
    const d = Math.hypot(x - cx, z - cz);
    if (d < rad) h += hh * Math.pow(clamp01(1 - d / rad), 1.7);
  }
  return h;
}

/** Terre : prairies vallonnées, collines au loin, lac d'eau liquide, 3 pas de tir aplatis. */
export const LAKE = { x: -28, z: -42, r: 9.6, level: -0.65 };
export function earthHeight(x, z) {
  let dmin = Infinity;
  for (const p of EARTH_PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < dmin) dmin = d;
  }
  if (dmin < PAD_RADIUS) return PAD_HEIGHT;
  const r = Math.hypot(x, z);
  const n = fbm2(x * 0.03, z * 0.03, 5, 11);
  const hills = smooth(r, 46, 150) * (fbm2(x * 0.02 + 9, z * 0.02 - 3, 4, 12) * 26);
  // relief lointain : la planète continue à l'infini
  const far = smooth(r, 150, 420) * (fbm2(x * 0.006 + 3, z * 0.006 - 7, 4, 17) - 0.4) * 46;
  let h = (n - 0.42) * 6 + hills + far;
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < 13) h -= 3.6 * (1 - smooth(ld, 4.5, 12.5));
  return lerp(PAD_HEIGHT, h, smooth(dmin, PAD_RADIUS, PAD_RADIUS + 16));
}

/** Lune : régolithe vallonné + cratères (cuvette et bourrelet). */
export const MOON_CRATERS = [
  [-24, 12, 9, 3.4], [23, 17, 7, 2.4], [-14, -29, 11, 4.0], [27, -15, 6.5, 2.2],
  [9, 31, 5.5, 1.8], [-36, -8, 6, 2.0], [4, -44, 8, 2.6], [44, 12, 9, 3.0], [-42, 26, 8, 2.6],
];
export function moonHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  let h = (fbm2(x * 0.035, z * 0.035, 4, 13) - 0.5) * 4.0 + craterField(x, z, MOON_CRATERS);
  return h * smooth(r, PAD_RADIUS, PAD_RADIUS + 9);
}

/** Mercure : croûte très cratérisée, bassin Caloris, falaises (rides). */
const MERCURY_CRATERS = [
  [-22, 16, 9, 3.6], [24, 20, 7, 2.6], [-16, -28, 12, 4.6], [28, -14, 6, 2.2],
  [8, 34, 6, 2.0], [-38, -6, 7, 2.4], [2, -40, 7, 2.4], [40, 10, 8, 2.8], [-30, -30, 14, 5.2],
];
export function mercuryHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  let h = (fbm2(x * 0.035, z * 0.035, 5, 21) - 0.5) * 5.0;
  h += (ridged2(x * 0.03, z * 0.03, 3, 22) - 0.35) * 2.6;
  h += craterField(x, z, MERCURY_CRATERS);
  return h * smooth(r, PAD_RADIUS, PAD_RADIUS + 9);
}

/** Vénus : plaines volcaniques, basaltes, dômes plats. */
const VENUS_DOMES = [[-22, 14, 7, 2.2], [26, 10, 6, 1.9], [-18, -24, 8, 2.6], [20, -26, 5.5, 1.7], [38, 0, 6, 2.0]];
export function venusHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  let h = (fbm2(x * 0.04, z * 0.04, 5, 31) - 0.5) * 3.2;
  h += domeField(x, z, VENUS_DOMES);
  return h * smooth(r, PAD_RADIUS, PAD_RADIUS + 9);
}

/** Mars : dunes, cratères, canyon type Valles Marineris, volcan type Olympus Mons. */
const MARS_CRATERS = [[-20, 18, 6, 2.2], [26, 14, 8, 2.8], [-12, -26, 7, 2.4], [30, -20, 5, 1.8], [-36, -30, 6, 2.0], [6, 38, 5, 1.7]];
export function marsHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  let h = (fbm2(x * 0.05, z * 0.05, 4, 41) - 0.5) * 3.0;
  // dunes
  h += Math.sin(x * 0.18 + Math.sin(z * 0.05) * 2.2) * 0.45;
  h += craterField(x, z, MARS_CRATERS);
  // canyon : longue tranchée à z ≈ -40, de x = -74 à x = -20
  const canyonX = smooth(x, -76, -64) * (1 - smooth(x, -28, -16));
  const canyonZ = Math.exp(-Math.pow((z + 40) / 4.6, 2));
  h -= canyonX * canyonZ * 5.5;
  // volcan bouclier : cône large avec caldeira
  const vd = Math.hypot(x + 46, z - 44);
  if (vd < 28) {
    h += 9.5 * smooth(28 - vd, 0, 23);
    h -= 1.4 * Math.exp(-Math.pow(vd / 2.6, 2));
  }
  return h * smooth(r, PAD_RADIUS, PAD_RADIUS + 9);
}

/** Pluton : plaine d'azote gelé (cellules), montagnes de glace d'eau, plaines de tholins. */
const PLUTO_PEAKS = [[-34, 30, 6, 5.0], [36, -24, 7, 5.5], [-30, -36, 6, 4.5], [42, 26, 6, 5.0], [10, -44, 7, 5.2], [-44, 4, 6, 4.6]];
export function plutoHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  let h = (fbm2(x * 0.04, z * 0.04, 4, 51) - 0.5) * 2.4;
  const w = worley2(x * 0.11, z * 0.11, 52);
  h += (0.5 - w[0]) * 0.55 * smooth(r, 14, 22);
  h += smooth(r, 26, 58) * ridged2(x * 0.045, z * 0.045, 4, 53) * 6.5;
  h += peakField(x, z, PLUTO_PEAKS);
  return h * smooth(r, PAD_RADIUS, PAD_RADIUS + 9);
}

/** Station aérienne : plateforme au-dessus de la mer de nuages des géantes. */
function stationHeight(x, z) {
  return Math.hypot(x, z) <= DECK_RADIUS ? PAD_HEIGHT : CLOUD_Y;
}

// ---------------------------------------------------------------- Ciels et astres

const dir = (elevDeg, azDeg) =>
  new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevDeg), THREE.MathUtils.degToRad(azDeg));

function makeEnvMap(renderer, topHex, horizonHex, bottomHex, sunDir, sunHex, sunMul = 6) {
  const envScene = new THREE.Scene();
  const dome = gradientDome(50, topHex, horizonHex, bottomHex, 0.6);
  envScene.add(dome);
  const sunM = new THREE.Mesh(
    new THREE.SphereGeometry(4, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(sunHex).multiplyScalar(sunMul), toneMapped: false, fog: false }),
  );
  sunM.position.copy(sunDir).multiplyScalar(40);
  envScene.add(sunM);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  sunM.geometry.dispose();
  sunM.material.dispose();
  return tex;
}

function addSun(root, sunDir, coreSize, haloSize, coreColor, haloColor, haloOpacity = 0.5) {
  const halo = sunSprite(haloSize, `rgba(${haloColor},${haloOpacity})`, `rgba(${haloColor},${haloOpacity * 0.3})`, `rgba(${haloColor},0)`);
  halo.position.copy(sunDir).multiplyScalar(870);
  root.add(halo);
  const sun = sunSprite(coreSize, coreColor, 'rgba(255,250,238,0.9)', 'rgba(255,244,222,0)');
  sun.position.copy(sunDir).multiplyScalar(880);
  root.add(sun);
}

function buildEarthSky(renderer, body, root) {
  const sky = new Sky();
  sky.scale.setScalar(450);
  const u = sky.material.uniforms;
  u.turbidity.value = 5.5;
  u.rayleigh.value = 1.4;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.82;
  const sunDir = dir(body.sun.elev, body.sun.az);
  u.sunPosition.value.copy(sunDir);
  root.add(sky);

  // carte d'environnement PBR calculée à partir du ciel (HDRI procédural)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const skyEnv = new Sky();
  skyEnv.scale.setScalar(450);
  for (const key of Object.keys(u)) skyEnv.material.uniforms[key].value = u[key].value;
  envScene.add(skyEnv);
  const envMap = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  skyEnv.geometry.dispose();
  skyEnv.material.dispose();

  // la Lune dans le ciel
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9.5, 32, 20),
    new THREE.MeshStandardMaterial({ map: planetTexture('moon'), roughness: 1, metalness: 0, fog: false, color: 0x9a9a9a }),
  );
  moon.position.copy(dir(23, 308)).multiplyScalar(760);
  root.add(moon);

  return {
    envMap,
    sunDir,
    fog: new THREE.Fog(0xb9cfe3, 70, 390),
    background: null,
    update(t) { moon.rotation.y = t * 0.012; },
  };
}

function buildAirlessSky(renderer, body, root) {
  const sunDir = dir(body.sun.elev, body.sun.az);
  root.add(makeStars(3800, 900, 1.7));
  addSun(root, sunDir, body.sun.size, body.sun.haloSize, '#ffffff', '255,246,228', 0.5);

  let earth = null;
  let charon = null;
  if (body.id === 'moon') {
    // la Terre vue de la Lune
    earth = new THREE.Mesh(
      new THREE.SphereGeometry(34, 48, 32),
      new THREE.MeshStandardMaterial({ map: planetTexture('earth'), roughness: 1, metalness: 0, color: 0x9a9a9a, fog: false }),
    );
    earth.position.copy(dir(38, 305)).multiplyScalar(760);
    earth.rotation.z = 0.41;
    root.add(earth);
    const eHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(160,205,255,0.55)', 'rgba(120,180,255,0.2)', 'rgba(90,150,255,0)'),
      transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    }));
    eHalo.scale.setScalar(170);
    eHalo.position.copy(earth.position);
    root.add(eHalo);
  } else if (body.id === 'mercury') {
    // Vénus et la Terre : étoiles brillantes vues de Mercure
    const venus = sunSprite(30, 'rgba(240,246,255,0.95)', 'rgba(190,215,255,0.3)', 'rgba(150,190,255,0)');
    venus.position.copy(dir(19, 222)).multiplyScalar(760);
    root.add(venus);
    const earthS = sunSprite(17, 'rgba(170,210,255,1)', 'rgba(110,170,255,0.35)', 'rgba(80,140,255,0)');
    earthS.position.copy(dir(31, 96)).multiplyScalar(760);
    root.add(earthS);
  } else if (body.id === 'pluto') {
    // Charon : énorme dans le ciel de Pluton
    charon = new THREE.Mesh(
      new THREE.SphereGeometry(46, 48, 32),
      new THREE.MeshStandardMaterial({ map: planetTexture('charon'), roughness: 1, metalness: 0, fog: false, color: 0xbbbbbb, emissive: 0x1a1612, emissiveIntensity: 0.5 }),
    );
    charon.position.copy(dir(25, 302)).multiplyScalar(700);
    root.add(charon);
  }

  return {
    envMap: makeEnvMap(renderer, '#05070d', '#0c1220', '#030408', sunDir, '#dfe8ff', 5),
    sunDir,
    fog: null,
    background: new THREE.Color(0x000000),
    update(t) {
      if (earth) earth.rotation.y = t * 0.02;
      if (charon) charon.rotation.y = t * 0.018;
    },
  };
}

function buildVenusSky(renderer, body, root) {
  const sunDir = dir(body.sun.elev, body.sun.az);
  const dome = gradientDome(800, '#a8742c', '#e8b45a', '#7a4a1c', 0.55);
  root.add(dome);
  // soleil voilé par l'épaisse couche de nuages
  const halo = sunSprite(460, 'rgba(255,226,160,0.55)', 'rgba(250,200,120,0.22)', 'rgba(240,180,90,0)');
  halo.position.copy(sunDir).multiplyScalar(780);
  root.add(halo);
  const sun = sunSprite(150, '#fff3d0', 'rgba(255,228,170,0.85)', 'rgba(255,210,140,0)');
  sun.position.copy(sunDir).multiplyScalar(790);
  root.add(sun);
  return {
    envMap: makeEnvMap(renderer, '#a8742c', '#e8b45a', '#7a4a1c', sunDir, '#ffe2b0', 4),
    sunDir,
    fog: new THREE.Fog(0xd9a24e, 9, 150),
    background: new THREE.Color(0xd9a24e),
    update() {},
  };
}

function buildMarsSky(renderer, body, root) {
  const sunDir = dir(body.sun.elev, body.sun.az);
  const dome = gradientDome(800, '#8f4a2c', '#d9a274', '#7c4026', 0.55);
  root.add(dome);
  addSun(root, sunDir, body.sun.size, body.sun.haloSize, '#f4f8ff', '230,240,255', 0.5);

  // Phobos et Deimos
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a8f86, roughness: 1, flatShading: true, fog: false });
  const phobos = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1), rockMat);
  phobos.position.copy(dir(52, 30)).multiplyScalar(700);
  phobos.scale.set(1, 0.8, 0.9);
  root.add(phobos);
  const deimos = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), rockMat);
  deimos.position.copy(dir(20, 215)).multiplyScalar(720);
  root.add(deimos);

  // la Terre : une étoile bleutée brillante
  const earthStar = sunSprite(34, 'rgba(230,240,255,1)', 'rgba(140,190,255,0.55)', 'rgba(90,140,255,0)');
  earthStar.position.copy(dir(25, 250)).multiplyScalar(760);
  root.add(earthStar);

  return {
    envMap: makeEnvMap(renderer, '#8a4a2c', '#d9a172', '#7a3f26', sunDir, '#ffe2c4', 5),
    sunDir,
    fog: new THREE.Fog(0xd39a6a, 60, 380),
    background: new THREE.Color(0xd39a6a),
    update(t) {
      phobos.position.copy(dir(52 + Math.sin(t * 0.05) * 3, 30 + t * 1.6)).multiplyScalar(700);
      deimos.position.copy(dir(20 + Math.sin(t * 0.04) * 2, 215 - t * 0.6)).multiplyScalar(720);
      phobos.rotation.y = t * 0.05;
    },
  };
}

function buildGiantSky(renderer, body, root) {
  const sunDir = dir(body.sun.elev, body.sun.az);
  const dome = gradientDome(820, body.sky.top, body.sky.horizon, body.sky.bottom, 0.55);
  root.add(dome);
  addSun(root, sunDir, body.sun.size, body.sun.haloSize, '#fff6e6', '240,235,220', 0.35);

  const skyMoons = [];
  for (const m of body.skyMoons || []) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(m.size, 36, 24),
      new THREE.MeshStandardMaterial({
        map: planetTexture(m.tex || m.id), roughness: 1, metalness: 0, fog: false,
        color: m.tint || 0xbbbbbb, emissive: m.glow || 0x111111, emissiveIntensity: 0.6,
      }),
    );
    mesh.position.copy(dir(m.elev, m.az)).multiplyScalar(720);
    root.add(mesh);
    skyMoons.push({ ...m, mesh });
    if (m.halo) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(m.halo, 'rgba(200,200,200,0.25)', 'rgba(200,200,200,0)'),
        transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      }));
      halo.scale.setScalar(m.size * 4.2);
      halo.position.copy(mesh.position);
      root.add(halo);
      skyMoons[skyMoons.length - 1].halo = halo;
    }
  }

  // anneaux vus depuis le sommet des nuages (Saturne, Uranus)
  if (body.sky.rings) {
    const rg = body.sky.rings;
    const ring = ringMesh(rg.inner, rg.outer, rg.id, rg.opacity);
    ring.rotation.set(rg.rx, rg.ry, rg.rz);
    ring.position.y = rg.y || 0;
    root.add(ring);
  }

  return {
    envMap: makeEnvMap(renderer, body.sky.top, body.sky.horizon, body.sky.bottom, sunDir, '#fff2dc', 4),
    sunDir,
    fog: new THREE.Fog(body.sky.horizon, 110, 700),
    background: new THREE.Color(body.sky.horizon),
    update(t) {
      for (const m of skyMoons) {
        const az = m.az + Math.sin(t * (m.speed || 0.04)) * 14;
        const elev = m.elev + Math.sin(t * 0.05 + az) * 1.2;
        m.mesh.position.copy(dir(elev, az)).multiplyScalar(m.radius || 720);
        m.mesh.rotation.y = t * 0.03;
        if (m.halo) m.halo.position.copy(m.mesh.position);
      }
    },
  };
}

/** Construit le ciel, les astres et la carte d'environnement du corps céleste. */
export function buildSky(renderer, body, root) {
  if (body.skyKind === 'earth') return buildEarthSky(renderer, body, root);
  if (body.skyKind === 'venus') return buildVenusSky(renderer, body, root);
  if (body.skyKind === 'mars') return buildMarsSky(renderer, body, root);
  if (body.skyKind === 'giant') return buildGiantSky(renderer, body, root);
  return buildAirlessSky(renderer, body, root);
}

// ---------------------------------------------------------------- Les dix astres

// L'intensité suit la luminosité réelle, avec un plancher pour rester jouable aux confins du système.
function sunIntensity(irradiance) {
  return THREE.MathUtils.clamp(3.4 * Math.pow(irradiance / 1361, 0.5), 1.15, 4.6);
}

function makeBody(id, extra) {
  return { ...PLANET_DATA[id], id, ...extra };
}

const station = { station: true, terrain: stationHeight, playRadius: DECK_RADIUS - 1.2, deckRadius: DECK_RADIUS };

export const BODIES = {
  earth: makeBody('earth', {
    skyKind: 'earth',
    jumpHeight: 1.35, terrain: earthHeight, playRadius: 54,
    smokeColor: 0xe2e6ee, sunColor: 0xfff1dc, sunIntensity: sunIntensity(1361),
    hemiSky: 0xa8c8ff, hemiGround: 0x5a4a35, hemiIntensity: 0.72,
    exposure: 1.0, envIntensity: 0.65,
    sun: { elev: 27, az: 135, size: 120, haloSize: 520 },
    godRays: 0.62, godTint: [1.0, 0.92, 0.78],
    grade: { exposure: 1.0, contrast: 1.07, saturation: 1.1, temp: [1.03, 1.0, 0.97], lift: [0, 0.004, 0.012], vignette: 0.26 },
    water: { ...LAKE },
    particles: { count: 260, color: 0xfff2c8, size: 0.085, opacity: 0.55, box: [44, 14, 44], vel: [0.35, 0.02, 0.15], swirl: 0.4, additive: true },
    travelGlow: { color: 0x6fb0ff, opacity: 0.95, atmo: 0x6aa8ff, atmoStrength: 0.9 },
  }),
  moon: makeBody('moon', {
    skyKind: 'airless',
    jumpHeight: 1.5, terrain: moonHeight, playRadius: 54,
    smokeColor: 0xb9b7b0, sunColor: 0xfff7ec, sunIntensity: 4.3,
    hemiSky: 0x7283a0, hemiGround: 0x42423e, hemiIntensity: 0.34,
    exposure: 1.04, envIntensity: 0.35,
    sun: { elev: 24, az: 140, size: 120, haloSize: 520 },
    godRays: 0.1, godTint: [1.0, 0.96, 0.9],
    grade: { exposure: 1.0, contrast: 1.1, saturation: 0.9, temp: [0.99, 1.0, 1.03], lift: [0, 0, 0.006], vignette: 0.3 },
    particles: { count: 0 },
    travelGlow: { color: 0xbcbcbc, opacity: 0.2, atmo: 0x000000, atmoStrength: 0.0 },
  }),
  mercury: makeBody('mercury', {
    skyKind: 'airless',
    jumpHeight: 1.4, terrain: mercuryHeight, playRadius: 54,
    smokeColor: 0xa9a49c, sunColor: 0xfff3e0, sunIntensity: sunIntensity(9083),
    hemiSky: 0x8a8578, hemiGround: 0x3e3a34, hemiIntensity: 0.32,
    exposure: 1.05, envIntensity: 0.3,
    sun: { elev: 22, az: 148, size: 300, haloSize: 780 },
    godRays: 0.1, godTint: [1.0, 0.94, 0.86],
    grade: { exposure: 1.0, contrast: 1.12, saturation: 0.92, temp: [1.03, 1.0, 0.94], lift: [0.004, 0.002, 0], vignette: 0.3 },
    particles: { count: 0 },
    travelGlow: { color: 0xb8b0a4, opacity: 0.12, atmo: 0x000000, atmoStrength: 0.0 },
  }),
  venus: makeBody('venus', {
    skyKind: 'venus',
    jumpHeight: 1.4, terrain: venusHeight, playRadius: 54,
    smokeColor: 0xd9b070, sunColor: 0xffe0a8, sunIntensity: sunIntensity(2601),
    hemiSky: 0xf2c06a, hemiGround: 0x8a4e22, hemiIntensity: 0.95,
    exposure: 0.96, envIntensity: 0.5,
    sun: { elev: 58, az: 122, size: 150, haloSize: 460 },
    godRays: 0.32, godTint: [1.0, 0.8, 0.45],
    grade: { exposure: 1.0, contrast: 1.05, saturation: 1.04, temp: [1.08, 1.0, 0.86], lift: [0.022, 0.01, 0], vignette: 0.32 },
    particles: { count: 700, color: 0xf6d59a, size: 0.11, opacity: 0.42, box: [36, 14, 36], vel: [0.15, -0.35, 0.05], swirl: 0.3 },
    travelGlow: { color: 0xf0c070, opacity: 0.8, atmo: 0xf0c878, atmoStrength: 1.0 },
  }),
  mars: makeBody('mars', {
    skyKind: 'mars',
    jumpHeight: 1.4, terrain: marsHeight, playRadius: 56,
    smokeColor: 0xd08a5a, sunColor: 0xfff0dc, sunIntensity: sunIntensity(590),
    hemiSky: 0xd9a274, hemiGround: 0x6a3a22, hemiIntensity: 0.85,
    exposure: 1.0, envIntensity: 0.5,
    sun: { elev: 30, az: 120, size: 62, haloSize: 240 },
    godRays: 0.46, godTint: [1.0, 0.8, 0.6],
    grade: { exposure: 1.0, contrast: 1.08, saturation: 1.06, temp: [1.06, 0.99, 0.92], lift: [0.018, 0.008, 0], vignette: 0.28 },
    particles: { count: 500, color: 0xe0a878, size: 0.1, opacity: 0.5, box: [46, 14, 46], vel: [1.1, 0.0, 0.35], swirl: 0.6 },
    travelGlow: { color: 0xffa878, opacity: 0.5, atmo: 0xffb488, atmoStrength: 0.65 },
  }),
  jupiter: makeBody('jupiter', {
    ...station, skyKind: 'giant',
    jumpHeight: 1.4,
    smokeColor: 0xe6d2b4, sunColor: 0xfff2e0, sunIntensity: sunIntensity(50),
    hemiSky: 0xe6c8a2, hemiGround: 0x7a5a44, hemiIntensity: 0.95,
    exposure: 1.2, envIntensity: 0.55,
    sun: { elev: 33, az: 132, size: 28, haloSize: 96 },
    godRays: 0.3, godTint: [1.0, 0.86, 0.7],
    grade: { exposure: 1.0, contrast: 1.06, saturation: 1.07, temp: [1.05, 1.0, 0.95], lift: [0.012, 0.006, 0], vignette: 0.26 },
    sky: { top: '#6f523e', horizon: '#e6c8a2', bottom: '#a87c58' },
    skyMoons: [
      { id: 'io', tex: 'io', size: 9, elev: 21, az: 62, tint: 0xdddddd, speed: 0.06 },
      { id: 'europa', tex: 'europa', size: 7.5, elev: 14, az: 118, tint: 0xdddddd, speed: 0.045 },
      { id: 'ganymede', tex: 'ganymede', size: 13, elev: 34, az: 248, tint: 0xcccccc, speed: 0.03 },
      { id: 'callisto', tex: 'callisto', size: 11.5, elev: 25, az: 292, tint: 0xbbbbbb, speed: 0.022 },
    ],
    particles: { count: 320, color: 0xf2e2c8, size: 0.2, opacity: 0.32, box: [44, 16, 44], vel: [0.9, 0.05, 0.2], swirl: 0.5 },
    travelGlow: { color: 0xf0d0a8, opacity: 0.55, atmo: 0xf0d0a8, atmoStrength: 0.55 },
  }),
  saturn: makeBody('saturn', {
    ...station, skyKind: 'giant',
    jumpHeight: 1.4,
    smokeColor: 0xe9d6a8, sunColor: 0xfff4e0, sunIntensity: sunIntensity(15),
    hemiSky: 0xf0d9a8, hemiGround: 0x9a7a4a, hemiIntensity: 0.95,
    exposure: 1.2, envIntensity: 0.55,
    sun: { elev: 31, az: 126, size: 18, haloSize: 64 },
    godRays: 0.28, godTint: [1.0, 0.9, 0.72],
    grade: { exposure: 1.0, contrast: 1.06, saturation: 1.06, temp: [1.06, 1.0, 0.92], lift: [0.014, 0.008, 0], vignette: 0.26 },
    sky: {
      top: '#7a5f38', horizon: '#f0d9a8', bottom: '#b08a54',
      rings: { id: 'saturn', inner: 330, outer: 640, rx: 1.18, ry: 0.22, rz: 0.34, y: 26, opacity: 0.94 },
    },
    skyMoons: [
      { id: 'titan', tex: 'titan', size: 30, elev: 17, az: 238, tint: 0xcccccc, speed: 0.02, halo: 'rgba(240,180,90,0.5)', radius: 720 },
      { id: 'enceladus', tex: 'europa', size: 5, elev: 27, az: 68, tint: 0xffffff, speed: 0.05 },
    ],
    particles: { count: 300, color: 0xf2e2bc, size: 0.2, opacity: 0.28, box: [44, 16, 44], vel: [0.8, 0.02, 0.15], swirl: 0.4 },
    travelGlow: { color: 0xf2e0b0, opacity: 0.5, atmo: 0xf2e0b0, atmoStrength: 0.5 },
  }),
  uranus: makeBody('uranus', {
    ...station, skyKind: 'giant',
    jumpHeight: 1.4,
    smokeColor: 0xbfe6ea, sunColor: 0xeefaff, sunIntensity: sunIntensity(3.7),
    hemiSky: 0xc3eef0, hemiGround: 0x4a8a94, hemiIntensity: 0.95,
    exposure: 1.2, envIntensity: 0.55,
    sun: { elev: 36, az: 138, size: 12, haloSize: 42 },
    godRays: 0.26, godTint: [0.82, 0.96, 1.0],
    grade: { exposure: 1.0, contrast: 1.06, saturation: 1.05, temp: [0.95, 1.0, 1.05], lift: [0, 0.01, 0.014], vignette: 0.27 },
    sky: {
      top: '#357a86', horizon: '#c3eef0', bottom: '#7ab8c0',
      rings: { id: 'uranus', inner: 340, outer: 560, rx: 0.5, ry: 0.3, rz: 1.28, y: 20, opacity: 0.55 },
    },
    skyMoons: [
      { id: 'titania', tex: 'ganymede', size: 9, elev: 22, az: 110, tint: 0xcccccc, speed: 0.03 },
      { id: 'oberon', tex: 'callisto', size: 8, elev: 15, az: 268, tint: 0xbbbbbb, speed: 0.025 },
    ],
    particles: { count: 380, color: 0xe2fbff, size: 0.085, opacity: 0.55, box: [40, 16, 40], vel: [0.15, -0.45, 0.08], swirl: 0.2, additive: true },
    travelGlow: { color: 0x9fe6ec, opacity: 0.5, atmo: 0x9fe6ec, atmoStrength: 0.55 },
  }),
  neptune: makeBody('neptune', {
    ...station, skyKind: 'giant',
    jumpHeight: 1.4,
    smokeColor: 0xa8c0f2, sunColor: 0xe8f2ff, sunIntensity: sunIntensity(1.5),
    hemiSky: 0x6b93e8, hemiGround: 0x1c3688, hemiIntensity: 0.95,
    exposure: 1.2, envIntensity: 0.55,
    sun: { elev: 29, az: 130, size: 10, haloSize: 36 },
    godRays: 0.28, godTint: [0.72, 0.85, 1.0],
    grade: { exposure: 1.0, contrast: 1.07, saturation: 1.12, temp: [0.93, 1.0, 1.08], lift: [0, 0.008, 0.02], vignette: 0.28 },
    sky: { top: '#142868', horizon: '#6b93e8', bottom: '#2a48a8' },
    skyMoons: [
      { id: 'triton', tex: 'triton', size: 11, elev: 26, az: 74, tint: 0xdddddd, speed: 0.035 },
    ],
    particles: { count: 460, color: 0xd8e6ff, size: 0.1, opacity: 0.5, box: [40, 16, 40], vel: [1.2, -0.25, 0.3], swirl: 0.9 },
    travelGlow: { color: 0x5f8cff, opacity: 0.65, atmo: 0x5f8cff, atmoStrength: 0.75 },
  }),
  pluto: makeBody('pluto', {
    skyKind: 'airless',
    jumpHeight: 1.5, terrain: plutoHeight, playRadius: 52,
    smokeColor: 0xd9c8b4, sunColor: 0xf2f0ff, sunIntensity: sunIntensity(0.9),
    hemiSky: 0x9a90a8, hemiGround: 0x5a4a44, hemiIntensity: 0.42,
    exposure: 1.18, envIntensity: 0.35,
    sun: { elev: 26, az: 134, size: 22, haloSize: 120 },
    godRays: 0.12, godTint: [1.0, 0.94, 0.9],
    grade: { exposure: 1.0, contrast: 1.1, saturation: 0.96, temp: [1.0, 0.98, 0.96], lift: [0.006, 0.002, 0.004], vignette: 0.3 },
    particles: { count: 90, color: 0xf2e8dc, size: 0.055, opacity: 0.35, box: [36, 12, 36], vel: [0.1, -0.06, 0.05], swirl: 0.1, additive: true },
    travelGlow: { color: 0xd9bfa4, opacity: 0.15, atmo: 0x000000, atmoStrength: 0.02 },
  }),
};

export { lerp };
