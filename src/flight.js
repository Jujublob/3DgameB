import * as THREE from 'three';
import { BODIES, MOUNT_TOP } from './bodies.js';
import { DEST, ROCKETS } from './missions.js';
import { makeLeg } from './planets.js';

const fmtN = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fmtGravity = (g) => `${g.toFixed(2).replace('.', ',')} m/s²`;
const fmtSpeed = (v) => `${v.toLocaleString('fr-FR')} km/h`;
function fmtKm(km) {
  if (km >= 1e9) return `${(km / 1e9).toFixed(2).replace('.', ',')} Md km`;
  if (km >= 1e6) return `${(km / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M km`;
  return `${km.toLocaleString('fr-FR')} km`;
}

// ctx = { state, el, rocket, travel, player, camera, postfx, sound, toast, scene, camLook, world, npcCheer, npcWave, loadBody, updateHUD }

/** Décollage : Max-Q, séparation du 1er étage, sortie de l'atmosphère, puis voyage. */
export function updateLiftoff(s) {
  const { rocket, state, el, sound, toast, setShake, beginTravel } = s;
  const t = rocket.flightTime;
  const altKm = Math.min(100, (t / 4.3) * 100);
  const v = 7900 * Math.pow(Math.min(1, t / 4.5), 0.85);
  const rk = ROCKETS[state.rocketId];

  if (t >= 1.05 && state.liftStage < 1) {
    state.liftStage = 1;
    el.flightPhase.textContent = 'Max-Q';
    setShake(0.9);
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
    setShake(0);
    sound.stopRumble(1.4);
    beginTravel();
  }
}

/** Texte de l'écran de vol pendant l'arrivée (entrée, parachutes, rétrofusée, aérostat). */
export function updateLandingHUD(s) {
  const { state, rocket, el, world } = s;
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

// ---------------------------------------------------------------- Échec de mission
const FAIL_TITLES = {
  dv: 'Panne de carburant en route',
  entry: 'Désintégration à l’entrée atmosphérique',
  landing: 'Échec de l’atterrissage',
  suit: 'Sortie impossible : combinaison inadaptée',
};

export function failMission(s, stage) {
  const { state, el, sound, rocket, updateHUD } = s;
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

export function retryMission(s) {
  const { el, state, loadBody, toast } = s;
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

// ---------------------------------------------------------------- Voyage interplanétaire
export function beginTravel(s) {
  const { state, el, world, scene, player, npcCheer, npcWave, travel, postfx, sound, updateHUD } = s;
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

export function updateTravel(s, dt) {
  const { state, travel, camera, el } = s;
  state.travelTime += dt;
  travel.update(dt, camera);
  const p = Math.min(1, state.travelTime / state.travelDur);
  el.travelFill.style.width = `${(p * 100).toFixed(1)}%`;
  const left = Math.max(0, state.travelDur - state.travelTime);
  el.travelEta.textContent = `Arrivée dans ${left.toFixed(1).replace('.', ',')} s`;

  // Carburant insuffisant : le moteur s'éteint à mi-parcours
  if (state.verdict && state.verdict.stage === 'dv' && p >= DV_FAIL_AT) {
    failMission(s, 'dv');
    return;
  }
  if (p >= 1 && !state.fading) startArrival(s);
}

function startArrival(s) {
  const { state, el, sound, travel, rocket, camera, camLook, loadBody, updateHUD } = s;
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

export function finishLanding(s) {
  const { state, el, player, world, updateHUD, toast, sound } = s;
  if (state.failDone) return;
  if (state.verdict && state.verdict.stage === 'suit') {
    failMission(s, 'suit');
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
