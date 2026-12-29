import * as THREE from 'three';
import { createWorld } from './world.js';
import { BODIES, MOUNT_TOP } from './bodies.js';
import { Character } from './character.js';
import { Rocket } from './rocket.js';
import { Travel } from './travel.js';

// ---------------------------------------------------------------- Rendu
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1400);

// ---------------------------------------------------------------- Voyage : Terre → Lune → Mars → Terre
const JOURNEY = [
  { id: 'earth', final: false },
  { id: 'moon', final: false },
  { id: 'mars', final: false },
  { id: 'earth', final: true },
];
// distance (km) et vitesse de croisière affichée (km/h) par trajet
const LEGS = {
  'earth>moon': { dist: 384400, speed: 39500, dur: 7.0 },
  'moon>mars': { dist: 225000000, speed: 86000, dur: 8.0 },
  'mars>earth': { dist: 225000000, speed: 72000, dur: 8.0 },
};

// ---------------------------------------------------------------- État du jeu
const state = {
  started: false,
  phase: 'collect', // collect | ready | countdown | liftoff | travel | landing | done
  bodyId: 'earth',
  bodyIndex: 0,
  collected: 0,
  countdown: 0,
  countdownBeep: 0,
  winTimer: -1,
  travelTime: 0,
  travelDur: 0,
  fading: false,
};

const pos = new THREE.Vector3(0, 0, 16);
const vel = new THREE.Vector3();
const vyState = { vy: 0, grounded: true, y: pos.y };
let charYaw = Math.PI;

let camYaw = 0;
let camPitch = 0.3;
let camDist = 7.5;
let camShake = 0;
const camLook = new THREE.Vector3(0, 6, 0);

// ---------------------------------------------------------------- DOM
const el = {
  hud: document.getElementById('hud'),
  overlay: document.getElementById('overlay'),
  overlayTitle: document.getElementById('overlay-title'),
  overlayText: document.getElementById('overlay-text'),
  playBtn: document.getElementById('play-btn'),
  bodyName: document.getElementById('body-name'),
  gravity: document.getElementById('gravity'),
  objective: document.getElementById('objective'),
  cellCount: document.getElementById('cell-count'),
  dots: [...document.querySelectorAll('#cell-dots i')],
  toast: document.getElementById('toast'),
  countdown: document.getElementById('countdown'),
  travel: document.getElementById('travel'),
  travelDest: document.getElementById('travel-dest'),
  travelDist: document.getElementById('travel-dist'),
  travelSpeed: document.getElementById('travel-speed'),
  travelFill: document.getElementById('travel-fill'),
  travelEta: document.getElementById('travel-eta'),
  fade: document.getElementById('fade'),
};

let toastTimer = 0;
function toast(msg, ms = 3000) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}

const fmtGravity = (g) => `${g.toFixed(2).replace('.', ',')} m/s²`;
const fmtSpeed = (v) => `${v.toLocaleString('fr-FR')} km/h`;

function updateHUD() {
  const body = world ? world.body : BODIES.earth;
  const total = world ? world.cells.length : 5;
  el.bodyName.textContent = body.name;
  el.gravity.textContent = `Gravité ${fmtGravity(body.gravity)}`;
  el.cellCount.textContent = `${state.collected} / ${total}`;
  el.dots.forEach((d, i) => d.classList.toggle('on', i < state.collected));
  const next = JOURNEY[state.bodyIndex + 1];
  const nextName = next ? BODIES[next.id].travelName : null;
  const destName = BODIES[JOURNEY[state.bodyIndex].id].travelName;
  switch (state.phase) {
    case 'collect':
      el.objective.textContent = `Récupère les 5 ${body.cellName} (${state.collected}/${total}).`;
      break;
    case 'ready':
      el.objective.textContent = 'Va au pupitre de lancement (écran bleu) et appuie sur E.';
      break;
    case 'countdown':
      el.objective.textContent = 'Compte à rebours en cours...';
      break;
    case 'liftoff':
      el.objective.textContent = `Décollage ! Cap sur ${nextName}.`;
      break;
    case 'travel':
      el.objective.textContent = `Voyage vers ${destName}...`;
      break;
    case 'landing':
      el.objective.textContent = 'Atterrissage en cours...';
      break;
    default:
      el.objective.textContent = 'Mission accomplie !';
  }
}

