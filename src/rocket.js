import * as THREE from 'three';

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
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

const MAX_PARTICLES = 900;

/** Fusée réaliste stylisée avec flammes, fumée (particules) et décollage. */
export class Rocket {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.state = 'idle'; // idle | countdown | liftoff | gone
    this.vel = 0;
    this.burnTime = 0;
    this.time = 0;
    this.emitAcc = 0;

    const white = new THREE.MeshStandardMaterial({
      color: 0xf1f1f1, roughness: 0.32, metalness: 0.4, envMapIntensity: 1.1,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.45, metalness: 0.6 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xf05a1c, roughness: 0.45, metalness: 0.2 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x7d8590, roughness: 0.3, metalness: 0.95 });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x0e1a2b, roughness: 0.08, metalness: 0.9, emissive: 0x16324a, emissiveIntensity: 0.5,
    });

    const R = 1.15;
    const BODY_H = 14;

    // Corps principal
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, BODY_H, 40, 1), white);
    body.position.y = BODY_H / 2;
    this.group.add(body);

    // Ogive (lathe)
    const nosePts = [
      new THREE.Vector2(R, 0), new THREE.Vector2(R * 0.985, 0.8), new THREE.Vector2(R * 0.9, 1.7),
      new THREE.Vector2(R * 0.72, 2.6), new THREE.Vector2(R * 0.45, 3.4), new THREE.Vector2(R * 0.18, 4.0),
      new THREE.Vector2(0.001, 4.3),
    ];
    const nose = new THREE.Mesh(new THREE.LatheGeometry(nosePts, 40), white);
    nose.position.y = BODY_H;
    this.group.add(nose);

    // Bagues de couleur
    const band = (y, h, m) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, h, 40), m);
      b.position.y = y;
      this.group.add(b);
    };
    band(2.1, 0.7, orange);
    band(3.05, 0.22, dark);
    band(9.2, 0.5, dark);
    band(13.2, 0.5, orange);
    band(BODY_H + 0.05, 0.3, dark); // jonction ogive

    // Hublot
    const win = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), windowMat);
    win.rotation.x = Math.PI / 2;
    win.position.set(0, 11.0, R + 0.005);
    this.group.add(win);

    // Moteurs (tuyères)
    const nozzleGeo = new THREE.CylinderGeometry(0.42, 0.62, 0.95, 24, 1, true);
    const nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x3c4047, roughness: 0.35, metalness: 0.95, side: THREE.DoubleSide,
    });
    for (const x of [-0.5, 0.5]) {
      const n = new THREE.Mesh(nozzleGeo, nozzleMat);
      n.position.set(x, -0.48, 0);
      this.group.add(n);
    }

    // Ailerons (4)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(1.25, -0.25);
    finShape.lineTo(1.25, 0.55);
    finShape.lineTo(0, 3.4);
    finShape.lineTo(0, 0);
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: false });
    finGeo.translate(0, 0, -0.07);
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
      const fin = new THREE.Mesh(finGeo, dark);
      fin.position.x = R - 0.02;
      fin.position.y = 0.1;
      pivot.add(fin);
      this.group.add(pivot);
    }

    // Boosters latéraux
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 7.2, 28), white);
      b.position.set(side * 1.72, 3.7, 0);
      this.group.add(b);
      const bn = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 28), orange);
      bn.position.set(side * 1.72, 8.05, 0);
      this.group.add(bn);
      const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.512, 0.512, 0.4, 28), dark);
      bb.position.set(side * 1.72, 0.6, 0);
      this.group.add(bb);
      const bnoz = new THREE.Mesh(nozzleGeo, nozzleMat);
      bnoz.scale.set(0.72, 0.72, 0.72);
      bnoz.position.set(side * 1.72, -0.35, 0);
      this.group.add(bnoz);
    }

    // Flammes
    this.flame = new THREE.Group();
    this.flame.position.y = -0.6;
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff9a2e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xcfe8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.75, 5.5, 20, 1, true), outerMat);
    outer.rotation.x = Math.PI;
    outer.position.y = -2.75;
    this.flame.add(outer);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.4, 3.0, 16, 1, true), innerMat);
    inner.rotation.x = Math.PI;
    inner.position.y = -1.5;
    this.flame.add(inner);
    // flammes des boosters
    for (const side of [-1, 1]) {
      const bf = new THREE.Mesh(new THREE.ConeGeometry(0.33, 3.2, 16, 1, true), outerMat);
      bf.rotation.x = Math.PI;
      bf.position.set(side * 1.72, -1.6, 0);
      this.flame.add(bf);
    }
    this.flame.visible = false;
    this.group.add(this.flame);

    this.fireLight = new THREE.PointLight(0xff8a3a, 0, 80, 2);
    this.fireLight.position.y = -2;
    this.group.add(this.fireLight);

    this.group.traverse((o) => {
      if (o.isMesh && o.material !== outerMat && o.material !== innerMat) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    // ---------- Particules de fumée ----------
    this.scene = scene;
    const pos = new Float32Array(MAX_PARTICLES * 3);
    const sizes = new Float32Array(MAX_PARTICLES);
    const alphas = new Float32Array(MAX_PARTICLES);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

    const smokeMat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: makeSmokeTexture() }, uColor: { value: new THREE.Color(0.84, 0.85, 0.88) } },
      vertexShader: /* glsl */`
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (420.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uTex;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          gl_FragColor = vec4(uColor, t.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.smokeMat = smokeMat;
    this.smokePoints = new THREE.Points(geo, smokeMat);
    this.smokePoints.frustumCulled = false;
    scene.add(this.smokePoints);

    this.pPos = pos;
    this.pSizes = sizes;
    this.pAlphas = alphas;
    this.parts = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.parts.push({ life: 0, maxLife: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, a: 1 });
    }
    this.pHead = 0;
  }

  _spawn(x, y, z, vx, vy, vz, life, s0, s1, alpha) {
    const p = this.parts[this.pHead];
    this.pHead = (this.pHead + 1) % MAX_PARTICLES;
    p.life = life;
    p.maxLife = life;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.s0 = s0; p.s1 = s1; p.a = alpha;
  }

  update(dt, t) {
    this.time += dt;
    const burning = this.state === 'liftoff' || (this.state === 'countdown' && this.burnTime > 0);
    // Note : pendant le compte à rebours, seuls des jets de vapeur sortent (pas de feu).
    const alt = this.group.position.y - 1.1;

    if (this.state === 'liftoff') {
      this.burnTime += dt;
      this.vel += (5.5 + this.burnTime * 5.2) * dt;
      this.group.position.y += this.vel * dt;
      // Légère inclinaison après quelques secondes
      const tilt = THREE.MathUtils.smoothstep(this.burnTime, 2.2, 7.5);
      this.group.rotation.z = -tilt * 0.2;
      this.group.rotation.x = Math.sin(this.burnTime * 0.9) * 0.02 * tilt;
      this.group.position.x += this.vel * dt * tilt * 0.18;

      // Flammes
      this.flame.visible = true;
      const flick = 0.85 + Math.sin(t * 47) * 0.1 + Math.sin(t * 31) * 0.08;
      this.flame.scale.set(1 + (flick - 0.85) * 0.6, flick * (1 + Math.min(this.burnTime, 5) * 0.12), 1 + (flick - 0.85) * 0.6);
      this.fireLight.intensity = 900 * flick;

      // Fumée : beaucoup au sol, puis traînée
      const rate = alt < 12 ? 170 : 110;
      this.emitAcc += dt * rate;
      const baseY = this.group.position.y - 1.2;
      while (this.emitAcc >= 1) {
        this.emitAcc -= 1;
        if (alt < 16) {
          // panache au sol qui s'étale
          const a = Math.random() * Math.PI * 2;
          const r = 0.5 + Math.random() * 1.6;
          const sp = 5 + Math.random() * 11;
          this._spawn(
            this.group.position.x + Math.cos(a) * r,
            0.5 + Math.random() * 1.2,
            this.group.position.z + Math.sin(a) * r,
            Math.cos(a) * sp, 0.8 + Math.random() * 2.5, Math.sin(a) * sp,
            2.2 + Math.random() * 2.2, 2.2, 11 + Math.random() * 6, 0.5 + Math.random() * 0.3,
          );
        }
        // traînée sous la fusée
        this._spawn(
          this.group.position.x + (Math.random() - 0.5) * 1.6,
          baseY - Math.random() * 2,
          this.group.position.z + (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 4, -3 - Math.random() * 3, (Math.random() - 0.5) * 4,
          1.6 + Math.random() * 1.8, 1.8, 7 + Math.random() * 5, 0.45 + Math.random() * 0.3,
        );
      }

      if (this.group.position.y > 190) {
        this.state = 'gone';
        this.flame.visible = false;
        this.fireLight.intensity = 0;
      }
    } else if (this.state === 'travel') {
      // Voyage interplanétaire : la position est pilotée par la scène de voyage
      this.flame.visible = true;
      const flick = 0.85 + Math.sin(t * 43) * 0.1 + Math.sin(t * 29) * 0.07;
      this.flame.scale.set(1 + (flick - 0.85) * 0.6, flick * 1.3, 1 + (flick - 0.85) * 0.6);
      this.fireLight.intensity = 0;
    } else if (this.state === 'landing') {
      // Atterrissage : descente freinée par le moteur, puis contact au sol
      this.burnTime += dt;
      const lp = Math.min(1, this.burnTime / this.landDur);
      const y = this.landTo + (this.landFrom - this.landTo) * Math.pow(1 - lp, 2.4);
      this.group.position.y = y;
      this.flame.visible = true;
      const flick = 0.85 + Math.sin(t * 47) * 0.1 + Math.sin(t * 33) * 0.07;
      const shrink = 0.55 + 0.45 * (1 - lp);
      this.flame.scale.set(shrink * (1 + (flick - 0.85) * 0.6), flick * shrink * 1.15, shrink * (1 + (flick - 0.85) * 0.6));
      this.fireLight.intensity = 260 * flick * (0.35 + 0.65 * (1 - lp));
      const h = y - this.landTo;
      if (h < 14 && h > 0.05 && lp > 0.2) {
        this.emitAcc += dt * 90 * (1 - h / 14);
        while (this.emitAcc >= 1) {
          this.emitAcc -= 1;
          const a = Math.random() * Math.PI * 2;
          const r = 0.6 + Math.random() * 2.4;
          const sp = 4 + Math.random() * 9;
          this._spawn(
            this.group.position.x + Math.cos(a) * r,
            this.landTo + 0.4 + Math.random() * 1.0,
            this.group.position.z + Math.sin(a) * r,
            Math.cos(a) * sp, 0.6 + Math.random() * 2.2, Math.sin(a) * sp,
            1.4 + Math.random() * 1.4, 1.4, 5 + Math.random() * 3, 0.32 + Math.random() * 0.22,
          );
        }
      }
      if (lp >= 1) {
        this.state = 'idle';
        this.flame.visible = false;
        this.flame.scale.set(1, 1, 1);
        this.fireLight.intensity = 0;
        for (let i = 0; i < 36; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 5 + Math.random() * 10;
          const rr = 1.2 + Math.random() * 1.4;
          this._spawn(
            Math.cos(a) * rr, this.landTo + 0.4 + Math.random() * 0.8, Math.sin(a) * rr,
            Math.cos(a) * sp, 0.5 + Math.random() * 2, Math.sin(a) * sp,
            1.4 + Math.random() * 1.4, 1.6, 6 + Math.random() * 3, 0.3 + Math.random() * 0.2,
          );
        }
      }
    } else if (this.state === 'countdown') {
      // Petits jets de vapeur autour de la base
      this.emitAcc += dt * 14;
      while (this.emitAcc >= 1) {
        this.emitAcc -= 1;
        const a = Math.random() * Math.PI * 2;
        this._spawn(
          Math.cos(a) * 1.5, 1.3 + Math.random() * 0.5, Math.sin(a) * 1.5,
          Math.cos(a) * (1 + Math.random() * 2), 0.4 + Math.random(), Math.sin(a) * (1 + Math.random() * 2),
          1.4 + Math.random(), 0.7, 3.2, 0.28,
        );
      }
      this.crackle(t);
    } else if (this.state === 'idle') {
      if (Math.random() < dt * 3) {
        const a = Math.random() * Math.PI * 2;
        this._spawn(
          Math.cos(a) * 1.6, 1.4, Math.sin(a) * 1.6,
          Math.cos(a) * 1.2, 0.5, Math.sin(a) * 1.2,
          1.8, 0.5, 2.4, 0.2,
        );
      }
    }
    void burning;

    // Mise à jour des particules
    const pos = this.pPos;
    const sizes = this.pSizes;
    const alphas = this.pAlphas;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.parts[i];
      const i3 = i * 3;
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 1 - Math.min(1, dt * 1.2);
        p.vz *= 1 - Math.min(1, dt * 1.2);
        p.vy += dt * 0.5;
        const k = 1 - Math.max(0, p.life / p.maxLife);
        pos[i3] = p.x;
        pos[i3 + 1] = p.y;
        pos[i3 + 2] = p.z;
        sizes[i] = p.s0 + (p.s1 - p.s0) * k;
        alphas[i] = p.a * Math.min(1, (p.life / p.maxLife) * 2.2) * Math.min(1, k * 6);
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
  }

  /** Couleur de la fumée / poussière (différente sur Mars et la Lune). */
  setSmokeColor(hex) {
    const c = new THREE.Color(hex);
    c.convertLinearToSRGB();
    this.smokeMat.uniforms.uColor.value.copy(c);
  }

  /** Remet la fusée à l'état repos, posée sur le pas de tir. */
  reset() {
    this.state = 'idle';
    this.vel = 0;
    this.burnTime = 0;
    this.emitAcc = 0;
    this.flame.visible = false;
    this.flame.scale.set(1, 1, 1);
    this.fireLight.intensity = 0;
    this.group.rotation.set(0, 0, 0);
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

  /** Démarre une descente motorée de fromY jusqu'à toY. */
  startLanding(fromY, toY, dur = 5) {
    this.state = 'landing';
    this.burnTime = 0;
    this.landDur = dur;
    this.landFrom = fromY;
    this.landTo = toY;
    this.vel = 0;
    this.emitAcc = 0;
    this.group.rotation.set(0, 0, 0);
    this.group.position.set(0, fromY, 0);
    this.flame.visible = true;
  }

  /** Petites étincelles / vibrations pendant le compte à rebours (sans feu). */
  crackle(t) {
    this.fireLight.intensity = 0;
    void t;
  }
}
