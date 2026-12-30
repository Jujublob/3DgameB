import * as THREE from 'three';
import { DECK_RADIUS } from './bodies.js';

/**
 * Caméra : orbite libre (avant le clic sur Jouer), plans cinématiques (décollage,
 * atterrissage), vue depuis la tête du personnage et vue 3e personne.
 * s = { camera, world, rocket, state, player, started, firstPerson, yaw, pitch, dist, look, shake }
 */
export function updateCamera(dt, t, s) {
  const { camera, world, rocket, state, player } = s;
  if (!s.started) {
    const a = t * 0.06 + 0.6;
    camera.position.set(Math.sin(a) * 190 - 20, 55 + Math.sin(a * 0.6) * 12, Math.cos(a) * 190 + 40);
    camera.lookAt(0, 42, 0);
    return;
  }

  const rp = rocket.group.position;
  const look = s.look;

  if (state.phase === 'liftoff') {
    // Caméra cinématique au sol, loin du pas de tir (les fusées font 110 m)
    const pad = world.padPosition(state.rocketId);
    const cp = new THREE.Vector3(pad.x + 80, 24, pad.z + 168);
    camera.position.lerp(cp, 1 - Math.exp(-dt * 2.4));
    const len = rocket.length;
    const target = new THREE.Vector3(rp.x, Math.min(rp.y + len * 0.36, 300), rp.z);
    look.lerp(target, 1 - Math.exp(-dt * 5));
    s.shake = Math.max(0, s.shake - dt * 0.5);
    const sh = s.shake * s.shake * 0.9;
    camera.position.x += (Math.random() - 0.5) * sh;
    camera.position.y += (Math.random() - 0.5) * sh;
    camera.lookAt(look);
    return;
  }

  if (state.phase === 'landing') {
    // Caméra cinématique : le véhicule d'arrivée descend vers le pas de tir
    camera.position.lerp(new THREE.Vector3(48, 12, 58), 1 - Math.exp(-dt * 2.4));
    const target = new THREE.Vector3(rp.x, rp.y + (rocket.vehicle?.plasma?.y || 3), rp.z);
    look.lerp(target, 1 - Math.exp(-dt * 5));
    camera.lookAt(look);
    return;
  }

  const cp = Math.cos(s.pitch);
  const sp = Math.sin(s.pitch);

  if (s.firstPerson) {
    // Vue depuis la tête du personnage (yeux à 1,6 m du sol)
    const eye = s.look.clone();
    eye.set(player.group.position.x, player.group.position.y + 1.6, player.group.position.z);
    camera.position.copy(eye);
    look.set(eye.x - Math.sin(s.yaw) * cp, eye.y - sp, eye.z - Math.cos(s.yaw) * cp);
    camera.lookAt(look);
    player.group.visible = false;
    return;
  }
  player.group.visible = true;

  // Caméra 3e personne (centrée sur la position du joueur)
  const tx = player.group.position.x;
  const ty = player.group.position.y + 1.55;
  const tz = player.group.position.z;
  let cx = tx + Math.sin(s.yaw) * s.dist * cp;
  let cy = ty + s.dist * sp + 0.4;
  let cz = tz + Math.cos(s.yaw) * s.dist * cp;
  // sur une station aérienne, la caméra reste à l'intérieur de la rambarde
  if (world.body.station) {
    const cr = Math.hypot(cx, cz);
    const lim = DECK_RADIUS - 0.7;
    if (cr > lim) { cx *= lim / cr; cz *= lim / cr; }
  }
  const minY = world.terrainHeight(cx, cz) + 0.6;
  if (cy < minY) cy = minY;
  // si un relief (bord de cratère, colline) masque le personnage, on monte la caméra
  for (const f of [0.35, 0.6, 0.82]) {
    const sx = tx + (cx - tx) * f;
    const sz = tz + (cz - tz) * f;
    const need = ty + (world.terrainHeight(sx, sz) + 0.55 - ty) / f;
    if (cy < need) cy = need;
  }
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.exp(-dt * 14));
  look.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.exp(-dt * 18));
  camera.lookAt(look);
}
