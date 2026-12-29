import {
  BASE_ORBIT_RADIUS,
  CONJUNCTION_HOUR,
  EARTH_RADIUS,
  SAT_PERIOD_HOURS,
  SAT_TANGENT,
  Vec3Tuple,
  computeOrbitPoint,
  vecFromLonLat,
} from './orbital';

export const SIM_EARTH_RADIUS = EARTH_RADIUS;
export const SIM_ATMOSPHERE_RADIUS = 1.13;
export const SIM_TOTAL_DURATION_SEC = 19.5;
export const SIM_HOURS_PER_SEC = 0.028;
export const SIM_SAT_START_HOUR = CONJUNCTION_HOUR - 0.12;

export const SIM_SPEED_PRESETS = [0, 0.5, 1, 2, 3] as const;

export interface DebrisSimItem {
  id: string;
  label: string;
  hitsSatellite: boolean;
  satHitSec: number | null;
  impactSec: number;
  startPos: Vec3Tuple;
  controlPos: Vec3Tuple;
  impactLon: number;
  impactLat: number;
  impactPos: Vec3Tuple;
  impactRegion: string;
  entryType: string;
  missReason: string;
  trajectorySummary: string;
  colorHex: number;
}

export type DebrisPhase = 'transit' | 'entry' | 'impacted';

export interface DebrisSimSnapshot {
  pos: Vec3Tuple;
  radius: number;
  phase: DebrisPhase;
  satHitActive: boolean;
  satHitAge: number;
  impactAge: number;
  inAtmosphere: boolean;
  entrySec: number;
}