// ---------------------------------------------------------------- Audio (WebAudio simple)
let audio = null;
function getAudio() {
  if (!audio) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio = { ctx: new AC() };
    } catch {
      audio = { ctx: null };
    }
  }
  return audio;
}
function beep(freq = 880, dur = 0.14, type = 'sine', vol = 0.16) {
  const a = getAudio();
  if (!a.ctx) return;
  const { ctx } = a;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur + 0.02);
}
function startRumble() {
  const a = getAudio();
  if (!a.ctx || a.rumble) return;
  const { ctx } = a;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 170;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 0.5);
  g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 3.5);
  src.connect(filt).connect(g).connect(ctx.destination);
  src.start();
  a.rumble = { src, g };
}
function stopRumble() {
  const a = getAudio();
  if (!a.ctx || !a.rumble) return;
  const { ctx } = a;
  a.rumble.g.gain.cancelScheduledValues(ctx.currentTime);
  a.rumble.g.gain.setValueAtTime(a.rumble.g.gain.value, ctx.currentTime);
  a.rumble.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.5);
  a.rumble.src.stop(ctx.currentTime + 1.6);
  a.rumble = null;
}

// ---------------------------------------------------------------- Fusée, voyage, personnages
const rocket = new Rocket(scene);
const travel = new Travel(scene, rocket);

const player = new Character({
  suit: 0xf26b1d, pants: 0x28324a, skin: 0xf1c27d, hair: 0x2b1d12, accent: 0xffd166, scale: 0.94,
});
scene.add(player.group);

// PNJ 1 : technicien qui encourage (Terre)
const npcCheer = new Character({
  suit: 0x2f7de0, pants: 0x1f2937, skin: 0xe0ac69, hair: 0x1c1c1c, accent: 0xfacc15, scale: 0.95,
});
npcCheer.group.position.set(-6.4, 0, 9.0);
npcCheer.group.rotation.y = Math.atan2(0 - -6.4, 16 - 9.0);
scene.add(npcCheer.group);

// PNJ 2 : scientifique qui salue (Terre)
const npcWave = new Character({
  suit: 0xf4f4f4, pants: 0x334155, skin: 0xffd7b4, hair: 0x7a4a2a, accent: 0x22c55e, scale: 0.97,
});
npcWave.group.position.set(-9.0, 0, 12.5);
npcWave.group.rotation.y = Math.atan2(0 - -9.0, 16 - 12.5);
scene.add(npcWave.group);

// ---------------------------------------------------------------- Mondes
let world = null;

function loadBody(id, { landing = false } = {}) {
  if (world) world.dispose();
  world = createWorld(scene, renderer, id);
  scene.environment = world.envMap;
  scene.fog = world.fog;
  scene.background = world.background;

  rocket.reset();
  rocket.group.scale.setScalar(1);
  rocket.group.rotation.set(0, 0, 0);
  rocket.group.position.set(0, MOUNT_TOP, 0);
  rocket.group.visible = true;
  rocket.setSmokeColor(world.body.smokeColor);
  world.setTowerArm(false);

  state.bodyId = id;
  state.collected = 0;
  state.phase = 'collect';
  state.winTimer = -1;
  state.countdown = 0;
  state.fading = false;

  pos.set(0, world.terrainHeight(0, 16), 16);
  vel.set(0, 0, 0);
  vyState.vy = 0;
  vyState.grounded = true;
  vyState.y = pos.y;
  charYaw = Math.PI;
  camYaw = 0;
  camPitch = 0.3;
  camDist = 7.5;
  camLook.set(0, 8, 0);

  player.group.position.copy(pos);
  player.group.rotation.y = charYaw;
  player.group.visible = !landing;

  // les PNJ humains ne sont que sur Terre
  const onEarth = id === 'earth';
  npcCheer.group.visible = onEarth;
  npcWave.group.visible = onEarth;
  if (onEarth) {
    npcCheer.group.position.y = world.terrainHeight(npcCheer.group.position.x, npcCheer.group.position.z);
    npcWave.group.position.y = world.terrainHeight(npcWave.group.position.x, npcWave.group.position.z);
  }
  updateHUD();
}

