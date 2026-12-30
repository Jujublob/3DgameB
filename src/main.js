import * as THREE from 'three';
import { createWorld } from './world.js';
import { BODIES, MOUNT_TOP, DECK_RADIUS } from './bodies.js';
import { PLANET_ORDER, makeLeg } from './planets.js';
import { Character } from './character.js';
import { Rocket } from './rocket.js';
import { Travel } from './travel.js';
import { PostFX } from './postfx.js';
import { Sound } from './sound.js';

// ---------------------------------------------------------------- Rendu
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1500);
const postfx = new PostFX(renderer, scene, camera);
const sound = new Sound();

// ---------------------------------------------------------------- État du jeu
const state = {
  started: false,
  phase: 'explore', // explore | map | countdown | liftoff | travel | landing
  bodyId: 'earth',
  countdown: 0,
  countdownBeep: 6,
  winTimer: -1,
  travelTime: 0,
  travelDur: 0,
  fading: false,
  destination: null,
  leg: null,
};

const pos = new THREE.Vector3(0, 0, 16);
const vel = new THREE.Vector3();
const vyState = { vy: 0, grounded: true, y: pos.y };
let charYaw = Math.PI;
let stepAcc = 0;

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
  info: document.getElementById('info'),
  toast: document.getElementById('toast'),
  countdown: document.getElementById('countdown'),
  travel: document.getElementById('travel'),
  travelDest: document.getElementById('travel-dest'),
  travelDist: document.getElementById('travel-dist'),
  travelSpeed: document.getElementById('travel-speed'),
  travelReal: document.getElementById('travel-real'),
  travelFill: document.getElementById('travel-fill'),
  travelEta: document.getElementById('travel-eta'),
  fade: document.getElementById('fade'),
  map: document.getElementById('map'),
  mapSub: document.getElementById('map-sub'),
  mapList: document.getElementById('map-list'),
  mapClose: document.getElementById('map-close'),
  soundBtn: document.getElementById('sound-btn'),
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
function fmtKm(km) {
  if (km >= 1e9) return `${(km / 1e9).toFixed(2).replace('.', ',')} Md km`;
  if (km >= 1e6) return `${(km / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M km`;
  return `${km.toLocaleString('fr-FR')} km`;
}

function updateHUD() {
  const body = world ? world.body : BODIES.earth;
  el.bodyName.textContent = body.name;
  el.gravity.textContent = `Gravité ${fmtGravity(body.gravity)}`;
  const destName = state.destination ? BODIES[state.destination].travelName : '';
  switch (state.phase) {
    case 'explore':
      el.objective.textContent = 'Explore librement. Carte du système solaire : touche M ou le pupitre (E).';
      break;
    case 'map':
      el.objective.textContent = 'Choisis ta destination dans la carte.';
      break;
    case 'countdown':
      el.objective.textContent = `Décollage imminent — cap sur ${destName}.`;
      break;
    case 'liftoff':
      el.objective.textContent = `Décollage ! Cap sur ${destName}.`;
      break;
    case 'travel':
      el.objective.textContent = `Voyage vers ${destName}...`;
      break;
    case 'landing':
      el.objective.textContent = 'Atterrissage en cours...';
      break;
    default:
      el.objective.textContent = 'Explore librement.';
  }
}

function fillInfo(body) {
  const rows = [
    ['Type', body.type],
    ['Diamètre', `${body.diameterKm.toLocaleString('fr-FR')} km`],
    ['Gravité', fmtGravity(body.gravity)],
    ['Distance au Soleil', body.distSun],
    ['Jour', body.day],
    ['Année', body.year],
    ['Température', body.temp],
    ['Luminosité', `${body.irradiance.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} W/m² (${body.lumX})`],
    ['Pression', body.pressure],
    ['Vitesse orbitale', `${body.orbitalKmS.toFixed(2).replace('.', ',')} km/s`],
    ['Atmosphère', body.atmosphere],
    ['Lieu', body.place],
  ];
  el.info.innerHTML =
    `<div class="info-head">FICHE ASTRE</div>` +
    rows.map(([k, v]) => `<div class="info-row"><span>${k}</span><b>${v}</b></div>`).join('') +
    `<ul class="info-reliefs">${body.reliefs.map((r) => `<li>${r}</li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- Fusée, voyage, personnages
const rocket = new Rocket(scene);
const travel = new Travel(scene, rocket);

const player = new Character({
  suit: 0xf26b1d, pants: 0x28324a, skin: 0xf1c27d, hair: 0x2b1d12, accent: 0xffd166, scale: 0.94,
});
scene.add(player.group);

const npcCheer = new Character({
  suit: 0x2f7de0, pants: 0x1f2937, skin: 0xe0ac69, hair: 0x1c1c1c, accent: 0xfacc15, scale: 0.95,
});
npcCheer.group.position.set(-6.4, 0, 9.0);
npcCheer.group.rotation.y = Math.atan2(0 - -6.4, 16 - 9.0);
scene.add(npcCheer.group);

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
  state.phase = 'explore';
  state.winTimer = -1;
  state.countdown = 0;
  state.fading = false;

  const spawnZ = world.body.station ? 8.5 : 16;
  pos.set(0, world.terrainHeight(0, spawnZ), spawnZ);
  vel.set(0, 0, 0);
  vyState.vy = 0;
  vyState.grounded = true;
  vyState.y = pos.y;
  stepAcc = 0;
  charYaw = Math.PI;
  camYaw = 0;
  camPitch = world.body.station ? 0.5 : 0.3;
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

  postfx.setGrade(world.body.grade);
  postfx.resetMotion();
  sound.setWorld(id);
  fillInfo(world.body);
  updateHUD();
}

