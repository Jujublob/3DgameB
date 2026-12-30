import * as THREE from 'three';
import { JupiterParachute } from './parachute.js';
import { PlutoAliens } from './aliens.js';

// ---------------------------------------------------------------- Activités par astre
// Chaque astre a une petite mission d'exploration :
// - collecte / réparation (E près de la balise) : Terre, Lune, Mercure, Vénus, Saturne, Uranus, Neptune
// - gestion de base (E sur un module en panne) : Mars
// - saut en parachute : Jupiter
// - combat contre des extraterrestres : Pluton

// ---------------------------------------------------------------- Petits décors d'objectif
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.5, ...opts });
}

function makeProp(type, color) {
  const g = new THREE.Group();
  const metal = mat(0x9aa3ad, { roughness: 0.38, metalness: 0.8 });
  const dark = mat(0x2a2f38, { roughness: 0.5, metalness: 0.7 });
  const glow = mat(color, { emissive: color, emissiveIntensity: 0.9, roughness: 0.3 });

  if (type === 'wreck') {
    // vaisseau lunaire abandonné, incliné dans le régolithe
    const foil = mat(0xc9a44a, { roughness: 0.45, metalness: 0.7 });
    const white = mat(0xd9d6cf, { roughness: 0.5, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 1.5, 8), foil);
    body.position.y = 1.35;
    g.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1.1, 8), white);
    top.position.y = 2.65;
    g.add(top);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.6, 8), white);
    cap.position.y = 3.5;
    g.add(cap);
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.12), dark);
    hatch.position.set(0, 1.45, 1.38);
    g.add(hatch);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), metal);
      leg.position.set(Math.cos(a) * 1.9, 0.85, Math.sin(a) * 1.9);
      leg.rotation.z = Math.cos(a) * 0.6;
      leg.rotation.x = -Math.sin(a) * 0.6;
      g.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), metal);
      foot.position.set(Math.cos(a) * 2.5, 0.05, Math.sin(a) * 2.5);
      g.add(foot);
    }
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), metal);
    ant.position.set(0.5, 3.4, -0.4);
    g.add(ant);
    g.rotation.z = 0.12;
    g.rotation.x = -0.06;
  } else if (type === 'valve') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.7), dark);
    base.position.y = 0.4;
    g.add(base);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.7, 12), metal);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = 0.95;
    g.add(pipe);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 22), mat(0xd93b2b, { roughness: 0.5 }));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.y = 1.45;
    g.add(wheel);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), metal);
    stem.position.y = 1.2;
    g.add(stem);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glow);
    lamp.position.set(0.42, 0.72, 0.36);
    g.add(lamp);
  } else if (type === 'panel') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.7, 8), metal);
    post.position.y = 0.85;
    g.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.7), dark);
    foot.position.y = 0.07;
    g.add(foot);
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.5), mat(0x16305a, { roughness: 0.25, metalness: 0.7, emissive: 0x0a1f44, emissiveIntensity: 0.4 }));
    p.position.y = 2.0;
    p.rotation.x = 0.5;
    g.add(p);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glow);
    lamp.position.set(0, 1.72, 0.18);
    g.add(lamp);
  } else if (type === 'canister') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.0, 16), mat(0xcfd6de, { roughness: 0.35, metalness: 0.7 }));
    tank.position.y = 0.8;
    g.add(tank);
    for (const y of [0.48, 1.12]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.05, 8, 20), glow);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      g.add(band);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.2, 12), dark);
    cap.position.y = 1.4;
    g.add(cap);
  } else if (type === 'probe') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.4, 8), metal);
    pole.position.y = 0.7;
    g.add(pole);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), mat(0xdcd9d2, { roughness: 0.45, metalness: 0.4 }));
    core.position.y = 1.6;
    g.add(core);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.5), mat(0x16264a, { roughness: 0.25, metalness: 0.7 }));
      wing.position.set(sx * 0.95, 1.6, 0);
      wing.rotation.z = sx * 0.12;
      g.add(wing);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glow);
    lamp.position.set(0, 2.06, 0);
    g.add(lamp);
  } else if (type === 'antenna') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.6), dark);
    base.position.y = 0.1;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.1, 8), metal);
    pole.position.y = 1.15;
    g.add(pole);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.4),
      mat(0xd7dbe0, { roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }),
    );
    dish.position.y = 2.35;
    dish.rotation.x = Math.PI - 0.7;
    g.add(dish);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glow);
    lamp.position.set(0.42, 1.35, 0.42);
    g.add(lamp);
  } else if (type === 'anchor') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 10, 22), mat(0xd93b2b, { roughness: 0.5 }));
    ring.position.y = 1.0;
    g.add(ring);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.16), metal);
    bar.position.y = 1.0;
    g.add(bar);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.0, 8), dark);
    post.position.y = 0.5;
    g.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glow);
    lamp.position.set(0, 1.5, 0);
    g.add(lamp);
  }

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function makeBeacon(color, itemY = 1.9) {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.2, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 22, 10, 1, true), beamMat);
  beam.position.y = 11;
  g.add(beam);
  const itemMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.3, roughness: 0.3, metalness: 0.3 });
  const item = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), itemMat);
  item.position.y = itemY;
  g.add(item);
  return { group: g, item, beam, beamMat, itemMat };
}

