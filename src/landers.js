import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, addMesh, cyl, stageCyl, lathe, nozzle } from './vehicle-kit.js';

// ---------------------------------------------------------------- Véhicules d'arrivée

export function legs(parent, M, radius, yTop, footR = 3.3, h = 2.2) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sx = Math.cos(a);
    const sz = Math.sin(a);
    const strut = addMesh(parent, new THREE.CylinderGeometry(0.06, 0.07, h, 10), M.gray, sx * (radius + footR) * 0.5, yTop - h * 0.35, sz * (radius + footR) * 0.5);
    strut.rotation.z = sx * 0.72;
    strut.rotation.x = -sz * 0.72;
    addMesh(parent, new THREE.CylinderGeometry(0.36, 0.4, 0.09, 16), M.gray, sx * (footR), 0.05, sz * (footR));
  }
}

export function buildLM(M) {
  const group = new THREE.Group();
  const lower = new THREE.Group();
  const upper = new THREE.Group();
  group.add(lower, upper);
  // étage de descente (octogone doré)
  stageCyl(lower, 2.15, 1.75, 1.15, M.foil, 8);
  stageCyl(lower, 2.2, 0.25, 2.72, M.gray, 8);
  nozzle(lower, 0.95, 1.15, 0, 1.2, 0, M.bell, 20);
  legs(lower, M, 1.8, 2.6, 3.1, 2.3);
  // étage de remontée
  addMesh(upper, new RoundedBoxGeometry(2.5, 1.7, 2.3, 3, 0.18), M.gray, 0, 3.85, 0);
  addMesh(upper, new RoundedBoxGeometry(1.9, 0.7, 1.8, 3, 0.14), M.white, 0, 4.9, -0.1);
  // hublots
  for (const sx of [-1, 1]) {
    addMesh(upper, new THREE.BoxGeometry(0.5, 0.42, 0.08), M.glass, sx * 0.95, 4.05, 1.12);
  }
  // antenne
  const dish = addMesh(upper, new THREE.SphereGeometry(0.65, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.3), M.white, 0.9, 5.7, -0.6);
  dish.rotation.x = Math.PI - 0.7;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    nozzle(upper, 0.16, 0.35, Math.cos(a) * 1.0, 3.2, Math.sin(a) * 1.0, M.bell, 10);
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower, upper, stageH: 0, height: 6.2, width: 6.6, flame: { y: 0.05, r: 0.85, len: 7, boosters: [] }, plasma: { y: 2.5, r: 3.0 } };
}

export function buildMarsLander(M) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  // bouclier thermique (cône avant, PICA) — en bas pendant la descente
  const shield = addMesh(upper, new THREE.ConeGeometry(2.35, 1.3, 36, 1, true), M.ablative, 0, 1.6, 0);
  shield.rotation.x = Math.PI;
  // coque arrière
  lathe(upper, [[0.001, 5.7], [1.1, 4.9], [1.9, 3.9], [2.32, 2.9], [2.35, 2.2]], M.cream, 36);
  // étage de descente (grue volante) sous la coque
  stageCyl(upper, 1.65, 1.0, 0.8, M.dark, 8);
  legs(upper, M, 1.5, 1.8, 2.7, 1.6);
  // 8 petits propulseurs d'attitude
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const n = addMesh(upper, new THREE.ConeGeometry(0.13, 0.35, 8, 1, true), M.bell, Math.cos(a) * 2.2, 3.1, Math.sin(a) * 2.2);
    n.rotation.z = Math.cos(a) * 0.9;
    n.rotation.x = -Math.sin(a) * 0.9;
  }
  // hublot + antenne
  addMesh(upper, new THREE.CylinderGeometry(0.95, 1.15, 0.4, 20), M.white, 0, 5.2, 0);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower: null, upper, stageH: 0, height: 5.8, width: 5.0, flame: { y: 0.4, r: 0.9, len: 9, boosters: [] }, plasma: { y: 2.8, r: 3.4 } };
}