// ---------------------------------------------------------------- Entrées
const keys = new Set();

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyE' && state.started) tryInteract();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

let dragging = false;
let lastX = 0;
let lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || !state.started) return;
  camYaw -= (e.clientX - lastX) * 0.0052;
  camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * 0.004, 0.02, 1.15);
  lastX = e.clientX;
  lastY = e.clientY;
});
const endDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  if (!state.started) return;
  camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.008, 4, 14);
}, { passive: true });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- Interaction
function tryInteract() {
  if (state.phase === 'ready') {
    const d = Math.hypot(pos.x - world.consolePos.x, pos.z - world.consolePos.z);
    if (d < 3.2) startCountdown();
    else toast('Approche-toi du pupitre de lancement.', 2200);
  } else if (state.phase === 'collect') {
    const total = world.cells.length;
    toast(`Il manque des cellules : ${state.collected}/${total}.`, 2200);
  }
}

function startCountdown() {
  state.phase = 'countdown';
  state.countdown = 5.0;
  state.countdownBeep = 6;
  rocket.state = 'countdown';
  el.countdown.classList.add('show');
  el.countdown.textContent = '5';
  updateHUD();
  beep(660, 0.16, 'square', 0.12);
  toast('Compte à rebours lancé !', 2000);
}

function startLiftoff() {
  state.phase = 'liftoff';
  state.winTimer = -1;
  rocket.state = 'liftoff';
  world.setTowerArm(true);
  el.countdown.classList.remove('show');
  camShake = 1;
  startRumble();
  beep(110, 1.2, 'sawtooth', 0.25);
  updateHUD();
  const next = JOURNEY[state.bodyIndex + 1];
  toast(`Décollage ! Cap sur ${BODIES[next.id].travelName}.`, 3600);
}

function startGame() {
  if (state.started) return;
  state.started = true;
  el.overlay.classList.add('hidden');
  el.hud.classList.remove('hidden');
  camYaw = 0;
  camPitch = 0.3;
  camDist = 7.5;
  updateHUD();
  getAudio();
  const b = world.body;
  toast(`Terre : trouve les 5 ${b.cellName} autour du pas de tir.`, 3400);
}

el.playBtn.addEventListener('click', startGame);

// ---------------------------------------------------------------- Voyage interplanétaire
function beginTravel() {
  const next = JOURNEY[state.bodyIndex + 1];
  if (!next) return;
  state.bodyIndex += 1;
  const leg = LEGS[`${state.bodyId}>${next.id}`];
  const dest = BODIES[next.id];

  state.phase = 'travel';
  state.travelTime = 0;
  state.travelDur = leg.dur;
  state.fading = false;

  // on masque le monde : place au vide spatial
  world.root.visible = false;
  scene.fog = null;
  scene.background = new THREE.Color(0x000000);
  scene.environment = null;
  player.group.visible = false;
  npcCheer.group.visible = false;
  npcWave.group.visible = false;

  travel.start(next.id, leg.dur);

  el.travelDest.textContent = `Cap sur ${dest.travelName}`;
  el.travelDist.textContent = `Distance : ${leg.dist.toLocaleString('fr-FR')} km`;
  el.travelSpeed.textContent = `Vitesse : ${fmtSpeed(leg.speed)}`;
  el.travelEta.textContent = `Arrivée dans ${leg.dur.toFixed(1).replace('.', ',')} s`;
  el.travelFill.style.width = '0%';
  el.travel.classList.remove('hidden');
  updateHUD();
  beep(520, 0.2, 'sine', 0.1);
}

