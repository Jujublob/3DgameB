import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ======================================================================
// Véhicules 3D réalistes (1 unité = 1 mètre) :
//   lanceurs   : saturn5 (110,6 m), starship (121 m), ntr (SLS + NERVA, 115 m)
//   arriveurs  : lm, mars, venus, mercury, pluto, aerostat, capsule
// ======================================================================

export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.45, envMapIntensity: 1.0, ...o });
}

export function addMesh(parent, geo, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Cylindre vertical : centre à y, base à y - h/2. */
export function cyl(parent, rT, rB, h, y, m, seg = 36, open = false) {
  return addMesh(parent, new THREE.CylinderGeometry(rT, rB, h, seg, 1, open), m, 0, y, 0);
}

/** Étage cylindrique dont la base est à y0. */
export function stageCyl(parent, r, h, y0, m, seg = 36) {
  return cyl(parent, r, r, h, y0 + h / 2, m, seg);
}

export function lathe(parent, pts, m, seg = 40) {
  const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  return addMesh(parent, geo, m);
}

export function nozzle(parent, r, h, x, y, z, m, seg = 20) {
  return addMesh(parent, new THREE.CylinderGeometry(r * 0.45, r, h, seg, 1, true), m, x, y - h / 2, z);
}

export function makeVehicleMats() {
  return {
    white: mat(0xf2f3f5, { roughness: 0.35, metalness: 0.3 }),
    black: mat(0x15181d, { roughness: 0.5, metalness: 0.35 }),
    steel: mat(0xc2c8d0, { roughness: 0.24, metalness: 0.92 }),
    tile: mat(0x14161a, { roughness: 0.72, metalness: 0.1 }),
    orange: mat(0xd9772c, { roughness: 0.55, metalness: 0.15 }),
    gold: mat(0xc9a44a, { roughness: 0.32, metalness: 0.85 }),
    bell: mat(0x4a4f57, { roughness: 0.35, metalness: 0.9, side: THREE.DoubleSide }),
    gray: mat(0xb4b9c0, { roughness: 0.42, metalness: 0.6 }),
    dark: mat(0x24282f, { roughness: 0.5, metalness: 0.6 }),
    ablative: mat(0x5e4638, { roughness: 0.85, metalness: 0.1 }),
    cream: mat(0xd8d2c2, { roughness: 0.4, metalness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0e1a2b, roughness: 0.08, metalness: 0.9, emissive: 0x16324a, emissiveIntensity: 0.6 }),
    foil: mat(0xb98a3a, { roughness: 0.42, metalness: 0.75 }),
  };
}

export function fins(parent, m, R, count = 4, h = 4.2, w = 2.4, y0 = 0) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w, 0.25);
  shape.lineTo(w, 1.3);
  shape.lineTo(0, h);
  shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
  geo.translate(0, 0, -0.11);
  for (let i = 0; i < count; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i * Math.PI * 2) / count + Math.PI / count;
    const f = addMesh(pivot, geo, m, R - 0.05, y0, 0);
    f.rotation.z = 0;
    parent.add(pivot);
  }
}