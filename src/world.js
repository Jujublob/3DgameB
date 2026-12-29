import * as THREE from 'three';
import { BODIES, PAD_RADIUS, PAD_HEIGHT, MOUNT_TOP, buildSky } from './bodies.js';
import { canvasTex } from './space.js';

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

function groundTexture(kind) {
  if (kind === 'moon') {
    return canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#8b8984';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        const v = 105 + Math.random() * 80;
        ctx.fillStyle = `rgba(${v | 0},${(v - 2) | 0},${(v - 7) | 0},${0.2 + Math.random() * 0.35})`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
      }
      for (let i = 0; i < 60; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const r = 2 + Math.random() * 9;
        ctx.fillStyle = `rgba(58,56,54,${0.12 + Math.random() * 0.15})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(200,198,192,${0.12 + Math.random() * 0.12})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }, 90, 90);
  }
  if (kind === 'mars') {
    return canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#a24d2a';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        const r = 120 + Math.random() * 70;
        const g = 55 + Math.random() * 40;
        const b = 28 + Math.random() * 24;
        ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.2 + Math.random() * 0.35})`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
      }
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(60,26,16,${0.05 + Math.random() * 0.1})`;
        ctx.beginPath();
        ctx.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 90, 90);
  }
  // herbe (Terre)
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#6d7c4e';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 7000; i++) {
      const g = 70 + Math.random() * 70;
      const r = g + 18 + Math.random() * 25;
      const b = g - 30 + Math.random() * 25;
      ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.25 + Math.random() * 0.4})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 4);
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(60,55,40,${0.06 + Math.random() * 0.08})`;
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 80, 80);
}

