import * as THREE from 'three';
import { makeStars, sunSprite, glowTexture, planetTexture, ringMesh } from './space.js';
import { BODIES } from './bodies.js';

// Taille relative réelle un peu compressée (pour que Jupiter reste cadrable à l'écran).
const sceneRadius = (diameterKm) => 6.5 * Math.pow(diameterKm / 12742, 0.42);

const ATMO_VERT = /* glsl */`
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const ATMO_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
    gl_FragColor = vec4(uColor, f * uStrength);
  }
`;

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

    // planète + atmosphère translucide + anneaux + halo
    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    this.planet = new THREE.Mesh(
      new THREE.SphereGeometry(1, 72, 48),
      new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }),
    );
    this.bodyGroup.add(this.planet);

    this.atmo = new THREE.Mesh(
      new THREE.SphereGeometry(1.045, 64, 40),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0x6aa8ff) }, uStrength: { value: 0.8 } },
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.bodyGroup.add(this.atmo);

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
    this.bodyGroup.add(this.glow);

    this.ring = null;

    // lumière du soleil pour la planète et la fusée
    this.light = new THREE.DirectionalLight(0xffffff, 3.4);
    this.light.position.set(90, 60, 90);
    this.light.target = this.bodyGroup;
    this.group.add(this.light);

    // traînées de vitesse (flou de mouvement)
    const STREAKS = 150;
    this.streakCount = STREAKS;
    const sp = new Float32Array(STREAKS * 6);
    this.streakData = [];
    for (let i = 0; i < STREAKS; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.6 + Math.random() * 11;
      const x = Math.cos(a) * r;
      const y = 1.1 + Math.sin(a) * r * 0.65;
      const z = -100 + Math.random() * 118;
      const len = 2.5 + Math.random() * 6;
      sp[i * 6] = x; sp[i * 6 + 1] = y; sp[i * 6 + 2] = z;
      sp[i * 6 + 3] = x; sp[i * 6 + 4] = y; sp[i * 6 + 5] = z - len;
      this.streakData.push({ x, y, len, sp: 0.7 + Math.random() * 0.8 });
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.streakGeo = sg;
    this.streakPos = sp;
    this.streaks = new THREE.LineSegments(
      sg,
      new THREE.LineBasicMaterial({
        color: 0xcfe6ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }),
    );
    this.streaks.frustumCulled = false;
    this.group.add(this.streaks);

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
    const body = BODIES[destId] || BODIES.earth;
    const R = sceneRadius(body.diameterKm);
    this.R = R;
    this.D0 = 150 + R * 16;

    const mat = this.planet.material;
    mat.map = planetTexture(destId);
    mat.color.setHex(body.travelGlow.color).lerp(new THREE.Color(0xffffff), 0.55);
    mat.needsUpdate = true;
    this.bodyGroup.scale.setScalar(R);
    this.planet.rotation.set(0.12, 0, destId === 'earth' ? 0.4 : 0.15);

    const atmo = body.travelGlow;
    this.atmo.material.uniforms.uColor.value.setHex(atmo.atmo ?? 0x000000);
    this.atmo.material.uniforms.uStrength.value = atmo.atmoStrength ?? 0;
    this.atmo.visible = (atmo.atmoStrength ?? 0) > 0.02;

    this.glow.material.color.setHex(atmo.color);
    this.glow.material.opacity = atmo.opacity;
    this.glow.scale.setScalar(3.3);

    // anneaux (Saturne, Uranus, Neptune)
    if (this.ring) {
      this.bodyGroup.remove(this.ring);
      this.ring.geometry.dispose();
      this.ring.material.dispose();
      this.ring = null;
    }
    if (body.skyKind === 'giant' && body.sky.rings) {
      const ratio = { saturn: [1.3, 2.35, 1.02, 0.2], uranus: [1.45, 1.95, 0.55, 0.28], neptune: [1.5, 1.95, 0.5, 0.3] }[destId];
      if (ratio) {
        this.ring = ringMesh(ratio[0], ratio[1], destId, destId === 'saturn' ? 0.95 : 0.5);
        this.ring.rotation.set(ratio[2], 0, ratio[3]);
        this.bodyGroup.add(this.ring);
      }
    }

    // la fusée devient petite et se couche vers la planète
    // (échelle relative : les lanceurs font 110 à 122 m de long)
    const rg = this.rocket.group;
    rg.scale.setScalar(6.4 / Math.max(20, this.rocket.length));
    rg.position.set(-2.0, 1.4, 0);
    rg.rotation.set(-1.22, 0, 0);
    rg.visible = true;
    this.rocket.state = 'travel';
  }

  update(dt, camera) {
    this.t += dt;
    const p = Math.min(1, this.t / this.dur);
    const D = this.R * 3.0 + (this.D0 - this.R * 3.0) * Math.pow(1 - p, 2.6);
    this.bodyGroup.position.set(0, 0, -D);
    this.planet.rotation.y += dt * 0.08;
    this.glow.rotation.z += dt * 0.02;

    // la fusée ondule doucement
    const rg = this.rocket.group;
    rg.position.set(-2.4 + Math.sin(this.t * 0.7) * 0.25, 1.0 + Math.sin(this.t * 0.9) * 0.18, 1.2);
    rg.rotation.set(-1.22 + p * 0.1, 0, Math.sin(this.t * 0.8) * 0.07);

    // traînées de vitesse
    const sp = this.streakPos;
    const speed = 46 + p * 70;
    for (let i = 0; i < this.streakCount; i++) {
      const d = this.streakData[i];
      let z = sp[i * 6 + 2] + dt * speed * d.sp;
      if (z > 20) z = -100 + Math.random() * 20;
      sp[i * 6 + 2] = z;
      sp[i * 6 + 5] = z - d.len * (1 + p * 0.6);
    }
    this.streakGeo.attributes.position.needsUpdate = true;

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
