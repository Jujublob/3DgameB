import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const PAD_RADIUS = 10.4;
export const PAD_HEIGHT = 0.3;
export const MOUNT_TOP = PAD_HEIGHT + 0.8; // 1.1 : la fusée est posée ici

/** Hauteur du sol en (x, z). */
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r < PAD_RADIUS) return PAD_HEIGHT;
  if (r < 56) return 0;
  const t = THREE.MathUtils.smoothstep(r, 56, 135);
  const h = (Math.sin(x * 0.05) * Math.cos(z * 0.045) + Math.sin(r * 0.07) * 0.55 + 1.4) * 12;
  return Math.max(0, h * t);
}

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

function groundTexture() {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#6d7c4e';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 7000; i++) {
      const g = 70 + Math.random() * 70;
      const r = g + 18 + Math.random() * 25;
      const b = g - 30 + Math.random() * 25;
      ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.25 + Math.random() * 0.4})`;
      const x = Math.random() * s;
      const y = Math.random() * s;
      const w = 1 + Math.random() * 3;
      ctx.fillRect(x, y, w, w + Math.random() * 2);
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(60,55,40,${0.06 + Math.random() * 0.08})`;
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 80, 80);
}

function concreteTexture() {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#a3a29d';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4500; i++) {
      const v = 120 + Math.random() * 80;
      ctx.fillStyle = `rgba(${v | 0},${v | 0},${(v - 4) | 0},${0.15 + Math.random() * 0.3})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    ctx.strokeStyle = 'rgba(70,70,70,0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (s / 4) * i);
      ctx.lineTo(s, (s / 4) * i);
      ctx.stroke();
    }
  }, 6, 6);
}

export function createWorld(scene, renderer) {
  const colliders = [];
  const cells = [];

  // ---------- Ciel + environnement PBR ----------
  const sky = new Sky();
  sky.scale.setScalar(450);
  const skyU = sky.material.uniforms;
  skyU.turbidity.value = 5.5;
  skyU.rayleigh.value = 1.4;
  skyU.mieCoefficient.value = 0.004;
  skyU.mieDirectionalG.value = 0.82;

  const sunDir = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - 27),
    THREE.MathUtils.degToRad(135),
  );
  skyU.sunPosition.value.copy(sunDir);
  scene.add(sky);

  // Carte d'environnement PBR calculée à partir du ciel seul
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const skyEnv = new Sky();
  skyEnv.scale.setScalar(450);
  for (const key of Object.keys(skyU)) skyEnv.material.uniforms[key].value = skyU[key].value;
  envScene.add(skyEnv);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  scene.fog = new THREE.Fog(0xb9cfe3, 70, 360);

  // ---------- Lumières ----------
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.4);
  sun.position.copy(sunDir).multiplyScalar(110);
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
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xa8c8ff, 0x5a4a35, 0.75);
  scene.add(hemi);

  // ---------- Sol ----------
  const groundGeo = new THREE.PlaneGeometry(520, 520, 170, 170);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const gx = gp.getX(i);
    const gz = gp.getZ(i);
    // sous le pas de tir le sol reste à 0 : la dalle (0,3 m) le recouvre sans scintiller
    gp.setY(i, Math.hypot(gx, gz) < PAD_RADIUS + 0.8 ? 0 : terrainHeight(gx, gz));
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.96, metalness: 0 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- Pas de tir ----------
  const concrete = concreteTexture();
  const padMat = new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.88, metalness: 0.02 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.7, PAD_HEIGHT, 64), padMat);
  pad.position.y = PAD_HEIGHT / 2;
  pad.receiveShadow = true;
  pad.castShadow = true;
  scene.add(pad);

  // Marques jaunes sur la piste
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe8b52a, roughness: 0.7 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.0, 64), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = PAD_HEIGHT + 0.005;
  scene.add(ring);

  // Fosse de flammes (disque sombre) et socle
  const trench = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 40),
    new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 }),
  );
  trench.rotation.x = -Math.PI / 2;
  trench.position.y = PAD_HEIGHT + 0.006;
  scene.add(trench);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x59616e, roughness: 0.42, metalness: 0.85 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.8 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe85a1a, roughness: 0.5, metalness: 0.3 });

  const mount = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 0.8, 32), darkMetal);
  mount.position.y = PAD_HEIGHT + 0.4;
  mount.castShadow = true;
  mount.receiveShadow = true;
  scene.add(mount);
  const mountRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 12, 40), metalMat);
  mountRing.rotation.x = Math.PI / 2;
  mountRing.position.y = MOUNT_TOP;
  scene.add(mountRing);

  // Béquilles du socle
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.6), metalMat);
    strut.position.set(Math.cos(a) * 2.2, PAD_HEIGHT + 0.2, Math.sin(a) * 2.2);
    strut.rotation.y = -a + Math.PI / 2;
    strut.castShadow = true;
    scene.add(strut);
  }

  // ---------- Tour de lancement ----------
  const tower = new THREE.Group();
  tower.position.set(6.6, 0, 0);
  scene.add(tower);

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
    // diagonales décoratives
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.9, 0.12), towerMat);
    diag.position.set(-half, y + 1.4, 0);
    diag.rotation.x = 0.72;
    tower.add(diag);
  }
  // Plateforme en haut
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), towerMat);
  top.position.y = towerH + 0.15;
  top.castShadow = true;
  tower.add(top);

  // Bras de service (rétractable)
  const armPivot = new THREE.Group();
  armPivot.position.set(-half, 13.4, 0);
  tower.add(armPivot);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 1.3), metalMat);
  arm.position.x = -2.3;
  arm.castShadow = true;
  armPivot.add(arm);
  const armTip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.4), orangeMat);
  armTip.position.x = -4.4;
  armPivot.add(armTip);
  let armTarget = 0;
  let armAngle = 0;

  // Balise rouge clignotante
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 2.5, roughness: 0.3,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), beaconMat);
  beacon.position.y = towerH + 0.65;
  tower.add(beacon);
  const beaconLight = new THREE.PointLight(0xff2020, 0, 25, 2);
  beaconLight.position.set(0, towerH + 0.7, 0);
  tower.add(beaconLight);

  colliders.push({ x: 6.6, z: 0, r: 1.5 });
  colliders.push({ x: 0, z: 0, r: 2.9 }); // socle de la fusée

  // ---------- Pupitre de lancement ----------
  const consolePos = new THREE.Vector3(5.6, 0, 9.2);
  const consoleGroup = new THREE.Group();
  consoleGroup.position.copy(consolePos);
  consoleGroup.rotation.y = Math.atan2(-consolePos.x, -consolePos.z);
  scene.add(consoleGroup);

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

  // ---------- Cellules d'énergie ----------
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
    g.position.set(x, terrainHeight(x, z), z);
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

    scene.add(g);
    cells.push({ group: g, crystal, light, x, z, phase: i * 1.3, collected: false });
  });

  // ---------- Rochers et caisses décoratifs ----------
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.95, flatShading: true });
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 15 + rnd() * 38;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.4 + rnd() * 1.5;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(x, terrainHeight(x, z) + s * 0.35, z);
    rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    rock.scale.y = 0.6 + rnd() * 0.6;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    if (s > 1.0) colliders.push({ x, z, r: s * 0.9 });
  }

  // Quelques caisses près du pas de tir
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb9803f, roughness: 0.8 });
  const crateSpots = [[-12.5, 6.2, 1.3, 0.3], [-13.6, 7.6, 1.0, -0.4], [-11.8, 8.0, 0.9, 0.9], [11.5, -6.5, 1.2, 0.2]];
  for (const [x, z, s, ry] of crateSpots) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    crate.position.set(x, terrainHeight(x, z) + s / 2, z);
    crate.rotation.y = ry;
    crate.castShadow = true;
    crate.receiveShadow = true;
    scene.add(crate);
    colliders.push({ x, z, r: s * 0.7 });
  }

  return {
    sun,
    colliders,
    cells,
    consolePos,
    screenMat,
    buttonMat,
    armPivot,
    setTowerArm(up) { armTarget = up ? 0.85 : 0; },
    update(dt, t) {
      // Cellules : flottement + rotation
      for (const c of cells) {
        if (c.collected) continue;
        c.crystal.rotation.y = t * 1.8 + c.phase;
        c.crystal.position.y = 1.35 + Math.sin(t * 2.2 + c.phase) * 0.16;
        c.light.intensity = 6 + Math.sin(t * 4 + c.phase) * 1.5;
      }
      // Balise de la tour
      const blink = Math.max(0, Math.sin(t * 4.2));
      beaconMat.emissiveIntensity = 0.6 + blink * 3.5;
      beaconLight.intensity = blink * 40;

      // Bras de service
      armAngle += (armTarget - armAngle) * (1 - Math.exp(-dt * 1.6));
      armPivot.rotation.z = armAngle;

      // Écran du pupitre
      screenMat.emissiveIntensity = 0.55 + Math.sin(t * 3) * 0.2;
    },
  };
}
