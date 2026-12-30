import * as THREE from 'three';
import { buildVehicle } from './vehicles.js';

export { buildVehicle };

// ======================================================================
// Particules (fumée, poussière, étincelles)
// ======================================================================

function makeSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const MAX_PARTICLES = 1200;

const PLASMA_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const PLASMA_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7);
    float flick = 0.82 + 0.18 * sin(uTime * 38.0 + vN.y * 9.0);
    vec3 c = mix(uColor, vec3(1.0, 0.96, 0.86), f * 0.55);
    gl_FragColor = vec4(c * (0.55 + f * 1.6), f * uAlpha * flick);
  }
`;

/**
 * Fusée / véhicule actif : décollage, étagement, voyage, entrée atmosphérique et atterrissage.
 */
export class Rocket {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.state = 'idle'; // idle | countdown | liftoff | gone | travel | landing
    this.typeId = null;
    this.vehicle = null;
    this.length = 20;
    this.height = 20;
    this.vel = 0;
    this.burnTime = 0;
    this.flightTime = 0;
    this.landT = 0;
    this.landDur = 5;
    this.landMode = 'retro';
    this.landEntry = false;
    this.velAcc = 0;

    // flammes (reconstruites par setType)
    this.flame = new THREE.Group();
    this.group.add(this.flame);
    this.flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

    // plasma d'entrée atmosphérique
    this.plasma = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(1.0, 0.5, 0.16) }, uAlpha: { value: 0 }, uTime: { value: 0 } },
        vertexShader: PLASMA_VERT, fragmentShader: PLASMA_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      }),
    );
    this.plasma.visible = false;
    this.group.add(this.plasma);

    this.fireLight = new THREE.PointLight(0xff8a3a, 0, 320, 2);
    this.fireLight.position.y = -3;
    this.group.add(this.fireLight);

    // ---------- Particules ----------
    const pos = new Float32Array(MAX_PARTICLES * 3);
    const sizes = new Float32Array(MAX_PARTICLES);
    const alphas = new Float32Array(MAX_PARTICLES);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3).fill(0.85), 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const smokeMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: makeSmokeTexture() }, uColor: { value: new THREE.Color(0.84, 0.85, 0.88) } },
      vertexShader: /* glsl */`
        attribute float aSize;
        attribute float aAlpha;
        attribute vec3 aColor;
        varying float vAlpha;
        varying vec3 vCol;
        void main() {
          vAlpha = aAlpha;
          vCol = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (420.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uTex;
        varying float vAlpha;
        varying vec3 vCol;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          gl_FragColor = vec4(vCol, t.a * vAlpha);
        }
      `,
      transparent: true, depthWrite: false,
    });
    this.smokeMat = smokeMat;
    this.smokePoints = new THREE.Points(geo, smokeMat);
    this.smokePoints.frustumCulled = false;
    scene.add(this.smokePoints);
    this.pPos = pos;
    this.pSizes = sizes;
    this.pAlphas = alphas;
    this.parts = [];
    for (let i = 0; i < MAX_PARTICLES; i++) this.parts.push({ life: 0, maxLife: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, a: 1, r: 1, g: 1, b: 1 });
    this.pHead = 0;
    this.pColor = new THREE.Color(0.84, 0.85, 0.88);

    this.setType('saturn5');
  }

  /** Change le véhicule (lanceur ou véhicule d'arrivée). */
  setType(id) {
    if (this.vehicle) {
      this.group.remove(this.vehicle.group);
      this.vehicle.dispose?.();
      this.vehicle = null;
    }
    const v = buildVehicle(id);
    this.vehicle = v;
    this.typeId = id;
    this.height = v.height;
    this.length = Math.max(v.height, v.width);
    this.bodyRadius = Math.max(v.width, 4) * 0.5;
    this.group.add(v.group);

    // flammes adaptées à la taille du véhicule
    this.flame.clear();
    const f = v.flame;
    const outer = new THREE.Mesh(new THREE.ConeGeometry(f.r, f.len, 24, 1, true), this.flameOuterMat);
    outer.rotation.x = Math.PI;
    outer.position.set(0, f.y - f.len / 2, 0);
    this.flame.add(outer);
    const core = new THREE.Mesh(new THREE.ConeGeometry(f.r * 0.5, f.len * 0.6, 18, 1, true), this.flameCoreMat);
    core.rotation.x = Math.PI;
    core.position.set(0, f.y - f.len * 0.3, 0);
    this.flame.add(core);
    for (const b of f.boosters || []) {
      const bo = new THREE.Mesh(new THREE.ConeGeometry(b.r, b.len, 20, 1, true), this.flameOuterMat);
      bo.rotation.x = Math.PI;
      bo.position.set(b.x, f.y - b.len / 2, b.z || 0);
      this.flame.add(bo);
    }
    this.flameBase = f;
    this.flame.visible = false;
    this.flame.scale.set(1, 1, 1);
    this.fireLight.distance = Math.max(160, f.len * 8);
    this.fireLight.position.y = f.y - 2;

    this.plasma.scale.setScalar(v.plasma.r);
    this.plasma.position.y = v.plasma.y;
    this.plasma.visible = false;
    this.plasma.material.uniforms.uAlpha.value = 0;
    this.staged = false;
    this.state = 'idle';
  }

  place(x, y, z, rotY = 0) {
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, rotY, 0);
  }

  _spawn(x, y, z, vx, vy, vz, life, s0, s1, alpha, color = null) {
    const p = this.parts[this.pHead];
    this.pHead = (this.pHead + 1) % MAX_PARTICLES;
    p.life = life; p.maxLife = life;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.s0 = s0; p.s1 = s1; p.a = alpha;
    if (color) { p.r = color[0]; p.g = color[1]; p.b = color[2]; } else { p.r = this.pColor.r; p.g = this.pColor.g; p.b = this.pColor.b; }
  }

  /** Étagement : sépare le 1er étage (et les boosters). */
  stage() {
    if (this.staged || !this.vehicle) return;
    const v = this.vehicle;
    const base = this.group.position;
    const f = this.flameBase;
    // particules de séparation
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = this.bodyRadius * (0.6 + Math.random());
      const sp = 10 + Math.random() * 22;
      this._spawn(
        base.x + Math.cos(a) * rr, base.y + 2 + Math.random() * 4, base.z + Math.sin(a) * rr,
        Math.cos(a) * sp, -6 - Math.random() * 10, Math.sin(a) * sp,
        1.6 + Math.random() * 1.6, 2.4, 10, 0.45 + Math.random() * 0.25,
      );
    }
    if (v.lower) v.lower.visible = false;
    if (v.boosters) v.boosters.visible = false;
    if (v.upper && v.stageH) {
      v.upper.position.y = (v.upper.position.y || 0) - v.stageH;
    }
    this.staged = true;
    // une seule tuyère principale après étagement
    const kids = this.flame.children;
    for (let i = 0; i < kids.length; i++) {
      if (i > 1) kids[i].visible = false;
    }
    this.flameBase = { ...f, r: f.r * 0.55, len: f.len * 0.55, y: f.y };
  }

  startCountdown() {
    this.state = 'countdown';
  }

  startLiftoff() {
    this.state = 'liftoff';
    this.vel = 0;
    this.flightTime = 0;
    this.emitAcc = 0;
  }

  /** Explosion / rentrée ratée. */
  failBurst() {
    const b = this.group.position;
    for (let i = 0; i < 150; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = Math.random() * Math.PI - Math.PI / 2;
      const sp = 8 + Math.random() * 34;
      const col = Math.random() < 0.5 ? [1.0, 0.55, 0.16] : [0.32, 0.3, 0.28];
      this._spawn(
        b.x + (Math.random() - 0.5) * 4, b.y + 2 + Math.random() * 6, b.z + (Math.random() - 0.5) * 4,
        Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + 6, Math.sin(a) * Math.cos(el) * sp,
        1.6 + Math.random() * 2.4, 4, 18 + Math.random() * 10, 0.75, col,
      );
    }
    this.flame.visible = false;
    this.plasma.visible = false;
    this.fireLight.intensity = 0;
    this.group.visible = false;
  }

  update(dt, t) {
    this.time = (this.time || 0) + dt;
    const base = this.group.position;

    if (this.state === 'liftoff') {
      this.flightTime += dt;
      this.burnTime += dt;
      // accélération réaliste simplifiée (≈ 2,2 g au départ, poussée qui croît)
      const acc = 22 + this.flightTime * 7;
      this.vel += acc * dt;
      base.y += this.vel * dt;
      const tilt = THREE.MathUtils.smoothstep(this.flightTime, 2.6, 5.4);
      this.group.rotation.z = -tilt * 0.16;
      this.group.rotation.x = Math.sin(this.flightTime * 0.9) * 0.02 * tilt;
      base.x += this.vel * dt * tilt * 0.12;

      this.flame.visible = true;
      const flick = 0.85 + Math.sin(t * 47) * 0.1 + Math.sin(t * 31) * 0.08;
      this.flame.scale.set(1 + (flick - 0.85) * 0.6, flick * (1 + Math.min(this.flightTime, 4) * 0.12), 1 + (flick - 0.85) * 0.6);
      this.fireLight.intensity = 9000 * flick * (this.bodyRadius / 5);

      // panache au sol (les 1,5 premières secondes) + traînée
      const low = base.y < 70;
      this.emitAcc += dt * (low ? 210 : 120);
      while (this.emitAcc >= 1) {
        this.emitAcc -= 1;
        if (low) {
          const a = Math.random() * Math.PI * 2;
          const r = this.bodyRadius * 0.4 + Math.random() * this.bodyRadius;
          const sp = 8 + Math.random() * 20;
          this._spawn(
            base.x + Math.cos(a) * r, 1 + Math.random() * 2, base.z + Math.sin(a) * r,
            Math.cos(a) * sp, 1 + Math.random() * 4, Math.sin(a) * sp,
            2.4 + Math.random() * 2.6, 4, 22 + Math.random() * 12, 0.5 + Math.random() * 0.3,
          );
        }
        const rr = this.bodyRadius * 0.5;
        this._spawn(
          base.x + (Math.random() - 0.5) * rr, base.y - 2 - Math.random() * 4, base.z + (Math.random() - 0.5) * rr,
          (Math.random() - 0.5) * 5, -4 - Math.random() * 4, (Math.random() - 0.5) * 5,
          1.8 + Math.random() * 2.0, 3, 14 + Math.random() * 8, 0.42 + Math.random() * 0.3,
        );
      }
      if (base.y > 900) {
        this.state = 'gone';
        this.flame.visible = false;
        this.fireLight.intensity = 0;
      }
    } else if (this.state === 'travel') {
      this.flame.visible = true;
      const flick = 0.85 + Math.sin(t * 43) * 0.1 + Math.sin(t * 29) * 0.07;
      this.flame.scale.set(0.8 + (flick - 0.85) * 0.5, flick * 1.1, 0.8 + (flick - 0.85) * 0.5);
      this.fireLight.intensity = 0;
    } else if (this.state === 'landing') {
      this.landT += dt;
      const lp = Math.min(1, this.landT / this.landDur);
      const y = this.landTo + (this.landFrom - this.landTo) * Math.pow(1 - lp, 2.3);
      base.y = y;
      const mode = this.landMode;
      const entry = this.landEntry;
      const inEntry = entry && lp < 0.46;

      // plasma d'entrée atmosphérique
      if (inEntry) {
        this.plasma.visible = true;
        const u = this.plasma.material.uniforms;
        u.uTime.value = t;
        u.uAlpha.value = 0.95 * Math.min(1, (lp / 0.08)) * Math.min(1, (0.46 - lp) / 0.12);
        this.plasma.rotation.y = t * 0.6;
        // étincelles / plasma qui file derrière
        this.emitAcc += dt * 150;
        while (this.emitAcc >= 1) {
          this.emitAcc -= 1;
          const a = Math.random() * Math.PI * 2;
          const rr = this.plasma.scale.x * (0.5 + Math.random() * 0.5);
          const col = Math.random() < 0.6 ? [1.0, 0.62, 0.22] : [1.0, 0.9, 0.7];
          this._spawn(
            base.x + Math.cos(a) * rr, base.y + this.plasma.position.y + (Math.random() - 0.5) * rr, base.z + Math.sin(a) * rr,
            Math.cos(a) * 4, 18 + Math.random() * 24, Math.sin(a) * 4,
            0.55 + Math.random() * 0.6, 2.4, 7 + Math.random() * 5, 0.7, col,
          );
        }
        this.fireLight.intensity = 2600 * (this.plasma.scale.x / 3);
        this.flame.visible = false;
      } else {
        this.plasma.visible = false;
        const chute = this.vehicle?.chute;
        if (mode === 'aero' && chute) {
          chute.visible = lp > 0.44;
          this.flame.visible = false;
          this.fireLight.intensity = 0;
        } else {
          // rétrofusée / aérostat : brûleur
          this.flame.visible = lp > 0.42 || mode !== 'aero';
          const flick = 0.85 + Math.sin(t * 47) * 0.1 + Math.sin(t * 33) * 0.07;
          const shrink = 0.5 + 0.5 * (1 - lp);
          this.flame.scale.set(shrink * (1 + (flick - 0.85) * 0.6), flick * shrink * 1.1, shrink * (1 + (flick - 0.85) * 0.6));
          this.fireLight.intensity = 2200 * flick * (0.35 + 0.65 * (1 - lp)) * (this.bodyRadius / 2.5);
          const h = y - this.landTo;
          if (h < 22 && h > 0.05 && lp > 0.25) {
            this.emitAcc += dt * 110 * (1 - h / 22);
            while (this.emitAcc >= 1) {
              this.emitAcc -= 1;
              const a = Math.random() * Math.PI * 2;
              const r = 1 + Math.random() * 4;
              const sp = 6 + Math.random() * 12;
              this._spawn(
                base.x + Math.cos(a) * r, this.landTo + 0.5 + Math.random() * 1.2, base.z + Math.sin(a) * r,
                Math.cos(a) * sp, 0.8 + Math.random() * 2.6, Math.sin(a) * sp,
                1.5 + Math.random() * 1.6, 3, 11 + Math.random() * 6, 0.34 + Math.random() * 0.22,
              );
            }
          }
        }
      }

      if (lp >= 1) {
        this.state = 'idle';
        this.flame.visible = false;
        this.plasma.visible = false;
        this.flame.scale.set(1, 1, 1);
        this.fireLight.intensity = 0;
        for (let i = 0; i < 40; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 6 + Math.random() * 12;
          const rr = 1.5 + Math.random() * 2.5;
          this._spawn(
            base.x + Math.cos(a) * rr, this.landTo + 0.4 + Math.random() * 0.8, base.z + Math.sin(a) * rr,
            Math.cos(a) * sp, 0.6 + Math.random() * 2.2, Math.sin(a) * sp,
            1.5 + Math.random() * 1.6, 3, 10 + Math.random() * 5, 0.32 + Math.random() * 0.2,
          );
        }
      }
    } else if (this.state === 'countdown') {
      // vapeur cryogénique autour du pas de tir
      this.emitAcc += dt * 26;
      while (this.emitAcc >= 1) {
        this.emitAcc -= 1;
        const a = Math.random() * Math.PI * 2;
        const rr = this.bodyRadius * 0.6;
        this._spawn(
          base.x + Math.cos(a) * rr, base.y + 2 + Math.random(), base.z + Math.sin(a) * rr,
          Math.cos(a) * (2 + Math.random() * 3), 0.6 + Math.random() * 1.5, Math.sin(a) * (2 + Math.random() * 3),
          1.8 + Math.random() * 1.4, 1.6, 7, 0.26,
        );
      }
      this.fireLight.intensity = 0;
    } else if (this.state === 'idle') {
      if (Math.random() < dt * 2 && base.y > -50) {
        const a = Math.random() * Math.PI * 2;
        const rr = this.bodyRadius * 0.7;
        this._spawn(
          base.x + Math.cos(a) * rr, base.y + 2.5, base.z + Math.sin(a) * rr,
          Math.cos(a) * 1.6, 0.8, Math.sin(a) * 1.6,
          2.2, 0.8, 4.5, 0.16,
        );
      }
    }

    // ---------- Mise à jour des particules ----------
    const pos = this.pPos;
    const sizes = this.pSizes;
    const alphas = this.pAlphas;
    const cols = this.smokePoints.geometry.attributes.aColor;
    if (!cols) {
      const arr = new Float32Array(MAX_PARTICLES * 3);
      this.smokePoints.geometry.setAttribute('aColor', new THREE.BufferAttribute(arr, 3));
    }
    const cArr = this.smokePoints.geometry.attributes.aColor.array;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.parts[i];
      const i3 = i * 3;
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 1 - Math.min(1, dt * 1.1);
        p.vz *= 1 - Math.min(1, dt * 1.1);
        p.vy += dt * 0.4;
        const k = 1 - Math.max(0, p.life / p.maxLife);
        pos[i3] = p.x;
        pos[i3 + 1] = p.y;
        pos[i3 + 2] = p.z;
        sizes[i] = p.s0 + (p.s1 - p.s0) * k;
        alphas[i] = p.a * Math.min(1, (p.life / p.maxLife) * 2.2) * Math.min(1, k * 6);
        cArr[i3] = p.r; cArr[i3 + 1] = p.g; cArr[i3 + 2] = p.b;
      } else {
        pos[i3 + 1] = -999;
        alphas[i] = 0;
        sizes[i] = 0;
      }
    }
    const geo = this.smokePoints.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
  }

  /** Couleur de la fumée / poussière (différente sur Mars, la Lune, Vénus...). */
  setSmokeColor(hex) {
    const c = new THREE.Color(hex);
    c.convertLinearToSRGB();
    this.smokeMat.uniforms.uColor.value.copy(c);
    this.pColor.copy(c);
  }

  /** Remet le véhicule au repos. */
  reset() {
    this.state = 'idle';
    this.vel = 0;
    this.burnTime = 0;
    this.flightTime = 0;
    this.landT = 0;
    this.emitAcc = 0;
    this.flame.visible = false;
    this.flame.scale.set(1, 1, 1);
    this.fireLight.intensity = 0;
    this.plasma.visible = false;
    this.plasma.material.uniforms.uAlpha.value = 0;
    this.group.rotation.set(0, 0, 0);
    this.group.visible = true;
    if (this.vehicle) {
      const v = this.vehicle;
      if (v.lower) v.lower.visible = true;
      if (v.boosters) v.boosters.visible = true;
      if (v.upper && !v.chute) v.upper.position.y = 0;
      if (v.chute) v.chute.visible = false;
      for (const k of this.flame.children) k.visible = true;
    }
    this.staged = false;
    if (this.vehicle) {
      // restaure les flammes d'origine
      const id = this.typeId;
      const pos = this.group.position.clone();
      const rot = this.group.rotation.y;
      this.setType(id);
      this.group.position.copy(pos);
      this.group.rotation.set(0, rot, 0);
    }
    for (const p of this.parts) p.life = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pPos[i * 3 + 1] = -999;
      this.pAlphas[i] = 0;
      this.pSizes[i] = 0;
    }
    const geo = this.smokePoints.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  }

  /**
   * Démarre la descente / l'entrée.
   * @param {object} o { mode: 'retro'|'aero'|'aerostat', fromY, toY, dur, entry: bool, x, z }
   */
  startLanding({ mode = 'retro', fromY = 60, toY = 0.3, dur = 5, entry = false, x = 0, z = 0 } = {}) {
    this.state = 'landing';
    this.landT = 0;
    this.landDur = dur;
    this.landFrom = fromY;
    this.landTo = toY;
    this.landMode = mode;
    this.landEntry = entry;
    this.vel = 0;
    this.emitAcc = 0;
    this.group.visible = true;
    this.group.rotation.set(0, 0, 0);
    this.group.position.set(x, fromY, z);
    this.flame.visible = false;
    this.plasma.visible = false;
  }
}
