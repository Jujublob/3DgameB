import { makeVehicleMats } from './vehicle-kit.js';
import { buildSaturn5, buildStarship, buildNTR } from './launchers.js';
import { buildLM, buildMarsLander, buildVenusLander, buildMercuryLander, buildPlutoLander, buildAerostat, buildCapsule } from './landers.js';

const BUILDERS = {
  saturn5: buildSaturn5,
  starship: buildStarship,
  ntr: buildNTR,
  lm: buildLM,
  mars: buildMarsLander,
  venus: buildVenusLander,
  mercury: buildMercuryLander,
  pluto: buildPlutoLander,
  aerostat: buildAerostat,
  capsule: buildCapsule,
};

/** Construit un véhicule 3D. Retourne { group, height, width, ... }. */
export function buildVehicle(typeId, opts = {}) {
  const M = makeVehicleMats();
  const make = BUILDERS[typeId] || BUILDERS.saturn5;
  const v = make(M, opts.tint);
  v.type = typeId;
  v.mats = M;
  v.dispose = () => {
    v.group.traverse((o) => {
      if (o.isMesh || o.isLineSegments) {
        if (o.geometry) o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else if (o.material) o.material.dispose();
      }
    });
  };
  return v;
}