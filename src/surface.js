import * as THREE from 'three';
import { pfbm, pworley, fbm2 } from './noise.js';

// Textures PBR procédurales par astre : couleur (albédo), carte de relief (normales),
// rugosité et occlusion ambiante. Tout est périodique : aucun raccord visible.

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth01 = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function craterField(u, v, period, seed) {
  const [f1] = pworley(u, v, period, seed);
  const rim = Math.exp(-Math.pow((f1 - 0.3) / 0.07, 2));
  const bowl = f1 < 0.28 ? (0.28 - f1) / 0.28 : 0;
  return rim * 0.35 - bowl * 0.55;
}

const DEFS = {
  earth: {
    height: (u, v) => 0.5 + (pfbm(u, v, 8, 5, 1101) - 0.5) * 0.9 + (pfbm(u, v, 32, 3, 1102) - 0.5) * 0.55,
    color: (u, v, h) => {
      const n = pfbm(u, v, 6, 4, 1103);
      const patch = pfbm(u, v, 3, 3, 1104);
      let c = mix3(hex(0x43602c), hex(0x76844a), clamp01(n * 0.65 + h * 0.45));
      c = mix3(c, hex(0x35511f), clamp01((0.42 - h) * 2.2) * 0.6);
      c = mix3(c, hex(0x8c8258), clamp01((patch - 0.58) * 3.5) * 0.6);
      // brins d'herbe plus clairs
      const blade = clamp01((pfbm(u, v, 48, 2, 1106) - 0.62) * 5);
      return mix3(c, hex(0x9aa866), blade * 0.4);
    },
    rough: (u, v) => 0.82 + 0.14 * pfbm(u, v, 14, 3, 1105),
    normalStrength: 2.0,
    aoStrength: 1.0,
  },
  moon: {
    height: (u, v) => 0.5 + (pfbm(u, v, 7, 5, 1201) - 0.5) * 0.85 + craterField(u, v, 4, 1202) * 0.7 + craterField(u, v, 11, 1203) * 0.3,
    color: (u, v, h) => {
      const n = pfbm(u, v, 9, 4, 1204);
      let c = mix3(hex(0x807d77), hex(0xa8a49c), clamp01(h * 0.8 + n * 0.4 - 0.05));
      const dust = clamp01((pfbm(u, v, 4, 3, 1205) - 0.55) * 3);
      c = mix3(c, hex(0x8f8c86), dust * 0.45);
      return c;
    },
    rough: (u, v) => 0.88 + 0.12 * pfbm(u, v, 14, 3, 1206),
    normalStrength: 1.5,
    aoStrength: 0.8,
  },
  mercury: {
    height: (u, v) => 0.5 + (pfbm(u, v, 7, 5, 1301) - 0.5) * 0.85 + craterField(u, v, 4, 1302) * 0.7 + craterField(u, v, 10, 1303) * 0.32,
    color: (u, v, h) => {
      const n = pfbm(u, v, 8, 4, 1304);
      let c = mix3(hex(0x71685d), hex(0x9f9483), clamp01(h * 0.85 + n * 0.35 - 0.08));
      const dark = clamp01((pfbm(u, v, 3, 3, 1305) - 0.5) * 2.5);
      return mix3(c, hex(0x7a6d5e), dark * 0.5);
    },
    rough: (u, v) => 0.84 + 0.16 * pfbm(u, v, 14, 3, 1306),
    normalStrength: 1.5,
    aoStrength: 0.8,
  },
  venus: {
    height: (u, v) => {
      const [f1, f2] = pworley(u, v, 6, 1401);
      const crack = Math.exp(-Math.pow((f2 - f1) / 0.035, 2));
      return 0.52 + (pfbm(u, v, 10, 5, 1402) - 0.5) * 0.5 - crack * 0.55 + (pfbm(u, v, 3, 3, 1403) - 0.5) * 0.3;
    },
    color: (u, v, h) => {
      const [f1, f2] = pworley(u, v, 6, 1401);
      const crack = clamp01(1 - (f2 - f1) / 0.07);
      const n = pfbm(u, v, 9, 4, 1404);
      let c = mix3(hex(0x8a4e22), hex(0xcf9048), clamp01(n * 0.7 + h * 0.4));
      c = mix3(c, hex(0xe3b268), clamp01((pfbm(u, v, 3, 3, 1405) - 0.5) * 2.2) * 0.5);
      return mix3(c, hex(0x3a1e0c), crack * 0.75);
    },
    rough: (u, v) => 0.55 + 0.33 * pfbm(u, v, 12, 3, 1406),
    normalStrength: 2.0,
    aoStrength: 1.4,
  },
  mars: {
    height: (u, v) => {
      const [f1] = pworley(u, v, 22, 1501);
      const pebble = clamp01(1 - f1 / 0.5) * 0.35;
      return 0.46 + (pfbm(u, v, 10, 5, 1502) - 0.5) * 0.7 + pebble + craterField(u, v, 9, 1503) * 0.4;
    },
    color: (u, v, h) => {
      const n = pfbm(u, v, 8, 4, 1504);
      const dark = clamp01((pfbm(u, v, 4, 4, 1505) - 0.5) * 2.4);
      let c = mix3(hex(0x8f4223), hex(0xd07a46), clamp01(n * 0.6 + h * 0.5));
      c = mix3(c, hex(0x6a341e), dark * 0.6);
      const dust = clamp01((pfbm(u, v, 22, 3, 1506) - 0.6) * 4);
      return mix3(c, hex(0xe0a06a), dust * 0.45);
    },
    rough: (u, v) => 0.84 + 0.14 * pfbm(u, v, 14, 3, 1507),
    normalStrength: 1.8,
    aoStrength: 1.0,
  },
  pluto: {
    height: (u, v) => {
      const [f1] = pworley(u, v, 6, 1601);
      const cell = Math.pow(clamp01(1 - f1 / 0.66), 0.6);
      return 0.42 + (pfbm(u, v, 6, 4, 1602) - 0.5) * 0.35 + cell * 0.35;
    },
    color: (u, v, h) => {
      const [f1] = pworley(u, v, 6, 1601);
      const cell = Math.pow(clamp01(1 - f1 / 0.66), 0.6);
      const tholin = clamp01((pfbm(u, v, 4, 4, 1603) - 0.52) * 2.0);
      let c = mix3(hex(0xb08a70), hex(0xeadfce), clamp01(cell * 0.7 + h * 0.35));
      c = mix3(c, hex(0x9a6a52), tholin * 0.5);
      return c;
    },
    rough: (u, v) => 0.42 + 0.38 * pfbm(u, v, 12, 3, 1604),
    normalStrength: 1.0,
    aoStrength: 0.6,
  },
};

