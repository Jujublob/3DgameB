// Bruit procédural déterministe : value noise, fbm, ridged, worley.
// Versions périodiques pour les textures sans raccord, versions libres pour le relief.

const hash2 = (ix, iy, seed) => {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
};

const wrap = (a, n) => ((a % n) + n) % n;
const fade = (t) => t * t * (3 - 2 * t);
const bilinear = (a, b, c, d, u, v) => a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;

/** Bruit de valeur non périodique, renvoie 0..1. */
export function noise2(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = fade(x - ix);
  const v = fade(y - iy);
  return bilinear(hash2(ix, iy, seed), hash2(ix + 1, iy, seed), hash2(ix, iy + 1, seed), hash2(ix + 1, iy + 1, seed), u, v);
}

/** Bruit de valeur périodique : u, v en unités de période (ex. 0..1). */
export function pnoise2(u, v, period, seed = 1) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fu = fade(x - ix);
  const fv = fade(y - iy);
  const x0 = wrap(ix, period);
  const x1 = wrap(ix + 1, period);
  const y0 = wrap(iy, period);
  const y1 = wrap(iy + 1, period);
  return bilinear(hash2(x0, y0, seed), hash2(x1, y0, seed), hash2(x0, y1, seed), hash2(x1, y1, seed), fu, fv);
}

/** Somme de plusieurs octaves de bruit libre, renvoie 0..1. */
export function fbm2(x, y, oct = 5, seed = 1, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    sum += noise2(x * f, y * f, seed + i * 17) * amp;
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

/** fbm périodique (textures sans raccord). period = nombre de mailles à l'octave 0. */
export function pfbm(u, v, period = 4, oct = 5, seed = 1, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    sum += pnoise2(u, v, period * f, seed + i * 17) * amp;
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

/** Bruit « crêtes » : reliefs aigus (falaises, montagnes, dunes). */
export function ridged2(x, y, oct = 4, seed = 1, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    const n = noise2(x * f, y * f, seed + i * 13);
    const r = 1 - Math.abs(n * 2 - 1);
    sum += r * r * amp;
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

/** Bruit cellulaire (Worley) non périodique : [distance la plus proche, deuxième]. */
export function worley2(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const px = cx + hash2(cx, cy, seed);
      const py = cy + hash2(cx, cy, seed + 7);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
  }
  return [f1, f2];
}

/** Bruit cellulaire périodique (u, v en unités de période). */
export function pworley(u, v, period = 4, seed = 1) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const wx = wrap(cx, period);
      const wy = wrap(cy, period);
      const px = cx + hash2(wx, wy, seed);
      const py = cy + hash2(wx, wy, seed + 7);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
  }
  return [f1, f2];
}
