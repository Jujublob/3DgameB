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
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.2, 2000);
const postfx = new PostFX(renderer, scene, camera);
const sound = new Sound();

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
    `${mode} · ${mouse} · Molette : zoom · <b>E</b> : pupitre · <b>M</b> : carte`;
}

let toastTimer = 0;
function toast(msg, ms = 3000) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}

const fmtN = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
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
  const rk = state.rocketId ? ROCKETS[state.rocketId] : null;
  switch (state.phase) {
    case 'explore':
      el.objective.textContent = body.station
        ? 'Station aérostat : explore la nacelle. Carte du système solaire : M ou pupitre (E).'
        : 'Explore librement, sans limite. Carte du système solaire : touche M ou le pupitre (E).';
      break;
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
  if (document.exitPointerLock) document.exitPointerLock();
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
  openPrep();
}

function tryInteract() {
  if (state.phase !== 'explore') return;
  const d = Math.hypot(pos.x - world.consolePos.x, pos.z - world.consolePos.z);
  if (d < 3.4) openMap();
  else toast('Approche-toi du pupitre de navigation (écran bleu).', 2200);
}

// ---------------------------------------------------------------- Préparation de mission
function openPrep() {
  if (document.exitPointerLock) document.exitPointerLock();
  state.phase = 'prep';
  keys.clear();
  state.rocketId = null;
  state.suitId = null;
  state.verdict = null;
  buildPrep();
  el.prep.classList.remove('hidden');
  sound.openMap();
  updateHUD();
}

function closePrep() {
  if (state.phase !== 'prep') return;
  state.phase = 'explore';
  state.destination = null;
  state.leg = null;
  el.prep.classList.add('hidden');
  sound.closeMap();
  updateHUD();
}

function buildPrep() {
  const id = state.destination;
  const b = BODIES[id];
  const d = DEST[id];
  const leg = state.leg || makeLeg(state.bodyId, id);
  el.prepTitle.textContent = `Cap sur ${b.travelName}`;
  el.prepSub.textContent = `${fmtKm(leg.km)} · ≈ ${leg.real} de voyage · Arrivée : ${d.arriveName}`;
  const entryLine = d.landing === 'aero'
    ? `Entrée atmosphérique : <b>${d.entryKmS.toFixed(1).replace('.', ',')} km/s</b> (bouclier ${d.entryTemp})`
    : `Pas d’entrée hypervitesse · mode d’arrivée : <b>${d.landingLabel}</b>`;
  el.prepNeed.innerHTML =
    `<b>Environnement :</b> ${d.need}<br>` +
    `<b>Vitesse totale nécessaire :</b> ≈ ${d.dv.toFixed(1).replace('.', ',')} km/s · ${entryLine}<br>` +
    `<b>Science :</b> ${d.science}<br>` +
    `Tu es responsable de tes choix : un lanceur trop faible, un bouclier insuffisant, un mauvais mode d’atterrissage ou une combinaison inadaptée font échouer la mission.`;

  // ---- Lanceurs
  el.rocketList.innerHTML = '';
  for (const rid of ROCKET_ORDER) {
    const r = ROCKETS[rid];
    const btn = document.createElement('button');
    btn.className = 'pick';
    btn.dataset.id = rid;
    btn.innerHTML =
      `<span class="pk-name">${r.name}</span>` +
      `<span class="pk-tag">${r.padName} · ${r.height.toFixed(1).replace('.', ',')} m de haut · ${r.tag}</span>` +
      `<span class="pk-spec">Δv utile <b>${r.dv.toFixed(1).replace('.', ',')} km/s</b> · entrée max <b>${r.entryMax > 0 ? `${r.entryMax.toFixed(1).replace('.', ',')} km/s` : 'aucune'}</b> · atterrissage : <b>${r.landingText}</b></span>` +
      `<span class="pk-spec">Masse ${r.mass} · poussée ${r.thrust}</span>` +
      `<span class="pk-desc">${r.desc}</span>`;
    btn.addEventListener('click', () => {
      state.rocketId = rid;
      sound.select();
      markPick(el.rocketList, rid);
      refreshPrepSel();
    });
    el.rocketList.appendChild(btn);
  }

  // ---- Combinaisons
  el.suitList.innerHTML = '';
  for (const sid of SUIT_ORDER) {
    const s = SUITS[sid];
    const names = s.bodies.map((bid) => BODIES[bid].name).join(', ');
    const btn = document.createElement('button');
    btn.className = 'pick';
    btn.dataset.id = sid;
    btn.innerHTML =
      `<span class="pk-name">${s.name}</span>` +
      `<span class="pk-tag">Masse ${s.mass} · autonomie ${s.hours}</span>` +
      `<span class="pk-spec">Température <b>${s.temp}</b> · Pression <b>${s.pressure}</b></span>` +
      `<span class="pk-spec">Conçue pour : <b>${names}</b></span>` +
      `<span class="pk-desc">${s.desc}</span>`;
    btn.addEventListener('click', () => {
      state.suitId = sid;
      sound.select();
      markPick(el.suitList, sid);
      refreshPrepSel();
    });
    el.suitList.appendChild(btn);
  }
  refreshPrepSel();
}