function dataTex(data, size, srgb) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Jeu de textures procédurales (albédo, normales, rugosité, occlusion ambiante). */
export function makeSurfaceTextures(id) {
  const def = DEFS[id] || DEFS.earth;
  const N = 256;
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      H[y * N + x] = def.height((x + 0.5) / N, v);
    }
  }
  const alb = new Uint8Array(N * N * 4);
  const nor = new Uint8Array(N * N * 4);
  const rgh = new Uint8Array(N * N * 4);
  const occ = new Uint8Array(N * N * 4);
  const k = def.normalStrength * 6.0;
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    const ym = (y - 1 + N) % N;
    const yp = (y + 1) % N;
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / N;
      const idx = y * N + x;
      const i4 = idx * 4;
      const h = H[idx];
      const col = def.color(u, v, h);
      alb[i4] = clamp01(col[0]) * 255;
      alb[i4 + 1] = clamp01(col[1]) * 255;
      alb[i4 + 2] = clamp01(col[2]) * 255;
      alb[i4 + 3] = 255;

      const xm = (x - 1 + N) % N;
      const xp = (x + 1) % N;
      const hl = H[y * N + xm];
      const hr = H[y * N + xp];
      const hu = H[ym * N + x];
      const hd = H[yp * N + x];
      // normales (Tangente = +u, Bitangente = +v)
      let nx = (hl - hr) * k;
      let ny = (hu - hd) * k;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      nor[i4] = (nx * 0.5 + 0.5) * 255;
      nor[i4 + 1] = (ny * 0.5 + 0.5) * 255;
      nor[i4 + 2] = (nz * 0.5 + 0.5) * 255;
      nor[i4 + 3] = 255;

      // occlusion ambiante : les creux (voisins plus hauts) sont assombris
      const avg = (hl + hr + hu + hd) / 4;
      const cavity = Math.max(0, avg - h) * def.aoStrength * 4.5;
      const oc = clamp01(1 - cavity);
      occ[i4] = occ[i4 + 1] = occ[i4 + 2] = oc * 255;
      occ[i4 + 3] = 255;

      const r = clamp01(def.rough(u, v, h)) * 255;
      rgh[i4] = rgh[i4 + 1] = rgh[i4 + 2] = r;
      rgh[i4 + 3] = 255;
    }
  }
  return {
    map: dataTex(alb, N, true),
    normalMap: dataTex(nor, N, false),
    roughnessMap: dataTex(rgh, N, false),
    aoMap: dataTex(occ, N, false),
  };
}

/** Teinte de biome par sommet (grandes variations à l'échelle du terrain). */
export function biomeTint(id, x, z, out) {
  const seed = { earth: 2101, moon: 2201, mercury: 2301, venus: 2401, mars: 2501, pluto: 2601 }[id] || 2101;
  const n = fbm2(x * 0.028, z * 0.028, 4, seed);
  const n2 = fbm2(x * 0.012 + 40, z * 0.012 - 17, 3, seed + 5);
  let r = 0.86 + n * 0.3;
  let g = 0.86 + n * 0.3;
  let b = 0.86 + n * 0.3;
  if (id === 'earth') {
    // prairies plus vertes / plus jaunes, sol plus brun
    const dry = smooth01((n2 - 0.5) * 3);
    r += dry * 0.12;
    g -= dry * 0.04;
    b -= dry * 0.1;
    const lush = smooth01((0.5 - n2) * 3);
    g += lush * 0.08;
    r -= lush * 0.06;
  } else if (id === 'mars') {
    const dust = smooth01((n2 - 0.45) * 2.4);
    r = 0.82 + n * 0.26 + dust * 0.1;
    g = 0.8 + n * 0.24 + dust * 0.05;
    b = 0.8 + n * 0.22;
  } else if (id === 'venus') {
    r = 0.84 + n * 0.26;
    g = 0.82 + n * 0.26;
    b = 0.8 + n * 0.2;
  } else if (id === 'pluto') {
    const red = smooth01((n2 - 0.52) * 3.5);
    r = 0.85 + n * 0.24;
    g = 0.83 - red * 0.08 + n * 0.2;
    b = 0.82 - red * 0.16 + n * 0.18;
  }
  out[0] = r; out[1] = g; out[2] = b;
}