export function buildVenusLander(M) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  // bouclier thermique en bas
  const shield = addMesh(upper, new THREE.ConeGeometry(1.5, 1.0, 32, 1, true), M.ablative, 0, 0.9, 0);
  shield.rotation.x = Math.PI;
  // sphère blindée
  addMesh(upper, new THREE.SphereGeometry(1.28, 32, 20), M.cream, 0, 2.15, 0);
  // couronne d'amortissement (tore)
  const ring = addMesh(upper, new THREE.TorusGeometry(1.55, 0.16, 12, 36), M.foil, 0, 1.15, 0);
  ring.rotation.x = Math.PI / 2;
  // trappe + antenne + caméra
  addMesh(upper, new THREE.CylinderGeometry(0.52, 0.58, 0.32, 20), M.gray, 0, 0.75, 0);
  addMesh(upper, new THREE.CylinderGeometry(0.05, 0.06, 1.8, 8), M.gray, 0, 4.2, 0.3);
  addMesh(upper, new THREE.CylinderGeometry(0.22, 0.22, 0.5, 16), M.steel, 0, 5.1, 0.3);
  addMesh(upper, new THREE.BoxGeometry(0.36, 0.24, 0.14), M.glass, 0, 3.0, 1.2);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower: null, upper, stageH: 0, height: 5.4, width: 3.4, flame: { y: 0.1, r: 0.6, len: 4, boosters: [] }, plasma: { y: 2.0, r: 2.1 } };
}

export function buildMercuryLander(M) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  stageCyl(upper, 1.2, 1.5, 0.9, M.gold, 8);
  stageCyl(upper, 1.24, 0.25, 2.4, M.gray, 8);
  legs(upper, M, 1.0, 2.0, 2.3, 1.8);
  // grand bouclier solaire incliné
  const shade = addMesh(upper, new THREE.CircleGeometry(2.6, 36), mat(0xf0f0ec, { roughness: 0.25, metalness: 0.7, side: THREE.DoubleSide }), 0.3, 3.9, 0);
  shade.rotation.x = -Math.PI / 2 + 0.32;
  addMesh(upper, new THREE.CylinderGeometry(0.06, 0.08, 1.4, 10), M.gray, 0, 3.0, 0);
  addMesh(upper, new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), M.gray, -0.8, 3.6, 0.4);
  const dish = addMesh(upper, new THREE.SphereGeometry(0.55, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.3), M.white, -0.8, 4.5, 0.4);
  dish.rotation.x = Math.PI - 0.6;
  addMesh(upper, new THREE.CylinderGeometry(0.2, 0.2, 0.9, 12), M.dark, 1.35, 1.3, 0);
  nozzle(upper, 0.5, 0.8, 0, 0.95, 0, M.bell);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower: null, upper, stageH: 0, height: 4.6, width: 5.2, flame: { y: 0.1, r: 0.5, len: 5, boosters: [] }, plasma: { y: 2.0, r: 2.4 } };
}

export function buildPlutoLander(M) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  stageCyl(upper, 1.25, 1.4, 0.9, M.foil, 8);
  stageCyl(upper, 1.29, 0.25, 2.3, M.white, 8);
  legs(upper, M, 1.05, 1.9, 2.3, 1.8);
  const dish = addMesh(upper, new THREE.SphereGeometry(0.95, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), M.white, 0, 3.0, 0);
  dish.rotation.x = Math.PI - 0.35;
  // générateur RTG
  const rtg = addMesh(upper, new THREE.CylinderGeometry(0.22, 0.22, 1.3, 14), M.dark, 1.5, 1.5, 0);
  rtg.rotation.z = -1.0;
  // mât + caméra
  addMesh(upper, new THREE.CylinderGeometry(0.04, 0.05, 1.2, 8), M.gray, -0.9, 3.3, 0.6);
  addMesh(upper, new THREE.BoxGeometry(0.36, 0.2, 0.22), M.glass, -0.9, 3.95, 0.6);
  nozzle(upper, 0.55, 0.9, 0, 0.95, 0, M.bell);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower: null, upper, stageH: 0, height: 4.2, width: 3.6, flame: { y: 0.05, r: 0.5, len: 5, boosters: [] }, plasma: { y: 2.0, r: 2.2 } };
}