function updateTravel(dt) {
  state.travelTime += dt;
  travel.update(dt, camera);
  const p = Math.min(1, state.travelTime / state.travelDur);
  el.travelFill.style.width = `${(p * 100).toFixed(1)}%`;
  const left = Math.max(0, state.travelDur - state.travelTime);
  el.travelEta.textContent = `Arrivée dans ${left.toFixed(1).replace('.', ',')} s`;
  if (p >= 1 && !state.fading) startArrival();
}

function startArrival() {
  state.fading = true;
  el.fade.classList.add('on');
  setTimeout(() => {
    const entry = JOURNEY[state.bodyIndex];
    travel.stop();
    el.travel.classList.add('hidden');
    loadBody(entry.id, { landing: true });
    scene.environment = world.envMap;
    scene.fog = world.fog;
    scene.background = world.background;

    state.phase = 'landing';
    rocket.startLanding(40, MOUNT_TOP, 5.0);
    camLook.set(0, 46, 0);
    camera.position.set(24, 8, 32);
    camera.lookAt(camLook);
    el.fade.classList.remove('on');
    state.fading = false;
    updateHUD();
    beep(220, 0.5, 'sine', 0.08);
  }, 380);
}

function finishLanding() {
  const entry = JOURNEY[state.bodyIndex];
  player.group.visible = true;
  if (entry.final) {
    state.phase = 'done';
    updateHUD();
    el.overlayTitle.textContent = 'Mission accomplie !';
    el.overlayText.textContent =
      "Tu as décollé de la Terre, marché sur la Lune, exploré Mars, puis tu es rentré. Bravo, astronaute !";
    el.playBtn.textContent = 'Rejouer';
    el.playBtn.onclick = () => window.location.reload();
    el.overlay.classList.remove('hidden');
    beep(880, 0.3, 'triangle', 0.14);
    setTimeout(() => beep(1180, 0.4, 'triangle', 0.12), 160);
  } else {
    state.phase = 'collect';
    updateHUD();
    const b = world.body;
    toast(`Bienvenue sur ${b.travelName} ! Gravité ${fmtGravity(b.gravity)}. Trouve les 5 ${b.cellName}.`, 5200);
    beep(760, 0.25, 'sine', 0.1);
  }
}

