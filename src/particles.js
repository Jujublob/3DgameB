import * as THREE from 'three';
import { glowTexture } from './space.js';

/**
 * Particules d'atmosphère autour du joueur : poussière, sable, brume, neige de méthane.
 * cfg : { count, color, size, opacity, box:[w,h,d], vel:[x,y,z], additive, swirl }
 */
export class AtmosphereParticles {
  constructor(parent, cfg) {
    this.cfg = cfg;
    this.count = cfg.count || 0;
    this.box = cfg.box || [60, 18, 60];
    this.vel = cfg.vel || [0.4, 0, 0.1];
    this.group = new THREE.Group();
    parent.add(this.group);
    if (!this.count) return;

    const pos = new Float32Array(this.count * 3);
    const seed = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * this.box[0];
      pos[i * 3 + 1] = Math.random() * this.box[1];
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.box[2];
      seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo = geo;
    this.pos = pos;
    this.seed = seed;

    const tex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)');
    const mat = new THREE.PointsMaterial({
      map: tex,
      color: cfg.color || 0xffffff,
      size: cfg.size || 0.14,
      sizeAttenuation: true,
      transparent: true,
      opacity: cfg.opacity ?? 0.6,
      depthWrite: false,
      blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: cfg.fog !== false,
      toneMapped: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);
    this._center = new THREE.Vector3();
  }

  update(dt, t, center) {
    if (!this.count) return;
    const { box, vel, swirl } = this.cfg;
    const [w, h, d] = this.box;
    const pos = this.pos;
    const c = this._center.copy(center);
    const cx = c.x;
    const cz = c.z;
    const cy = c.y;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      let x = pos[i3];
      let y = pos[i3 + 1];
      let z = pos[i3 + 2];
      const s = this.seed[i];
      let vx = vel[0];
      let vy = vel[1];
      let vz = vel[2];
      if (swirl) {
        vx += Math.sin(t * 0.6 + s) * swirl;
        vz += Math.cos(t * 0.5 + s * 1.3) * swirl;
        vy += Math.sin(t * 0.9 + s * 0.7) * swirl * 0.35;
      }
      x += vx * dt;
      y += vy * dt;
      z += vz * dt;
      // boîte centrée sur le joueur, avec rebouclage
      const rx = x - cx;
      if (rx > w / 2) x -= w; else if (rx < -w / 2) x += w;
      const rz = z - cz;
      if (rz > d / 2) z -= d; else if (rz < -d / 2) z += d;
      const ry = y - cy;
      if (ry > h) y -= h; else if (ry < -1) y += h;
      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  dispose() {
    if (this.points) {
      this.geo.dispose();
      this.points.material.map?.dispose();
      this.points.material.dispose();
    }
    this.group.removeFromParent();
  }
}
