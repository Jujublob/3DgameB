import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { makeStars, sunSprite, planetTexture, gradientDome, glowTexture } from './space.js';

export const PAD_RADIUS = 10.4;
export const PAD_HEIGHT = 0.3;
export const MOUNT_TOP = PAD_HEIGHT + 0.8; // la fusée est posée ici

const smoothstep = THREE.MathUtils.smoothstep;

// ---------------------------------------------------------------- Reliefs

/** Terre : plaine autour du pas de tir, collines plus loin. */
export function earthHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  if (r < 56) return 0;
  const t = smoothstep(r, 56, 135);
  const h = (Math.sin(x * 0.05) * Math.cos(z * 0.045) + Math.sin(r * 0.07) * 0.55 + 1.4) * 12;
  return Math.max(0, h * t);
}

/** Cratères de la Lune : [x, z, rayon, profondeur]. */
export const MOON_CRATERS = [
  [-24, 12, 9, 3.4],
  [23, 17, 7, 2.4],
  [-14, -29, 11, 4.0],
  [27, -15, 6.5, 2.2],
  [9, 31, 5.5, 1.8],
  [-36, -8, 6, 2.0],
  [4, -44, 8, 2.6],
  [44, 12, 9, 3.0],
  [-42, 26, 8, 2.6],
];

/** Lune : régolithe doucement vallonné + cratères (cuvette et bourrelet). */
export function moonHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  let h = Math.sin(x * 0.04) * Math.cos(z * 0.05) * 2.0 + Math.sin(r * 0.06 + 1.3) * 1.4;
  for (const [cx, cz, rad, dep] of MOON_CRATERS) {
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
  const t = smoothstep(r, PAD_RADIUS, PAD_RADIUS + 9);
  return h * t;
}

/** Mars : plaine autour du pas de tir, dunes et collines au-delà. */
export function marsHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  if (r < 40) return 0;
  const t = smoothstep(r, 40, 130);
  const dune = Math.sin(x * 0.06 + Math.sin(z * 0.03) * 2) * Math.cos(z * 0.045) * 7;
  const hills = Math.sin(r * 0.05) * 6 + 10;
  const h = dune * 0.6 + hills;
  return Math.max(0, h * t);
}

// ---------------------------------------------------------------- Astres

/** Les trois mondes visitables. */
export const BODIES = {
  earth: {
    id: 'earth',
    name: 'Terre',
    travelName: 'la Terre',
    place: 'Pas de tir — Cap Canaveral',
    gravity: 9.81,
    jumpHeight: 1.35,
    terrain: earthHeight,
    cellName: "cellules d'énergie",
    smokeColor: 0xe2e6ee,
    sunColor: 0xfff1dc,
    sunIntensity: 3.4,
    hemiSky: 0xa8c8ff,
    hemiGround: 0x5a4a35,
    hemiIntensity: 0.75,
    exposure: 1.05,
  },
  moon: {
    id: 'moon',
    name: 'Lune',
    travelName: 'la Lune',
    place: 'Mer de la Tranquillité',
    gravity: 1.62,
    jumpHeight: 1.5,
    terrain: moonHeight,
    cellName: "cellules d'hélium-3",
    smokeColor: 0xb9b7b0,
    sunColor: 0xfff7ec,
    sunIntensity: 4.4,
    hemiSky: 0x7283a0,
    hemiGround: 0x42423e,
    hemiIntensity: 0.3,
    exposure: 1.0,
  },
  mars: {
    id: 'mars',
    name: 'Mars',
    travelName: 'Mars',
    place: 'Cratère Jezero',
    gravity: 3.72,
    jumpHeight: 1.4,
    terrain: marsHeight,
    cellName: "cellules d'énergie",
    smokeColor: 0xd08a5a,
    sunColor: 0xfff0dc,
    sunIntensity: 3.1,
    hemiSky: 0xd9a274,
    hemiGround: 0x6a3a22,
    hemiIntensity: 0.95,
    exposure: 1.0,
  },
};

const dir = (elevDeg, azDeg) =>
  new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevDeg), THREE.MathUtils.degToRad(azDeg));