function padTexture(kind) {
  const base = { earth: '#a3a29d', moon: '#a4a8b0', mars: '#a5826a' }[kind] || '#a3a29d';
  const dust = { earth: 'rgba(80,74,60,0.08)', moon: 'rgba(40,40,44,0.10)', mars: 'rgba(120,52,28,0.14)' }[kind] || 'rgba(0,0,0,0.08)';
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

function disposeMaterial(m) {
  if (!m) return;
  for (const k in m) {
    const v = m[k];
    if (v && v.isTexture) v.dispose();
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

/**
 * Construit le site jouable d'un corps céleste (Terre, Lune ou Mars).
 * Retourne les objets, colliders, cellules et une méthode dispose().
 */
export function createWorld(scene, renderer, bodyId = 'earth') {
  const body = BODIES[bodyId] || BODIES.earth;
  const height = body.terrain;
  const root = new THREE.Group();
  scene.add(root);

  const colliders = [];
  const cells = [];
  let setTowerArm = () => {};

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
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 260;
  sun.shadow.camera.left = -55;
  sun.shadow.camera.right = 55;
  sun.shadow.camera.top = 55;
  sun.shadow.camera.bottom = -55;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  root.add(sun);
  root.add(sun.target);

  const hemi = new THREE.HemisphereLight(body.hemiSky, body.hemiGround, body.hemiIntensity);
  root.add(hemi);

  // ---------- Sol ----------
  const groundGeo = new THREE.PlaneGeometry(520, 520, 180, 180);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const gx = gp.getX(i);
    const gz = gp.getZ(i);
    // sous le pas de tir le sol reste à 0 : la dalle (0,3 m) le recouvre sans scintiller
    gp.setY(i, Math.hypot(gx, gz) < PAD_RADIUS + 0.6 ? 0 : height(gx, gz));
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ map: groundTexture(bodyId), roughness: 0.96, metalness: 0 }),
  );
  ground.receiveShadow = true;
  root.add(ground);

  // ---------- Pas de tir ----------
  const padMat = new THREE.MeshStandardMaterial({ map: padTexture(bodyId), roughness: 0.88, metalness: 0.02 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.7, PAD_HEIGHT, 64), padMat);
  pad.position.y = PAD_HEIGHT / 2;
  pad.receiveShadow = true;
  pad.castShadow = true;
  root.add(pad);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe8b52a, roughness: 0.7 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.0, 64), ringMat);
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

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x59616e, roughness: 0.42, metalness: 0.85 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.8 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe85a1a, roughness: 0.5, metalness: 0.3 });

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

  colliders.push({ x: 0, z: 0, r: 2.9 }); // socle de la fusée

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

    beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 2.5, roughness: 0.3,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), beaconMat);
    beacon.position.y = towerH + 0.65;
    tower.add(beacon);
    beaconLight = new THREE.PointLight(0xff2020, 0, 25, 2);
    beaconLight.position.set(0, towerH + 0.7, 0);
    tower.add(beaconLight);

    colliders.push({ x: 6.6, z: 0, r: 1.5 });
    setTowerArm = (up) => { armTarget = up ? 0.85 : 0; };
  }

  // ---------- Pupitre de lancement ----------
  const consolePos = new THREE.Vector3(5.6, 0, 9.2);
  const consoleGroup = new THREE.Group();
  consoleGroup.position.copy(consolePos);
  consoleGroup.rotation.y = Math.atan2(-consolePos.x, -consolePos.z);
  root.add(consoleGroup);

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.7), darkMetal);
  pedestal.position.y = 0.52;
  pedestal.castShadow = true;
  consoleGroup.add(pedestal);

  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x1b4b66, emissive: 0x2fc4ff, emissiveIntensity: 0.5, roughness: 0.25,
  });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.56, 0.08), screenMat);
  screen.position.set(0, 1.28, 0.08);
  screen.rotation.x = -0.55;
  screen.castShadow = true;
  consoleGroup.add(screen);

  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xff4b2b, emissive: 0xff3b1b, emissiveIntensity: 0.9, roughness: 0.3,
  });
  const bigButton = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 20), buttonMat);
  bigButton.position.set(0, 1.09, 0.36);
  consoleGroup.add(bigButton);

  const beacon2 = new THREE.PointLight(0x3cc8ff, 3, 5, 2);
  beacon2.position.set(0, 1.5, 0.4);
  consoleGroup.add(beacon2);

  colliders.push({ x: consolePos.x, z: consolePos.z, r: 0.85 });

  // ---------- Cellules ----------
  const cellSpots = [
    [-22, 14], [24, 12], [-18, -22], [16, -26], [36, -4],
  ];
  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x3a414d, roughness: 0.5, metalness: 0.7 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x35e0ff, emissive: 0x1fb8e8, emissiveIntensity: 1.9,
    roughness: 0.12, metalness: 0.25, flatShading: true,
  });
  cellSpots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, height(x, z), z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.3, 8), pedestalMat);
    base.position.y = 0.15;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 32),
      new THREE.MeshBasicMaterial({ color: 0x2fd8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.03;
    g.add(glowRing);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
    crystal.position.y = 1.35;
    crystal.scale.set(0.8, 1.25, 0.8);
    crystal.castShadow = true;
    g.add(crystal);

    const light = new THREE.PointLight(0x35d8ff, 7, 8, 2);
    light.position.y = 1.35;
    g.add(light);

    root.add(g);
    cells.push({ group: g, crystal, light, x, z, phase: i * 1.3, collected: false });
  });

  // ---------- Rochers ----------
  const rockColor = { earth: 0x77736c, moon: 0x8a8883, mars: 0x8c4a2e }[bodyId] || 0x77736c;
  const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.95, flatShading: true });
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rockCount = bodyId === 'earth' ? 46 : 42;
  for (let i = 0; i < rockCount; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 15 + rnd() * 38;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.4 + rnd() * 1.5;
    // pas de rocher juste sur une cellule
    if (cellSpots.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 3)) continue;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(x, height(x, z) + s * 0.35, z);
    rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    rock.scale.y = 0.6 + rnd() * 0.6;
    rock.castShadow = true;
    rock.receiveShadow = true;
    root.add(rock);
    if (s > 1.0) colliders.push({ x, z, r: s * 0.9 });
  }

  // ---------- Décor de la Terre : caisses ----------
  if (bodyId === 'earth') {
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
  }

  // ---------- Décor de la Lune : drapeau + antenne ----------
  if (bodyId === 'moon') {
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
    for (let i = 0; i < fpos.count; i++) {
      const fx = fpos.getX(i);
      fpos.setZ(i, Math.sin(fx * 2.6) * 0.12);
    }
    flag.geometry.computeVertexNormals();
    flag.position.set(px + 0.98, py + 2.82, pz);
    flag.rotation.y = 0.5;
    flag.castShadow = true;
    root.add(flag);
    colliders.push({ x: px, z: pz, r: 0.4 });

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
  }

  // ---------- Décor de Mars : dômes d'habitat + panneaux solaires ----------
  if (bodyId === 'mars') {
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
  }

  return {
    body,
    root,
    envMap: sky.envMap,
    fog: sky.fog,
    background: sky.background,
    sun,
    hemi,
    terrainHeight: height,
    colliders,
    cells,
    consolePos,
    screenMat,
    buttonMat,
    setTowerArm(up) { setTowerArm(up); },
    update(dt, t) {
      sky.update(t);
      for (const c of cells) {
        if (c.collected) continue;
        c.crystal.rotation.y = t * 1.8 + c.phase;
        c.crystal.position.y = 1.35 + Math.sin(t * 2.2 + c.phase) * 0.16;
        c.light.intensity = 6 + Math.sin(t * 4 + c.phase) * 1.5;
      }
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
    },
    dispose() {
      scene.remove(root);
      disposeObject(root);
      if (sky.envMap) sky.envMap.dispose();
      if (scene.environment === sky.envMap) scene.environment = null;
      scene.fog = null;
      scene.background = null;
    },
  };
}