// ---------------------------------------------------------------- Entrées
const keys = new Set();

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (state.started) {
    if (e.code === 'KeyM') {
      if (state.phase === 'explore') openMap();
      else if (state.phase === 'map') closeMap();
      return;
    }
    if (e.code === 'Escape' && state.phase === 'map') {
      closeMap();
      return;
    }
    if (e.code === 'KeyE' && state.phase === 'explore') {
      tryInteract();
      return;
    }
  }
  keys.add(e.code);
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
  postfx.setSize(window.innerWidth, window.innerHeight);
});

el.soundBtn.addEventListener('click', () => {
  sound.init();
  const muted = sound.toggleMute();
  el.soundBtn.textContent = muted ? '🔇' : '🔊';
});

// ---------------------------------------------------------------- Carte du système solaire
function openMap() {
  if (state.phase !== 'explore') return;
  state.phase = 'map';
  keys.clear();
  buildMap();
  el.map.classList.remove('hidden');
  sound.openMap();
  updateHUD();
}

function closeMap() {
  if (state.phase !== 'map') return;
  state.phase = 'explore';
  el.map.classList.add('hidden');
  sound.closeMap();
  updateHUD();
}

function buildMap() {
  const from = state.bodyId;
  el.mapSub.textContent = `Depuis ${BODIES[from].name} — distances réelles calculées à la date du jour.`;
  el.mapList.innerHTML = '';
  for (const id of PLANET_ORDER) {
    const b = BODIES[id];
    const btn = document.createElement('button');
    btn.className = 'dest' + (id === from ? ' current' : '');
    btn.dataset.id = id;
    let line = 'Tu es ici';
    if (id !== from) {
      const leg = makeLeg(from, id);
      line = `${fmtKm(leg.km)} · ≈ ${leg.real}`;
    } else {
      btn.disabled = true;
    }
    btn.innerHTML =
      `<span class="dest-name">${b.name}</span>` +
      `<span class="dest-type">${b.type}</span>` +
      `<span class="dest-meta">g ${fmtGravity(b.gravity)} · ${b.distSun}</span>` +
      `<span class="dest-dist">${line}</span>`;
    btn.addEventListener('click', () => {
      sound.select();
      chooseDestination(id);
    });
    el.mapList.appendChild(btn);
  }
}

function chooseDestination(id) {
  if (!BODIES[id] || id === state.bodyId) return;
  state.destination = id;
  state.leg = makeLeg(state.bodyId, id);
  el.map.classList.add('hidden');
  startCountdown();
}

function tryInteract() {
  if (state.phase !== 'explore') return;
  const d = Math.hypot(pos.x - world.consolePos.x, pos.z - world.consolePos.z);
  if (d < 3.2) openMap();
  else toast('Approche-toi du pupitre de navigation (écran bleu).', 2200);
}

// ---------------------------------------------------------------- Départ
function startCountdown() {
  state.phase = 'countdown';
  state.countdown = 5.0;
  state.countdownBeep = 6;
  rocket.state = 'countdown';
  el.countdown.classList.add('show');
  el.countdown.textContent = '5';
  updateHUD();
  sound.countdownBeep(false);
  toast(`Décollage pour ${BODIES[state.destination].travelName} dans 5 s…`, 2400);
}

function startLiftoff() {
  state.phase = 'liftoff';
  state.winTimer = -1;
  rocket.state = 'liftoff';
  world.setTowerArm(true);
  el.countdown.classList.remove('show');
  camShake = 1;
  sound.startRumble();
  sound.countdownBeep(true);
  updateHUD();
  toast(`Décollage ! Cap sur ${BODIES[state.destination].travelName}.`, 3600);
}

function startGame() {
  if (state.started) return;
  state.started = true;
  el.overlay.classList.add('hidden');
  el.hud.classList.remove('hidden');
  camYaw = 0;
  camPitch = 0.3;
  camDist = 7.5;
  sound.init();
  sound.setWorld(state.bodyId);
  sound.ui();
  updateHUD();
  toast('Terre : explore le site, puis ouvre la carte (M) ou utilise le pupitre (E).', 4200);
}

el.playBtn.addEventListener('click', startGame);
el.mapClose.addEventListener('click', () => { sound.closeMap(); closeMap(); });

