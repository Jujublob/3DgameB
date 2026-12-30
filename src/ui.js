import { BODIES } from './bodies.js';
import { PLANET_ORDER, makeLeg } from './planets.js';
import { ROCKETS, ROCKET_ORDER, SUITS, SUIT_ORDER, DEST } from './missions.js';

const fmtGravity = (g) => `${g.toFixed(2).replace('.', ',')} m/s²`;
function fmtKm(km) {
  if (km >= 1e9) return `${(km / 1e9).toFixed(2).replace('.', ',')} Md km`;
  if (km >= 1e6) return `${(km / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M km`;
  return `${km.toLocaleString('fr-FR')} km`;
}

/**
 * Interface : carte du système solaire, préparation de mission (lanceur + combinaison)
 * et touche E (objectif de l'astre, pupitre de navigation).
 * ctx = { state, el, keys, sound, toast, updateHUD, startCountdown, world, activity }
 */
export function createUI(ctx) {
  const { state, el, keys, sound, toast, updateHUD, startCountdown } = ctx;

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

  function tryInteract(pos) {
    if (state.phase !== 'explore') return;
    if (ctx.activity && ctx.activity.tryInteract && ctx.activity.tryInteract(pos)) return;
    const w = ctx.world;
    const d = Math.hypot(pos.x - w.consolePos.x, pos.z - w.consolePos.z);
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

  el.mapClose.addEventListener('click', () => { sound.closeMap(); closeMap(); });
  el.prepGo.addEventListener('click', () => startCountdown());
  el.prepBack.addEventListener('click', () => {
    el.prep.classList.add('hidden');
    state.phase = 'explore';
    openMap();
  });

  return { openMap, closeMap, openPrep, closePrep, chooseDestination, tryInteract };
}
