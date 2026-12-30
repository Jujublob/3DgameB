import * as THREE from 'three';
import { createWorld } from './world.js';
import { BODIES, MOUNT_TOP, DECK_RADIUS } from './bodies.js';
import { PLANET_DATA, PLANET_ORDER, makeLeg } from './planets.js';
import { ROCKETS, ROCKET_ORDER, SUITS, SUIT_ORDER, DEST, checkMission } from './missions.js';
import { Character } from './character.js';
import { Rocket } from './rocket.js';
import { Travel } from './travel.js';
import { PostFX } from './postfx.js';
import { Sound } from './sound.js';
import { createActivity } from './activities.js';
import { updateCamera } from './camera.js';
import { updateLiftoff, updateLandingHUD, failMission, retryMission, beginTravel, updateTravel, finishLanding } from './flight.js';
import { updatePlayer } from './player.js';
import { createUI } from './ui.js';

// ---------------------------------------------------------------- Rendu
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1.5);
let pixelRatio = MAX_PIXEL_RATIO;
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.2, 2000);
const postfx = new PostFX(renderer, scene, camera);
const sound = new Sound();

// Qualité adaptative : on ajuste la résolution interne pour garder un jeu fluide.
function applyPixelRatio(pr) {
  pixelRatio = pr;
  renderer.setPixelRatio(pr);
  postfx.setPixelRatio(pr);
  postfx.setSize(window.innerWidth, window.innerHeight);
}

// ---------------------------------------------------------------- État du jeu
const state = {
  started: false,
  phase: 'explore', // explore | map | prep | countdown | liftoff | travel | landing | failed
  bodyId: 'earth',
  originId: 'earth',
  destination: null,
  leg: null,
  rocketId: null,
  suitId: 'emu',
  verdict: null,
  countdown: 0,
  countdownBeep: 6,
  winTimer: -1,
  travelTime: 0,
  travelDur: 0,
  fading: false,
  liftStage: 0,
  failStage: null,
  failDone: false,
  arriveId: null,
  timeScale: 1, // accéléré pour les tests automatiques
};

const pos = new THREE.Vector3(0, 0, 32);
const vel = new THREE.Vector3();
const vyState = { vy: 0, grounded: true, y: pos.y };
let charYaw = Math.PI;
let stepAcc = 0;

let camYaw = 0;
let camPitch = 0.3;
let camDist = 7.5;
let camShake = 0;
const camLook = new THREE.Vector3(0, 6, 0);
let firstPerson = false; // vue depuis la tête du personnage
let mouseLocked = false; // souris captive (Pointer Lock)
const FP_PITCH_MIN = -1.05; // en vue tête, on peut regarder vers le haut
function clampPitch() {
  camPitch = firstPerson
    ? THREE.MathUtils.clamp(camPitch, FP_PITCH_MIN, 1.15)
    : THREE.MathUtils.clamp(camPitch, 0.02, 1.15);
}

// ---------------------------------------------------------------- DOM
const el = {
  hud: document.getElementById('hud'),
  overlay: document.getElementById('overlay'),
  playBtn: document.getElementById('play-btn'),
  bodyName: document.getElementById('body-name'),
  gravity: document.getElementById('gravity'),
  objective: document.getElementById('objective'),
  info: document.getElementById('info'),
  toast: document.getElementById('toast'),
  countdown: document.getElementById('countdown'),
  flight: document.getElementById('flight'),
  flightPhase: document.getElementById('flight-phase'),
  flightStats: document.getElementById('flight-stats'),
  travel: document.getElementById('travel'),
  travelDest: document.getElementById('travel-dest'),
  travelDist: document.getElementById('travel-dist'),
  travelSpeed: document.getElementById('travel-speed'),
  travelReal: document.getElementById('travel-real'),
  travelVehicle: document.getElementById('travel-vehicle'),
  travelFill: document.getElementById('travel-fill'),
  travelEta: document.getElementById('travel-eta'),
  fade: document.getElementById('fade'),
  map: document.getElementById('map'),
  mapSub: document.getElementById('map-sub'),
  mapList: document.getElementById('map-list'),
  mapClose: document.getElementById('map-close'),
  prep: document.getElementById('prep'),
  prepTitle: document.getElementById('prep-title'),
  prepSub: document.getElementById('prep-sub'),
  prepNeed: document.getElementById('prep-need'),
  rocketList: document.getElementById('rocket-list'),
  suitList: document.getElementById('suit-list'),
  prepSel: document.getElementById('prep-sel'),
  prepGo: document.getElementById('prep-go'),
  prepBack: document.getElementById('prep-back'),
  fail: document.getElementById('fail'),
  failTitle: document.getElementById('fail-title'),
  failReason: document.getElementById('fail-reason'),
  failBtn: document.getElementById('fail-btn'),
  soundBtn: document.getElementById('sound-btn'),
  hint: document.getElementById('hint'),
};

