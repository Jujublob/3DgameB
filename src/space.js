import * as THREE from 'three';
import { pfbm, pworley } from './noise.js';

/** Petit utilitaire : texture dessinée sur un canvas. */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------- bruit anisotrope périodique
const hash = (ix, iy, seed) => {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
};
const wrapI = (a, n) => ((a % n) + n) % n;
const fade = (t) => t * t * (3 - 2 * t);

/** Bruit périodique avec périodes séparées en u et en v (pour étirer les bandes). */
function anoise(u, v, px, py, seed) {
  const x = u * px;
  const y = v * py;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fu = fade(x - ix);
  const fv = fade(y - iy);
  const x0 = wrapI(ix, px);
  const x1 = wrapI(ix + 1, px);
  const y0 = wrapI(iy, py);
  const y1 = wrapI(iy + 1, py);
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
}

function afbm(u, v, px, py, oct = 4, seed = 1, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += anoise(u, v, px << i, py << i, seed + i * 17) * amp;
    norm += amp;
    amp *= gain;
  }
  return sum / norm;
}

// ---------------------------------------------------------------- textures de planètes (équirectangulaires)
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

function pixelTex(w, h, fn) {
  const data = new Uint8Array(w * h * 4);
  const out = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      fn(u, v, out);
      const i = (y * w + x) * 4;
      data[i] = clamp01(out[0]) * 255;
      data[i + 1] = clamp01(out[1]) * 255;
      data[i + 2] = clamp01(out[2]) * 255;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Cratères peints : renvoie [assombrit, éclaircit] à partir de deux cellules de Worley. */
function craterShade(u, v, period, seed) {
  const [f1, f2] = pworley(u, v, period, seed);
  const rim = Math.exp(-Math.pow((f1 - 0.28) / 0.045, 2));
  const bowl = f1 < 0.26 ? 1 : 0;
  const speck = f2 - f1 < 0.04 ? 0.4 : 0;
  return [bowl * 0.5 + speck * 0.2, rim * 0.55];
}

function rockyTexture(id) {
  const W = 1024;
  const H = 512;
  return pixelTex(W, H, (u, v, out) => {
    if (id === 'moon') {
      const maria = pfbm(u, v, 2, 4, 5) + (afbm(u, v, 2, 2, 3, 11) - 0.5) * 0.5;
      const base = maria > 0.56 ? [0.30, 0.30, 0.31] : [0.58, 0.57, 0.54];
      const n = (pfbm(u, v, 16, 4, 3) - 0.5) * 0.16;
      const [dark, light] = craterShade(u, v, 26, 7);
      const [dark2, light2] = craterShade(u, v, 70, 9);
      const k = 1 + n - dark * 0.35 - dark2 * 0.22 + light * 0.2 + light2 * 0.1;
      out[0] = base[0] * k; out[1] = base[1] * k; out[2] = base[2] * k * 0.98;
    } else if (id === 'mercury') {
      const plains = pfbm(u, v, 3, 4, 21);
      const base = mix3([0.36, 0.33, 0.30], [0.55, 0.50, 0.44], plains);
      const n = (pfbm(u, v, 18, 4, 23) - 0.5) * 0.16;
      const [dark, light] = craterShade(u, v, 22, 27);
      const [dark2, light2] = craterShade(u, v, 60, 29);
      const k = 1 + n - dark * 0.3 - dark2 * 0.2 + light * 0.22 + light2 * 0.12;
      out[0] = base[0] * k; out[1] = base[1] * k; out[2] = base[2] * k;
    } else if (id === 'venus') {
      // tourbillons de nuages d'acide sulfurique
      const w1 = afbm(u, v, 2, 6, 4, 31) - 0.5;
      const vv = v + w1 * 0.16;
      const bands = 0.5 + 0.5 * Math.sin(vv * Math.PI * 7 + afbm(u, v, 3, 5, 3, 33) * 4);
      const fine = afbm(u, v, 6, 14, 3, 35);
      const c = mix3(hex(0xb47a34), hex(0xf2d9a0), clamp01(bands * 0.7 + fine * 0.5));
      const dark = Math.exp(-Math.pow((v - 0.5) / 0.22, 2)) * 0.12;
      out[0] = c[0] - dark * 0.4; out[1] = c[1] - dark * 0.6; out[2] = c[2] - dark;
    } else if (id === 'mars') {
      const low = pfbm(u, v, 3, 5, 41) + (afbm(u, v, 2, 3, 3, 43) - 0.5) * 0.45;
      const base = low > 0.57 ? mix3(hex(0x7a3a22), hex(0x9a4a28), pfbm(u, v, 8, 4, 45)) : mix3(hex(0xb0562c), hex(0xd48a52), pfbm(u, v, 10, 4, 47));
      const n = (pfbm(u, v, 22, 4, 49) - 0.5) * 0.2;
      const [dark, light] = craterShade(u, v, 24, 51);
      const k = 1 + n - dark * 0.25 + light * 0.16;
      let r = base[0] * k, g = base[1] * k, b = base[2] * k;
      // Valles Marineris : longue balafre sombre à l'équateur
      const dv = Math.abs(v - 0.56 + Math.sin(u * 12.0) * 0.012);
      const du = Math.abs(u - 0.52);
      const canyon = Math.exp(-Math.pow(dv / 0.012, 2)) * Math.exp(-Math.pow(du / 0.14, 2));
      r *= 1 - canyon * 0.55; g *= 1 - canyon * 0.6; b *= 1 - canyon * 0.55;
      // calotte polaire nord
      const cap = clamp01((Math.abs(v - 0.5) - 0.455 - (pfbm(u, v, 10, 3, 53) - 0.5) * 0.04) / 0.02);
      out[0] = mix(r, 0.93, cap); out[1] = mix(g, 0.92, cap); out[2] = mix(b, 0.9, cap);
    } else if (id === 'pluto') {
      const tholin = pfbm(u, v, 3, 5, 61) + (afbm(u, v, 2, 2, 3, 63) - 0.5) * 0.4;
      const base = mix3(hex(0x7a4a38), hex(0xd9bfa4), clamp01((tholin - 0.35) * 2));
      const n = (pfbm(u, v, 18, 4, 65) - 0.5) * 0.16;
      // Sputnik Planitia : grande plaine claire en forme de lobe
      const dx = (u - 0.52) * 2.2;
      const dy = (v - 0.55) * 1.9;
      const lobe = clamp01(1 - Math.sqrt(dx * dx + dy * dy) * 1.25 - (pfbm(u, v, 6, 3, 67) - 0.5) * 0.35);
      const k = 1 + n;
      out[0] = mix(base[0] * k, 0.9, lobe * 0.85);
      out[1] = mix(base[1] * k, 0.86, lobe * 0.85);
      out[2] = mix(base[2] * k, 0.8, lobe * 0.85);
    } else if (id === 'charon') {
      const n = pfbm(u, v, 6, 4, 71);
      const cap = clamp01((0.28 - v + Math.sin(u * 6) * 0.02) / 0.05);
      const base = mix3(hex(0x6a6662), hex(0x9a948c), n);
      out[0] = mix(base[0], 0.45, cap); out[1] = mix(base[1], 0.43, cap); out[2] = mix(base[2], 0.42, cap);
    } else if (id === 'io') {
      const n = pfbm(u, v, 8, 4, 81);
      const c = mix3(hex(0xc9a83a), hex(0xf2e06a), n);
      const dark = clamp01((pfbm(u, v, 12, 3, 83) - 0.58) * 6);
      out[0] = mix(c[0], 0.45, dark * 0.7); out[1] = mix(c[1], 0.25, dark * 0.7); out[2] = mix(c[2], 0.12, dark * 0.7);
    } else if (id === 'europa') {
      const n = pfbm(u, v, 8, 4, 85);
      const [f1, f2] = pworley(u, v, 10, 87);
      const line = Math.exp(-Math.pow((f2 - f1) / 0.03, 2));
      const c = mix3(hex(0xd9d2c4), hex(0xf2eee6), n);
      out[0] = mix(c[0], 0.55, line * 0.6); out[1] = mix(c[1], 0.38, line * 0.6); out[2] = mix(c[2], 0.26, line * 0.6);
    } else if (id === 'ganymede') {
      const low = pfbm(u, v, 3, 4, 89);
      const base = low > 0.52 ? hex(0x6d655c) : hex(0xa59c8e);
      const n = (pfbm(u, v, 20, 4, 91) - 0.5) * 0.2;
      const [dark, light] = craterShade(u, v, 36, 93);
      const k = 1 + n - dark * 0.2 + light * 0.2;
      out[0] = base[0] * k; out[1] = base[1] * k; out[2] = base[2] * k;
    } else if (id === 'callisto') {
      const base = mix3(hex(0x3f3832), hex(0x6a6058), pfbm(u, v, 8, 4, 95));
      const [dark, light] = craterShade(u, v, 30, 97);
      const k = 1 - dark * 0.15 + light * 0.45;
      out[0] = base[0] * k; out[1] = base[1] * k; out[2] = base[2] * k;
    } else if (id === 'titan') {
      const n = afbm(u, v, 3, 6, 4, 101);
      const c = mix3(hex(0xb8742c), hex(0xe9b45e), n);
      out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
    } else if (id === 'triton') {
      const n = pfbm(u, v, 6, 4, 105);
      const cap = clamp01((v - 0.32) / 0.1);
      const c = mix3(hex(0xb59a94), hex(0xe8dcd6), n);
      out[0] = mix(c[0], 0.92, cap * 0.5); out[1] = mix(c[1], 0.88, cap * 0.5); out[2] = mix(c[2], 0.84, cap * 0.5);
    } else {
      // defaut : gris lunaire
      const k = 0.6 + (pfbm(u, v, 10, 4, 1) - 0.5) * 0.2;
      out[0] = k; out[1] = k; out[2] = k;
    }
  });
}

function earthTexture() {
  const W = 1024;
  const H = 512;
  return pixelTex(W, H, (u, v, out) => {
    const warpU = (afbm(u, v, 3, 4, 3, 201) - 0.5) * 0.16;
    const warpV = (afbm(u, v, 3, 4, 3, 203) - 0.5) * 0.1;
    const uu = u + warpU;
    const vv = v + warpV;
    const cont = pfbm(uu, vv, 3, 5, 205);
    const lat = Math.abs(v - 0.5) * 2;
    const land = cont > 0.545 - lat * 0.03;
    let r, g, b;
    if (land) {
      const elev = clamp01((cont - 0.545) * 6);
      const dry = clamp01((pfbm(uu, vv, 5, 4, 207) - 0.42) * 3.2) * (1 - clamp01((lat - 0.3) * 2));
      let c = mix3(hex(0x2f5c2a), hex(0x7d8a4a), dry);
      c = mix3(c, hex(0x8a7a5c), clamp01(elev * 1.4));
      if (lat > 0.72) c = mix3(c, [0.72, 0.68, 0.6], clamp01((lat - 0.72) * 4));
      r = c[0]; g = c[1]; b = c[2];
    } else {
      const depth = clamp01((0.545 - cont) * 5);
      const c = mix3(hex(0x2f6fa8), hex(0x0c2a5e), depth);
      r = c[0]; g = c[1]; b = c[2];
    }
    // calottes polaires
    const iceEdge = 0.445 + (pfbm(u, v, 8, 3, 209) - 0.5) * 0.05;
    const ice = clamp01((lat - iceEdge * 2 + 0.5) * 14);
    r = mix(r, 0.94, ice); g = mix(g, 0.96, ice); b = mix(b, 0.98, ice);
    // nuages
    const cl = pfbm(u + 0.01, v, 5, 5, 211) + (afbm(u, v, 4, 2, 3, 213) - 0.5) * 0.35;
    const cloud = clamp01((cl - 0.55) * 4.5);
    out[0] = mix(r, 0.96, cloud * 0.85);
    out[1] = mix(g, 0.97, cloud * 0.85);
    out[2] = mix(b, 0.99, cloud * 0.85);
  });
}

function gasTexture(id) {
  const cfg = {
    jupiter: { bands: 9, seed: 301, warp: 0.055, cols: [0x7a5236, 0xd9b78e, 0xf0dcc0, 0xa8683c, 0xe8c8a0], spot: true },
    saturn: { bands: 7, seed: 401, warp: 0.04, cols: [0xb08a52, 0xe6cfa0, 0xf2e2bc, 0xc9a36a, 0xe9d4a8], spot: false },
    uranus: { bands: 4, seed: 501, warp: 0.025, cols: [0x7ec4cc, 0xa8e0e4, 0x8fd4da, 0xb6e8ea, 0x9ad8dc], spot: false },
    neptune: { bands: 6, seed: 601, warp: 0.05, cols: [0x1e3a9a, 0x3a62c8, 0x6e94e8, 0x2a4ab0, 0x8fb0f2], spot: true },
  }[id];
  const cols = cfg.cols.map(hex);
  return pixelTex(1024, 512, (u, v, out) => {
    const turb = afbm(u, v, 3, 9, 4, cfg.seed) - 0.5;
    const vv = v + turb * cfg.warp;
    const band = 0.5 + 0.5 * Math.sin(vv * Math.PI * 2 * cfg.bands + turb * 5.0);
    const fine = afbm(u, vv, 4, 26, 3, cfg.seed + 7);
    let k = clamp01(band * 0.62 + fine * 0.5);
    // variation de palette par latitude
    const lat = Math.abs(v - 0.5) * 2;
    k = clamp01(k * (1 - lat * 0.28));
    let i = Math.min(cols.length - 2, Math.floor(k * (cols.length - 1)));
    const f = k * (cols.length - 1) - i;
    let c = mix3(cols[i], cols[i + 1], f);
    if (cfg.spot) {
      // Grande Tache Rouge (Jupiter) ou Grande Tache Sombre (Neptune)
      const su = id === 'jupiter' ? 0.64 : 0.36;
      const sv = id === 'jupiter' ? 0.635 : 0.6;
      const dx = (u - su) / (id === 'jupiter' ? 0.075 : 0.05);
      const dy = (v - sv) / (id === 'jupiter' ? 0.042 : 0.03);
      const d = Math.sqrt(dx * dx + dy * dy);
      const spot = clamp01(1.15 - d * 1.05);
      const swirl = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 3 + d * 14);
      if (id === 'jupiter') {
        const sc = mix3(hex(0x9a3a1e), hex(0xe0703c), swirl);
        c = mix3(c, sc, spot * 0.92);
      } else {
        const sc = mix3(hex(0x0e1d55), hex(0x1b2f7a), swirl);
        c = mix3(c, sc, spot * 0.9);
      }
      // ovales blancs
      const ox = (u - 0.3) / 0.035;
      const oy = (v - 0.58) / 0.018;
      const oval = clamp01(1 - Math.sqrt(ox * ox + oy * oy));
      c = mix3(c, hex(0xf6f1e8), oval * 0.6);
    }
    // éclairage polaire doux
    const pol = 0.82 + 0.18 * (1 - lat);
    out[0] = c[0] * pol; out[1] = c[1] * pol; out[2] = c[2] * pol;
  });
}

