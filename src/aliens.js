import * as THREE from 'three';

/**
 * Pluton : bats 8 extraterrestres avec ton rayon laser.
 * F (ou clic gauche quand la souris est captive) tire devant le personnage.
 * Les créatures s'approchent : si elles te touchent, elles enlèvent un point de bouclier.
 */
export class PlutoAliens {
  constructor({ root, height, camera, canvas, sound, toast }) {
    this.root = root;
    this.height = height;
    this.camera = camera;
    this.canvas = canvas;
    this.sound = sound;
    this.toast = toast;

    this.total = 8;
    this.kills = 0;
    this.shields = 3;
    this.maxShields = 3;
    this.done = false;
    this.overrideActive = false;
    this._cooldown = 0;
    this._grace = 2.0;
    this._v = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._playerPos = new THREE.Vector3();
    this._camYaw = 0;
    this.aliens = [];

    // couleur des créatures : vert vif avec reflets violets
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x39b54a, roughness: 0.55, metalness: 0.25, emissive: 0x1c7a2e, emissiveIntensity: 0.35, flatShading: true });
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0xfff36b, emissive: 0xffe94a, emissiveIntensity: 1.6, roughness: 0.2 });
    this.limbMat = new THREE.MeshStandardMaterial({ color: 0x1d5c35, roughness: 0.7, flatShading: true });

    for (let i = 0; i < 3; i++) {
      const a = this._makeAlien();
      a.group.visible = false;
      root.add(a.group);
      this.aliens.push(a);
    }

    // réticule de visée
    const cross = document.createElement('div');
    cross.style.cssText =
      'position:fixed;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;' +
      'border:2px solid rgba(120,255,170,0.9);border-radius:50%;box-shadow:0 0 8px rgba(80,255,150,0.8);' +
      'pointer-events:none;z-index:7;display:none;';
    document.body.appendChild(cross);
    this.cross = cross;

    this._onKey = (e) => {
      if (e.code === 'KeyF' && !e.repeat) this._fire();
    };
    this._onMouse = (e) => {
      if (e.button === 0 && document.pointerLockElement === canvas) this._fire();
    };
    window.addEventListener('keydown', this._onKey);
    document.addEventListener('mousedown', this._onMouse);
  }

  _makeAlien() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), this.bodyMat);
    body.position.y = 1.0;
    body.scale.set(1, 1.15, 0.9);
    body.castShadow = true;
    g.add(body);
    // tête
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), this.bodyMat);
    head.position.y = 1.95;
    head.castShadow = true;
    g.add(head);
    // deux gros yeux
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), this.eyeMat);
      eye.position.set(sx * 0.16, 2.02, 0.34);
      g.add(eye);
    }
    // antennes
    for (const sx of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.55, 6), this.limbMat);
      ant.position.set(sx * 0.22, 2.42, 0);
      ant.rotation.z = -sx * 0.35;
      g.add(ant);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), this.eyeMat);
      tip.position.set(sx * 0.32, 2.68, 0);
      g.add(tip);
    }
    // tentacules
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.55, 4, 8), this.limbMat);
      leg.position.set(Math.cos(a) * 0.4, 0.35, Math.sin(a) * 0.4);
      leg.rotation.z = Math.cos(a) * 0.5;
      leg.rotation.x = -Math.sin(a) * 0.5;
      leg.castShadow = true;
      g.add(leg);
    }
    return { group: g, x: 0, z: 0, y: 0, alive: false };
  }

  _spawn(a, px, pz, minR = 15, maxR = 24) {
    for (let tries = 0; tries < 8; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const r = minR + Math.random() * (maxR - minR);
      const x = px + Math.cos(ang) * r;
      const z = pz + Math.sin(ang) * r;
      if (Math.hypot(x, z) < 16) continue; // pas dans le pas de tir
      a.x = x;
      a.z = z;
      a.y = this.height(x, z);
      a.alive = true;
      a.group.visible = true;
      a.group.position.set(x, a.y, z);
      a.group.scale.setScalar(1);
      return;
    }
    a.x = px + minR;
    a.z = pz;
    a.y = this.height(a.x, a.z);
    a.alive = true;
    a.group.visible = true;
    a.group.position.set(a.x, a.y, a.z);
  }

  _reset() {
    this.kills = 0;
    this.shields = this.maxShields;
    this._grace = 1.6;
    for (const a of this.aliens) { a.alive = false; a.group.visible = false; }
  }

  _fire() {
    if (this.done) return;
    if (this._cooldown > 0) return;
    // seulement en exploration (pas dans la carte ni la préparation)
    if (this._explore === false) return;
    this._cooldown = 0.22;
    this.sound.ui();
    // rayon laser : touche l'alien le plus aligné devant le personnage (direction de la caméra, à l'horizontale)
    const p = this._playerPos;
    const fx = -Math.sin(this._camYaw);
    const fz = -Math.cos(this._camYaw);
    let best = null;
    let bestD = Infinity;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const dx = a.x - p.x;
      const dz = a.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1 || dist > 70) continue;
      const along = dx * fx + dz * fz;
      if (along <= 0) continue;
      const lateral = Math.hypot(dx - fx * along, dz - fz * along);
      // cône de tir : 20 % de la distance, au moins 2,2 m
      if (lateral < Math.max(2.2, along * 0.2) && lateral < bestD) {
        bestD = lateral;
        best = a;
      }
    }
    if (!best) return;
    best.alive = false;
    best.group.visible = false;
    this.kills += 1;
    this.sound.boom();
    if (this.kills >= this.total) {
      this.done = true;
      this.sound.arrive();
      this.cross.style.display = 'none';
      this.toast('Extraterrestres repoussés ! Pluton est libérée.', 4800);
      return;
    }
    this.toast(`Extraterrestre éliminé ! ${this.kills}/${this.total}.`, 1800);
    this._spawn(best, this._playerPos.x, this._playerPos.z, 18, 28);
  }

  status() {
    if (this.done) return 'Pluton : extraterrestres repoussés. Mission accomplie.';
    return `Pluton : bats les extraterrestres — ${this.kills}/${this.total} éliminés · bouclier ${this.shields}/${this.maxShields} · F ou clic : tirer`;
  }

  tryInteract() { return false; }

  update(dt, t, pos, keys, camYaw, explore) {
    this._explore = explore;
    this._camYaw = camYaw;
    if (this.cross) this.cross.style.display = (!this.done && explore) ? 'block' : 'none';
    if (this._cooldown > 0) this._cooldown -= dt;
    if (this._playerPos) this._playerPos.copy(pos);
    if (this.done || !explore) return;

    // première apparition
    if (!this.aliens[0].alive && this.kills === 0 && this.shields === this.maxShields) {
      for (const a of this.aliens) if (!a.alive) this._spawn(a, pos.x, pos.z, 17, 26);
    }
    if (this._grace > 0) {
      this._grace -= dt;
      return;
    }

    const speed = 1.8;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const dx = pos.x - a.x;
      const dz = pos.z - a.z;
      const d = Math.hypot(dx, dz) || 1;
      // approche lente vers le joueur
      if (d > 1.25) {
        a.x += (dx / d) * speed * dt;
        a.z += (dz / d) * speed * dt;
      }
      a.y = this.height(a.x, a.z);
      // petits sauts de créature
      const hop = Math.abs(Math.sin(t * 4 + a.x * 0.3)) * 0.35;
      a.group.position.set(a.x, a.y + hop, a.z);
      a.group.rotation.y = Math.atan2(dx, dz);
      a.group.rotation.z = Math.sin(t * 6 + a.z) * 0.06;

      if (d <= 1.3) {
        // attaque : un point de bouclier en moins, l'alien recule
        this.shields -= 1;
        this.sound.alarm();
        const ang = Math.random() * Math.PI * 2;
        a.x = pos.x + Math.cos(ang) * 19;
        a.z = pos.z + Math.sin(ang) * 19;
        a.y = this.height(a.x, a.z);
        a.group.position.set(a.x, a.y, a.z);
        if (this.shields <= 0) {
          this._reset();
          this.toast('Bouclier à zéro : les extraterrestres ont repris l’avantage. Recommence le combat !', 4200);
        } else {
          this.toast(`Touché ! Bouclier ${this.shields}/${this.maxShields}.`, 1800);
        }
      }
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKey);
    document.removeEventListener('mousedown', this._onMouse);
    if (this.cross && this.cross.parentNode) this.cross.parentNode.removeChild(this.cross);
    for (const a of this.aliens) a.group.removeFromParent();
  }
}