function updateHint() {
  if (!el.hint) return;
  const mode = firstPerson ? 'Vue tête (<b>V</b> : vue 3e personne)' : 'Vue 3e personne (<b>V</b> : vue tête)';
  const mouse = mouseLocked ? '<b>Souris captive</b> (Échap pour libérer)' : 'clic sur l’écran : capturer la souris';
  el.hint.innerHTML =
    `<b>ZQSD / WASD</b> ou flèches : bouger · <b>Maj</b> : courir · <b>Espace</b> : sauter<br />` +
    `${mode} · ${mouse} · Molette : zoom · <b>E</b> : agir / pupitre · <b>M</b> : carte`;
}

let toastTimer = 0;
function toast(msg, ms = 3000) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}

const fmtGravity = (g) => `${g.toFixed(2).replace('.', ',')} m/s²`;

function updateHUD() {
  const body = world ? world.body : BODIES.earth;
  el.bodyName.textContent = body.name;
  el.gravity.textContent = `Gravité ${fmtGravity(body.gravity)}`;
  const destName = state.destination ? BODIES[state.destination].travelName : '';
  const rk = state.rocketId ? ROCKETS[state.rocketId] : null;
  switch (state.phase) {
    case 'explore': {
      const act = activity && activity.status ? activity.status() : '';
      el.objective.textContent = act
        ? act + ' · Carte du système solaire : M.'
        : body.station
          ? 'Station aérostat : explore la nacelle. Carte du système solaire : M ou pupitre (E).'
          : 'Explore librement, sans limite. Carte du système solaire : touche M ou le pupitre (E).';
      break;
    }
    case 'map':
      el.objective.textContent = 'Choisis ta destination dans la carte.';
      break;
    case 'prep':
      el.objective.textContent = `Préparation de mission vers ${destName} : choisis un lanceur et une combinaison.`;
      break;
    case 'countdown':
      el.objective.textContent = `Décollage imminent — ${rk ? rk.name : ''} sur le ${rk ? rk.padName.toLowerCase() : 'pas de tir'}, cap sur ${destName}.`;
      break;
    case 'liftoff':
      el.objective.textContent = `Décollage du ${rk ? rk.name : 'lanceur'} ! Cap sur ${destName}.`;
      break;
    case 'travel':
      el.objective.textContent = `Voyage vers ${destName} à bord du ${rk ? rk.name : 'vaisseau'}...`;
      break;
    case 'landing':
      el.objective.textContent = `Arrivée sur ${destName} à bord du ${DEST[state.destination]?.arriveName || 'véhicule d’arrivée'}...`;
      break;
    case 'failed':
      el.objective.textContent = 'Mission échouée. Change de lanceur ou de combinaison.';
      break;
    default:
      el.objective.textContent = 'Explore librement.';
  }
}

function fillInfo(body) {
  const d = DEST[body.id];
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
    ['Arrivée', d ? d.arriveName : '—'],
  ];
  el.info.innerHTML =
    `<div class="info-head">FICHE ASTRE</div>` +
    rows.map(([k, v]) => `<div class="info-row"><span>${k}</span><b>${v}</b></div>`).join('') +
    `<ul class="info-reliefs">${body.reliefs.map((r) => `<li>${r}</li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- Fusée, voyage, personnages
const rocket = new Rocket(scene);
const travel = new Travel(scene, rocket);

const player = new Character({ suitId: 'emu', scale: 0.95 });
scene.add(player.group);

const npcCheer = new Character({ suitId: 'emu', scale: 0.95 });
npcCheer.group.position.set(-6.5, 0, 34.5);
npcCheer.group.rotation.y = Math.atan2(0 - -6.5, 24 - 34.5);
scene.add(npcCheer.group);

const npcWave = new Character({ suitId: 'emu', scale: 0.97 });
npcWave.group.position.set(-10.5, 0, 37.5);
npcWave.group.rotation.y = Math.atan2(0 - -10.5, 24 - 37.5);
scene.add(npcWave.group);