// ---------------------------------------------------------------- Collecte / réparation
const COLLECT = {
  earth: {
    title: 'Préparation du lancement : vérifie les 3 vannes de carburant (E)',
    color: 0x6fd3ff,
    items: [
      { x: 26, z: 18, type: 'valve' },
      { x: -30, z: 16, type: 'valve' },
      { x: 12, z: -22, type: 'valve' },
    ],
    progress: (n, total) => `Vannes vérifiées : ${n}/${total}`,
    success: 'Pas de tir prêt au décollage ! Les 3 vannes de carburant sont ouvertes.',
    done: 'Terre : pas de tir vérifié (3/3 vannes).',
  },
  moon: {
    title: 'Récupère le vaisseau lunaire abandonné (E)',
    color: 0xf2f2f2,
    items: [{ x: 24, z: 8, type: 'wreck', itemY: 4.4, r: 4.2 }],
    progress: () => 'Vaisseau lunaire : approche-toi de l’épave et récupère-la (E)',
    success: 'Vaisseau lunaire récupéré ! L’épave est sécurisée pour le retour.',
    done: 'Lune : vaisseau lunaire récupéré.',
  },
  mercury: {
    title: 'Installe les 3 panneaux de bouclier solaire (E)',
    color: 0xffd166,
    items: [
      { x: -17, z: 9, type: 'panel' },
      { x: 19, z: -11, type: 'panel' },
      { x: -6, z: -19, type: 'panel' },
    ],
    progress: (n, total) => `Panneaux solaires installés : ${n}/${total}`,
    success: 'Bouclier solaire opérationnel : les 3 panneaux protègent le site du Soleil.',
    done: 'Mercure : bouclier solaire installé (3/3 panneaux).',
  },
  venus: {
    title: 'Collecte les 3 cartouches de refroidissement avant la surchauffe (E)',
    color: 0xff9a3c,
    items: [
      { x: -19, z: -7, type: 'canister' },
      { x: 19, z: -13, type: 'canister' },
      { x: -4, z: 20, type: 'canister' },
    ],
    timed: 60,
    timeout: 'Surchauffe ! La combinaison a dû se mettre à l’abri : les cartouches sont revenues.',
    progress: (n, total) => `Cartouches de refroidissement : ${n}/${total}`,
    success: 'Surchauffe évitée ! Les 3 cartouches refroidissent la combinaison.',
    done: 'Vénus : combinaison refroidie (3/3 cartouches).',
  },
  saturn: {
    title: 'Récupère les 3 sondes météo larguées dans les nuages (E)',
    color: 0xffe08a,
    items: [
      { x: -11, z: 5, type: 'probe' },
      { x: 9, z: 8, type: 'probe' },
      { x: 4, z: -12, type: 'probe' },
    ],
    progress: (n, total) => `Sondes météo récupérées : ${n}/${total}`,
    success: 'Sondes récupérées ! Leurs mesures d’hélium et d’ammoniac sont enregistrées.',
    done: 'Saturne : sondes météo récupérées (3/3).',
  },
  uranus: {
    title: 'Répare les 3 antennes du ballon (E)',
    color: 0x8ff0ff,
    items: [
      { x: -10, z: 6, type: 'antenna' },
      { x: 10, z: 7, type: 'antenna' },
      { x: -4, z: -12, type: 'antenna' },
    ],
    progress: (n, total) => `Antennes réparées : ${n}/${total}`,
    success: 'Antennes réparées ! La station transmet ses mesures malgré l’axe incliné d’Uranus.',
    done: 'Uranus : antennes réparées (3/3).',
  },
  neptune: {
    title: 'Fixe les 3 ancres avant que la tempête n’emporte la nacelle (E)',
    color: 0x6f9bff,
    items: [
      { x: -11, z: 5, type: 'anchor' },
      { x: 9, z: 8, type: 'anchor' },
      { x: 3, z: -12, type: 'anchor' },
    ],
    timed: 60,
    timeout: 'Rafale à 2 100 km/h ! Les ancres ont lâché : il faut les refixer.',
    progress: (n, total) => `Ancres fixées : ${n}/${total}`,
    success: 'Nacelle sécurisée ! Les 3 ancres tiennent face aux vents de Neptune.',
    done: 'Neptune : nacelle ancrée (3/3).',
  },
};