function markPick(list, id) {
  for (const c of list.querySelectorAll('.pick')) c.classList.toggle('on', c.dataset.id === id);
}

function refreshPrepSel() {
  const r = state.rocketId ? ROCKETS[state.rocketId] : null;
  const s = state.suitId ? SUITS[state.suitId] : null;
  if (!r && !s) {
    el.prepSel.textContent = 'Aucun choix : prends un lanceur et une combinaison.';
  } else {
    el.prepSel.innerHTML =
      `Lanceur : <b>${r ? `${r.name} (${r.padName})` : '—'}</b> · Combinaison : <b>${s ? s.name : '—'}</b>` +
      (r && s ? ' · Prêt au décollage.' : ' · Choix incomplet.');
  }
  el.prepGo.disabled = !(r && s);
}

el.prepGo.addEventListener('click', () => startCountdown());
el.prepBack.addEventListener('click', () => {
  el.prep.classList.add('hidden');
  state.phase = 'explore';
  openMap();
});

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
  toast('Terre : 3 pas de tir (A, B, C) et 6 combinaisons. Ouvre la carte (M) ou utilise le pupitre (E).', 4600);
}

el.playBtn.addEventListener('click', startGame);
el.mapClose.addEventListener('click', () => { sound.closeMap(); closeMap(); });

// ---------------------------------------------------------------- Échec de mission
const FAIL_TITLES = {
  dv: 'Panne de carburant en route',
  entry: 'Désintégration à l’entrée atmosphérique',
  landing: 'Échec de l’atterrissage',
  suit: 'Sortie impossible : combinaison inadaptée',
};

function failMission(stage) {
  if (state.failDone) return;
  state.failDone = true;
  state.failStage = stage;
  state.phase = 'failed';
  el.flight.classList.add('hidden');
  el.travel.classList.add('hidden');
  el.fade.classList.remove('on');
  sound.stopTravel(0.2);
  sound.stopRumble(0.3);
  sound.boom();
  if (stage === 'suit') sound.alarm();
  rocket.failBurst();
  el.failTitle.textContent = FAIL_TITLES[stage] || 'Mission échouée';
  el.failReason.textContent = state.verdict?.reason || 'La mission a échoué.';
  el.fail.classList.remove('hidden');
  updateHUD();
}

function retryMission() {
  el.fail.classList.add('hidden');
  state.destination = null;
  state.leg = null;
  state.verdict = null;
  state.failDone = false;
  state.failStage = null;
  state.rocketId = null;
  loadBody(state.originId, { landing: false });
  toast('Retour à la base. Choisis une nouvelle destination et un nouveau matériel.', 3200);
}

el.failBtn.addEventListener('click', retryMission);

// ---------------------------------------------------------------- Voyage interplanétaire
function beginTravel() {
  const to = state.destination;
  if (!to) return;
  const leg = state.leg || makeLeg(state.bodyId, to);
  state.leg = leg;
  const dest = BODIES[to];
  const r = ROCKETS[state.rocketId];

  state.phase = 'travel';
  state.travelTime = 0;
  state.travelDur = leg.dur;
  state.fading = false;
  el.flight.classList.add('hidden');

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
  el.travelVehicle.textContent = `${r.name} → ${DEST[to].arriveName} à l’arrivée`;
  el.travelEta.textContent = `Arrivée dans ${leg.dur.toFixed(1).replace('.', ',')} s`;
  el.travelFill.style.width = '0%';
  el.travel.classList.remove('hidden');
  el.fade.classList.remove('on');
  updateHUD();
  sound.stopRumble(0.6);
  sound.startTravel(leg.dur);
}

const DV_FAIL_AT = 0.5;

function updateTravel(dt) {
  state.travelTime += dt;
  travel.update(dt, camera);
  const p = Math.min(1, state.travelTime / state.travelDur);
  el.travelFill.style.width = `${(p * 100).toFixed(1)}%`;
  const left = Math.max(0, state.travelDur - state.travelTime);
  el.travelEta.textContent = `Arrivée dans ${left.toFixed(1).replace('.', ',')} s`;

  // Carburant insuffisant : le moteur s'éteint à mi-parcours
  if (state.verdict && state.verdict.stage === 'dv' && p >= DV_FAIL_AT) {
    failMission('dv');
    return;
  }
  if (p >= 1 && !state.fading) startArrival();
}

