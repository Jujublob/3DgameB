import * as THREE from 'three';
import { DECK_RADIUS } from './bodies.js';

const LOCKED = ['countdown', 'liftoff', 'travel', 'landing', 'map', 'prep', 'failed'];

/**
 * Déplacement, collisions, saut et gravité du personnage.
 * s = { pos, vel, vyState, keys, world, activity, state, camYaw, sound, player, charYaw, stepAcc }
 * charYaw et stepAcc sont lus et mis à jour dans s.
 */
export function updatePlayer(dt, t, s) {
  const { pos, vel, vyState, keys, world, activity, state, camYaw, sound, player } = s;

  // mini-jeu actif (saut en parachute) : la physique normale est remplacée
  if (activity && activity.overrideActive) {
    if (state.phase === 'explore') activity.updateOverride(dt, t, pos, keys, camYaw, player);
    return;
  }

  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const wish = new THREE.Vector3();
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) wish.add(fwd);
  if (keys.has('KeyS') || keys.has('ArrowDown')) wish.sub(fwd);
  if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(right);
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) wish.sub(right);

  const locked = LOCKED.includes(state.phase);
  const hasInput = wish.lengthSq() > 0.001 && !locked;
  if (hasInput) wish.normalize();

  // Gravité réelle de l'astre (m/s²)
  const body = world.body;
  const g = body.gravity;
  const gFactor = THREE.MathUtils.clamp(g / 9.81, 0.62, 1);

  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const maxSpeed = hasInput ? (sprint ? 9.0 : 4.6) : 0;
  const targetVx = wish.x * maxSpeed;
  const targetVz = wish.z * maxSpeed;
  const accel = (vyState.grounded ? 12 : 3.5) * gFactor;
  const k = 1 - Math.exp(-dt * accel);
  vel.x += (targetVx - vel.x) * k;
  vel.z += (targetVz - vel.z) * k;

  pos.x += vel.x * dt;
  pos.z += vel.z * dt;

  // Collisions simples (cercles) avec les objets visibles
  for (const c of world.colliders) {
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const minD = c.r + 0.45;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD * minD && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      pos.x = c.x + (dx / d) * minD;
      pos.z = c.z + (dz / d) * minD;
    }
  }

  // Aucun mur invisible sur les planètes : on marche sans limite.
  // Sur une station aérienne, seule la rambarde (visible) retient le joueur.
  if (body.station) {
    const lim = DECK_RADIUS - 0.55;
    const rr = Math.hypot(pos.x, pos.z);
    if (rr > lim) {
      pos.x *= lim / rr;
      pos.z *= lim / rr;
    }
  }

  // Saut et gravité réalistes : v = racine(2 * g * h)
  const groundY = world.terrainHeight(pos.x, pos.z);
  if (vyState.grounded && keys.has('Space') && !locked) {
    vyState.vy = Math.sqrt(2 * g * body.jumpHeight);
    vyState.grounded = false;
    sound.jump();
  }
  if (!vyState.grounded) {
    vyState.vy -= g * dt;
    vyState.y += vyState.vy * dt;
    if (vyState.y <= groundY) {
      const impact = Math.abs(vyState.vy);
      vyState.y = groundY;
      vyState.vy = 0;
      vyState.grounded = true;
      sound.land(Math.min(1, impact / 6));
    }
  } else {
    // suit le relief / le pas de tir (marche sur la dalle)
    vyState.y += (groundY - vyState.y) * (1 - Math.exp(-dt * (groundY > vyState.y ? 22 : 16)));
    if (Math.abs(vyState.y - groundY) < 0.01) vyState.y = groundY;
  }
  pos.y = vyState.y;

  // Orientation du personnage
  const speed = Math.hypot(vel.x, vel.z);
  if (speed > 0.25) {
    const targetYaw = Math.atan2(vel.x, vel.z);
    let diff = targetYaw - s.charYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    s.charYaw += diff * (1 - Math.exp(-dt * 12));
  }

  // Pas (sons synchronisés avec la marche)
  if (!locked && vyState.grounded && speed > 0.6) {
    s.stepAcc += speed * dt;
    const stride = sprint ? 2.5 : 1.85;
    if (s.stepAcc >= stride) {
      s.stepAcc = 0;
      sound.step(sprint);
    }
  } else if (speed < 0.2) {
    s.stepAcc = 1.2;
  }

  player.group.position.copy(pos);
  player.group.rotation.y = s.charYaw;
  player.update(dt, { speed, grounded: vyState.grounded, time: t });
}
