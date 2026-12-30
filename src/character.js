import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SUITS } from './missions.js';

/**
 * Astronaute réaliste en combinaison spatiale (1 unité = 1 mètre, ~1,8 m).
 * La combinaison est choisie parmi SUITS : la couleur, la visière et le sac
 * à dos changent selon l'astre (A7L doré, Z-2 Mars, cryo, Vénus...).
 * Le personnage regarde vers +Z local.
 * Animation procédurale : repos, marche, course, saut, salut (wave), joie (cheer).
 */
export class Character {
  constructor({ suitId = 'emu', scale = 0.95 } = {}) {
    this.group = new THREE.Group();
    this.rig = new THREE.Group();
    this.group.add(this.rig);
    this.group.scale.setScalar(scale);

    this.suitMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.58, metalness: 0.08 });
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0xd93b2b, roughness: 0.5, metalness: 0.2 });
    this.packMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.5, metalness: 0.35 });
    this.bootMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.65, metalness: 0.15 });
    this.hoseMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.45, metalness: 0.5 });
    this.visorMat = new THREE.MeshStandardMaterial({ color: 0x0e1c30, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.5 });
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.9, roughness: 0.3 });
    this.badgeMat = new THREE.MeshStandardMaterial({ color: 0x9fe9ff, emissive: 0x2bb7e6, emissiveIntensity: 0.8, roughness: 0.3 });

    // --- Hanches ---
    const hips = new THREE.Group();
    hips.position.y = 0.98;
    this.rig.add(hips);
    this.hips = hips;

    const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.22, 0.29, 4, 0.1), this.suitMat);
    pelvis.position.y = -0.03;
    hips.add(pelvis);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.035, 8, 24), this.trimMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.06;
    belt.scale.set(1, 0.82, 0.72);
    hips.add(belt);

    // --- Torse (combinaison gonflée) ---
    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.58, 0.38, 6, 0.17), this.suitMat);
    torso.position.y = 0.34;
    hips.add(torso);
    // module de contrôle sur la poitrine
    const chest = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.2, 0.1, 3, 0.04), this.packMat);
    chest.position.set(0, 0.4, 0.2);
    hips.add(chest);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), this.badgeMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(-0.07, 0.41, 0.253);
    hips.add(dial);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 10), this.trimMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0.08, 0.42, 0.253);
    hips.add(btn);
    // tuyaux de liaison vers le sac
    for (const sx of [-1, 1]) {
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 16, Math.PI * 0.85), this.hoseMat);
      hose.position.set(sx * 0.2, 0.47, 0.02);
      hose.rotation.set(0.2, Math.PI / 2, sx * 0.5);
      hips.add(hose);
    }

    // Sac à dos PLSS
    const pack = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.56, 0.25, 4, 0.09), this.packMat);
    pack.position.set(0, 0.36, -0.3);
    hips.add(pack);
    const vent = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.1, 0.05, 2, 0.02), this.hoseMat);
    vent.position.set(0, 0.14, -0.43);
    hips.add(vent);
    for (const sx of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.3, 4, 10), this.bootMat);
      tank.position.set(sx * 0.15, 0.42, -0.445);
      hips.add(tank);
    }
    // éclairage de casque / antenne
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), this.hoseMat);
    antenna.position.set(0.18, 0.75, -0.32);
    hips.add(antenna);

    // collier de casque
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 10, 26), this.trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.66;
    hips.add(collar);

    // --- Casque sphérique ---
    const head = new THREE.Group();
    head.position.y = 0.69;
    hips.add(head);
    this.head = head;

    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.235, 28, 20), this.suitMat);
    shell.position.y = 0.25;
    shell.scale.set(1, 1.02, 1.04);
    head.add(shell);
    // visière bombée orientée vers +Z
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.205, 28, 18), this.visorMat);
    visor.position.set(0, 0.27, 0.1);
    visor.scale.set(1.04, 0.82, 0.62);
    head.add(visor);
    // cadre de visière
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 8, 28), this.trimMat);
    rim.position.set(0, 0.27, 0.115);
    rim.scale.set(1.1, 0.88, 1);
    head.add(rim);
    // lampe frontale (côté droit du casque)
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 14), this.lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0.19, 0.4, 0.1);
    head.add(lamp);

    // --- Bras ---
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.33 * side, 0.54, 0);
      const bearing = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), this.suitMat);
      bearing.scale.set(1, 0.95, 1);
      shoulder.add(bearing);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 20), this.trimMat);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.y = -0.06;
      shoulder.add(stripe);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.2, 5, 14), this.suitMat);
      upper.position.y = -0.18;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.35;
      shoulder.add(elbow);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), this.packMat);
      elbow.add(joint);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.18, 5, 14), this.suitMat);
      fore.position.y = -0.15;
      elbow.add(fore);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.102, 0.07, 16), this.trimMat);
      cuff.position.y = -0.265;
      elbow.add(cuff);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), this.bootMat);
      glove.position.y = -0.345;
      glove.scale.set(0.95, 1.12, 0.92);
      elbow.add(glove);
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 3, 8), this.bootMat);
      thumb.position.set(-0.07 * side, -0.33, 0.05);
      thumb.rotation.z = side * 0.7;
      elbow.add(thumb);

      hips.add(shoulder);
      return { shoulder, elbow };
    };
    const armR = makeArm(1);
    const armL = makeArm(-1);

    // --- Jambes ---
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(0.155 * side, -0.07, 0);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), this.suitMat);
      hip.add(ball);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.112, 0.24, 5, 14), this.suitMat);
      thigh.position.y = -0.22;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.43;
      hip.add(knee);
      const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), this.packMat);
      knee.add(kneeJoint);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.23, 5, 14), this.suitMat);
      shin.position.y = -0.2;
      knee.add(shin);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.022, 8, 18), this.trimMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.09;
      knee.add(ring);
      // botte lunaire
      const boot = new THREE.Mesh(new RoundedBoxGeometry(0.23, 0.16, 0.4, 4, 0.07), this.bootMat);
      boot.position.set(0, -0.4, 0.07);
      knee.add(boot);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.035, 0.41), this.hoseMat);
      sole.position.set(0, -0.475, 0.07);
      knee.add(sole);

      hips.add(hip);
      return { hip, knee };
    };
    const legR = makeLeg(1);
    const legL = makeLeg(-1);

    this.parts = { armR, armL, legR, legL };

    this.phase = 0;
    this.cur = {
      hipsY: 0.98, rigX: 0, rigZ: 0, rigYaw: 0,
      hipL: 0, hipR: 0, kneeL: 0, kneeR: 0,
      shLx: 0, shRx: 0, shLz: -0.1, shRz: 0.1,
      elL: -0.16, elR: -0.16,
      headX: 0, headY: 0,
    };
    this._target = { ...this.cur };

    this.group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    this.setSuit(suitId);
  }

  /** Applique la combinaison (couleurs, visière, sac). */
  setSuit(id) {
    const s = SUITS[id] || SUITS.emu;
    const c = s.colors;
    this.suitId = s.id;
    this.suitMat.color.setHex(c.suit);
    this.trimMat.color.setHex(c.trim);
    this.packMat.color.setHex(c.pack);
    this.visorMat.color.setHex(c.visor);
    this.visorMat.metalness = c.visorMetal;
    this.hoseMat.color.setHex(c.hose);
    // combinaison lourde (Vénus) : reflets et métal plus marqués
    this.suitMat.metalness = s.id === 'venus' || s.id === 'mercury' ? 0.55 : 0.08;
    this.suitMat.roughness = s.id === 'venus' || s.id === 'mercury' ? 0.32 : 0.58;
  }

  /**
   * @param {number} dt
   * @param {object} o { speed (m/s), grounded, time, wave (0..1), cheer (0..1) }
   */
  update(dt, { speed = 0, grounded = true, time = 0, wave = 0, cheer = 0 } = {}) {
    const T = this._target;
    const amp = THREE.MathUtils.clamp(speed / 4.5, 0, 1.35);
    const run = THREE.MathUtils.clamp((speed - 5) / 3.5, 0, 1);
    const moving = amp > 0.04 && grounded;

    if (moving) this.phase += dt * (2.8 + speed * 1.35);

    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const idle = Math.sin(time * 2.1);

    T.hipsY = moving
      ? 0.98 + Math.abs(Math.sin(this.phase)) * 0.055 * amp - 0.02 * run
      : 0.98 + idle * 0.012;
    T.rigX = moving ? 0.05 * amp + 0.1 * run : 0.015 + idle * 0.012;
    T.rigZ = moving ? Math.sin(this.phase) * 0.035 * amp : 0;
    T.rigYaw = moving ? -s * 0.09 * amp : 0;

    T.hipL = moving ? s * (0.72 + 0.25 * run) * amp : 0.02;
    T.hipR = moving ? -s * (0.72 + 0.25 * run) * amp : 0.02;
    T.kneeL = moving ? -(0.14 + 1.05 * Math.max(0, c)) * amp : -0.04;
    T.kneeR = moving ? -(0.14 + 1.05 * Math.max(0, -c)) * amp : -0.04;

    T.shLx = moving ? -s * (0.6 + 0.4 * run) * amp : idle * 0.035;
    T.shRx = moving ? s * (0.6 + 0.4 * run) * amp : -idle * 0.035;
    T.shLz = -(0.1 + 0.1 * run) - (moving ? 0.06 * amp : 0.02 + idle * 0.015);
    T.shRz = (0.1 + 0.1 * run) + (moving ? 0.06 * amp : 0.02 + idle * 0.015);
    T.elL = moving ? -(0.3 + 0.8 * run) - 0.12 * Math.max(0, -s) * amp : -0.16 + idle * 0.03;
    T.elR = moving ? -(0.3 + 0.8 * run) - 0.12 * Math.max(0, s) * amp : -0.16 - idle * 0.03;

    T.headX = moving ? -0.06 * amp - 0.05 * run : Math.sin(time * 0.9) * 0.05;
    T.headY = moving ? Math.sin(time * 1.3) * 0.06 : Math.sin(time * 0.6) * 0.18;

    if (!grounded) {
      T.hipL = 0.55;
      T.kneeL = -1.05;
      T.hipR = -0.25;
      T.kneeR = -0.5;
      T.shLx = -2.3;
      T.shRx = -2.3;
      T.shLz = -0.35;
      T.shRz = 0.35;
      T.elL = -0.35;
      T.elR = -0.35;
      T.rigX = 0.06;
      T.headX = -0.1;
    }

    if (wave > 0.001) {
      const w = wave;
      const wv = Math.sin(time * 7.5);
      T.shRx = THREE.MathUtils.lerp(T.shRx, -0.25, w);
      T.shRz = THREE.MathUtils.lerp(T.shRz, 2.45 + wv * 0.32, w);
      T.elR = THREE.MathUtils.lerp(T.elR, -0.45 + wv * 0.28, w);
      T.headY = THREE.MathUtils.lerp(T.headY, 0.15, w);
      T.rigZ = THREE.MathUtils.lerp(T.rigZ, -0.05, w);
    }

    if (cheer > 0.001) {
      const ch = cheer;
      const hop = Math.abs(Math.sin(time * 7));
      T.hipsY = THREE.MathUtils.lerp(T.hipsY, 0.98 + hop * 0.16, ch);
      T.kneeL = THREE.MathUtils.lerp(T.kneeL, -0.35 - hop * 0.5, ch);
      T.kneeR = THREE.MathUtils.lerp(T.kneeR, -0.35 - hop * 0.5, ch);
      T.hipL = THREE.MathUtils.lerp(T.hipL, 0.2 + hop * 0.25, ch);
      T.hipR = THREE.MathUtils.lerp(T.hipR, 0.2 + hop * 0.25, ch);
      T.shLx = THREE.MathUtils.lerp(T.shLx, -0.2, ch);
      T.shRx = THREE.MathUtils.lerp(T.shRx, -0.2, ch);
      T.shLz = THREE.MathUtils.lerp(T.shLz, -(2.55 + Math.sin(time * 7) * 0.3), ch);
      T.shRz = THREE.MathUtils.lerp(T.shRz, 2.55 - Math.sin(time * 7) * 0.3, ch);
      T.elL = THREE.MathUtils.lerp(T.elL, -0.25, ch);
      T.elR = THREE.MathUtils.lerp(T.elR, -0.25, ch);
      T.headX = THREE.MathUtils.lerp(T.headX, -0.22, ch);
    }

    const k = 1 - Math.exp(-dt * 14);
    const C = this.cur;
    for (const key in C) C[key] += (T[key] - C[key]) * k;

    this.hips.position.y = C.hipsY;
    this.rig.rotation.x = C.rigX;
    this.rig.rotation.z = C.rigZ;
    this.rig.rotation.y = C.rigYaw;
    this.head.rotation.x = C.headX;
    this.head.rotation.y = C.headY;

    const { armL, armR, legL, legR } = this.parts;
    armL.shoulder.rotation.set(C.shLx, 0, C.shLz);
    armR.shoulder.rotation.set(C.shRx, 0, C.shRz);
    armL.elbow.rotation.x = C.elL;
    armR.elbow.rotation.x = C.elR;
    legL.hip.rotation.x = C.hipL;
    legR.hip.rotation.x = C.hipR;
    legL.knee.rotation.x = C.kneeL;
    legR.knee.rotation.x = C.kneeR;
  }
}