// ---------------------------------------------------------------- Mondes
let world = null;
let activity = null;
let lastObjective = '';

function loadBody(id, { landing = false, arriveId = null } = {}) {
  if (world) world.dispose();
  world = createWorld(scene, renderer, id);
  scene.environment = world.envMap;
  scene.fog = world.fog;
  scene.background = world.background;

  state.bodyId = id;
  state.phase = 'explore';
  state.winTimer = -1;
  state.countdown = 0;
  state.fading = false;
  state.failDone = false;
  state.failStage = null;
  el.flight.classList.add('hidden');
  el.travel.classList.add('hidden');
  el.fail.classList.add('hidden');
  el.countdown.classList.remove('show');

  rocket.setSmokeColor(world.body.smokeColor);
  world.setTowerArm(false);

  if (landing && arriveId) {
    // le véhicule d'arrivée est propre à la destination (LM, Venera, aérostat...)
    rocket.reset();
    rocket.setType(arriveId);
    rocket.group.visible = false; // il apparaît au début de la descente
    state.arriveId = arriveId;
    if (id === 'earth') for (const r of ROCKET_ORDER) world.setParked(r, false);
  } else if (id === 'earth') {
    // Terre : la flotte est garée sur les 3 pas de tir
    rocket.setType('saturn5');
    rocket.reset();
    rocket.group.visible = false;
    for (const r of ROCKET_ORDER) world.setParked(r, true);
    state.arriveId = null;
  } else {
    // autres mondes : le véhicule d'arrivée reste posé sur le pas de tir
    const arr = DEST[id]?.arrive || 'lm';
    rocket.reset();
    rocket.setType(arr);
    rocket.place(0, MOUNT_TOP, 0, 0);
    rocket.group.visible = true;
    state.arriveId = arr;
  }

  const spawnZ = world.body.station ? 8.5 : 32;
  pos.set(0, world.terrainHeight(0, spawnZ), spawnZ);
  vel.set(0, 0, 0);
  vyState.vy = 0;
  vyState.grounded = true;
  vyState.y = pos.y;
  stepAcc = 0;
  charYaw = Math.PI;
  camYaw = 0;
  camPitch = world.body.station ? 0.5 : 0.22;
  camDist = 8.5;
  camLook.set(0, 6, 0);

  player.setSuit(state.suitId);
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

  // activité propre à l'astre (collecte, base, saut en parachute, combat...)
  if (activity && activity.dispose) activity.dispose();
  activity = createActivity({
    root: world.root, colliders: world.colliders, bodyId: id, height: world.terrainHeight,
    camera, canvas, sound, toast, spawn: pos,
  });
  lastObjective = '';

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
    if (e.code === 'Escape') {
      if (state.phase === 'map') { closeMap(); return; }
      if (state.phase === 'prep') { closePrep(); return; }
    }
    if (e.code === 'KeyE' && state.phase === 'explore') {
      tryInteract();
      return;
    }
    if (e.code === 'KeyV' && !['countdown', 'liftoff', 'travel', 'landing'].includes(state.phase)) {
      firstPerson = !firstPerson;
      clampPitch();
      updateHint();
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
  if (mouseLocked) return;
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (mouseLocked || !dragging || !state.started) return;
  camYaw -= (e.clientX - lastX) * 0.0052;
  camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastY) * 0.004, 0.02, 1.15);
  lastX = e.clientX;
  lastY = e.clientY;
});
const endDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// Souris captive : un clic sur l'écran capture la souris, qui pilote alors la caméra
// sans glisser. Échap libère la souris.
canvas.addEventListener('click', () => {
  if (!state.started || state.phase !== 'explore') return;
  if (document.pointerLockElement === canvas) return;
  if (canvas.requestPointerLock) canvas.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  mouseLocked = document.pointerLockElement === canvas;
  updateHint();
});
document.addEventListener('mousemove', (e) => {
  if (!mouseLocked || !state.started) return;
  camYaw -= e.movementX * 0.0022;
  camPitch += e.movementY * 0.0022;
  clampPitch();
});
canvas.addEventListener('wheel', (e) => {
  if (!state.started) return;
  camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.008, 4, 16);
}, { passive: true });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyPixelRatio(pixelRatio);
});

el.soundBtn.addEventListener('click', () => {
  sound.init();
  const muted = sound.toggleMute();
  el.soundBtn.textContent = muted ? '🔇' : '🔊';
});