function buildCollect(ctx, cfg) {
  const { root, height, sound, toast } = ctx;
  const group = new THREE.Group();
  root.add(group);
  const items = [];
  for (const it of cfg.items) {
    const y = height(it.x, it.z);
    const b = makeBeacon(cfg.color, it.itemY || 1.9);
    const holder = new THREE.Group();
    holder.position.set(it.x, y, it.z);
    holder.add(b.group);
    holder.add(makeProp(it.type, cfg.color));
    group.add(holder);
    items.push({ ...it, y, b, holder, done: false });
  }
  const total = items.length;
  let left = total;
  let done = false;
  let timer = cfg.timed || 0;

  function reset() {
    for (const it of items) {
      it.done = false;
      it.holder.visible = true;
    }
    left = total;
    timer = cfg.timed || 0;
  }

  return {
    overrideActive: false,
    status() {
      if (done) return cfg.done;
      const base = cfg.progress(total - left, total);
      return timer > 0 ? `${base} · ${Math.ceil(timer)} s` : base;
    },
    tryInteract(pos) {
      if (done) return false;
      for (const it of items) {
        if (it.done) continue;
        const r = it.r || 3.1;
        if (Math.hypot(pos.x - it.x, pos.z - it.z) > r || Math.abs(pos.y - it.y) > 8) continue;
        it.done = true;
        it.holder.visible = false;
        left -= 1;
        sound.select();
        if (left === 0) {
          done = true;
          sound.arrive();
          toast(cfg.success, 4600);
        } else {
          toast(`${cfg.progress(total - left, total)}`, 2200);
        }
        return true;
      }
      return false;
    },
    update(dt, t, pos, keys, camYaw, explore) {
      if (!explore) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.done) continue;
        it.b.item.rotation.y = t * 1.6 + i;
        it.b.item.position.y = (it.itemY || 1.9) + Math.sin(t * 2.2 + i) * 0.14;
        it.b.beamMat.opacity = 0.16 + Math.sin(t * 2.6 + i) * 0.06;
      }
      if (!done && cfg.timed) {
        timer -= dt;
        if (timer <= 0) {
          reset();
          sound.alarm();
          toast(cfg.timeout, 3600);
        }
      }
    },
    dispose() {
      group.removeFromParent();
    },
  };
}

