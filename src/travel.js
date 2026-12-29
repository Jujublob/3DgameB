import * as THREE from 'three';
import { makeStars, sunSprite, glowTexture, planetTexture } from './space.js';

const PLANET_RADIUS = { earth: 12, moon: 10, mars: 11.5 };
const GLOW = {
  earth: { color: 0x6fb0ff, opacity: 0.95 },
  moon: { color: 0xbcbcbc, opacity: 0.22 },
  mars: { color: 0xffa878, opacity: 0.55 },
};

/**
 * Scène de voyage interplanétaire : la fusée file vers la planète de destination,
 * qui grossit à l'écran jusqu'à remplir le ciel. La caméra est pilotée ici.
 */
export class Travel {
  constructor(scene, rocket) {
    this.scene = scene;
    this.rocket = rocket;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.stars = makeStars(4200, 950, 1.8);
    this.group.add(this.stars);

    // soleil lointain
    const sunHalo = sunSprite(260, 'rgba(255,246,228,0.35)', 'rgba(255,238,210,0.12)', 'rgba(255,230,190,0)');
    sunHalo.position.set(260, 190, -820);
    this.group.add(sunHalo);
    const sun = sunSprite(52, 'rgba(255,255,255,1)', 'rgba(255,250,238,0.9)', 'rgba(255,238,210,0)');
    sun.position.set(260, 190, -819);
    this.group.add(sun);

    // planète de destination
    this.planet = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 40),
      new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }),
    );
    this.group.add(this.planet);

    // halo d'atmosphère
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0.32)', 'rgba(255,255,255,0)'),
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        toneMapped: false,
      }),
    );
    this.group.add(this.glow);

    // lumière du soleil pour la planète et la fusée
    this.light = new THREE.DirectionalLight(0xffffff, 3.2);
    this.light.position.set(90, 60, 120);
    this.light.target = this.planet;
    this.group.add(this.light);

    this.active = false;
    this.t = 0;
    this.dur = 7;
    this.R = 10;
    this.D0 = 460;
    this._look = new THREE.Vector3();
  }

  start(destId, dur) {
    this.destId = destId;
    this.dur = dur;
    this.t = 0;
    this.active = true;
    this.group.visible = true;
    this.R = PLANET_RADIUS[destId] || 10;

    const mat = this.planet.material;
    if (mat.map) mat.map.dispose();
    mat.map = planetTexture(destId);
    mat.needsUpdate = true;
    this.planet.scale.setScalar(this.R);
    this.planet.rotation.set(0, 0, destId === 'earth' ? 0.4 : 0.15);

    const g = GLOW[destId] || GLOW.moon;
    this.glow.material.color.setHex(g.color);
    this.glow.material.opacity = g.opacity;
    this.glow.scale.setScalar(this.R * 3.3);

    // la fusée devient petite et se couche vers la planète
    const rg = this.rocket.group;
    rg.scale.setScalar(0.32);
    rg.position.set(-2.0, 1.4, 0);
    rg.rotation.set(-1.22, 0, 0);
    rg.visible = true;
    this.rocket.state = 'travel';
  }

  update(dt, camera) {
    this.t += dt;
    const p = Math.min(1, this.t / this.dur);
    const close = this.R * 1.8;
    const D = close + (this.D0 - close) * Math.pow(1 - p, 2.6);
    this.planet.position.set(0, 0, -D);
    this.planet.rotation.y += dt * 0.07;
    this.glow.position.copy(this.planet.position);

    // la fusée ondule doucement
    const rg = this.rocket.group;
    rg.position.set(-2.0 + Math.sin(this.t * 0.7) * 0.25, 1.4 + Math.sin(this.t * 0.9) * 0.18, 0);
    rg.rotation.set(-1.22 + p * 0.1, 0, Math.sin(this.t * 0.8) * 0.07);

    // caméra
    const cx = 1.1 - p * 0.7 + Math.sin(this.t * 0.45) * 0.2;
    const cy = 1.0 + p * 0.4 + Math.sin(this.t * 0.6) * 0.1;
    const cz = 15.0 - p * 2.2;
    camera.position.set(cx, cy, cz);
    this._look.set(0, 1.2, -40);
    camera.lookAt(this._look);
  }

  stop() {
    this.active = false;
    this.group.visible = false;
    this.rocket.group.position.set(0, 0, 0);
  }
}
