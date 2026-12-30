import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EARTH_PADS, PAD_HEIGHT, MOUNT_TOP } from './bodies.js';
import { ROCKETS } from './missions.js';
import { buildVehicle } from './rocket.js';

/** Mât de lancement et fusée garée sur chaque pas de tir de la Terre. */
export function buildTowers(root, colliders, parked) {
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x8a919c, roughness: 0.45, metalness: 0.75 });
  for (const pad of EARTH_PADS) {
    const rocket = ROCKETS[pad.id];
    const tx = pad.x - 16.5;
    const tz = pad.z - 12.5;
    const th = rocket.height + 9;
    const half = 2.8;
    const bars = [];
    const bar = (w, h, d, x, y, z, rx = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz));
      m.setPosition(x, y, z);
      g.applyMatrix4(m);
      bars.push(g);
    };
    for (const [bx, bz] of [[-half, -half], [half, -half], [-half, half], [half, half]]) bar(0.45, th, 0.45, bx, th / 2, bz);
    const levels = Math.floor(th / 9);
    for (let l = 0; l <= levels; l++) {
      const y = Math.min(th, l * 9);
      for (const zz of [-half, half]) bar(half * 2, 0.24, 0.24, 0, y, zz);
      for (const xx of [-half, half]) bar(0.24, 0.24, half * 2, xx, y, 0);
      if (l < levels) {
        const y2 = Math.min(th, (l + 1) * 9);
        const dy = y2 - y;
        const len = Math.hypot(half * 2, dy);
        const ang = Math.atan2(half * 2, dy);
        bar(0.2, len, 0.2, 0, (y + y2) / 2, half, 0, (l % 2 ? 1 : -1) * ang);
        bar(0.2, len, 0.2, half, (y + y2) / 2, 0, (l % 2 ? -1 : 1) * ang, 0);
      }
    }
    // bras de service vers le véhicule
    bar(13.2, 0.6, 1.8, 6.2, th * 0.74, 0);
    bar(13.2, 0.45, 1.3, 6.2, th * 0.45, 0);
    const merged = mergeGeometries(bars, false);
    bars.forEach((g) => g.dispose());
    const tower = new THREE.Mesh(merged, towerMat);
    tower.position.set(tx, PAD_HEIGHT, tz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    root.add(tower);
    // feu rouge au sommet
    const bMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 2.5, roughness: 0.3 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), bMat);
    beacon.position.set(tx, PAD_HEIGHT + th + 0.6, tz);
    root.add(beacon);
    colliders.push({ x: tx, z: tz, r: 4.2 });
    // fusée garée sur son pas de tir
    const v = buildVehicle(pad.id);
    v.group.position.set(pad.x, MOUNT_TOP, pad.z);
    root.add(v.group);
    parked.set(pad.id, v);
  }
}