// ---------------------------------------------------------------- Carte, préparation et interactions (ui.js)
const ui = createUI({
  state, el, keys, sound, toast, updateHUD, startCountdown,
  get world() { return world; },
  get activity() { return activity; },
});
const { openMap, closeMap, closePrep, chooseDestination, tryInteract } = ui;

// ---------------------------------------------------------------- Départ
function prepareRocketForMission() {
  const p = world.padPosition(state.rocketId);
  world.setParked(state.rocketId, false);
  rocket.setType(state.rocketId);
  rocket.reset();
  rocket.place(p.x, MOUNT_TOP, p.z, 0);
  rocket.group.visible = true;
  world.setTowerArm(true);
}

function startCountdown() {
  if (!state.rocketId || !state.suitId || !state.destination) return;
  state.originId = state.bodyId;
  state.verdict = checkMission(state.rocketId, state.suitId, state.destination);
  state.suitId = state.suitId;
  player.setSuit(state.suitId);
  el.prep.classList.add('hidden');

  prepareRocketForMission();

  state.phase = 'countdown';
  state.countdown = 5.0;
  state.countdownBeep = 6;
  state.liftStage = 0;
  state.failDone = false;
  rocket.startCountdown();
  el.countdown.classList.add('show');
  el.countdown.textContent = '5';
  updateHUD();
  sound.countdownBeep(false);
  const r = ROCKETS[state.rocketId];
  toast(`${r.name} sur le ${r.padName.toLowerCase()} : décollage pour ${BODIES[state.destination].travelName} dans 5 s…`, 2800);
  void state.suitId;
}

function startLiftoff() {
  state.phase = 'liftoff';
  state.winTimer = -1;
  state.liftStage = 0;
  rocket.startLiftoff();
  el.countdown.classList.remove('show');
  el.flight.classList.remove('hidden');
  el.flightPhase.textContent = 'Décollage';
  el.flightStats.textContent = 'Allumage des moteurs…';
  camShake = 1;
  sound.startRumble();
  sound.countdownBeep(true);
  updateHUD();
  toast(`Décollage du ${ROCKETS[state.rocketId].name} ! Cap sur ${BODIES[state.destination].travelName}.`, 3200);
}

function startGame() {
  if (state.started) return;
  state.started = true;
  el.overlay.classList.add('hidden');
  el.hud.classList.remove('hidden');
  camYaw = 0;
  camPitch = 0.22;
  camDist = 8.5;
  sound.init();
  sound.setWorld(state.bodyId);
  sound.ui();
  updateHUD();
  updateHint();
  toast('Terre : vérifie les 3 vannes de carburant (E), puis pars explorer les astres avec la carte (M).', 4600);
}

el.playBtn.addEventListener('click', startGame);

el.failBtn.addEventListener('click', () => retryMission(missionCtx));

// ---------------------------------------------------------------- Boucle
const clock = new THREE.Clock();
let elapsed = 0;
const missionCtx = {
  state, el, rocket, travel, player, camera, postfx, sound, toast, scene, camLook, npcCheer, npcWave,
  get world() { return world; },
  loadBody, updateHUD,
};
const flightCtx = { rocket, state, el, sound, toast, setShake(v) { camShake = v; }, beginTravel: () => beginTravel(missionCtx) };
const landingCtx = { rocket, state, el, get world() { return world; } };
const camArgs = { camera, world, rocket, state, player, started: false, firstPerson: false, yaw: 0, pitch: 0, dist: 0, look: camLook, shake: 0 };
const pArgs = { pos, vel, vyState, keys, world: null, activity: null, state, sound, player, camYaw: 0, charYaw: Math.PI, stepAcc: 0 };
let perfAcc = 0;
let perfFrames = 0;
let perfTime = 0;
let lastPrChange = 0;