const planetCache = new Map();

/** Planète : texture équirectangulaire (toutes les planètes, la Lune et les lunes). */
export function planetTexture(id) {
  if (planetCache.has(id)) return planetCache.get(id);
  let tex;
  if (id === 'earth') tex = earthTexture();
  else {
    const gas = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(id);
    const small = ['charon', 'io', 'europa', 'ganymede', 'callisto', 'titan', 'triton', 'moon'].includes(id);
    if (gas) tex = gasTexture(id);
    else if (small) {
      // petite résolution pour les lunes (plus rapides à dessiner)
      tex = rockyTexture(id);
    } else tex = rockyTexture(id);
  }
  tex.userData = { shared: true };
  planetCache.set(id, tex);
  return tex;
}

// ---------------------------------------------------------------- texture d'anneaux (profil radial dans un canvas)
const ringCache = new Map();
export function ringTexture(id = 'saturn') {
  if (ringCache.has(id)) return ringCache.get(id);
  const tex = canvasTex(1024, 8, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const stops = id === 'saturn'
      ? [
        [0.0, 0.0], [0.06, 0.1], [0.16, 0.28], [0.24, 0.62], [0.42, 0.9], [0.58, 0.95],
        [0.615, 0.08], [0.645, 0.7], [0.78, 0.82], [0.86, 0.5], [0.9, 0.12], [0.94, 0.28], [0.97, 0.06], [1.0, 0.0],
      ]
      : [
        [0.0, 0.0], [0.2, 0.05], [0.35, 0.3], [0.38, 0.05], [0.55, 0.42], [0.58, 0.08],
        [0.72, 0.3], [0.75, 0.04], [0.9, 0.35], [0.93, 0.05], [1.0, 0.0],
      ];
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    for (const [p, a] of stops) {
      const tone = id === 'saturn' ? 232 - p * 36 : 190;
      grad.addColorStop(p, `rgba(${tone | 0},${(tone * 0.92) | 0},${(tone * 0.78) | 0},${a})`);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // fines stries
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * W;
      const w = 1 + Math.random() * 3;
      ctx.fillStyle = `rgba(255,245,225,${0.03 + Math.random() * 0.08})`;
      ctx.fillRect(x, 0, w, H);
    }
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.userData = { shared: true };
  ringCache.set(id, tex);
  return tex;
}

/** Anneau plan (Saturne, Uranus, Neptune) : UV radiale pour plaquer le profil d'anneaux. */
export function ringMesh(inner, outer, id = 'saturn', opacity = 0.95) {
  const geo = new THREE.RingGeometry(inner, outer, 160, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: ringTexture(id),
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------- mer de nuages des géantes
const cloudCache = new Map();
export function cloudTexture(id) {
  if (cloudCache.has(id)) return cloudCache.get(id);
  const cfg = {
    jupiter: { cols: [0x8a5a3a, 0xd9b488, 0xf2e2c8, 0xb5825a], seed: 701, bands: 6 },
    saturn: { cols: [0xa88450, 0xe2cca0, 0xf4e6c4, 0xc9a874], seed: 711, bands: 5 },
    uranus: { cols: [0x6ab6c0, 0xa8dfe4, 0xc6eef0, 0x8ccdd4], seed: 721, bands: 3 },
    neptune: { cols: [0x1c3688, 0x3e68cc, 0x7fa2ee, 0x2a4cae], seed: 731, bands: 4 },
  }[id] || { cols: [0x888888, 0xbbbbbb, 0xdddddd], seed: 741, bands: 4 };
  const cols = cfg.cols.map(hex);
  const tex = pixelTex(512, 512, (u, v, out) => {
    const w = afbm(u, v, 2, 4, 4, cfg.seed) - 0.5;
    const band = 0.5 + 0.5 * Math.sin((v + w * 0.06) * Math.PI * 2 * cfg.bands + w * 4);
    const n = pfbm(u + w * 0.08, v + w * 0.08, 6, 5, cfg.seed + 3);
    let k = clamp01(band * 0.45 + n * 0.7);
    let i = Math.min(cols.length - 2, Math.floor(k * (cols.length - 1)));
    const f = k * (cols.length - 1) - i;
    const c = mix3(cols[i], cols[i + 1], f);
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.userData = { shared: true };
  cloudCache.set(id, tex);
  return tex;
}

// ---------------------------------------------------------------- halos, étoiles, dôme
/** Texture de halo (soleil, atmosphère). */
export function glowTexture(core = 'rgba(255,255,255,1)', halo = 'rgba(255,236,200,0.5)', edge = 'rgba(255,220,160,0)') {
  return canvasTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, core);
    g.addColorStop(0.28, halo);
    g.addColorStop(1, edge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** Sprite lumineux additif (soleil, étoile). */
export function sunSprite(size, core, halo, edge) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(core, halo, edge),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}

/** Champ d'étoiles sphérique autour de la caméra. */
export function makeStars(count, radius, size = 1.7) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = Math.cos(a) * s * radius;
    pos[i * 3 + 1] = u * radius;
    pos[i * 3 + 2] = Math.sin(a) * s * radius;
    const b = 0.5 + Math.random() * 0.5;
    const tint = Math.random();
    c.setRGB(b * (tint > 0.85 ? 1.0 : 0.86), b * 0.94, b * (tint < 0.15 ? 0.78 : 1.0));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

/** Dôme de ciel dégradé (couleurs par sommet). */
export function gradientDome(radius, topHex, horizonHex, bottomHex, exponent = 0.6) {
  const geo = new THREE.SphereGeometry(radius, 48, 24);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const top = new THREE.Color(topHex);
  const hor = new THREE.Color(horizonHex);
  const bot = new THREE.Color(bottomHex);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) / radius;
    if (h >= 0) c.copy(hor).lerp(top, Math.pow(h, exponent));
    else c.copy(hor).lerp(bot, Math.pow(-h, 0.5));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