function startArrival() {
  state.fading = true;
  el.fade.classList.add('on');
  sound.stopTravel(0.3);
  setTimeout(() => {
    const to = state.destination;
    const dest = DEST[to];
    travel.stop();
    el.travel.classList.add('hidden');
    loadBody(to, { landing: true, arriveId: dest.arrive });
    state.phase = 'landing';
    const v = rocket.vehicle;
    const mode = dest.landing;
    const entry = mode === 'aero';
    const fromY = mode === 'retro' ? 80 + v.height : mode === 'aerostat' ? 48 + v.height : 110 + v.height * 2.2;
    v.group.visible = true;
    rocket.startLanding({ mode, fromY, toY: MOUNT_TOP, dur: 5.8, entry, x: 0, z: 0 });
    camLook.set(0, fromY * 0.55, 0);
    camera.position.set(52, 10, 64);
    camera.lookAt(camLook);
    el.fade.classList.remove('on');
    state.fading = false;
    el.flight.classList.remove('hidden');
    el.flightPhase.textContent = mode === 'aerostat' ? 'Approche de l’aérostat'
      : entry ? 'Entrée atmosphérique' : 'Descente propulsive';
    el.flightStats.textContent = entry
      ? `Vitesse d’entrée : ${dest.entryKmS.toFixed(1).replace('.', ',')} km/s · bouclier : ${dest.entryTemp}`
      : `${dest.landingLabel} · véhicule : ${dest.arriveName}`;
    sound.landing(5.8);
    updateHUD();
  }, 420);
}

function finishLanding() {
  if (state.failDone) return;
  if (state.verdict && state.verdict.stage === 'suit') {
    failMission('suit');
    return;
  }
  el.flight.classList.add('hidden');
  player.setSuit(state.suitId);
  player.group.visible = true;
  state.phase = 'explore';
  state.destination = null;
  state.leg = null;
  state.rocketId = null;
  updateHUD();
  const b = world.body;
  toast(`Bienvenue sur ${b.travelName} ! Gravité ${fmtGravity(b.gravity)}.`, 5200);
  sound.arrive();
}

// ---------------------------------------------------------------- Mise à jour du joueur
const LOCKED = ['countdown', 'liftoff', 'travel', 'landing', 'map', 'prep', 'failed'];

function updatePlayer(dt, t) {
  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const wish = new THREE.Vector3();
  if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) wish.add(fwd);
  if (keys.has('KeyS') || keys.has('ArrowDown')) wish.sub(fwd);
  if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(right);
  if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) wish.sub(right);

  const locked = LOCKED.includes(state.phase);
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

  // Collisions simples (cercles) avec les objets visibles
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

  // Aucun mur invisible sur les planètes : on marche sans limite.
  // Sur une station aérienne, seule la rambarde (visible) retient le joueur.
  if (body.station) {
    const lim = DECK_RADIUS - 0.55;
    const rr = Math.hypot(pos.x, pos.z);
    if (rr > lim) {
      pos.x *= lim / rr;
      pos.z *= lim / rr;
    }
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
    const a = t * 0.06 + 0.6;
    camera.position.set(Math.sin(a) * 190 - 20, 55 + Math.sin(a * 0.6) * 12, Math.cos(a) * 190 + 40);
    camera.lookAt(0, 42, 0);
    return;
  }

  const rp = rocket.group.position;

  if (state.phase === 'liftoff') {
    // Caméra cinématique au sol, loin du pas de tir (les fusées font 110 m)
    const pad = world.padPosition(state.rocketId);
    const cp = new THREE.Vector3(pad.x + 80, 24, pad.z + 168);
    camera.position.lerp(cp, 1 - Math.exp(-dt * 2.4));
    const len = rocket.length;
    const target = new THREE.Vector3(rp.x, Math.min(rp.y + len * 0.36, 300), rp.z);
    camLook.lerp(target, 1 - Math.exp(-dt * 5));
    camShake = Math.max(0, camShake - dt * 0.5);
    const sh = camShake * camShake * 0.9;
    camera.position.x += (Math.random() - 0.5) * sh;
    camera.position.y += (Math.random() - 0.5) * sh;
    camera.lookAt(camLook);
    return;
  }

  if (state.phase === 'landing') {
    // Caméra cinématique : le véhicule d'arrivée descend vers le pas de tir
    camera.position.lerp(new THREE.Vector3(48, 12, 58), 1 - Math.exp(-dt * 2.4));
    const target = new THREE.Vector3(rp.x, rp.y + (rocket.vehicle?.plasma?.y || 3), rp.z);
    camLook.lerp(target, 1 - Math.exp(-dt * 5));
    camera.lookAt(camLook);
    return;
  }

  if (firstPerson) {
    // Vue depuis la tête du personnage (yeux à 1,6 m du sol)
    const eye = new THREE.Vector3(pos.x, pos.y + 1.6, pos.z);
    const cp = Math.cos(camPitch);
    const sp = Math.sin(camPitch);
    camera.position.copy(eye);
    camLook.set(eye.x - Math.sin(camYaw) * cp, eye.y - sp, eye.z - Math.cos(camYaw) * cp);
    camera.lookAt(camLook);
    player.group.visible = false;
    return;
  }
  player.group.visible = true;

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