function makeEnvMap(renderer, topHex, horizonHex, bottomHex, sunDir, sunHex) {
  const envScene = new THREE.Scene();
  const dome = gradientDome(50, topHex, horizonHex, bottomHex, 0.6);
  envScene.add(dome);
  const sunM = new THREE.Mesh(
    new THREE.SphereGeometry(4, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(sunHex).multiplyScalar(6), toneMapped: false, fog: false }),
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

function buildEarthSky(renderer, root) {
  const sky = new Sky();
  sky.scale.setScalar(450);
  const u = sky.material.uniforms;
  u.turbidity.value = 5.5;
  u.rayleigh.value = 1.4;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.82;
  const sunDir = dir(27, 135);
  u.sunPosition.value.copy(sunDir);
  root.add(sky);

  // carte d'environnement PBR calculée à partir du ciel seul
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

  return {
    envMap,
    sunDir,
    fog: new THREE.Fog(0xb9cfe3, 70, 360),
    background: null,
    update() {},
  };
}

function buildMoonSky(renderer, root) {
  const sunDir = dir(24, 140);

  // étoiles
  const stars = makeStars(3600, 900, 1.6);
  root.add(stars);

  // soleil dur, sans atmosphère
  const halo = sunSprite(520, 'rgba(255,255,255,0.5)', 'rgba(255,246,228,0.15)', 'rgba(255,240,214,0)');
  halo.position.copy(sunDir).multiplyScalar(870);
  root.add(halo);
  const sun = sunSprite(120, '#ffffff', 'rgba(255,251,240,0.9)', 'rgba(255,244,222,0)');
  sun.position.copy(sunDir).multiplyScalar(880);
  root.add(sun);

  // la Terre vue de la Lune
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(34, 48, 32),
    new THREE.MeshStandardMaterial({ map: planetTexture('earth'), roughness: 1, metalness: 0, color: 0x9a9a9a }),
  );
  earth.position.copy(dir(38, 305)).multiplyScalar(760);
  earth.rotation.z = 0.41;
  root.add(earth);
  const eHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture('rgba(160,205,255,0.55)', 'rgba(120,180,255,0.2)', 'rgba(90,150,255,0)'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    }),
  );
  eHalo.scale.setScalar(170);
  eHalo.position.copy(earth.position);
  root.add(eHalo);

  return {
    envMap: makeEnvMap(renderer, '#05070d', '#0c1220', '#030408', sunDir, '#ffffff'),
    sunDir,
    fog: null,
    background: new THREE.Color(0x000000),
    update(t) {
      earth.rotation.y = t * 0.02;
    },
  };
}

function buildMarsSky(renderer, root) {
  const sunDir = dir(30, 120);

  // dôme de ciel butterscotch poussiéreux
  const dome = gradientDome(800, '#8f4a2c', '#d9a274', '#7c4026', 0.55);
  root.add(dome);

  // soleil plus petit et pâle
  const halo = sunSprite(230, 'rgba(230,240,255,0.55)', 'rgba(200,220,255,0.16)', 'rgba(180,205,255,0)');
  halo.position.copy(sunDir).multiplyScalar(780);
  root.add(halo);
  const sun = sunSprite(64, '#f4f8ff', 'rgba(220,235,255,0.85)', 'rgba(200,222,255,0)');
  sun.position.copy(sunDir).multiplyScalar(790);
  root.add(sun);

  // Phobos et Deimos
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a8f86, roughness: 1, flatShading: true });
  const phobos = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1), rockMat);
  phobos.position.copy(dir(52, 30)).multiplyScalar(700);
  phobos.scale.set(1, 0.8, 0.9);
  root.add(phobos);
  const deimos = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), rockMat);
  deimos.position.copy(dir(20, 215)).multiplyScalar(720);
  root.add(deimos);

  // la Terre : une étoile bleutée brillante
  const earthStar = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture('rgba(230,240,255,1)', 'rgba(140,190,255,0.55)', 'rgba(90,140,255,0)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    }),
  );
  earthStar.scale.setScalar(34);
  earthStar.position.copy(dir(25, 250)).multiplyScalar(760);
  root.add(earthStar);

  return {
    envMap: makeEnvMap(renderer, '#8a4a2c', '#d9a172', '#7a3f26', sunDir, '#ffe2c4'),
    sunDir,
    fog: new THREE.Fog(0xd39a6a, 55, 320),
    background: new THREE.Color(0xd39a6a),
    update(t) {
      phobos.position.copy(dir(52 + Math.sin(t * 0.05) * 3, 30 + t * 0.6)).multiplyScalar(700);
      deimos.position.copy(dir(20 + Math.sin(t * 0.04) * 2, 215 - t * 0.35)).multiplyScalar(720);
      phobos.rotation.y = t * 0.05;
    },
  };
}

/** Construit le ciel, les astres et la carte d'environnement du corps céleste. */
export function buildSky(renderer, body, root) {
  if (body.id === 'moon') return buildMoonSky(renderer, root);
  if (body.id === 'mars') return buildMarsSky(renderer, root);
  return buildEarthSky(renderer, root);
}
