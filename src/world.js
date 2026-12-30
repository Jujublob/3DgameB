import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BODIES, PAD_RADIUS, PAD_HEIGHT, MOUNT_TOP, DECK_RADIUS, CLOUD_Y, buildSky, EARTH_PADS, padAt } from './bodies.js';
import { buildVehicle } from './rocket.js';
import { buildTowers } from './towers.js';
import { buildDecor } from './decor.js';
import { ROCKETS } from './missions.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, cloudTexture } from './space.js';
import { makeSurfaceTextures, biomeTint } from './surface.js';
import { AtmosphereParticles } from './particles.js';

export { PAD_RADIUS, PAD_HEIGHT, MOUNT_TOP };

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function padTexture(kind) {
  const base = { earth: '#a3a29d', moon: '#a4a8b0', mercury: '#9a8f84', venus: '#a5826a', mars: '#a5826a', pluto: '#b8b0aa' }[kind] || '#a3a29d';
  const dust = { earth: 'rgba(80,74,60,0.08)', moon: 'rgba(40,40,44,0.10)', mars: 'rgba(120,52,28,0.14)', venus: 'rgba(110,60,24,0.15)' }[kind] || 'rgba(0,0,0,0.08)';
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4500; i++) {
      const v = Math.random() < 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.08})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = dust;
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 6 + Math.random() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(50,50,55,0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (s / 4) * i);
      ctx.lineTo(s, (s / 4) * i);
      ctx.stroke();
    }
  }, 6, 6);
}

function deckTexture() {
  return canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#3c4654';
    ctx.fillRect(0, 0, s, s);
    // panneaux métalliques
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const v = 58 + Math.random() * 18;
        ctx.fillStyle = `rgb(${v | 0},${(v + 6) | 0},${(v + 16) | 0})`;
        ctx.fillRect(i * (s / 8) + 3, j * (s / 8) + 3, s / 8 - 6, s / 8 - 6);
      }
    }
    // gravure : rainures antidérapantes
    ctx.strokeStyle = 'rgba(15,20,28,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(i * (s / 8), 0); ctx.lineTo(i * (s / 8), s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * (s / 8)); ctx.lineTo(s, i * (s / 8)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(160,190,220,0.08)';
    for (let i = 0; i < 900; i++) ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }, 3, 3);
}

function padLabelTexture(label) {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#10243c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2 + 4);
  });
}

function disposeMaterial(m) {
  if (!m) return;
  for (const k in m) {
    const v = m[k];
    if (v && v.isTexture && !(v.userData && v.userData.shared)) v.dispose();
  }
  m.dispose();
}

function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isSprite) {
      if (o.geometry) o.geometry.dispose();
      if (Array.isArray(o.material)) o.material.forEach(disposeMaterial);
      else disposeMaterial(o.material);
    }
  });
}