function frame() {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05) * (state.timeScale || 1);
  elapsed += dt;

  if (travel.active) updateTravel(missionCtx, dt);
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

  if (state.started) {
    pArgs.world = world;
    pArgs.activity = activity;
    pArgs.camYaw = camYaw;
    pArgs.charYaw = charYaw;
    pArgs.stepAcc = stepAcc;
    updatePlayer(dt, elapsed, pArgs);
    charYaw = pArgs.charYaw;
    stepAcc = pArgs.stepAcc;
  } else player.update(dt, { speed: 0, grounded: true, time: elapsed });

  // activité de l'astre (objectif, mini-jeu) + ligne d'objectif à l'écran
  if (activity) {
    activity.update(dt, elapsed, pos, keys, camYaw, state.phase === 'explore');
    if (state.phase === 'explore') {
      const line = `${activity.status()} · Carte du système solaire : M.`;
      if (line !== lastObjective) {
        lastObjective = line;
        el.objective.textContent = line;
      }
    } else {
      lastObjective = '';
    }
  }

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

  if (state.phase === 'liftoff') updateLiftoff(flightCtx);

  rocket.update(dt, elapsed);

  // Entrée / atterrissage : échecs ou réussite selon le choix du joueur
  if (state.phase === 'landing' && !state.failDone) {
    updateLandingHUD(landingCtx);
    const lp = Math.min(1, rocket.landT / rocket.landDur);
    if (state.verdict && state.verdict.stage === 'entry' && lp >= 0.24) {
      failMission(missionCtx, 'entry');
    } else if (state.verdict && state.verdict.stage === 'landing' && lp >= 0.78) {
      failMission(missionCtx, 'landing');
    } else if (rocket.state === 'idle') {
      finishLanding(missionCtx);
    }
  }

  if (!travel.active) {
    camArgs.world = world;
    camArgs.started = state.started;
    camArgs.firstPerson = firstPerson;
    camArgs.yaw = camYaw;
    camArgs.pitch = camPitch;
    camArgs.dist = camDist;
    camArgs.look = camLook;
    camArgs.shake = camShake;
    updateCamera(dt, elapsed, camArgs);
    camShake = camArgs.shake;
  }

  // Post-traitement : lumière volumétrique (si atmosphère) + étalonnage
  const volOn = !travel.active && state.phase !== 'failed' && world.body.skyKind !== 'airless';
  postfx.setVolumetric(world.sunDir, camera, volOn ? (world.body.godRays || 0) : 0, world.body.godTint);
  postfx.render(dt, elapsed);

  // Qualité adaptative : baisse la résolution si le jeu rame, la remonte si ça va vite.
  const pdt = Math.min(rawDt, 0.25);
  perfTime += pdt;
  perfAcc += pdt;
  perfFrames += 1;
  if (perfAcc >= 1.5) {
    const fps = perfFrames / perfAcc;
    perfAcc = 0;
    perfFrames = 0;
    if (perfTime > 4 && perfTime - lastPrChange > 2.5) {
      if (fps < 46 && pixelRatio > 0.7) {
        applyPixelRatio(Math.max(0.7, +(pixelRatio - 0.15).toFixed(2)));
        lastPrChange = perfTime;
      } else if (fps > 58 && pixelRatio < MAX_PIXEL_RATIO) {
        applyPixelRatio(Math.min(MAX_PIXEL_RATIO, +(pixelRatio + 0.1).toFixed(2)));
        lastPrChange = perfTime;
      }
    }
  }

  requestAnimationFrame(frame);
}

// Accès de débogage (console du navigateur)
window.__game = {
  state, pos, rocket, keys, travel, sound, postfx, player,
  startGame, startCountdown, loadBody, openMap, closeMap, chooseDestination,
  beginTravel: () => beginTravel(missionCtx),
  finishLanding: () => finishLanding(missionCtx),
  failMission: (stage) => failMission(missionCtx, stage),
  retryMission: () => retryMission(missionCtx),
  setDestination(id) {
    state.destination = id;
    state.leg = makeLeg(state.bodyId, id);
  },
  selectMission(rocketId, suitId) {
    state.rocketId = rocketId;
    state.suitId = suitId;
  },
  /** Raccourci de test : destination + lanceur + combinaison, puis compte à rebours. */
  quickMission(destId, rocketId, suitId) {
    state.destination = destId;
    state.leg = makeLeg(state.bodyId, destId);
    state.rocketId = rocketId;
    state.suitId = suitId;
    startCountdown();
  },
  setCam(yaw, pitch, dist) {
    if (yaw !== undefined) camYaw = yaw;
    if (pitch !== undefined) camPitch = pitch;
    if (dist !== undefined) camDist = dist;
  },
  toggleView() {
    firstPerson = !firstPerson;
    clampPitch();
    updateHint();
  },
  get firstPerson() { return firstPerson; },
  get mouseLocked() { return mouseLocked; },
  get world() { return world; },
  get activity() { return activity; },
  get pixelRatio() { return pixelRatio; },
};

// ---------------------------------------------------------------- Démarrage
loadBody('earth');
requestAnimationFrame(frame);