// ---------------------------------------------------------------- Mise à jour du joueur
function updatePlayer(dt, t) {
  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const wish = new THREE.Vector3();
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) wish.add(fwd);
  if (keys.has('KeyS') || keys.has('ArrowDown')) wish.sub(fwd);
  if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(right);
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) wish.sub(right);

  const locked = ['countdown', 'liftoff', 'travel', 'landing', 'done'].includes(state.phase);
  const hasInput = wish.lengthSq() > 0.001 && !locked;
  if (hasInput) wish.normalize();

  // Gravité du corps céleste : 9,81 (Terre), 1,62 (Lune), 3,72 (Mars)
  const body = world.body;
  const g = body.gravity;
  const gFactor = THREE.MathUtils.clamp(g / 9.81, 0.62, 1);

  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const maxSpeed = hasInput ? (sprint ? 9.0 : 4.6) : 0;
  const targetVx = wish.x * maxSpeed;
  const targetVz = wish.z * maxSpeed;
  const accel = (vyState.grounded ? 12 : 3.5) * gFactor;
  const k = 1 - Math.exp(-dt * accel);
  vel.x += (targetVx - vel.x) * k;
  vel.z += (targetVz - vel.z) * k;

  pos.x += vel.x * dt;
  pos.z += vel.z * dt;

  // Collisions simples (cercles)
  for (const c of world.colliders) {
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const minD = c.r + 0.45;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD * minD && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      pos.x = c.x + (dx / d) * minD;
      pos.z = c.z + (dz / d) * minD;
    }
  }

  // Limite de la zone jouable
  const rMax = 52;
  const rr = Math.hypot(pos.x, pos.z);
  if (rr > rMax) {
    pos.x *= rMax / rr;
    pos.z *= rMax / rr;
  }

  // Saut et gravité réalistes : v = racine(2 * g * h)
  const groundY = world.terrainHeight(pos.x, pos.z);
  if (vyState.grounded && keys.has('Space') && !locked) {
    vyState.vy = Math.sqrt(2 * g * body.jumpHeight);
    vyState.grounded = false;
    beep(320, 0.08, 'sine', 0.07);
  }
  if (!vyState.grounded) {
    vyState.vy -= g * dt;
    vyState.y += vyState.vy * dt;
    if (vyState.y <= groundY) {
      vyState.y = groundY;
      vyState.vy = 0;
      vyState.grounded = true;
    }
  } else {
    // suit le relief / le pas de tir (marche sur la dalle)
    vyState.y += (groundY - vyState.y) * (1 - Math.exp(-dt * (groundY > vyState.y ? 22 : 16)));
    if (Math.abs(vyState.y - groundY) < 0.01) vyState.y = groundY;
  }
  pos.y = vyState.y;

  // Orientation du personnage
  const speed = Math.hypot(vel.x, vel.z);
  if (speed > 0.25) {
    const targetYaw = Math.atan2(vel.x, vel.z);
    let diff = targetYaw - charYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    charYaw += diff * (1 - Math.exp(-dt * 12));
  }

  player.group.position.copy(pos);
  player.group.rotation.y = charYaw;
  player.update(dt, { speed, grounded: vyState.grounded, time: t });

  // Ramassage des cellules
  if (!locked) {
    for (const c of world.cells) {
      if (c.collected) continue;
      const d = Math.hypot(pos.x - c.x, pos.z - c.z);
      if (d < 1.8) {
        c.collected = true;
        c.group.visible = false;
        state.collected += 1;
        beep(920 + state.collected * 70, 0.18, 'triangle', 0.15);
        const total = world.cells.length;
        if (state.collected >= total) {
          state.phase = 'ready';
          updateHUD();
          toast('Toutes les cellules sont là ! Direction le pupitre (E).', 4200);
        } else {
          updateHUD();
          toast(`Cellule récupérée (${state.collected}/${total})`, 2000);
        }
      }
    }
  }
}

// ---------------------------------------------------------------- Caméra
function updateCamera(dt, t) {
  if (!state.started) {
    const a = t * 0.12 + 0.6;
    camera.position.set(Math.sin(a) * 26, 8 + Math.sin(a * 0.6) * 2, Math.cos(a) * 26);
    camera.lookAt(0, 9, 0);
    return;
  }

  if (state.phase === 'liftoff' || state.phase === 'done') {
    // Caméra cinématique au sol qui suit la fusée
    const cp = new THREE.Vector3(17, 2.6, 21);
    camera.position.lerp(cp, 1 - Math.exp(-dt * 2.2));
    const target = new THREE.Vector3(
      rocket.group.position.x * 0.85,
      Math.min(rocket.group.position.y + 7, 260),
      rocket.group.position.z,
    );
    camLook.lerp(target, 1 - Math.exp(-dt * 4));
    camShake = Math.max(0, camShake - dt * 0.55);
    const sh = camShake * camShake * 0.35;
    camera.position.x += (Math.random() - 0.5) * sh;
    camera.position.y += (Math.random() - 0.5) * sh;
    camera.lookAt(camLook);
    return;
  }

  if (state.phase === 'landing') {
    // Caméra cinématique : la fusée descend vers le pas de tir
    const rp = rocket.group.position;
    camera.position.lerp(new THREE.Vector3(24, 8, 32), 1 - Math.exp(-dt * 2.5));
    const target = new THREE.Vector3(rp.x, rp.y + 6, rp.z);
    camLook.lerp(target, 1 - Math.exp(-dt * 4));
    camera.lookAt(camLook);
    return;
  }

  // Caméra 3e personne
  const tx = pos.x;
  const ty = pos.y + 1.55;
  const tz = pos.z;
  const cp = Math.cos(camPitch);
  const sp = Math.sin(camPitch);
  const cx = tx + Math.sin(camYaw) * camDist * cp;
  let cy = ty + camDist * sp + 0.4;
  const cz = tz + Math.cos(camYaw) * camDist * cp;
  const minY = world.terrainHeight(cx, cz) + 0.6;
  if (cy < minY) cy = minY;
  // si un relief (bord de cratère, colline) masque le personnage, on monte la caméra
  for (const f of [0.35, 0.6, 0.82]) {
    const sx = tx + (cx - tx) * f;
    const sz = tz + (cz - tz) * f;
    const need = ty + (world.terrainHeight(sx, sz) + 0.55 - ty) / f;
    if (cy < need) cy = need;
  }
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.exp(-dt * 14));
  camLook.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.exp(-dt * 18));
  camera.lookAt(camLook);
}