// Eau : réflexion planaire (miroir rendu par Reflector) + vagues + transparence.
const WaterShader = {
  name: 'LakeWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPos;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    varying vec3 vWorldPos;
    void main() {
      vec2 w = vWorldPos.xz;
      vec2 dist = vec2(
        sin(w.y * 2.3 + w.x * 0.8) * 0.010 + sin(w.y * 4.1 - w.x * 1.3) * 0.005,
        cos(w.x * 1.9 - w.y * 0.7) * 0.010 + cos(w.x * 3.7 + w.y * 1.4) * 0.005
      );
      vec2 uv = vUv.xy / vUv.w;
      vec3 refl = texture2D(tDiffuse, clamp(uv + dist, 0.002, 0.998)).rgb;
      refl *= vec3(0.78, 0.88, 0.92);
      vec3 deep = color * 0.5;
      // vaguelettes : petites touches claires sur les crêtes
      float wave = pow(max(0.0, sin(w.x * 3.1 + w.y * 2.2) * sin(w.y * 2.7 - w.x * 1.4)), 6.0);
      float fres = 0.5;
      vec3 c = mix(deep, refl, fres) + vec3(0.6, 0.7, 0.75) * wave * 0.25;
      gl_FragColor = vec4(c, 0.93);
    }
  `,
};

/**
 * Construit le site explorable d'un astre (les 8 planètes, la Lune, Pluton).
 * Retourne les objets, colliders, décor et une méthode dispose().
 */
export function createWorld(scene, renderer, bodyId = 'earth') {
  const body = BODIES[bodyId] || BODIES.earth;
  const height = body.terrain;
  const root = new THREE.Group();
  scene.add(root);

  const colliders = [];
  let setTowerArm = () => {};
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());

  // ---------- Ciel, astres, lumière ----------
  const sky = buildSky(renderer, body, root);
  scene.environment = sky.envMap;
  scene.fog = sky.fog;
  scene.background = sky.background;
  renderer.toneMappingExposure = body.exposure;

  const sun = new THREE.DirectionalLight(body.sunColor, body.sunIntensity);
  sun.position.copy(sky.sunDir).multiplyScalar(110);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const ext = body.station ? 34 : bodyId === 'earth' ? 112 : 50;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  sun.shadow.camera.left = -ext;
  sun.shadow.camera.right = ext;
  sun.shadow.camera.top = ext;
  sun.shadow.camera.bottom = -ext;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3.5;
  root.add(sun);
  root.add(sun.target);

  const hemi = new THREE.HemisphereLight(body.hemiSky, body.hemiGround, body.hemiIntensity);
  root.add(hemi);

  // ---------- Sol (ou mer de nuages pour les géantes) ----------
  let cloudA = null;
  let cloudB = null;
  let cloudTexA = null;
  let cloudTexB = null;

  let terrain = null;
  if (!body.station) {
    // Sol « infini » : une tuile de 240 m suit le joueur (grille de 1,5 m).
    // On peut marcher sans limite : aucun mur invisible, le relief continue.
    const SIZE = 240;
    const SEG = 128;
    const groundGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    groundGeo.rotateX(-Math.PI / 2);
    const gp = groundGeo.attributes.position;
    const colors = new Float32Array(gp.count * 3);
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // uv1 pour l'occlusion ambiante
    groundGeo.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(groundGeo.attributes.uv.array), 2));

    const tex = makeSurfaceTextures(bodyId);
    const TILES = SIZE / 12;
    for (const t of Object.values(tex)) {
      t.repeat.set(TILES, TILES);
      t.anisotropy = aniso;
    }
    const groundMat = new THREE.MeshStandardMaterial({
      map: tex.map,
      normalMap: tex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: tex.roughnessMap,
      roughness: 1,
      metalness: 0,
      aoMap: tex.aoMap,
      aoMapIntensity: 0.85,
      vertexColors: true,
      envMapIntensity: body.envIntensity ?? 0.6,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    root.add(ground);

    const tint = [1, 1, 1];
    terrain = {
      size: SIZE, ox: 0, oz: 0, mesh: ground,
      rebuild(ox, oz) {
        for (let i = 0; i < gp.count; i++) {
          const wx = gp.getX(i) + ox;
          const wz = gp.getZ(i) + oz;
          gp.setY(i, height(wx, wz));
          biomeTint(bodyId, wx, wz, tint);
          colors[i * 3] = tint[0];
          colors[i * 3 + 1] = tint[1];
          colors[i * 3 + 2] = tint[2];
        }
        gp.needsUpdate = true;
        groundGeo.attributes.color.needsUpdate = true;
        groundGeo.computeVertexNormals();
        groundGeo.computeBoundingSphere();
      },
    };
    terrain.rebuild(0, 0);
  } else {
    // mer de nuages : deux couches (une opaque, une translucide qui dérive plus vite)
    cloudTexA = cloudTexture(bodyId).clone();
    cloudTexA.wrapS = cloudTexA.wrapT = THREE.RepeatWrapping;
    cloudTexA.repeat.set(5, 5);
    cloudTexA.colorSpace = THREE.SRGBColorSpace;
    cloudTexA.needsUpdate = true;
    const cloudGeoA = new THREE.CircleGeometry(1000, 72);
    cloudGeoA.rotateX(-Math.PI / 2);
    cloudA = new THREE.Mesh(
      cloudGeoA,
      new THREE.MeshStandardMaterial({ map: cloudTexA, roughness: 0.95, metalness: 0, color: 0xb2a596, envMapIntensity: 0.5 }),
    );
    cloudA.position.y = CLOUD_Y;
    root.add(cloudA);

    cloudTexB = cloudTexture(bodyId).clone();
    cloudTexB.wrapS = cloudTexB.wrapT = THREE.RepeatWrapping;
    cloudTexB.repeat.set(3.2, 3.2);
    cloudTexB.colorSpace = THREE.SRGBColorSpace;
    cloudTexB.needsUpdate = true;
    const cloudGeoB = new THREE.CircleGeometry(1000, 72);
    cloudGeoB.rotateX(-Math.PI / 2);
    cloudB = new THREE.Mesh(
      cloudGeoB,
      new THREE.MeshStandardMaterial({
        map: cloudTexB, roughness: 1, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false,
        color: 0xffffff, envMapIntensity: 0.4,
      }),
    );
    cloudB.position.y = CLOUD_Y + 2.2;
    root.add(cloudB);
  }

  // ---------- Pas de tir (planètes/rocheuses) ou plateforme (géantes) ----------
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x59616e, roughness: 0.42, metalness: 0.85 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.8 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe85a1a, roughness: 0.5, metalness: 0.3 });

  const padR = bodyId === 'earth' ? PAD_RADIUS : 13;
  const pads = bodyId === 'earth' ? EARTH_PADS : [{ id: null, label: '', x: 0, z: 0 }];
  const padMat = new THREE.MeshStandardMaterial({
    map: padTexture(bodyId), roughness: 0.86, metalness: 0.04, envMapIntensity: 0.55,
  });
  const padStone = new THREE.MeshStandardMaterial({ color: 0x8c8a84, roughness: 0.9, metalness: 0.02 });

  function buildPad(pad) {
    const { x: cx, z: cz } = pad;
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(padR, padR + 0.45, PAD_HEIGHT, 72), padStone);
    slab.position.set(cx, PAD_HEIGHT / 2, cz);
    slab.receiveShadow = true;
    slab.castShadow = true;
    root.add(slab);
    // dalle centrale du pas de tir
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(padR * 0.72, padR * 0.72 + 0.2, 0.06, 64), padMat);
    deck.position.set(cx, PAD_HEIGHT + 0.03, cz);
    deck.receiveShadow = true;
    root.add(deck);
    // marquage jaune
    const ring = new THREE.Mesh(new THREE.RingGeometry(padR * 0.66, padR * 0.7, 72), new THREE.MeshStandardMaterial({ color: 0xe8b52a, roughness: 0.7 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, PAD_HEIGHT + 0.07, cz);
    root.add(ring);
    // tranchée de flammes
    const trench = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 5.0, 0.1, 40), new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 }));
    trench.position.set(cx, PAD_HEIGHT + 0.075, cz);
    root.add(trench);
    // table de lancement métallique
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.2, 0.45, 48), darkMetal);
    mount.position.set(cx, PAD_HEIGHT + 0.29, cz);
    mount.castShadow = true;
    mount.receiveShadow = true;
    root.add(mount);
    const mountRing = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.12, 10, 56), metalMat);
    mountRing.rotation.x = Math.PI / 2;
    mountRing.position.set(cx, MOUNT_TOP, cz);
    root.add(mountRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 1.4), orangeMat);
      clamp.position.set(cx + Math.cos(a) * 6.7, MOUNT_TOP + 0.15, cz + Math.sin(a) * 6.7);
      clamp.rotation.y = -a;
      clamp.castShadow = true;
      root.add(clamp);
    }
    colliders.push({ x: cx, z: cz, r: padR > 20 ? 7.9 : 6.0 });
    // panneau du pas de tir (A, B, C)
    if (pad.label) {
      const sx = cx + padR * 0.45;
      const sz = cz + padR - 1.6;
      const signMat = new THREE.MeshStandardMaterial({ map: padLabelTexture(pad.label), roughness: 0.6, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.18), signMat);
      sign.position.set(sx, PAD_HEIGHT + 3.1, sz);
      sign.rotation.y = 0.12;
      sign.castShadow = true;
      root.add(sign);
      for (const off of [-1.4, 1.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.6, 8), metalMat);
        post.position.set(sx + off, PAD_HEIGHT + 2.3, sz);
        post.castShadow = true;
        root.add(post);
      }
      // projecteurs du pas de tir
      for (const off of [-1, 1]) {
        const px = cx + off * (padR - 2.5);
        const pz = cz - 4;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 13, 8), metalMat);
        pole.position.set(px, PAD_HEIGHT + 6.5, pz);
        pole.castShadow = true;
        root.add(pole);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xfff0c0, emissiveIntensity: 1.2, roughness: 0.4 }));
        lamp.position.set(px, PAD_HEIGHT + 13.1, pz + 0.4);
        lamp.rotation.x = 0.5;
        root.add(lamp);
      }
    }
  }

  if (!body.station) {
    for (const pad of pads) buildPad(pad);
  } else {
    // plateforme flottante de la station
    const deckMat = new THREE.MeshStandardMaterial({
      map: deckTexture(), roughness: 0.42, metalness: 0.72, envMapIntensity: 1.0,
    });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(DECK_RADIUS, DECK_RADIUS * 0.94, PAD_HEIGHT, 72), deckMat);
    deck.position.y = PAD_HEIGHT / 2;
    deck.receiveShadow = true;
    deck.castShadow = true;
    root.add(deck);

    // liseré lumineux du bord
    const edge = new THREE.Mesh(
      new THREE.RingGeometry(15.9, 16.15, 72),
      new THREE.MeshBasicMaterial({ color: 0x38c8ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
    );
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = PAD_HEIGHT + 0.012;
    root.add(edge);

    // rambarde
    const railMat = new THREE.MeshStandardMaterial({ color: 0x8a94a3, roughness: 0.35, metalness: 0.9 });
    const railTop = new THREE.Mesh(new THREE.TorusGeometry(DECK_RADIUS - 0.35, 0.05, 8, 96), railMat);
    railTop.rotation.x = Math.PI / 2;
    railTop.position.y = PAD_HEIGHT + 1.08;
    root.add(railTop);
    const railMid = railTop.clone();
    railMid.position.y = PAD_HEIGHT + 0.58;
    root.add(railMid);
    const postGeo = new THREE.BoxGeometry(0.07, 1.08, 0.07);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(Math.cos(a) * (DECK_RADIUS - 0.35), PAD_HEIGHT + 0.54, Math.sin(a) * (DECK_RADIUS - 0.35));
      post.castShadow = true;
      root.add(post);
    }
    // poutres et propulseurs sous la plateforme
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.5, 20), darkMetal);
      pod.position.set(Math.cos(a) * 11.5, -0.9, Math.sin(a) * 11.5);
      root.add(pod);
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.78, 20),
        new THREE.MeshBasicMaterial({ color: 0x59c8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.set(Math.cos(a) * 11.5, -1.67, Math.sin(a) * 11.5);
      root.add(glow);
    }
    // mat d'antenne
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 7.5, 10), railMat);
    mast.position.set(-11.5, PAD_HEIGHT + 3.75, -9.5);
    mast.castShadow = true;
    root.add(mast);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.3),
      new THREE.MeshStandardMaterial({ color: 0xd7dbe0, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }),
    );
    dish.position.set(-11.5, PAD_HEIGHT + 7.7, -9.5);
    dish.rotation.x = Math.PI - 0.8;
    root.add(dish);
    colliders.push({ x: -11.5, z: -9.5, r: 0.6 });
  }

  // socle de la fusée (station aérienne)
  if (body.station) {
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 0.8, 32), darkMetal);
    mount.position.y = PAD_HEIGHT + 0.4;
    mount.castShadow = true;
    mount.receiveShadow = true;
    root.add(mount);
    const mountRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 12, 40), metalMat);
    mountRing.rotation.x = Math.PI / 2;
    mountRing.position.y = MOUNT_TOP;
    root.add(mountRing);
    colliders.push({ x: 0, z: 0, r: 2.9 });
  }

  // ---------- Tours de lancement et flotte au sol (Terre) ----------
  let armPivot = null;
  let armTarget = 0;
  let armAngle = 0;
  let beaconMat = null;
  let beaconLight = null;
  const parked = new Map();

  if (bodyId === 'earth') buildTowers(root, colliders, parked);


  // ---------- Pupitre de navigation ----------
  // sur les stations aériennes, le pupitre est posé sur la plateforme (sinon il serait hors de la rambarde)
  const consolePos = body.station
    ? new THREE.Vector3(6, height(6, 10), 10)
    : new THREE.Vector3(10, height(10, 30), 30);
  const consoleGroup = new THREE.Group();
  consoleGroup.position.copy(consolePos);
  consoleGroup.rotation.y = Math.atan2(-consolePos.x, -consolePos.z);
  root.add(consoleGroup);

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.7), darkMetal);
  pedestal.position.y = 0.52;
  pedestal.castShadow = true;
  consoleGroup.add(pedestal);

  const screenMat = new THREE.MeshStandardMaterial({ color: 0x1b4b66, emissive: 0x2fc4ff, emissiveIntensity: 0.55, roughness: 0.25 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.56, 0.08), screenMat);
  screen.position.set(0, 1.28, 0.08);
  screen.rotation.x = -0.55;
  screen.castShadow = true;
  consoleGroup.add(screen);

  const buttonMat = new THREE.MeshStandardMaterial({ color: 0xff4b2b, emissive: 0xff3b1b, emissiveIntensity: 0.9, roughness: 0.3 });
  const bigButton = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 20), buttonMat);
  bigButton.position.set(0, 1.09, 0.36);
  consoleGroup.add(bigButton);

  const beacon2 = new THREE.PointLight(0x3cc8ff, 3, 5, 2);
  beacon2.position.set(0, 1.5, 0.4);
  consoleGroup.add(beacon2);

  colliders.push({ x: consolePos.x, z: consolePos.z, r: 0.85 });

  // ---------- Eau : lac avec réflexion planaire (Terre) ----------
  let water = null;
  if (body.water) {
    const w = body.water;
    const waterGeo = new THREE.CircleGeometry(w.r, 56);
    water = new Reflector(waterGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x2c5a70,
      shader: WaterShader,
    });
    water.rotation.x = -Math.PI / 2;
    water.position.set(w.x, w.level, w.z);
    water.material.transparent = true;
    water.material.depthWrite = false;
    root.add(water);
    colliders.push({ x: w.x, z: w.z, r: w.r - 0.5 });
  }

  // ---------- Rochers ----------
  const rockColor = { earth: 0x77736c, moon: 0x8a8883, mercury: 0x7d7469, venus: 0x7a4a2a, mars: 0x8c4a2e, pluto: 0x9a8a80 }[bodyId] || 0x77736c;
  const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.95, flatShading: true, envMapIntensity: 0.4 });
  let seed = 7 + bodyId.length * 31;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rockCount = body.station ? 0 : bodyId === 'earth' ? 44 : bodyId === 'venus' ? 36 : 52;
  const avoid = (x, z) => {
    for (const pad of pads) if (Math.hypot(x - pad.x, z - pad.z) < padR + 3.5) return true;
    if (Math.hypot(x - consolePos.x, z - consolePos.z) < 2.6) return true;
    if (body.water && Math.hypot(x - body.water.x, z - body.water.z) < body.water.r + 1.5) return true;
    return false;
  };
  for (let i = 0; i < rockCount; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 14 + rnd() * 40;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.35 + rnd() * 1.5;
    if (avoid(x, z)) continue;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(x, height(x, z) + s * 0.3, z);
    rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    rock.scale.y = 0.6 + rnd() * 0.6;
    rock.castShadow = true;
    rock.receiveShadow = true;
    root.add(rock);
    if (s > 1.0) colliders.push({ x, z, r: s * 0.85 });
  }

  buildDecor({ root, colliders, height, body, bodyId, metalMat, darkMetal });

  // ---------- Particules d'atmosphère ----------
  const particles = new AtmosphereParticles(root, body.particles || { count: 0 });
  const focus = new THREE.Vector3(0, 0, 0);

  return {
    body,
    root,
    envMap: sky.envMap,
    sunDir: sky.sunDir,
    fog: sky.fog,
    background: sky.background,
    sun,
    hemi,
    terrainHeight: height,
    padR,
    terrain,
    colliders,
    consolePos,
    screenMat,
    buttonMat,
    padPosition(id) { const p = padAt(id); return bodyId === 'earth' ? { x: p.x, z: p.z } : { x: 0, z: 0 }; },
    setParked(id, visible) { const v = parked.get(id); if (v) v.group.visible = visible; },
    setTowerArm(up) { setTowerArm(up); },
    update(dt, t, center) {
      sky.update(t);
      if (center) focus.copy(center);
      // sol infini : la tuile de terrain suit le joueur
      if (terrain && center) {
        const tx = Math.round(center.x / terrain.size) * terrain.size;
        const tz = Math.round(center.z / terrain.size) * terrain.size;
        if (tx !== terrain.ox || tz !== terrain.oz) {
          terrain.ox = tx;
          terrain.oz = tz;
          terrain.rebuild(tx, tz);
          terrain.mesh.position.set(tx, 0, tz);
        }
      }
      // ombres et soleil centrés sur le joueur
      if (center) {
        sun.target.position.set(center.x, 0, center.z);
        sun.position.copy(sky.sunDir).multiplyScalar(120).add(sun.target.position);
        sun.target.updateMatrixWorld();
      }
      if (particles) particles.update(dt, t, focus);
      if (cloudTexA) cloudTexA.offset.set((t * 0.0045) % 1, (t * 0.0012) % 1);
      if (cloudTexB) cloudTexB.offset.set((-t * 0.008) % 1, (t * 0.002) % 1);
      if (beaconMat) {
        const blink = Math.max(0, Math.sin(t * 4.2));
        beaconMat.emissiveIntensity = 0.6 + blink * 3.5;
        beaconLight.intensity = blink * 40;
      }
      if (armPivot) {
        armAngle += (armTarget - armAngle) * (1 - Math.exp(-dt * 1.6));
        armPivot.rotation.z = armAngle;
      }
      screenMat.emissiveIntensity = 0.55 + Math.sin(t * 3) * 0.2;
      buttonMat.emissiveIntensity = 0.8 + Math.sin(t * 5) * 0.35;
      beacon2.intensity = 2.4 + Math.sin(t * 3.5) * 1.0;
    },
    dispose() {
      particles.dispose();
      if (water) {
        root.remove(water);
        water.dispose();
      }
      scene.remove(root);
      disposeObject(root);
      if (sky.envMap) sky.envMap.dispose();
      if (scene.environment === sky.envMap) scene.environment = null;
      scene.fog = null;
      scene.background = null;
    },
  };
}
