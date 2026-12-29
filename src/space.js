import * as THREE from 'three';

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

function wrappedBlob(ctx, W, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  for (const ox of [-W, 0, W]) {
    ctx.beginPath();
    ctx.ellipse(x + ox, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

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

/** Dôme de ciel dégradé (couleurs par sommet, sans shader custom). */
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

/** Planète : texture équirectangulaire dessinée (Terre, Lune, Mars). */
export function planetTexture(id) {
  if (id === 'earth') {
    return canvasTex(1024, 512, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#3a6db4');
      g.addColorStop(0.5, '#1d4c94');
      g.addColorStop(1, '#3a6db4');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const greens = ['#3f6b32', '#4d7a3a', '#6f7d3c', '#8a7a4a', '#56703a', '#35602c'];
      for (let i = 0; i < 30; i++) {
        const x = Math.random() * W;
        const y = 70 + Math.random() * (H - 140);
        const r = 20 + Math.random() * 62;
        for (let k = 0; k < 6; k++) {
          wrappedBlob(ctx, W, x + (Math.random() - 0.5) * r * 1.4, y + (Math.random() - 0.5) * r, r * (0.35 + Math.random() * 0.55), r * (0.25 + Math.random() * 0.4), greens[(Math.random() * greens.length) | 0]);
        }
      }
      for (let i = 0; i < 16; i++) {
        wrappedBlob(ctx, W, Math.random() * W, 120 + Math.random() * (H - 240), 16 + Math.random() * 34, 10 + Math.random() * 20, 'rgba(176,140,90,0.75)');
      }
      // calottes polaires
      ctx.fillStyle = '#eef4fa';
      ctx.fillRect(0, 0, W, 26);
      ctx.fillRect(0, H - 26, W, 26);
      ctx.fillStyle = 'rgba(238,244,250,0.55)';
      ctx.fillRect(0, 26, W, 12);
      ctx.fillRect(0, H - 38, W, 12);
      // nuages
      for (let i = 0; i < 170; i++) {
        const x = Math.random() * W;
        const y = Math.random() * H;
        const r = 14 + Math.random() * 44;
        wrappedBlob(ctx, W, x, y, r, r * (0.3 + Math.random() * 0.35), `rgba(255,255,255,${0.08 + Math.random() * 0.22})`);
      }
    });
  }
  if (id === 'moon') {
    return canvasTex(1024, 512, (ctx, W, H) => {
      ctx.fillStyle = '#9d9a94';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) {
        wrappedBlob(ctx, W, Math.random() * W, 60 + Math.random() * (H - 120), 40 + Math.random() * 90, 28 + Math.random() * 60, `rgba(84,84,90,${0.22 + Math.random() * 0.26})`);
      }
      for (let i = 0; i < 900; i++) {
        const v = 160 + Math.random() * 60;
        wrappedBlob(ctx, W, Math.random() * W, Math.random() * H, 4 + Math.random() * 22, 3 + Math.random() * 14, `rgba(${v | 0},${(v - 2) | 0},${(v - 8) | 0},${0.06 + Math.random() * 0.14})`);
      }
      for (let i = 0; i < 200; i++) {
        const x = Math.random() * W;
        const y = Math.random() * H;
        const r = 4 + Math.random() * 18;
        const a = 0.2 + Math.random() * 0.35;
        wrappedBlob(ctx, W, x, y, r * 1.3, r * 1.1, `rgba(216,213,205,${a * 0.55})`);
        wrappedBlob(ctx, W, x, y, r, r * 0.85, `rgba(72,70,68,${a})`);
      }
    });
  }
  // mars
  return canvasTex(1024, 512, (ctx, W, H) => {
    ctx.fillStyle = '#b4552a';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 110; i++) {
      wrappedBlob(ctx, W, Math.random() * W, Math.random() * H, 20 + Math.random() * 80, 14 + Math.random() * 44, `rgba(${118 + Math.random() * 50 | 0},${50 + Math.random() * 24 | 0},${24 + Math.random() * 16 | 0},${0.14 + Math.random() * 0.22})`);
    }
    for (let i = 0; i < 90; i++) {
      wrappedBlob(ctx, W, Math.random() * W, Math.random() * H, 16 + Math.random() * 56, 10 + Math.random() * 34, `rgba(${208 + Math.random() * 36 | 0},${122 + Math.random() * 38 | 0},${70 + Math.random() * 28 | 0},${0.1 + Math.random() * 0.16})`);
    }
    // canyon type Valles Marineris
    ctx.strokeStyle = 'rgba(66,28,16,0.6)';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.28, H * 0.58);
    ctx.bezierCurveTo(W * 0.4, H * 0.5, W * 0.55, H * 0.62, W * 0.7, H * 0.55);
    ctx.stroke();
    // calottes
    ctx.fillStyle = '#f2ece4';
    ctx.fillRect(0, 0, W, 18);
    ctx.fillRect(0, H - 18, W, 18);
    ctx.fillStyle = 'rgba(242,236,228,0.5)';
    ctx.fillRect(0, 18, W, 10);
    ctx.fillRect(0, H - 28, W, 10);
  });
}