// ---------------------------------------------------------------- Boucle
const clock = new THREE.Clock();
let elapsed = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (travel.active) updateTravel(dt);
  else world.update(dt, elapsed);

  // PNJ animés (Terre)
  if (npcCheer.group.visible) {
    const cheerOn = ['countdown', 'liftoff', 'landing'].includes(state.phase) ? 1 : 0;
    const nearCheer = Math.hypot(pos.x - npcCheer.group.position.x, pos.z - npcCheer.group.position.z) < 9;
    npcCheer.update(dt, {
      speed: 0, grounded: true, time: elapsed,
      cheer: cheerOn || (nearCheer && state.started && Math.sin(elapsed * 0.5) > 0.55 ? 1 : 0),
    });
  }
  if (npcWave.group.visible) {
    const cheerOn = ['countdown', 'liftoff', 'landing'].includes(state.phase) ? 1 : 0;
    const waveOn = Math.sin(elapsed * 0.7) > -0.2 ? 1 : 0;
    npcWave.update(dt, {
      speed: 0, grounded: true, time: elapsed,
      wave: cheerOn ? 0 : (state.started ? waveOn : waveOn),
      cheer: cheerOn * 0.9,
    });
  }

  if (state.started) updatePlayer(dt, elapsed);
  else player.update(dt, { speed: 0, grounded: true, time: elapsed });

  // Compte à rebours
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.max(0, Math.ceil(state.countdown));
    el.countdown.textContent = n > 0 ? String(n) : '0';
    if (n < state.countdownBeep && n > 0) {
      state.countdownBeep = n;
      beep(660, 0.14, 'square', 0.12);
    }
    if (state.countdown <= 0) startLiftoff();
  }

  rocket.update(dt, elapsed);

  // Fin du décollage → voyage
  if (state.phase === 'liftoff' && rocket.state === 'gone' && state.winTimer < 0) {
    state.winTimer = 1.8;
    stopRumble();
  }
  if (state.winTimer > 0) {
    state.winTimer -= dt;
    if (state.winTimer <= 0) {
      state.winTimer = -1;
      if (state.phase === 'liftoff') beginTravel();
    }
  }

  // Fin de l'atterrissage
  if (state.phase === 'landing' && rocket.state === 'idle') finishLanding();

  if (!travel.active) updateCamera(dt, elapsed);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// Accès de débogage (console du navigateur)
window.__game = {
  state, pos, rocket, keys, travel, startGame, startCountdown, beginTravel, loadBody,
  get world() { return world; },
};

// ---------------------------------------------------------------- Démarrage
loadBody('earth');
requestAnimationFrame(frame);