// ---------------------------------------------------------------- Mars : gérer la base
function buildMars(ctx) {
  const { root, height, sound, toast } = ctx;
  const HOLD = 15;
  const group = new THREE.Group();
  root.add(group);
  const defs = [
    { key: 'o2', label: 'Oxygène', x: -6, z: 17, tLeft: 12 },
    { key: 'eau', label: 'Eau', x: 8, z: 46, tLeft: 17 },
    { key: 'energie', label: 'Énergie', x: -12, z: 40, tLeft: 21 },
  ];
  const white = mat(0xe9e6e0, { roughness: 0.55, metalness: 0.15 });
  const trim = mat(0xd86a2a, { roughness: 0.5, metalness: 0.3 });
  const metal = mat(0x59616e, { roughness: 0.42, metalness: 0.85 });
  const mods = [];

  for (const d of defs) {
    const y = height(d.x, d.z);
    const g = new THREE.Group();
    g.position.set(d.x, y, d.z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.35, 1.5), white);
    box.position.y = 0.7;
    g.add(box);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.7), trim);
    roof.position.y = 1.45;
    g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.1), mat(0x2a2f38, { roughness: 0.6, metalness: 0.4 }));
    door.position.set(0, 0.45, 0.76);
    g.add(door);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.3, 10), metal);
    pipe.position.set(0.75, 1.9, 0);
    g.add(pipe);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x39ff9c, emissive: 0x39ff9c, emissiveIntensity: 1.2, roughness: 0.3 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), lampMat);
    lamp.position.set(0.75, 2.62, 0);
    g.add(lamp);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x39ff9c, transparent: true, opacity: 0.22, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 26, 10, 1, true), beamMat);
    beam.position.y = 15.6;
    g.add(beam);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(g);
    ctx.colliders.push({ x: d.x, z: d.z, r: 1.4 });
    mods.push({ ...d, y, g, lampMat, beamMat, ok: true, tLeft: d.tLeft });
  }

  let hold = 0;
  let done = false;

  function setVisual(m) {
    const c = m.ok ? 0x39ff9c : 0xff3b2b;
    m.lampMat.color.setHex(c);
    m.lampMat.emissive.setHex(c);
    m.beamMat.color.setHex(c);
    m.beamMat.opacity = m.ok ? 0.18 : 0.3;
  }

  return {
    overrideActive: false,
    status() {
      if (done) return 'Mars : base stabilisée. Les trois modules fonctionnent.';
      const st = mods.map((m) => `${m.label} ${m.ok ? 'OK' : 'PANNE'}`).join(' · ');
      return `Base martienne : ${st} · Stabilisation ${Math.floor(hold)}/${HOLD} s · E sur un module en panne`;
    },
    tryInteract(pos) {
      if (done) return false;
      for (const m of mods) {
        if (Math.hypot(pos.x - m.x, pos.z - m.z) > 3.4 || Math.abs(pos.y - m.y) > 8) continue;
        if (m.ok) {
          toast(`${m.label} : le module fonctionne. Surveille les autres.`, 2000);
          return true;
        }
        m.ok = true;
        m.tLeft = 24 + Math.random() * 4;
        setVisual(m);
        sound.select();
        toast(`${m.label} rétabli. Garde les trois modules en marche ${HOLD} s.`, 2600);
        return true;
      }
      return false;
    },
    update(dt, t, pos, keys, camYaw, explore) {
      if (!explore || done) return;
      let allOk = true;
      for (const m of mods) {
        if (m.ok) {
          m.tLeft -= dt;
          if (m.tLeft <= 0) {
            m.ok = false;
            m.tLeft = 0;
            setVisual(m);
            sound.alarm();
            toast(`Panne ${m.label} ! Rejoins le module et appuie sur E.`, 3000);
          }
        }
        if (!m.ok) allOk = false;
        m.lampMat.emissiveIntensity = m.ok ? 1.0 + Math.sin(t * 3) * 0.3 : 1.4 + Math.sin(t * 9) * 0.6;
      }
      if (allOk) {
        hold += dt;
        if (hold >= HOLD) {
          done = true;
          sound.arrive();
          toast('Base martienne stabilisée ! Oxygène, eau et énergie tiennent en continu.', 4800);
        }
      } else {
        hold = 0;
      }
    },
    dispose() {
      group.removeFromParent();
    },
  };
}

// ---------------------------------------------------------------- Fabrique
export function createActivity(ctx) {
  const id = ctx.bodyId;
  if (id === 'jupiter') {
    return new JupiterParachute({
      root: ctx.root, height: ctx.height, sound: ctx.sound, toast: ctx.toast, spawn: ctx.spawn,
    });
  }
  if (id === 'pluto') {
    return new PlutoAliens({
      root: ctx.root, height: ctx.height, camera: ctx.camera, canvas: ctx.canvas, sound: ctx.sound, toast: ctx.toast,
    });
  }
  if (id === 'mars') return buildMars(ctx);
  return buildCollect(ctx, COLLECT[id] || COLLECT.earth);
}
