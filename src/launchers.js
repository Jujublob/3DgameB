import * as THREE from 'three';
import { addMesh, cyl, stageCyl, lathe, nozzle, fins } from './vehicle-kit.js';

// ---------------------------------------------------------------- Lanceurs

export function buildSaturn5(M) {
  const group = new THREE.Group();
  const R = 5.05;
  const lower = new THREE.Group();
  const upper = new THREE.Group();
  group.add(lower, upper);

  // S-IC (1er étage) : 0 → 42 m
  stageCyl(lower, R, 42, 0, M.white);
  stageCyl(lower, R + 0.03, 3.4, 0, M.black); // jupe noire
  stageCyl(lower, R + 0.03, 1.2, 36.4, M.black);
  stageCyl(lower, R + 0.03, 0.9, 23.5, M.black);
  fins(lower, M.black, R, 4, 4.6, 2.3, 0.1);
  // 5 moteurs F-1
  nozzle(lower, 1.0, 2.0, 0, 0.2, 0, M.bell);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    nozzle(lower, 0.95, 1.9, Math.cos(a) * 2.55, 0.2, Math.sin(a) * 2.55, M.bell);
  }
  // « USA » et bandes : simples liserés sombres
  stageCyl(lower, R + 0.02, 0.18, 30, M.black);

  // interstage + S-II : 42 → 71 m
  stageCyl(upper, R * 0.99, 5.4, 42, M.white);
  stageCyl(upper, R, 24.0, 47.4, M.white);
  stageCyl(upper, R + 0.03, 1.4, 69.6, M.black);
  stageCyl(upper, R + 0.03, 0.8, 52.5, M.black);
  // transition S-II → S-IVB : 71 → 74 m
  cyl(upper, 3.3, R, 3.0, 72.5, M.white);
  // S-IVB : 74 → 88 m
  stageCyl(upper, 3.3, 13.4, 74, M.white);
  stageCyl(upper, 3.32, 1.5, 85.8, M.black);
  // SLA (adaptateur du module lunaire) : 88 → 96 m
  lathe(upper, [[3.3, 88], [3.05, 92], [2.05, 96]], M.white);
  // module de commande et service (CSM) : 96 → 103,3 m
  stageCyl(upper, 2.05, 3.3, 96, M.steel);
  lathe(upper, [[2.05, 99.3], [1.7, 100.6], [1.1, 102.1], [0.45, 103.2], [0.001, 103.4]], M.steel);
  // tour de sauvetage (LES) : 103,4 → 110,6 m
  stageCyl(upper, 0.32, 4.2, 103.4, M.gray, 12);
  addMesh(upper, new THREE.ConeGeometry(0.42, 1.8, 12), M.gray, 0, 109.2, 0);
  stageCyl(upper, 0.14, 0.8, 110.0, M.black, 10);
  // 4 petites tuyères de la tour
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const n = addMesh(upper, new THREE.ConeGeometry(0.16, 0.5, 8, 1, true), M.bell, Math.cos(a) * 0.55, 106.2, Math.sin(a) * 0.55);
    n.rotation.z = Math.PI + Math.cos(a) * 0.6;
    n.rotation.x = Math.sin(a) * 0.6;
  }

  return {
    group, lower, upper, stageH: 42, height: 110.6, width: 10.1,
    flame: { y: -1.6, r: 3.2, len: 34, boosters: [] },
    plasma: { y: 101, r: 4.2 },
  };
}

export function buildStarship(M) {
  const group = new THREE.Group();
  const R = 4.5;
  const lower = new THREE.Group();
  const upper = new THREE.Group();
  group.add(lower, upper);

  // Super Heavy : 0 → 71 m
  stageCyl(lower, R, 68, 0, M.steel, 40);
  stageCyl(lower, R + 0.06, 3.0, 68, M.dark); // hot-stage ring
  stageCyl(lower, R + 0.04, 0.5, 56, M.dark);
  // grilles aérodynamiques (grid fins)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const f = addMesh(lower, new THREE.BoxGeometry(0.35, 2.4, 4.2), M.dark, Math.cos(a) * (R + 0.1), 65.5, Math.sin(a) * (R + 0.1));
    f.rotation.y = -a;
  }
  // 33 moteurs Raptor : couronne + centre (simplifiés)
  nozzle(lower, 0.62, 1.6, 0, 0.2, 0, M.bell, 14);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    nozzle(lower, 0.55, 1.5, Math.cos(a) * 1.9, 0.2, Math.sin(a) * 1.9, M.bell, 12);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    nozzle(lower, 0.5, 1.3, Math.cos(a) * 3.65, 0.25, Math.sin(a) * 3.65, M.bell, 10);
  }

  // Starship (vaisseau) : 74 → 121 m
  stageCyl(upper, R, 25, 74, M.steel, 40);
  lathe(upper, [
    [R, 99], [4.48, 101], [4.4, 104], [4.15, 108], [3.65, 112], [2.8, 115.5], [1.7, 118.3], [0.75, 120.2], [0.001, 121],
  ], M.steel, 40);
  // tuiles thermiques noires côté vent (demi-coque)
  const tiles = addMesh(
    upper,
    new THREE.CylinderGeometry(R + 0.035, R + 0.035, 34, 28, 1, true, Math.PI * 0.55, Math.PI * 0.9),
    M.tile,
    0, 93, 0,
  );
  tiles.material.side = THREE.DoubleSide;
  // volets avant et arrière
  const flapGeo = new THREE.BoxGeometry(0.28, 4.4, 5.2);
  for (const sx of [-1, 1]) {
    const af = addMesh(upper, flapGeo, M.dark, sx * (R + 0.1), 82, 0.6);
    af.rotation.z = sx * 0.08;
    const ff = addMesh(upper, new THREE.BoxGeometry(0.24, 3.2, 4.2), M.dark, sx * (R * 0.78), 110, 0.9);
    ff.rotation.x = 0.25;
  }
  // 6 moteurs Raptor du vaisseau
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    nozzle(upper, 0.6, 1.8, Math.cos(a) * 1.5, 74.4, Math.sin(a) * 1.5, M.bell, 14);
    nozzle(upper, 0.95, 2.6, Math.cos(a + Math.PI / 3) * 2.9, 74.6, Math.sin(a + Math.PI / 3) * 2.9, M.bell, 16);
  }

  return {
    group, lower, upper, stageH: 71, height: 121, width: 9,
    flame: { y: -1.6, r: 4.2, len: 42, boosters: [] },
    plasma: { y: 106, r: 4.5 },
  };
}