function add3(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale3(a: Vec3Tuple, s: number): Vec3Tuple {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function quadBezier(p0: Vec3Tuple, p1: Vec3Tuple, p2: Vec3Tuple, u: number): Vec3Tuple {
  const m = 1 - u;
  return [
    m * m * p0[0] + 2 * m * u * p1[0] + u * u * p2[0],
    m * m * p0[1] + 2 * m * u * p1[1] + u * u * p2[1],
    m * m * p0[2] + 2 * m * u * p1[2] + u * u * p2[2],
  ];
}

function lerp3(a: Vec3Tuple, b: Vec3Tuple, u: number): Vec3Tuple {
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ];
}

export function dist3(a: Vec3Tuple, b: Vec3Tuple): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function len3(a: Vec3Tuple): number {
  return Math.hypot(a[0], a[1], a[2]);
}

/**
 * Computes Meghna-Sat 1's position in Debris Simulation mode using the exact
 * same orbital law, radius, and period as Live Tracking.
 */
export function getSimSatellitePos(simSec: number): Vec3Tuple {
  const tHours = SIM_SAT_START_HOUR + Math.max(0, simSec) * SIM_HOURS_PER_SEC;
  return computeOrbitPoint(tHours, SAT_TANGENT, SAT_PERIOD_HOURS, BASE_ORBIT_RADIUS);
}

/**
 * Computes Meghna-Sat 1's slightly ahead look-target point along the same orbit.
 */
export function getSimSatelliteNextPos(simSec: number): Vec3Tuple {
  const tHours = SIM_SAT_START_HOUR + Math.max(0, simSec) * SIM_HOURS_PER_SEC + 0.015;
  return computeOrbitPoint(tHours, SAT_TANGENT, SAT_PERIOD_HOURS, BASE_ORBIT_RADIUS);
}

const RAW_DEBRIS_SPECS: Array<{
  id: string;
  label: string;
  hitsSatellite: boolean;
  satHitSec: number | null;
  impactSec: number;
  startLon: number;
  startLat: number;
  startRadius: number;
  impactLon: number;
  impactLat: number;
  impactRegion: string;
  entryType: string;
  missReason: string;
  trajectorySummary: string;
  colorHex: number;
}> = [
  {
    id: 'DEB-01',
    label: 'Upper-stage fairing shard',
    hitsSatellite: false,
    satHitSec: null,
    impactSec: 5.8,
    startLon: 48,
    startLat: 28,
    startRadius: 2.95,
    impactLon: 66,
    impactLat: 15,
    impactRegion: 'Arabian Sea',
    entryType: 'Shallow western de-orbit',
    missReason: 'Orbital timing mismatch: crossed the 1.32 R⊕ shell west of Meghna-Sat 1 before the satellite arrived.',
    trajectorySummary: 'Curved west-to-east descent entering upper atmosphere over the western Arabian Sea.',
    colorHex: 0xf2805c,
  },
  {
    id: 'DEB-02',
    label: 'SL-16 bracket fragment',
    hitsSatellite: true,
    satHitSec: 3.9,
    impactSec: 7.4,
    startLon: 122,
    startLat: 16,
    startRadius: 2.85,
    impactLon: 88,
    impactLat: 18,
    impactRegion: 'Bay of Bengal',
    entryType: 'Post-impact deflected entry',
    missReason: 'Direct collision with Meghna-Sat 1 at t = 3.9 s (same altitude, phase, and inclination crossing).',
    trajectorySummary: 'Converged on Meghna-Sat 1 over South Asia, shed energy in a vacuum flash, then plunged into the Bay of Bengal.',
    colorHex: 0xffc86b,
  },
  {
    id: 'DEB-03',
    label: 'Spent nozzle collar',
    hitsSatellite: false,
    satHitSec: null,
    impactSec: 9.2,
    startLon: 132,
    startLat: 42,
    startRadius: 3.08,
    impactLon: 108,
    impactLat: 24,
    impactRegion: 'Southern China',
    entryType: 'High-latitude descending arc',
    missReason: 'Inclination mismatch: arrived on a steeper northeastern plane north of Meghna-Sat 1’s ground track.',
    trajectorySummary: 'Steep high-inclination plunge curving inward from the northeast into East Asian airspace.',
    colorHex: 0xf2805c,
  },
  {
    id: 'DEB-04',
    label: 'Avionics panel shard',
    hitsSatellite: false,
    satHitSec: null,
    impactSec: 10.9,
    startLon: 54,
    startLat: -24,
    startRadius: 3.05,
    impactLon: 78,
    impactLat: -8,
    impactRegion: 'Central Indian Ocean',
    entryType: 'Low-latitude equatorial dive',
    missReason: 'Phase & latitude offset: crossed the orbital shell in the southern hemisphere far behind the satellite.',
    trajectorySummary: 'Low-inclination southern arc skimming upward before intense plasma ablation over the Indian Ocean.',
    colorHex: 0xf2805c,
  },
  {
    id: 'DEB-05',
    label: 'Thermal MLI canister',
    hitsSatellite: true,
    satHitSec: 8.8,
    impactSec: 12.6,
    startLon: 60,
    startLat: 56,
    startRadius: 3.16,
    impactLon: 104,
    impactLat: 42,
    impactRegion: 'Mongolian Plateau',
    entryType: 'Post-impact high-speed entry',
    missReason: 'Direct collision with Meghna-Sat 1 at t = 8.8 s on the ascending northern leg of the orbit.',
    trajectorySummary: 'Intercepted Meghna-Sat 1 moving northeast, deflecting downward into a steep atmospheric plasma streak.',
    colorHex: 0xffc86b,
  },
  {
    id: 'DEB-06',
    label: 'Composite strut piece',
    hitsSatellite: false,
    satHitSec: null,
    impactSec: 14.1,
    startLon: 138,
    startLat: -16,
    startRadius: 3.22,
    impactLon: 118,
    impactLat: 2,
    impactRegion: 'Indonesian Archipelago',
    entryType: 'Southeastern oblique entry',
    missReason: 'Altitude & lead-angle miss: dropped below 1.32 R⊕ far east of Meghna-Sat 1’s ascending path.',
    trajectorySummary: 'Long oblique curve from high southeastern orbit decelerating sharply across the equator.',
    colorHex: 0xf2805c,
  },
  {
    id: 'DEB-07',
    label: 'Propellant baffle scrap',
    hitsSatellite: false,
    satHitSec: null,
    impactSec: 15.8,
    startLon: 72,
    startLat: -34,
    startRadius: 3.35,
    impactLon: 98,
    impactLat: -18,
    impactRegion: 'Eastern Indian Ocean',
    entryType: 'Steep retrograde plunge',
    missReason: 'Cross-track separation: descended on a southern corridor well below Meghna-Sat 1’s orbital plane.',
    trajectorySummary: 'Long high-altitude southern descent culminating in a bright fiery entry over the open ocean.',
    colorHex: 0xf2805c,
  },
];

export const DEBRIS_SIM_ITEMS: DebrisSimItem[] = RAW_DEBRIS_SPECS.map((spec) => {
  const startPos = vecFromLonLat(spec.startLon, spec.startLat, spec.startRadius);
  const impactPos = vecFromLonLat(spec.impactLon, spec.impactLat, SIM_EARTH_RADIUS);
  const mid = scale3(add3(startPos, impactPos), 0.5);
  const midLen = len3(mid) || 1;
  const controlRadius = (spec.startRadius + SIM_EARTH_RADIUS) * 0.54;
  const controlPos = scale3(mid, controlRadius / midLen);
  return {
    id: spec.id,
    label: spec.label,
    hitsSatellite: spec.hitsSatellite,
    satHitSec: spec.satHitSec,
    impactSec: spec.impactSec,
    startPos,
    controlPos,
    impactLon: spec.impactLon,
    impactLat: spec.impactLat,
    impactPos,
    impactRegion: spec.impactRegion,
    entryType: spec.entryType,
    missReason: spec.missReason,
    trajectorySummary: spec.trajectorySummary,
    colorHex: spec.colorHex,
  };
});

/**
 * Evaluates a debris piece's exact 3D position at simulation time `simSec`.
 * - Non-colliding debris follow a smooth quadratic Bezier from startPos to impactPos.
 * - Satellite-colliding debris pass through the exact satellite 3D position at `satHitSec`,
 *   then continue along a deflected curve to Earth's surface at `impactSec`.
 */
export function getDebrisPositionAt(item: DebrisSimItem, simSec: number): Vec3Tuple {
  const t = Math.max(0, Math.min(item.impactSec, simSec));

  if (item.hitsSatellite && item.satHitSec !== null) {
    const hitPos = getSimSatellitePos(item.satHitSec);
    if (t <= item.satHitSec) {
      const u = t / item.satHitSec;
      const mid = lerp3(item.startPos, hitPos, 0.5);
      const midLen = len3(mid) || 1;
      const ctrl = scale3(mid, ((len3(item.startPos) + BASE_ORBIT_RADIUS) * 0.53) / midLen);
      return quadBezier(item.startPos, ctrl, hitPos, u);
    }
    const postDur = Math.max(0.1, item.impactSec - item.satHitSec);
    const u = (t - item.satHitSec) / postDur;
    const mid = lerp3(hitPos, item.impactPos, 0.45);
    const midLen = len3(mid) || 1;
    const ctrl = scale3(mid, ((BASE_ORBIT_RADIUS + SIM_EARTH_RADIUS) * 0.51) / midLen);
    return quadBezier(hitPos, ctrl, item.impactPos, u);
  }

  const u = t / item.impactSec;
  return quadBezier(item.startPos, item.controlPos, item.impactPos, u);
}

/**
 * Estimates the exact simulation second when a debris object crosses the
 * atmospheric entry boundary (`SIM_ATMOSPHERE_RADIUS = 1.13 R⊕`).
 */
export function getDebrisEntrySec(item: DebrisSimItem): number {
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const sec = (i / steps) * item.impactSec;
    if (len3(getDebrisPositionAt(item, sec)) <= SIM_ATMOSPHERE_RADIUS) {
      return sec;
    }
  }
  return Math.max(0, item.impactSec - 1.0);
}

const ENTRY_SEC_MAP = new Map<string, number>(
  DEBRIS_SIM_ITEMS.map((item) => [item.id, getDebrisEntrySec(item)])
);

export function evaluateDebrisSnapshot(item: DebrisSimItem, simSec: number): DebrisSimSnapshot {
  const t = Math.max(0, simSec);
  const pos = getDebrisPositionAt(item, t);
  const radius = len3(pos);
  const entrySec = ENTRY_SEC_MAP.get(item.id) ?? Math.max(0, item.impactSec - 1.0);
  const satHitActive = item.hitsSatellite && item.satHitSec !== null && t >= item.satHitSec;
  const satHitAge = satHitActive && item.satHitSec !== null ? t - item.satHitSec : -1;
  const impacted = t >= item.impactSec;
  const impactAge = impacted ? t - item.impactSec : -1;

  const phase: DebrisPhase = impacted
    ? 'impacted'
    : t >= entrySec
      ? 'entry'
      : 'transit';

  return {
    pos,
    radius,
    phase,
    satHitActive,
    satHitAge,
    impactAge,
    inAtmosphere: !impacted && radius <= SIM_ATMOSPHERE_RADIUS,
    entrySec,
  };
}
