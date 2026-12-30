import * as THREE from 'three';
import { CLOUD_Y } from './bodies.js';

/**
 * Jupiter : saut en parachute depuis l'aérostat.
 * On saute d'un ballon au-dessus des nuages, on se dirige avec ZQSD/WASD,
 * et on doit se poser sur la plateforme de récupération qui flotte dans les nuages.
 */
export class JupiterParachute {
  constructor({ root, height, sound, toast, spawn }) {
    this.root = root;
    this.height = height;
    this.sound = sound;
    this.toast = toast;
    this.spawn = spawn.clone();
    this.done = false;
    this.active = false;
    this.overrideActive = false;
    this._hit = 0;
    this._camYaw = 0;

    // ---------- Pont de saut sur la plateforme ----------
    const hx = 8;
    const hz = 4;
    const hy = height(hx, hz);
    this.hatch = new THREE.Vector3(hx, hy, hz);
    const hatch = new THREE.Group();
    hatch.position.copy(this.hatch);
    const metal = new THREE.MeshStandardMaterial({ color: 0x59616e, roughness: 0.42, metalness: 0.85 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1c4f66, emissive: 0x2fc4ff, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.18, 28), metal);
    base.position.y = 0.1;
    base.receiveShadow = true;
    hatch.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 32), padMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.22;
    hatch.add(ring);
    // mat du ballon de largage
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), metal);
    pole.position.set(-1.0, 1.7, -0.4);
    pole.castShadow = true;
    hatch.add(pole);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0xe8642a, roughness: 0.5, metalness: 0.1 }),
    );
    ball.position.set(-1.0, 3.6, -0.4);
    ball.castShadow = true;
    hatch.add(ball);
    // panneau
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.5, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x10243c, emissive: 0x2fc4ff, emissiveIntensity: 0.4, roughness: 0.5 }),
    );
    sign.position.set(0.2, 1.35, 0.2);
    sign.rotation.y = 0.3;
    hatch.add(sign);
    this.hatchRing = ring;
    root.add(hatch);

    // ---------- Plateforme de récupération dans les nuages ----------
    this.raft = new THREE.Vector3(34, CLOUD_Y + 0.7, 26);
    this.radius = 6.5;
    const raft = new THREE.Group();
    raft.position.copy(this.raft);
    const raftMat = new THREE.MeshStandardMaterial({ color: 0x59616e, roughness: 0.5, metalness: 0.7 });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(this.radius, this.radius + 0.5, 0.5, 40), raftMat);
    deck.position.y = -0.25;
    deck.receiveShadow = true;
    raft.add(deck);
    const target = new THREE.Mesh(
      new THREE.RingGeometry(this.radius * 0.72, this.radius * 0.86, 40),
      new THREE.MeshBasicMaterial({ color: 0x38ff9c, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    target.rotation.x = -Math.PI / 2;
    target.position.y = 0.03;
    raft.add(target);
    this.targetMat = target.material;
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(this.radius * 1.3, 0.04, 0.22), target.material);
    cross1.position.y = 0.03;
    raft.add(cross1);
    const cross2 = cross1.clone();
    cross2.rotation.y = Math.PI / 2;
    raft.add(cross2);
    // balise lumineuse pour repérer la cible depuis le ciel
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38ff9c, transparent: true, opacity: 0.2, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 90, 12, 1, true), beamMat);
    this.beam.position.y = 45;
    raft.add(this.beam);
    root.add(raft);

    // ---------- Parachute (attaché au joueur pendant la chute) ----------
    const chute = new THREE.Group();
    chute.visible = false;
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.7, metalness: 0.0, side: THREE.DoubleSide });
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.5),
      canopyMat,
    );
    canopy.position.y = 5.0;
    chute.add(canopy);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe8642a, roughness: 0.6, side: THREE.DoubleSide });
    const stripe = new THREE.Mesh(
      new THREE.SphereGeometry(4.24, 24, 6, 0, Math.PI * 2, Math.PI / 4.5, Math.PI / 7),
      stripeMat,
    );
    stripe.position.y = 5.0;
    chute.add(stripe);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xcfd6de });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lx = Math.cos(a) * 2.5;
      const lz = Math.sin(a) * 2.5;
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.9, 5), lineMat);
      line.position.set(lx, 2.6, lz);
      line.lookAt(new THREE.Vector3(lx * 1.6, 0.9, lz * 1.6));
      chute.add(line);
    }
    this.chute = chute;
    root.add(chute);
  }

  static hd(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }

  status() {
    if (this.done) return 'Jupiter : saut en parachute réussi depuis l’aérostat.';
    if (this.active) {
      const d = Math.hypot(this._px - this.raft.x, this._pz - this.raft.z);
      return `Saut en parachute : ZQSD pour te diriger · cible à ${Math.round(d)} m (anneau vert)`;
    }
    return 'Saut en parachute : rejoins le pont de saut (E), puis pose-toi sur la plateforme verte dans les nuages.';
  }

  tryInteract(pos) {
    if (this.done || this.active) return false;
    if (JupiterParachute.hd(pos.x, pos.z, this.hatch.x, this.hatch.z) > 2.9) return false;
    this.start(pos);
    return true;
  }

  start(pos) {
    this.active = true;
    this.overrideActive = true;
    this._hit = 0;
    pos.set(this.raft.x - 9, this.raft.y + 62, this.raft.z - 9);
    this._px = pos.x;
    this._pz = pos.z;
    this._vx = 0;
    this._vz = 0;
    this.chute.visible = true;
    this.chute.position.set(pos.x, pos.y - 0.8, pos.z);
    this.sound.jump();
    this.toast('Saut ! Utilise ZQSD/WASD pour te diriger vers la plateforme verte.', 3600);
  }

  /** Appelée par main à la place de la physique normale du joueur. */
  updateOverride(dt, t, pos, keys, camYaw, player) {
    this._camYaw = camYaw;
    // direction de chute : 6 m/s sous le parachute
    const fall = 6.0;
    // pilotage : ZQSD/WASD relatif à la caméra
    const fwd = { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
    const right = { x: -fwd.z, z: fwd.x };
    let wx = 0;
    let wz = 0;
    if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) { wx += fwd.x; wz += fwd.z; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { wx -= fwd.x; wz -= fwd.z; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { wx += right.x; wz += right.z; }
    if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) { wx -= right.x; wz -= right.z; }
    const wl = Math.hypot(wx, wz);
    const maxV = 10;
    const tx = wl > 0.001 ? (wx / wl) * maxV : 0;
    const tz = wl > 0.001 ? (wz / wl) * maxV : 0;
    const k = 1 - Math.exp(-dt * 3.2);
    this._vx += (tx - this._vx) * k;
    this._vz += (tz - this._vz) * k;
    pos.x += this._vx * dt + Math.sin(t * 0.9) * dt * 0.4;
    pos.z += this._vz * dt + Math.cos(t * 0.7) * dt * 0.4;
    pos.y -= fall * dt;
    this._px = pos.x;
    this._pz = pos.z;

    // orientation du personnage et du parachute
    const sp = Math.hypot(this._vx, this._vz);
    if (sp > 0.4) player.group.rotation.y = Math.atan2(this._vx, this._vz);
    player.group.position.copy(pos);
    player.update(dt, { speed: sp, grounded: false, time: t });

    this.chute.position.set(pos.x, pos.y - 0.8, pos.z);
    this.chute.rotation.z = Math.sin(t * 1.1) * 0.07;
    this.chute.rotation.x = Math.sin(t * 0.8) * 0.05;

    // atterrissage
    const dRaft = Math.hypot(pos.x - this.raft.x, pos.z - this.raft.z);
    const onRaft = dRaft <= this.radius - 0.4;
    const floor = onRaft ? this.raft.y : CLOUD_Y + 0.3;
    if (pos.y <= floor + 0.05) {
      if (onRaft) {
        this._land(true, pos, player);
      } else {
        this._land(false, pos, player);
      }
    }
  }

  _land(ok, pos, player) {
    this.active = false;
    this.overrideActive = false;
    this.chute.visible = false;
    this.sound.land(0.6);
    if (ok) {
      this.done = true;
      this.sound.arrive();
      this.toast('Atterrissage réussi sur la plateforme ! Tu as survécu à la chute dans les nuages de Jupiter.', 4600);
      this.beam.material.opacity = 0.35;
      this.targetMat.color.setHex(0x38ff9c);
    } else {
      this.sound.boom();
      this.toast('Raté ! Le vent t’a poussé hors de la plateforme. Retourne au pont de saut et réessaie.', 3600);
    }
    pos.copy(this.spawn);
    pos.y = this.height(this.spawn.x, this.spawn.z);
    player.group.position.copy(pos);
    player.group.rotation.y = Math.PI;
  }

  update(dt, t, pos, keys, camYaw, explore) {
    // animation du pont de saut et de la balise
    if (this.hatchRing) this.hatchRing.material.emissiveIntensity = 0.5 + Math.sin(t * 3.5) * 0.25;
    this.beam.rotation.y = t * 0.4;
  }
}
