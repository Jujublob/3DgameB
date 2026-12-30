import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BODIES, PAD_RADIUS, PAD_HEIGHT, MOUNT_TOP, DECK_RADIUS, CLOUD_Y, buildSky } from './bodies.js';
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

/** Petit drapeau (Lune) : texture dessinée. */
function flagTexture() {
  return canvasTex(128, 80, (ctx, w, h) => {
    ctx.fillStyle = '#2f6fe0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6fe0';
    ctx.beginPath();
    ctx.arc(w * 0.5 + 5, h * 0.5 - 4, 13, 0, Math.PI * 2);
    ctx.fill();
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
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // ---------- Ciel, astres, lumière ----------
  const sky = buildSky(renderer, body, root);
  scene.environment = sky.envMap;
  scene.fog = sky.fog;
  scene.background = sky.background;
  renderer.toneMappingExposure = body.exposure;

  const sun = new THREE.DirectionalLight(body.sunColor, body.sunIntensity);
  sun.position.copy(sky.sunDir).multiplyScalar(110);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const ext = body.station ? 34 : 60;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 280;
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

  if (!body.station) {
    const SIZE = 620;
    const SEG = 220;
    const groundGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    groundGeo.rotateX(-Math.PI / 2);
    const gp = groundGeo.attributes.position;
    const colors = new Float32Array(gp.count * 3);
    const tint = [1, 1, 1];
    for (let i = 0; i < gp.count; i++) {
      const gx = gp.getX(i);
      const gz = gp.getZ(i);
      // sous le pas de tir le sol reste à 0 : la dalle (0,3 m) le recouvre sans scintiller
      const y = Math.hypot(gx, gz) < PAD_RADIUS + 0.6 ? 0 : height(gx, gz);
      gp.setY(i, y);
      biomeTint(bodyId, gx, gz, tint);
      colors[i * 3] = tint[0];
      colors[i * 3 + 1] = tint[1];
      colors[i * 3 + 2] = tint[2];
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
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
    root.add(ground);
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

  if (!body.station) {
    const padMat = new THREE.MeshStandardMaterial({
      map: padTexture(bodyId), roughness: 0.86, metalness: 0.04, envMapIntensity: 0.55,
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.7, PAD_HEIGHT, 64), padMat);
    pad.position.y = PAD_HEIGHT / 2;
    pad.receiveShadow = true;
    pad.castShadow = true;
    root.add(pad);

    const ring = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.0, 64), new THREE.MeshStandardMaterial({ color: 0xe8b52a, roughness: 0.7 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = PAD_HEIGHT + 0.005;
    root.add(ring);

    const trench = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 40),
      new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 }),
    );
    trench.rotation.x = -Math.PI / 2;
    trench.position.y = PAD_HEIGHT + 0.006;
    root.add(trench);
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

  // socle de la fusée
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 0.8, 32), darkMetal);
  mount.position.y = PAD_HEIGHT + 0.4;
  mount.castShadow = true;
  mount.receiveShadow = true;
  root.add(mount);
  const mountRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 12, 40), metalMat);
  mountRing.rotation.x = Math.PI / 2;
  mountRing.position.y = MOUNT_TOP;
  root.add(mountRing);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.6), metalMat);
    strut.position.set(Math.cos(a) * 2.2, PAD_HEIGHT + 0.2, Math.sin(a) * 2.2);
    strut.rotation.y = -a + Math.PI / 2;
    strut.castShadow = true;
    root.add(strut);
  }
  colliders.push({ x: 0, z: 0, r: 2.9 });

  // ---------- Tour de lancement (Terre seulement) ----------
  let armPivot = null;
  let armTarget = 0;
  let armAngle = 0;
  let beaconMat = null;
  let beaconLight = null;

  if (bodyId === 'earth') {
    const tower = new THREE.Group();
    tower.position.set(6.6, 0, 0);
    root.add(tower);

    const towerMat = new THREE.MeshStandardMaterial({ color: 0x8a919c, roughness: 0.45, metalness: 0.75 });
    const towerH = 25;
    const half = 0.9;
    const beamGeo = new THREE.BoxGeometry(0.28, towerH, 0.28);
    for (const [bx, bz] of [[-half, -half], [half, -half], [-half, half], [half, half]]) {
      const beam = new THREE.Mesh(beamGeo, towerMat);
      beam.position.set(bx, towerH / 2, bz);
      beam.castShadow = true;
      tower.add(beam);
    }
    for (let y = 2; y <= towerH; y += 3.2) {
      for (let s = 0; s < 4; s++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, half * 2), towerMat);
        const a = (s / 4) * Math.PI * 2;
        bar.position.set(Math.sin(a) * half, y, Math.cos(a) * half);
        bar.rotation.y = a;
        tower.add(bar);
      }
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.9, 0.12), towerMat);
      diag.position.set(-half, y + 1.4, 0);
      diag.rotation.x = 0.72;
      tower.add(diag);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), towerMat);
    top.position.y = towerH + 0.15;
    top.castShadow = true;
    tower.add(top);

    armPivot = new THREE.Group();
    armPivot.position.set(-half, 13.4, 0);
    tower.add(armPivot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 1.3), metalMat);
    arm.position.x = -2.3;
    arm.castShadow = true;
    armPivot.add(arm);
    const armTip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.4), orangeMat);
    armTip.position.x = -4.4;
    armPivot.add(armTip);

    beaconMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 2.5, roughness: 0.3 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), beaconMat);
    beacon.position.y = towerH + 0.65;
    tower.add(beacon);
    beaconLight = new THREE.PointLight(0xff2020, 0, 25, 2);
    beaconLight.position.set(0, towerH + 0.7, 0);
    tower.add(beaconLight);

    colliders.push({ x: 6.6, z: 0, r: 1.5 });
    setTowerArm = (up) => { armTarget = up ? 0.85 : 0; };
  }

  // ---------- Pupitre de navigation ----------
  const consolePos = new THREE.Vector3(5.6, height(5.6, 9.2), 9.2);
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
    if (Math.hypot(x, z) < 12.5) return true;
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

  // ---------- Décor réel par astre ----------
  if (bodyId === 'earth') {
    // caisses
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb9803f, roughness: 0.8 });
    const crateSpots = [[-12.5, 6.2, 1.3, 0.3], [-13.6, 7.6, 1.0, -0.4], [-11.8, 8.0, 0.9, 0.9], [11.5, -6.5, 1.2, 0.2]];
    for (const [x, z, s, ry] of crateSpots) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      crate.position.set(x, height(x, z) + s / 2, z);
      crate.rotation.y = ry;
      crate.castShadow = true;
      crate.receiveShadow = true;
      root.add(crate);
      colliders.push({ x, z, r: s * 0.7 });
    }
    // arbres : tronc + feuillage
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 0.9 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x2f5a26, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x3f6e2c, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x527a32, roughness: 0.85, flatShading: true }),
    ];
    const treeSpots = [[-15, 24, 1.0], [-21, 28, 1.2], [19, 27, 1.1], [25, -23, 0.95], [-20, -31, 1.15], [12, 35, 1.05],
      [35, 17, 1.2], [-13, -25, 0.9], [42, -19, 1.1], [-37, 34, 1.25], [31, 35, 1.0], [-44, 12, 1.15], [8, -36, 1.0]];
    treeSpots.forEach(([x, z, s], i) => {
      const g = new THREE.Group();
      const y = height(x, z);
      g.position.set(x, y, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 2.2 * s, 8), trunkMat);
      trunk.position.y = 1.1 * s;
      trunk.castShadow = true;
      g.add(trunk);
      const lm = leafMats[i % leafMats.length];
      const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55 * s, 1), lm);
      crown1.position.y = 3.0 * s;
      crown1.scale.y = 1.15;
      crown1.castShadow = true;
      g.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 * s, 1), lm);
      crown2.position.set(0.55 * s, 3.9 * s, 0.2 * s);
      crown2.castShadow = true;
      g.add(crown2);
      root.add(g);
      colliders.push({ x, z, r: 0.55 * s });
    });
  }

  if (bodyId === 'moon') {
    // drapeau
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xd4d8dd, roughness: 0.35, metalness: 0.85 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.4, 10), poleMat);
    const px = -12.8;
    const pz = 6.4;
    const py = height(px, pz);
    pole.position.set(px, py + 1.7, pz);
    pole.castShadow = true;
    root.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.15, 8, 1),
      new THREE.MeshStandardMaterial({ map: flagTexture(), roughness: 0.8, side: THREE.DoubleSide }),
    );
    const fpos = flag.geometry.attributes.position;
    for (let i = 0; i < fpos.count; i++) fpos.setZ(i, Math.sin(fpos.getX(i) * 2.6) * 0.12);
    flag.geometry.computeVertexNormals();
    flag.position.set(px + 0.98, py + 2.82, pz);
    flag.rotation.y = 0.5;
    flag.castShadow = true;
    root.add(flag);
    colliders.push({ x: px, z: pz, r: 0.4 });

    // antenne
    const dishMat = new THREE.MeshStandardMaterial({ color: 0xd7dbe0, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
    const dishGroup = new THREE.Group();
    const dx = 13.5;
    const dz = -8.5;
    dishGroup.position.set(dx, height(dx, dz), dz);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 10), poleMat);
    mast.position.y = 1.1;
    mast.castShadow = true;
    dishGroup.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.15, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.3), dishMat);
    dish.position.y = 2.5;
    dish.rotation.x = Math.PI - 0.9;
    dish.rotation.z = 0.4;
    dish.castShadow = true;
    dishGroup.add(dish);
    root.add(dishGroup);
    colliders.push({ x: dx, z: dz, r: 0.9 });

    // module lunaire (étage de descente doré + étage de remontée)
    const lm = new THREE.Group();
    const lx = -15;
    const lz = -6.5;
    lm.position.set(lx, height(lx, lz), lz);
    lm.rotation.y = 0.5;
    const foil = new THREE.MeshStandardMaterial({ color: 0xc9a44a, roughness: 0.45, metalness: 0.7 });
    const gray = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.5, metalness: 0.5 });
    const descent = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 1.5, 8), foil);
    descent.position.y = 1.45;
    lm.add(descent);
    const ascent = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.0), gray);
    ascent.position.y = 2.95;
    lm.add(ascent);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), gray);
      leg.position.set(Math.cos(a) * 2.1, 0.9, Math.sin(a) * 2.1);
      leg.rotation.z = Math.cos(a) * 0.55;
      leg.rotation.x = -Math.sin(a) * 0.55;
      lm.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), gray);
      foot.position.set(Math.cos(a) * 2.7, 0.05, Math.sin(a) * 2.7);
      lm.add(foot);
    }
    lm.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(lm);
    colliders.push({ x: lx, z: lz, r: 2.3 });
  }

  if (bodyId === 'mercury') {
    // sonde posée : caisson + panneaux solaires + antenne
    const g = new THREE.Group();
    const x = 15;
    const z = 9;
    g.position.set(x, height(x, z), z);
    g.rotation.y = -0.6;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb79a52, roughness: 0.45, metalness: 0.65 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x14264a, roughness: 0.25, metalness: 0.7 });
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.6), bodyMat);
    core.position.y = 1.2;
    g.add(core);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.4), panelMat);
      wing.position.set(side * 2.8, 1.35, 0);
      wing.rotation.z = side * 0.12;
      g.add(wing);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8), grayMetal());
    mast.position.y = 2.9;
    g.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), bodyMat);
    dish.position.y = 3.9;
    dish.rotation.x = Math.PI - 0.6;
    g.add(dish);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.7 });
  }

  if (bodyId === 'venus') {
    // atterrisseur : sphère blindée + couronne d'amortissement
    const g = new THREE.Group();
    const x = -14;
    const z = 8;
    g.position.set(x, height(x, z), z);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.45, metalness: 0.55 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.6, metalness: 0.3 });
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1.25, 28, 18), shellMat);
    hull.position.y = 1.55;
    g.add(hull);
    const base = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.22, 12, 32), ringMat);
    base.rotation.x = Math.PI / 2;
    base.position.y = 0.32;
    g.add(base);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 20), ringMat);
    hatch.position.y = 0.2;
    g.add(hatch);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 8), shellMat);
    antenna.position.y = 3.3;
    g.add(antenna);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.7 });
  }

  if (bodyId === 'mars') {
    // dômes d'habitat
    const white = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.55, metalness: 0.1 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xd86a2a, roughness: 0.5, metalness: 0.3 });
    const addDome = (x, z, r) => {
      const g = new THREE.Group();
      g.position.set(x, height(x, z), z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, r * 0.5, 28), white);
      base.position.y = r * 0.25;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), white);
      cap.position.y = r * 0.5;
      const belt = new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 8, 28), trim);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = r * 0.5;
      const door = new THREE.Mesh(new THREE.BoxGeometry(r * 0.36, r * 0.42, 0.22), trim);
      door.position.set(0, r * 0.2, r * 1.01);
      g.add(base, cap, belt, door);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.add(g);
      colliders.push({ x, z, r: r * 1.08 });
    };
    addDome(32, 20, 4.2);
    addDome(37, 27, 3.0);
    addDome(-30, 24, 3.6);

    // panneaux solaires
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x162a4a, roughness: 0.25, metalness: 0.7 });
    const addPanel = (x, z) => {
      const g = new THREE.Group();
      g.position.set(x, height(x, z), z);
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.18), metalMat);
      legs.position.y = 0.6;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 2.6), panelMat);
      panel.position.y = 1.3;
      panel.rotation.x = 0.45;
      g.add(legs, panel);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.add(g);
      colliders.push({ x, z, r: 2.0 });
    };
    addPanel(-25, 27);
    addPanel(-19.5, 30);

    // rover : caisse, 6 roues, mât caméra, panneau
    const g = new THREE.Group();
    const x = 13;
    const z = 10;
    g.position.set(x, height(x, z), z);
    g.rotation.y = 0.7;
    const roverWhite = new THREE.MeshStandardMaterial({ color: 0xdcd8d0, roughness: 0.5, metalness: 0.35 });
    const roverDark = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.7, metalness: 0.4 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 1.35), roverWhite);
    chassis.position.y = 1.05;
    g.add(chassis);
    for (const sx of [-0.85, 0, 0.85]) {
      for (const sz of [-0.82, 0.82]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16), roverDark);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(sx, 0.4, sz);
        g.add(wheel);
      }
    }
    const mastR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), roverDark);
    mastR.position.set(0.75, 2.15, 0.2);
    g.add(mastR);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.24), roverWhite);
    head.position.set(0.75, 2.95, 0.2);
    g.add(head);
    const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 10), roverDark);
    rtg.rotation.z = 1.15;
    rtg.position.set(-1.35, 1.4, 0);
    g.add(rtg);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.8 });
  }

  if (bodyId === 'pluto') {
    // sonde posée (type New Horizons) : caisson, grande antenne, générateur
    const g = new THREE.Group();
    const x = -14;
    const z = 10;
    g.position.set(x, height(x, z), z);
    g.rotation.y = -0.5;
    const gold = new THREE.MeshStandardMaterial({ color: 0xc2a45a, roughness: 0.42, metalness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.45, metalness: 0.35 });
    const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.5), gold);
    bodyBox.position.y = 1.3;
    g.add(bodyBox);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.35, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2.6), white);
    dish.position.y = 1.85;
    dish.rotation.x = Math.PI;
    g.add(dish);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 0.8, 16), white);
    legs.position.y = 0.4;
    g.add(legs);
    const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 12), darkMetal);
    rtg.rotation.z = 1.2;
    rtg.position.set(1.3, 1.4, 0);
    g.add(rtg);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.6 });
  }

  if (body.station) {
    // petit module scientifique sur la plateforme
    const x = -8.5;
    const z = -6.0;
    const g = new THREE.Group();
    g.position.set(x, height(x, z), z);
    const white = new THREE.MeshStandardMaterial({ color: 0xdcd9d2, roughness: 0.5, metalness: 0.3 });
    const trim = new THREE.MeshStandardMaterial({ color: bodyId === 'neptune' || bodyId === 'uranus' ? 0x2f7de0 : 0xe0702a, roughness: 0.45, metalness: 0.4 });
    const mod = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.8), white);
    mod.position.y = 0.95;
    g.add(mod);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.0), trim);
    roof.position.y = 1.82;
    g.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: 0x0e1a2b, emissive: 0x2fb8ff, emissiveIntensity: 0.8, roughness: 0.2 }));
    win.position.set(0, 1.2, 0.93);
    g.add(win);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.7 });
  }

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
    colliders,
    consolePos,
    screenMat,
    buttonMat,
    setTowerArm(up) { setTowerArm(up); },
    update(dt, t, center) {
      sky.update(t);
      if (center) focus.copy(center);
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

function grayMetal() {
  return new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.4, metalness: 0.8 });
}
