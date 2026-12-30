import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Lumière volumétrique : rayons créés par diffusion radiale de la lumière du soleil.
const VolumetricShader = {
  name: 'VolumetricLight',
  uniforms: {
    tDiffuse: { value: null },
    uSun: { value: new THREE.Vector2(0.5, 0.8) },
    uIntensity: { value: 0.0 },
    uThreshold: { value: 1.0 },
    uTint: { value: new THREE.Color(1.0, 0.92, 0.8) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 uSun;
    uniform float uIntensity;
    uniform float uThreshold;
    uniform vec3 uTint;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 god = vec3(0.0);
      vec2 delta = (uSun - vUv);
      float dist = length(delta);
      vec2 stepv = delta * (0.92 / 28.0);
      vec2 uv = vUv;
      float w = 1.0;
      float wsum = 0.0;
      for (int i = 0; i < 28; i++) {
        uv += stepv;
        vec3 s = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
        float lum = dot(s, vec3(0.299, 0.587, 0.114));
        float mask = smoothstep(uThreshold, uThreshold + 1.4, lum);
        god += s * mask * w;
        wsum += w;
        w *= 0.955;
      }
      god /= max(wsum, 0.001);
      float fall = smoothstep(1.2, 0.1, dist);
      base.rgb += god * uTint * uIntensity * fall;
      gl_FragColor = base;
    }
  `,
};

// Étalonnage (color grading) en espace d'affichage : exposition, contraste, saturation,
// balance des blancs (chaud/froid), virage des ombres, vignettage.
const GradeShader = {
  name: 'ColorGrade',
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.0 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.05 },
    uTemp: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uLift: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
    uVignette: { value: 0.28 },
    uGrain: { value: 0.025 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uTemp;
    uniform vec3 uLift;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c *= uExposure;
      c *= uTemp;
      // saturation
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(lum), c, uSaturation);
      // contraste autour du gris moyen
      c = (c - 0.5) * uContrast + 0.5;
      // virage des ombres (lift)
      c += uLift * (1.0 - smoothstep(0.0, 0.55, lum));
      // vignettage
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.85, 0.25, length(q * vec2(1.05, 0.95)));
      c *= mix(1.0 - uVignette, 1.0, v);
      // grain de film très léger
      c += (hash(vUv * 800.0 + uTime) - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }
  `,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.enabled = true;
    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.setSize(size.x, size.y);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.volumetric = new ShaderPass(VolumetricShader);
    this.composer.addPass(this.volumetric);

    this.afterimage = new AfterimagePass(0.55);
    this.composer.addPass(this.afterimage);

    this.output = new OutputPass();
    this.composer.addPass(this.output);

    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this._clear = 0;
  }

  /** Efface l'historique du flou de mouvement (changement de monde ou de scène). */
  resetMotion() {
    this._clear = 3;
  }

  setSize(w, h) {
    this.composer.setSize(w, h);
  }

  /** Rayons volumétriques : position écran du soleil (0..1) + force. */
  setVolumetric(sunDir, camera, intensity, tint) {
    const u = this.volumetric.uniforms;
    if (intensity <= 0) {
      u.uIntensity.value = 0;
      return;
    }
    const p = this._v || (this._v = new THREE.Vector3());
    p.copy(sunDir).multiplyScalar(1000).add(camera.position).project(camera);
    if (p.z >= 1 || p.z < -1) {
      u.uIntensity.value = 0;
      return;
    }
    u.uSun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
    u.uIntensity.value = intensity;
    if (tint) u.uTint.value.set(tint[0], tint[1], tint[2]);
  }

  setMotion(damp) {
    this.afterimage.uniforms.damp.value = damp;
  }

  /** Étalonnage par astre. */
  setGrade(g = {}) {
    const u = this.grade.uniforms;
    u.uExposure.value = g.exposure ?? 1.0;
    u.uContrast.value = g.contrast ?? 1.06;
    u.uSaturation.value = g.saturation ?? 1.05;
    u.uVignette.value = g.vignette ?? 0.28;
    u.uGrain.value = g.grain ?? 0.025;
    const temp = g.temp || [1, 1, 1];
    u.uTemp.value.set(temp[0], temp[1], temp[2]);
    const lift = g.lift || [0, 0, 0];
    u.uLift.value.set(lift[0], lift[1], lift[2]);
  }

  render(dt, time) {
    this.grade.uniforms.uTime.value = time;
    if (this._clear > 0) {
      this._clear -= 1;
      const u = this.afterimage.uniforms.damp;
      const prev = u.value;
      u.value = 0;
      this.composer.render(dt);
      u.value = prev;
      return;
    }
    this.composer.render(dt);
  }
}
