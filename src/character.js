import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05, ...opts });
}

/**
 * Personnage stylisé (astronaute) avec animation procédurale :
 * repos, marche, course, saut, salut (wave) et cri de joie (cheer).
 * Le personnage regarde vers +Z local.
 */
export class Character {
  constructor({
    suit = 0xf26b1d,
    pants = 0x28324a,
    skin = 0xf1c27d,
    hair = 0x3a2a1a,
    accent = 0xffd166,
    boots = 0x1d2433,
    scale = 1,
  } = {}) {
    this.group = new THREE.Group();
    this.rig = new THREE.Group();
    this.group.add(this.rig);
    this.group.scale.setScalar(scale);

    const suitMat = mat(suit, { roughness: 0.55 });
    const pantsMat = mat(pants, { roughness: 0.7 });
    const skinMat = mat(skin, { roughness: 0.72 });
    const hairMat = mat(hair, { roughness: 0.8 });
    const accentMat = mat(accent, { roughness: 0.5 });
    const bootMat = mat(boots, { roughness: 0.6 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1826, roughness: 0.08, metalness: 0.85,
    });
    const badgeMat = new THREE.MeshStandardMaterial({
      color: 0x9fe9ff, emissive: 0x2bb7e6, emissiveIntensity: 0.8, roughness: 0.3,
    });

    // --- Hanches ---
    const hips = new THREE.Group();
    hips.position.y = 0.98;
    this.rig.add(hips);
    this.hips = hips;

    const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.24, 0.32, 4, 0.1), pantsMat);
    pelvis.position.y = -0.04;
    hips.add(pelvis);

    // --- Torse ---
    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.64, 0.42, 5, 0.16), suitMat);
    torso.position.y = 0.34;
    hips.add(torso);

    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), badgeMat);
    badge.position.set(0.16, 0.46, 0.215);
    hips.add(badge);

    // Sac à dos
    const pack = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.48, 0.24, 4, 0.09), accentMat);
    pack.position.set(0, 0.36, -0.32);
    hips.add(pack);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 12), bootMat);
    tank.position.set(0.14, 0.62, -0.3);
    hips.add(tank);
    const tank2 = tank.clone();
    tank2.position.x = -0.14;
    hips.add(tank2);

    // Col
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.1, 16), accentMat);
    collar.position.y = 0.68;
    hips.add(collar);

    // --- Tête ---
    const head = new THREE.Group();
    head.position.y = 0.72;
    hips.add(head);
    this.head = head;

    const skull = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.46, 0.46, 5, 0.17), skinMat);
    skull.position.y = 0.25;
    head.add(skull);

    const visor = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.16, 0.1, 4, 0.04), visorMat);
    visor.position.set(0, 0.29, 0.2);
    head.add(visor);

    const cap = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.2, 0.5, 5, 0.09), hairMat);
    cap.position.y = 0.48;
    head.add(cap);
    const brim = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.06, 0.2, 3, 0.03), hairMat);
    brim.position.set(0, 0.43, 0.3);
    head.add(brim);

    // --- Bras ---
    const makeArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.37 * side, 0.55, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 6, 12), suitMat);
      upper.position.y = -0.16;
      shoulder.add(upper);
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), accentMat);
      pad.scale.set(1, 0.85, 1);
      shoulder.add(pad);

      const elbow = new THREE.Group();
      elbow.position.y = -0.33;
      shoulder.add(elbow);
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.2, 6, 12), suitMat);
      fore.position.y = -0.15;
      elbow.add(fore);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), accentMat);
      cuff.position.y = -0.26;
      elbow.add(cuff);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), bootMat);
      hand.position.y = -0.34;
      elbow.add(hand);

      hips.add(shoulder);
      return { shoulder, elbow };
    };
    const armR = makeArm(1);
    const armL = makeArm(-1);

    // --- Jambes ---
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(0.17 * side, -0.06, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.26, 6, 12), pantsMat);
      thigh.position.y = -0.21;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.43;
      hip.add(knee);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.26, 6, 12), pantsMat);
      shin.position.y = -0.21;
      knee.add(shin);
      const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), accentMat);
      kneePad.scale.set(1, 0.8, 1);
      knee.add(kneePad);
      const foot = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.16, 0.42, 4, 0.07), bootMat);
      foot.position.set(0, -0.42, 0.08);
      knee.add(foot);

      hips.add(hip);
      return { hip, knee };
    };
    const legR = makeLeg(1);
    const legL = makeLeg(-1);

    this.parts = {
      armR, armL, legR, legL,
    };

    this.phase = 0;
    this.cur = {
      hipsY: 0.98, rigX: 0, rigZ: 0, rigYaw: 0,
      hipL: 0, hipR: 0, kneeL: 0, kneeR: 0,
      shLx: 0, shRx: 0, shLz: -0.08, shRz: 0.08,
      elL: -0.12, elR: -0.12,
      headX: 0, headY: 0,
    };
    this._target = { ...this.cur };

    this.group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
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

    // Base : repos ou marche/course
    T.hipsY = moving
      ? 0.98 + Math.abs(Math.sin(this.phase)) * 0.055 * amp - 0.02 * run
      : 0.98 + idle * 0.014;
    T.rigX = moving ? 0.05 * amp + 0.1 * run : 0.015 + idle * 0.012;
    T.rigZ = moving ? Math.sin(this.phase) * 0.035 * amp : 0;
    T.rigYaw = moving ? -s * 0.09 * amp : 0;

    T.hipL = moving ? s * (0.72 + 0.25 * run) * amp : 0.02;
    T.hipR = moving ? -s * (0.72 + 0.25 * run) * amp : 0.02;
    T.kneeL = moving ? -(0.14 + 1.05 * Math.max(0, c)) * amp : -0.04;
    T.kneeR = moving ? -(0.14 + 1.05 * Math.max(0, -c)) * amp : -0.04;

    T.shLx = moving ? -s * (0.6 + 0.4 * run) * amp : idle * 0.035;
    T.shRx = moving ? s * (0.6 + 0.4 * run) * amp : -idle * 0.035;
    T.shLz = -(0.09 + 0.1 * run) - (moving ? 0.06 * amp : 0.02 + idle * 0.015);
    T.shRz = (0.09 + 0.1 * run) + (moving ? 0.06 * amp : 0.02 + idle * 0.015);
    T.elL = moving ? -(0.3 + 0.8 * run) - 0.12 * Math.max(0, -s) * amp : -0.14 + idle * 0.03;
    T.elR = moving ? -(0.3 + 0.8 * run) - 0.12 * Math.max(0, s) * amp : -0.14 - idle * 0.03;

    T.headX = moving ? -0.06 * amp - 0.05 * run : Math.sin(time * 0.9) * 0.05;
    T.headY = moving ? Math.sin(time * 1.3) * 0.06 : Math.sin(time * 0.6) * 0.18;

    // Saut / chute
    if (!grounded) {
      const up = speed > 0 ? 1 : 1;
      T.hipL = 0.55 * up;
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

    // Salut (bras droit levé qui fait coucou)
    if (wave > 0.001) {
      const w = wave;
      const wv = Math.sin(time * 7.5);
      T.shRx = THREE.MathUtils.lerp(T.shRx, -0.25, w);
      T.shRz = THREE.MathUtils.lerp(T.shRz, 2.45 + wv * 0.32, w);
      T.elR = THREE.MathUtils.lerp(T.elR, -0.45 + wv * 0.28, w);
      T.headY = THREE.MathUtils.lerp(T.headY, 0.15, w);
      T.rigZ = THREE.MathUtils.lerp(T.rigZ, -0.05, w);
    }

    // Joie / encouragement (deux bras en l'air, petits sauts)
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

    // Lissage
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
