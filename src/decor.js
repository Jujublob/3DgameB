import * as THREE from 'three';
import { canvasTex } from './space.js';

/** Décor propre à chaque astre (caisses, arbres, rochers, dômes, drapeaux, modules...). */
export function buildDecor({ root, colliders, height, body, bodyId, metalMat, darkMetal }) {
  if (bodyId === 'earth') {
    // caisses
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb9803f, roughness: 0.8 });
    const crateSpots = [[15.8, 34.2, 1.3, 0.3], [17.4, 35.8, 1.0, -0.4], [14.4, 36.4, 0.9, 0.9], [13.0, 32.4, 1.2, 0.2]];
    for (const [x, z, s, ry] of crateSpots) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      crate.position.set(x, height(x, z) + s / 2, z);
      crate.rotation.y = ry;
      crate.castShadow = true;
      crate.receiveShadow = true;
      root.add(crate);
      colliders.push({ x, z, r: s * 0.7 });
    }
    // arbres : tronc + feuillage
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 0.9 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x2f5a26, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x3f6e2c, roughness: 0.85, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x527a32, roughness: 0.85, flatShading: true }),
    ];
    const treeSpots = [[-15, 24, 1.0], [-21, 28, 1.2], [19, 27, 1.1], [25, -23, 0.95], [-20, -31, 1.15], [12, 35, 1.05],
      [35, 17, 1.2], [-13, -25, 0.9], [42, -19, 1.1], [-37, 34, 1.25], [31, 35, 1.0], [-44, 12, 1.15], [8, -36, 1.0]];
    treeSpots.forEach(([x, z, s], i) => {
      const g = new THREE.Group();
      const y = height(x, z);
      g.position.set(x, y, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 2.2 * s, 8), trunkMat);
      trunk.position.y = 1.1 * s;
      trunk.castShadow = true;
      g.add(trunk);
      const lm = leafMats[i % leafMats.length];
      const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55 * s, 1), lm);
      crown1.position.y = 3.0 * s;
      crown1.scale.y = 1.15;
      crown1.castShadow = true;
      g.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 * s, 1), lm);
      crown2.position.set(0.55 * s, 3.9 * s, 0.2 * s);
      crown2.castShadow = true;
      g.add(crown2);
      root.add(g);
      colliders.push({ x, z, r: 0.55 * s });
    });
  }

  if (bodyId === 'moon') {
    // drapeau
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xd4d8dd, roughness: 0.35, metalness: 0.85 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.4, 10), poleMat);
    const px = -12.8;
    const pz = 6.4;
    const py = height(px, pz);
    pole.position.set(px, py + 1.7, pz);
    pole.castShadow = true;
    root.add(pole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.15, 8, 1),
      new THREE.MeshStandardMaterial({ map: flagTexture(), roughness: 0.8, side: THREE.DoubleSide }),
    );
    const fpos = flag.geometry.attributes.position;
    for (let i = 0; i < fpos.count; i++) fpos.setZ(i, Math.sin(fpos.getX(i) * 2.6) * 0.12);
    flag.geometry.computeVertexNormals();
    flag.position.set(px + 0.98, py + 2.82, pz);
    flag.rotation.y = 0.5;
    flag.castShadow = true;
    root.add(flag);
    colliders.push({ x: px, z: pz, r: 0.4 });

    // antenne
    const dishMat = new THREE.MeshStandardMaterial({ color: 0xd7dbe0, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
    const dishGroup = new THREE.Group();
    const dx = 13.5;
    const dz = -8.5;
    dishGroup.position.set(dx, height(dx, dz), dz);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 10), poleMat);
    mast.position.y = 1.1;
    mast.castShadow = true;
    dishGroup.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.15, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.3), dishMat);
    dish.position.y = 2.5;
    dish.rotation.x = Math.PI - 0.9;
    dish.rotation.z = 0.4;
    dish.castShadow = true;
    dishGroup.add(dish);
    root.add(dishGroup);
    colliders.push({ x: dx, z: dz, r: 0.9 });

    // module lunaire (étage de descente doré + étage de remontée)
    const lm = new THREE.Group();
    const lx = -15;
    const lz = -6.5;
    lm.position.set(lx, height(lx, lz), lz);
    lm.rotation.y = 0.5;
    const foil = new THREE.MeshStandardMaterial({ color: 0xc9a44a, roughness: 0.45, metalness: 0.7 });
    const gray = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.5, metalness: 0.5 });
    const descent = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 1.5, 8), foil);
    descent.position.y = 1.45;
    lm.add(descent);
    const ascent = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.0), gray);
    ascent.position.y = 2.95;
    lm.add(ascent);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), gray);
      leg.position.set(Math.cos(a) * 2.1, 0.9, Math.sin(a) * 2.1);
      leg.rotation.z = Math.cos(a) * 0.55;
      leg.rotation.x = -Math.sin(a) * 0.55;
      lm.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), gray);
      foot.position.set(Math.cos(a) * 2.7, 0.05, Math.sin(a) * 2.7);
      lm.add(foot);
    }
    lm.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(lm);
    colliders.push({ x: lx, z: lz, r: 2.3 });
  }

  if (bodyId === 'mercury') {
    // sonde posée : caisson + panneaux solaires + antenne
    const g = new THREE.Group();
    const x = 15;
    const z = 9;
    g.position.set(x, height(x, z), z);
    g.rotation.y = -0.6;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb79a52, roughness: 0.45, metalness: 0.65 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x14264a, roughness: 0.25, metalness: 0.7 });
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.6), bodyMat);
    core.position.y = 1.2;
    g.add(core);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 1.4), panelMat);
      wing.position.set(side * 2.8, 1.35, 0);
      wing.rotation.z = side * 0.12;
      g.add(wing);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8), grayMetal());
    mast.position.y = 2.9;
    g.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), bodyMat);
    dish.position.y = 3.9;
    dish.rotation.x = Math.PI - 0.6;
    g.add(dish);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.7 });
  }

  if (bodyId === 'venus') {
    // atterrisseur : sphère blindée + couronne d'amortissement
    const g = new THREE.Group();
    const x = -14;
    const z = 8;
    g.position.set(x, height(x, z), z);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.45, metalness: 0.55 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.6, metalness: 0.3 });
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1.25, 28, 18), shellMat);
    hull.position.y = 1.55;
    g.add(hull);
    const base = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.22, 12, 32), ringMat);
    base.rotation.x = Math.PI / 2;
    base.position.y = 0.32;
    g.add(base);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 20), ringMat);
    hatch.position.y = 0.2;
    g.add(hatch);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 8), shellMat);
    antenna.position.y = 3.3;
    g.add(antenna);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.7 });
  }

  if (bodyId === 'mars') {
    // dômes d'habitat
    const white = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.55, metalness: 0.1 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xd86a2a, roughness: 0.5, metalness: 0.3 });
    const addDome = (x, z, r) => {
      const g = new THREE.Group();
      g.position.set(x, height(x, z), z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, r * 0.5, 28), white);
      base.position.y = r * 0.25;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), white);
      cap.position.y = r * 0.5;
      const belt = new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 8, 28), trim);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = r * 0.5;
      const door = new THREE.Mesh(new THREE.BoxGeometry(r * 0.36, r * 0.42, 0.22), trim);
      door.position.set(0, r * 0.2, r * 1.01);
      g.add(base, cap, belt, door);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.add(g);
      colliders.push({ x, z, r: r * 1.08 });
    };
    addDome(32, 20, 4.2);
    addDome(37, 27, 3.0);
    addDome(-30, 24, 3.6);

    // panneaux solaires
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x162a4a, roughness: 0.25, metalness: 0.7 });
    const addPanel = (x, z) => {
      const g = new THREE.Group();
      g.position.set(x, height(x, z), z);
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.18), metalMat);
      legs.position.y = 0.6;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 2.6), panelMat);
      panel.position.y = 1.3;
      panel.rotation.x = 0.45;
      g.add(legs, panel);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.add(g);
      colliders.push({ x, z, r: 2.0 });
    };
    addPanel(-25, 27);
    addPanel(-19.5, 30);

    // rover : caisse, 6 roues, mât caméra, panneau
    const g = new THREE.Group();
    const x = 13;
    const z = 10;
    g.position.set(x, height(x, z), z);
    g.rotation.y = 0.7;
    const roverWhite = new THREE.MeshStandardMaterial({ color: 0xdcd8d0, roughness: 0.5, metalness: 0.35 });
    const roverDark = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.7, metalness: 0.4 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 1.35), roverWhite);
    chassis.position.y = 1.05;
    g.add(chassis);
    for (const sx of [-0.85, 0, 0.85]) {
      for (const sz of [-0.82, 0.82]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16), roverDark);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(sx, 0.4, sz);
        g.add(wheel);
      }
    }
    const mastR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), roverDark);
    mastR.position.set(0.75, 2.15, 0.2);
    g.add(mastR);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.24), roverWhite);
    head.position.set(0.75, 2.95, 0.2);
    g.add(head);
    const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 10), roverDark);
    rtg.rotation.z = 1.15;
    rtg.position.set(-1.35, 1.4, 0);
    g.add(rtg);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.8 });
  }

  if (bodyId === 'pluto') {
    // sonde posée (type New Horizons) : caisson, grande antenne, générateur
    const g = new THREE.Group();
    const x = -14;
    const z = 10;
    g.position.set(x, height(x, z), z);
    g.rotation.y = -0.5;
    const gold = new THREE.MeshStandardMaterial({ color: 0xc2a45a, roughness: 0.42, metalness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.45, metalness: 0.35 });
    const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.5), gold);
    bodyBox.position.y = 1.3;
    g.add(bodyBox);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.35, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2.6), white);
    dish.position.y = 1.85;
    dish.rotation.x = Math.PI;
    g.add(dish);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 0.8, 16), white);
    legs.position.y = 0.4;
    g.add(legs);
    const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 12), darkMetal);
    rtg.rotation.z = 1.2;
    rtg.position.set(1.3, 1.4, 0);
    g.add(rtg);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.6 });
  }

  if (body.station) {
    // petit module scientifique sur la plateforme
    const x = -8.5;
    const z = -6.0;
    const g = new THREE.Group();
    g.position.set(x, height(x, z), z);
    const white = new THREE.MeshStandardMaterial({ color: 0xdcd9d2, roughness: 0.5, metalness: 0.3 });
    const trim = new THREE.MeshStandardMaterial({ color: bodyId === 'neptune' || bodyId === 'uranus' ? 0x2f7de0 : 0xe0702a, roughness: 0.45, metalness: 0.4 });
    const mod = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.8), white);
    mod.position.y = 0.95;
    g.add(mod);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.0), trim);
    roof.position.y = 1.82;
    g.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: 0x0e1a2b, emissive: 0x2fb8ff, emissiveIntensity: 0.8, roughness: 0.2 }));
    win.position.set(0, 1.2, 0.93);
    g.add(win);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(g);
    colliders.push({ x, z, r: 1.7 });
  }
}

/** Petit drapeau (Lune) : texture dessinée. */
export function flagTexture() {
  return canvasTex(128, 80, (ctx, w, h) => {
    ctx.fillStyle = '#2f6fe0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6fe0';
    ctx.beginPath();
    ctx.arc(w * 0.5 + 5, h * 0.5 - 4, 13, 0, Math.PI * 2);
    ctx.fill();
  });
}

function grayMetal() {
  return new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.4, metalness: 0.8 });
}