export function buildAerostat(M, tint = 0xf2e8d8) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  const envMat = new THREE.MeshStandardMaterial({
    color: tint, roughness: 0.62, metalness: 0.05, transparent: true, opacity: 0.86,
    emissive: new THREE.Color(tint).multiplyScalar(0.22), side: THREE.DoubleSide, envMapIntensity: 0.6,
  });
  // ballon : sphère aplatie (volume H2)
  const balloon = addMesh(upper, new THREE.SphereGeometry(1, 40, 28), envMat, 0, 13.6, 0);
  balloon.scale.set(11.5, 8.2, 11.5);
  balloon.castShadow = true;
  // cerclages du ballon
  for (const yy of [8.0, 13.6, 19.2]) {
    const k = yy === 13.6 ? 11.5 : Math.sqrt(Math.max(0.05, 1 - Math.pow((yy - 13.6) / 8.2, 2))) * 11.5;
    const ring = addMesh(upper, new THREE.TorusGeometry(k + 0.05, 0.09, 8, 64), M.gray, 0, yy, 0);
    ring.rotation.x = Math.PI / 2;
  }
  // nacelle pressurisée
  addMesh(upper, new RoundedBoxGeometry(5.2, 2.9, 4.0, 4, 0.6), M.white, 0, 2.15, 0);
  addMesh(upper, new RoundedBoxGeometry(5.4, 0.32, 4.2, 3, 0.1), M.gray, 0, 3.75, 0);
  addMesh(upper, new RoundedBoxGeometry(3.8, 0.85, 0.12, 3, 0.08), M.glass, 0, 2.6, 2.02);
  addMesh(upper, new RoundedBoxGeometry(3.8, 0.85, 0.12, 3, 0.08), M.glass, 0, 2.6, -2.02);
  // patins
  for (const sx of [-1, 1]) {
    const skid = addMesh(upper, new THREE.BoxGeometry(0.4, 0.3, 5.0), M.dark, sx * 1.9, 0.2, 0);
    skid.castShadow = true;
    addMesh(upper, new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), M.gray, sx * 1.9, 0.75, 1.6);
    addMesh(upper, new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), M.gray, sx * 1.9, 0.75, -1.6);
  }
  // câbles vers le ballon
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = addMesh(upper, new THREE.CylinderGeometry(0.035, 0.035, 5.2, 6), M.dark, Math.cos(a) * 2.2, 6.3, Math.sin(a) * 2.2);
    c.rotation.z = Math.cos(a) * 0.22;
    c.rotation.x = -Math.sin(a) * 0.22;
  }
  // brûleur (petite flamme propane sous le ballon)
  const burner = addMesh(upper, new THREE.ConeGeometry(0.45, 1.8, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 5.0, 0);
  burner.rotation.x = Math.PI;
  group.traverse((o) => { if (o.isMesh && o.material !== envMat) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower: null, upper, stageH: 0, height: 23, width: 23, flame: { y: 4.0, r: 0.4, len: 2.5, boosters: [] }, plasma: { y: 13, r: 11.5 }, balloon: true };
}

export function buildCapsule(M) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  // module de commande Apollo (cône arrondi) : 0 → 3,6 m
  lathe(upper, [[1.95, 0.0], [1.95, 0.35], [1.55, 1.2], [1.0, 2.2], [0.55, 3.0], [0.3, 3.5], [0.3, 3.9]], M.steel, 40);
  stageCyl(upper, 1.96, 0.35, 0, M.dark);
  stageCyl(upper, 0.34, 0.35, 3.9, M.gray);
  // 3 parachutes (visibles après l'entrée)
  const chute = new THREE.Group();
  const chuteMat = mat(0xf4f1ea, { roughness: 0.8, metalness: 0.0, side: THREE.DoubleSide });
  const bandMat = mat(0xe0702a, { roughness: 0.8, metalness: 0.0, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), i === 0 ? bandMat : chuteMat);
    canopy.position.y = 9.5;
    g.add(canopy);
    const lineM = new THREE.LineBasicMaterial({ color: 0xd8d8d8, transparent: true, opacity: 0.7 });
    const pts = [];
    for (let k = 0; k < 8; k++) {
      const b = (k / 8) * Math.PI * 2;
      pts.push(new THREE.Vector3(0, 4.0, 0), new THREE.Vector3(Math.cos(b) * 3.4, 9.6, Math.sin(b) * 3.4));
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineM));
    chute.add(g);
  }
  chute.visible = false;
  upper.add(chute);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, lower: null, upper, chute, stageH: 0, height: 3.9, width: 4.0, flame: { y: 0.05, r: 0.5, len: 2, boosters: [] }, plasma: { y: 1.8, r: 2.3 } };
}