// ---------------------------------------------------------------- Voyage interplanétaire
function beginTravel() {
  const to = state.destination;
  if (!to) return;
  const leg = state.leg || makeLeg(state.bodyId, to);
  state.leg = leg;
  const dest = BODIES[to];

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

  travel.start(to, leg.dur);
  postfx.resetMotion();

  el.travelDest.textContent = `Cap sur ${dest.travelName}`;
  el.travelDist.textContent = `Distance : ${fmtKm(leg.km)}`;
  el.travelSpeed.textContent = `Vitesse : ${fmtSpeed(leg.kmh)}`;
  el.travelReal.textContent = `Durée réelle : ${leg.real}`;
  el.travelEta.textContent = `Arrivée dans ${leg.dur.toFixed(1).replace('.', ',')} s`;
  el.travelFill.style.width = '0%';
  el.travel.classList.remove('hidden');
  updateHUD();
  sound.stopRumble(0.6);
  sound.startTravel(leg.dur);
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
  sound.stopTravel(0.3);
  setTimeout(() => {
    const to = state.destination;
    travel.stop();
    el.travel.classList.add('hidden');
    loadBody(to, { landing: true });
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
    sound.landing(5.0);
    updateHUD();
  }, 380);
}

function finishLanding() {
  player.group.visible = true;
  state.phase = 'explore';
  state.destination = null;
  state.leg = null;
  updateHUD();
  const b = world.body;
  toast(`Bienvenue sur ${b.travelName} ! Gravité ${fmtGravity(b.gravity)}.`, 5200);
  sound.arrive();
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

  const locked = ['countdown', 'liftoff', 'travel', 'landing', 'map'].includes(state.phase);
  const hasInput = wish.lengthSq() > 0.001 && !locked;
  if (hasInput) wish.normalize();

  // Gravité réelle de l'astre (m/s²)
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

  // Limite de la zone jouable (plateforme plus petite sur les géantes)
  const rMax = body.playRadius || 52;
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
    sound.jump();
  }
  if (!vyState.grounded) {
    vyState.vy -= g * dt;
    vyState.y += vyState.vy * dt;
    if (vyState.y <= groundY) {
      const impact = Math.abs(vyState.vy);
      vyState.y = groundY;
      vyState.vy = 0;
      vyState.grounded = true;
      sound.land(Math.min(1, impact / 6));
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

  // Pas (sons synchronisés avec la marche)
  if (!locked && vyState.grounded && speed > 0.6) {
    stepAcc += speed * dt;
    const stride = sprint ? 2.5 : 1.85;
    if (stepAcc >= stride) {
      stepAcc = 0;
      sound.step(sprint);
    }
  } else if (speed < 0.2) {
    stepAcc = 1.2;
  }

  player.group.position.copy(pos);
  player.group.rotation.y = charYaw;
  player.update(dt, { speed, grounded: vyState.grounded, time: t });
}

// ---------------------------------------------------------------- Caméra
function updateCamera(dt, t) {
  if (!state.started) {
    const a = t * 0.12 + 0.6;
    camera.position.set(Math.sin(a) * 26, 8 + Math.sin(a * 0.6) * 2, Math.cos(a) * 26);
    camera.lookAt(0, 9, 0);
    return;
  }

  if (state.phase === 'liftoff') {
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
  let cx = tx + Math.sin(camYaw) * camDist * cp;
  let cy = ty + camDist * sp + 0.4;
  let cz = tz + Math.cos(camYaw) * camDist * cp;
  // sur une station aérienne, la caméra reste à l'intérieur de la rambarde
  if (world.body.station) {
    const cr = Math.hypot(cx, cz);
    const lim = DECK_RADIUS - 0.7;
    if (cr > lim) { cx *= lim / cr; cz *= lim / cr; }
  }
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
  else world.update(dt, elapsed, pos);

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
      sound.countdownBeep(false);
    }
    if (state.countdown <= 0) startLiftoff();
  }

  rocket.update(dt, elapsed);

  // Fin du décollage → voyage
  if (state.phase === 'liftoff' && rocket.state === 'gone' && state.winTimer < 0) {
    state.winTimer = 1.8;
    sound.stopRumble(1.4);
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

  // Post-traitement : lumière volumétrique + flou de mouvement + étalonnage
  const volOn = !travel.active;
  postfx.setVolumetric(world.sunDir, camera, volOn ? (world.body.godRays || 0) : 0, world.body.godTint);
  let damp = 0.46;
  if (state.phase === 'travel') damp = 0.82;
  else if (state.phase === 'liftoff') damp = 0.74;
  else if (state.phase === 'landing') damp = 0.64;
  postfx.setMotion(damp);
  postfx.render(dt, elapsed);

  requestAnimationFrame(frame);
}

// Accès de débogage (console du navigateur)
window.__game = {
  state, pos, rocket, keys, travel, sound, postfx,
  startGame, startCountdown, beginTravel, loadBody, openMap, closeMap, chooseDestination, finishLanding,
  setDestination(id) {
    state.destination = id;
    state.leg = makeLeg(state.bodyId, id);
  },
  setCam(yaw, pitch, dist) {
    if (yaw !== undefined) camYaw = yaw;
    if (pitch !== undefined) camPitch = pitch;
    if (dist !== undefined) camDist = dist;
  },
  get world() { return world; },
};

// ---------------------------------------------------------------- Démarrage
loadBody('earth');
requestAnimationFrame(frame);