function updateLiftoff() {
  const t = rocket.flightTime;
  const altKm = Math.min(100, (t / 4.3) * 100);
  const v = 7900 * Math.pow(Math.min(1, t / 4.5), 0.85);
  const rk = ROCKETS[state.rocketId];

  if (t >= 1.05 && state.liftStage < 1) {
    state.liftStage = 1;
    el.flightPhase.textContent = 'Max-Q';
    camShake = 0.9;
    toast('Max-Q : pression dynamique maximale sur la structure.', 2400);
  }
  if (t >= 2.35 && state.liftStage < 2) {
    state.liftStage = 2;
    rocket.stage();
    sound.staging();
    el.flightPhase.textContent = 'Étage 1 séparé';
    toast('Séparation du premier étage.', 2200);
  }
  if (t >= 3.7 && state.liftStage < 3) {
    state.liftStage = 3;
    el.flightPhase.textContent = 'Sortie de l’atmosphère';
    toast('100 km : ligne de Kármán franchie, sortie de l’atmosphère.', 2600);
    el.fade.classList.add('on'); // la Terre s'éloigne : on passe au noir de l'espace
  }
  el.flightStats.textContent = `${rk.name} · altitude ${fmtN(altKm, 1)} km · vitesse ${(v / 1000).toFixed(2).replace('.', ',')} km/s (${Math.round(v * 3.6).toLocaleString('fr-FR')} km/h)`;

  if (t >= 4.55) {
    camShake = 0;
    sound.stopRumble(1.4);
    beginTravel();
  }
}

function updateLandingHUD() {
  const to = state.destination;
  if (!to) return;
  const dest = DEST[to];
  const alt = Math.max(0, rocket.group.position.y - MOUNT_TOP);
  const lp = Math.min(1, rocket.landT / rocket.landDur);
  if (dest.landing === 'aero') {
    if (lp < 0.46) {
      el.flightPhase.textContent = 'Entrée atmosphérique';
      el.flightStats.textContent = `Vitesse d’entrée : ${dest.entryKmS.toFixed(1).replace('.', ',')} km/s · bouclier : ${dest.entryTemp} · altitude ${Math.round(alt).toLocaleString('fr-FR')} m`;
    } else {
      el.flightPhase.textContent = dest.arrive === 'capsule' ? 'Parachutes' : 'Descente freinée';
      el.flightStats.textContent = `${dest.arriveName} · altitude ${Math.round(alt).toLocaleString('fr-FR')} m`;
    }
  } else if (dest.landing === 'aerostat') {
    el.flightPhase.textContent = 'Approche de l’aérostat';
    el.flightStats.textContent = `Ballon H₂ · altitude ${Math.round(alt).toLocaleString('fr-FR')} m · ${dest.landingLabel}`;
  } else {
    el.flightPhase.textContent = 'Descente propulsive';
    el.flightStats.textContent = `Rétrofusée · altitude ${Math.round(alt).toLocaleString('fr-FR')} m · gravité ${fmtGravity(world.body.gravity)}`;
  }
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05) * (state.timeScale || 1);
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

  if (state.phase === 'liftoff') updateLiftoff();

  rocket.update(dt, elapsed);

  // Entrée / atterrissage : échecs ou réussite selon le choix du joueur
  if (state.phase === 'landing' && !state.failDone) {
    updateLandingHUD();
    const lp = Math.min(1, rocket.landT / rocket.landDur);
    if (state.verdict && state.verdict.stage === 'entry' && lp >= 0.24) {
      failMission('entry');
    } else if (state.verdict && state.verdict.stage === 'landing' && lp >= 0.78) {
      failMission('landing');
    } else if (rocket.state === 'idle') {
      finishLanding();
    }
  }

  if (!travel.active) updateCamera(dt, elapsed);

  // Post-traitement : lumière volumétrique + flou de mouvement + étalonnage
  const volOn = !travel.active && state.phase !== 'failed';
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
  state, pos, rocket, keys, travel, sound, postfx, player,
  startGame, startCountdown, beginTravel, loadBody, openMap, closeMap, chooseDestination,
  finishLanding, failMission, retryMission,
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
};

// ---------------------------------------------------------------- Démarrage
loadBody('earth');
requestAnimationFrame(frame);