export function buildNTR(M) {
  const group = new THREE.Group();
  const lower = new THREE.Group();
  const boosters = new THREE.Group();
  const upper = new THREE.Group();
  group.add(lower, boosters, upper);

  // étage central orange (réservoir LH2, mousse isolante) : 0 → 64 m
  stageCyl(lower, 4.2, 64, 0, M.orange, 40);
  stageCyl(lower, 4.26, 1.6, 0, M.dark);
  stageCyl(lower, 4.24, 0.8, 30, M.dark);
  stageCyl(lower, 4.24, 0.8, 52, M.dark);
  fins(lower, M.dark, 4.2, 4, 4.5, 2.1, 0.1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    nozzle(lower, 0.7, 1.9, Math.cos(a) * 1.9, 0.2, Math.sin(a) * 1.9, M.bell);
  }
  // 2 boosters solides : 0 → 54 m
  for (const sx of [-1, 1]) {
    const bx = sx * 6.55;
    addMesh(boosters, new THREE.CylinderGeometry(1.85, 1.85, 46, 28), M.white, bx, 30, 0);
    addMesh(boosters, new THREE.CylinderGeometry(1.87, 1.87, 1.2, 28), M.black, bx, 5, 0);
    addMesh(boosters, new THREE.CylinderGeometry(1.87, 1.87, 1.2, 28), M.black, bx, 47, 0);
    addMesh(boosters, new THREE.ConeGeometry(1.85, 6.2, 28), M.white, bx, 56.1, 0);
    nozzle(boosters, 1.35, 2.4, bx, 0.2, 0, M.bell, 24);
  }

  // ICPS : 64 → 76 m
  stageCyl(upper, 2.6, 11.5, 64, M.white);
  cyl(upper, 2.6, 4.2, 1.5, 63.6, M.dark); // adaptateur
  // étage nucléaire NERVA : 76 → 94 m (réservoirs LH2 isolés, réacteur)
  stageCyl(upper, 2.85, 17, 76, M.white);
  stageCyl(upper, 2.9, 2.2, 76.3, M.gold); // protection réacteur
  stageCyl(upper, 2.88, 1.3, 86, M.gray);
  stageCyl(upper, 2.88, 1.0, 91.6, M.black);
  nozzle(upper, 1.5, 3.4, 0, 76.0, 0, M.bell, 28); // tuyère NERVA (cachée dans l'adaptateur)
  // adaptateur + Orion : 94 → 107 m
  lathe(upper, [[2.85, 94], [2.5, 97], [1.9, 99.5]], M.white);
  stageCyl(upper, 1.9, 3.0, 99.5, M.steel);
  lathe(upper, [[1.9, 102.5], [1.6, 103.8], [1.0, 105.2], [0.4, 106.3], [0.001, 106.6]], M.steel);
  // tour de sauvetage
  stageCyl(upper, 0.28, 3.6, 106.6, M.gray, 12);
  addMesh(upper, new THREE.ConeGeometry(0.36, 1.6, 12), M.gray, 0, 111.0, 0);
  // panneaux solaires Orion (déployés dans l'espace, repliés ici)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const p = addMesh(upper, new THREE.BoxGeometry(0.12, 2.6, 0.5), M.dark, Math.cos(a) * 1.98, 100.8, Math.sin(a) * 1.98);
    p.rotation.y = -a;
  }

  return {
    group, lower, upper, boosters, stageH: 64, height: 112, width: 16.8,
    flame: { y: -1.8, r: 2.4, len: 30, boosters: [{ x: -6.55, z: 0, r: 1.3, len: 26 }, { x: 6.55, z: 0, r: 1.3, len: 26 }] },
    plasma: { y: 102, r: 4.0 },
  };
}