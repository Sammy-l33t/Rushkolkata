import { DIFFICULTY_PRESETS } from "@/data/tracks";
import { GAME_CONSTANTS } from "@/game/constants";
import { getZoneStateAtDistance } from "@/game/zones";
import { DifficultyId, ObstacleKind } from "@/types/game";

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  gapX: number;
  gapHalfWidth: number;
  laneCutTriggered: boolean;
  targetX: number;
  scattered: boolean;
  frozenByLateHorn: boolean;
  scatterDir: number;
  ragdollActive: boolean;
  ragdollVy: number;
  ragdollVx: number;
  ragdollSpin: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  resolved: boolean;
  nearMissRewarded: boolean;
  bellPlayed: boolean;
  whooshPlayed: boolean;
  collected: boolean;
  variant: "cow" | "dog";
  oncoming: boolean;
}

export function pickObstacleKind(
  distanceMeters: number,
  lastKind: ObstacleKind | null,
  difficulty: DifficultyId
): ObstacleKind {
  const { zone } = getZoneStateAtDistance(distanceMeters);
  const diff = DIFFICULTY_PRESETS[difficulty];
  const r = Math.random();

  if (r < diff.nitroRate && lastKind !== "nitro-canister" && lastKind !== "boost-ammo") {
    return Math.random() < 0.65 ? "nitro-canister" : "boost-ammo";
  }

  const r2 = Math.random();
  if (zone === "howrah-bridge") {
    if (r2 < 0.42) return "ambassador-taxi";
    if (r2 < 0.72) return "kolkata-minibus";
    if (r2 < 0.88 && lastKind !== "police-checkpost") return "police-checkpost";
    return "ambassador-taxi";
  }

  if (zone === "park-street") {
    if (r2 < 0.38) return "ambassador-taxi";
    if (r2 < 0.65) return "kolkata-minibus";
    if (r2 < 0.82 && lastKind !== "police-checkpost") return "police-checkpost";
    if (r2 < 0.92) return "pedestrian";
    return "ambassador-taxi";
  }

  // North Kolkata Gali mix
  if (r2 < 0.18 && lastKind !== "police-checkpost") return "police-checkpost";
  if (r2 < 0.34) return "angry-dadu";
  if (r2 < 0.5) return "street-animal";
  if (r2 < 0.64) return "tana-rickshaw";
  if (r2 < 0.76) return "pedestrian";
  if (r2 < 0.9) return "ambassador-taxi";
  return "kolkata-minibus";
}

export function createObstacle(
  id: number,
  spawnZ: number,
  lastKind: ObstacleKind | null,
  difficulty: DifficultyId
): ObstacleEntity {
  const dist = Math.max(0, -spawnZ);
  const { zone, roadWidth, elevation } = getZoneStateAtDistance(dist);
  const diff = DIFFICULTY_PRESETS[difficulty];
  const kind = pickObstacleKind(dist, lastKind, difficulty);
  const halfRoad = roadWidth * 0.5 - 1.05;

  const randX = () => (Math.random() * 2 - 1) * halfRoad;

  const base: ObstacleEntity = {
    id,
    kind,
    x: 0,
    y: elevation,
    z: spawnZ,
    vx: 0,
    vz: 0,
    gapX: 0,
    gapHalfWidth: 0,
    laneCutTriggered: false,
    targetX: 0,
    scattered: false,
    frozenByLateHorn: false,
    scatterDir: 1,
    ragdollActive: false,
    ragdollVy: 0,
    ragdollVx: 0,
    ragdollSpin: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    resolved: false,
    nearMissRewarded: false,
    bellPlayed: false,
    whooshPlayed: false,
    collected: false,
    variant: "cow",
    oncoming: false,
  };

  if (kind === "nitro-canister" || kind === "boost-ammo") {
    return {
      ...base,
      x: randX(),
    };
  }

  if (kind === "police-checkpost") {
    const gapX = (Math.random() * 2 - 1) * Math.max(0.8, halfRoad - 0.85);
    return {
      ...base,
      gapX,
      gapHalfWidth: 1.28 / diff.gapStrictness,
    };
  }

  if (kind === "angry-dadu" || kind === "pedestrian") {
    const startLeft = Math.random() < 0.5;
    const startX = startLeft ? -halfRoad - 0.35 : halfRoad + 0.35;
    const walkSpeed = (kind === "angry-dadu" ? 1.5 : 1.9) * diff.trafficSpeedScale;
    return {
      ...base,
      x: startX,
      vx: startLeft ? walkSpeed : -walkSpeed,
      targetX: -startX,
    };
  }

  if (kind === "ambassador-taxi") {
    const oncoming = (zone === "howrah-bridge" || zone === "park-street") && Math.random() < 0.34;
    const laneX = oncoming
      ? 1.5 + Math.random() * Math.max(0.5, halfRoad - 1.5)
      : zone !== "north-gali"
        ? -halfRoad + Math.random() * (halfRoad + 0.8)
        : randX();
    const cutDir = laneX > 0 ? -1 : 1;
    const targetX = oncoming
      ? laneX
      : Math.max(-halfRoad, Math.min(halfRoad, laneX + cutDir * (1.8 + Math.random() * 1.4)));
    const taxiSpeed =
      (oncoming ? 13.0 : zone !== "north-gali" ? -13.5 : -9.0) * diff.trafficSpeedScale;
    return {
      ...base,
      x: laneX,
      vz: taxiSpeed,
      targetX,
      oncoming,
    };
  }

  if (kind === "kolkata-minibus") {
    const oncoming = (zone === "howrah-bridge" || zone === "park-street") && Math.random() < 0.4;
    const startX = oncoming
      ? 2.0 + Math.random() * Math.max(0.5, halfRoad - 2.0)
      : Math.min(halfRoad - 0.4, 0.6 + Math.random() * 2.2);
    const targetX = oncoming
      ? startX
      : Math.max(-halfRoad + 0.45, startX - (2.4 + Math.random() * 1.4));
    return {
      ...base,
      x: startX,
      vz: (oncoming ? 12.0 : -10.5) * diff.trafficSpeedScale,
      targetX,
      oncoming,
    };
  }

  if (kind === "tana-rickshaw") {
    return {
      ...base,
      x: randX(),
      vz: -4.4,
    };
  }

  return {
    ...base,
    kind: "street-animal",
    x: randX(),
    scatterDir: Math.random() < 0.5 ? -1 : 1,
    variant: Math.random() < 0.55 ? "cow" : "dog",
  };
}

export function getSpawnInterval(
  distanceMeters: number,
  difficulty: DifficultyId
): number {
  const { zone } = getZoneStateAtDistance(distanceMeters);
  const diff = DIFFICULTY_PRESETS[difficulty];
  const difficultyRamp = Math.min(7, distanceMeters / 300);
  const base = zone === "north-gali" ? 25 : 22;
  return Math.max(13, (base - difficultyRamp) * diff.spawnIntervalScale + Math.random() * 5);
}

export function getRoadHalfBound(distanceMeters: number): number {
  const { roadWidth } = getZoneStateAtDistance(distanceMeters);
  return roadWidth * 0.5 - GAME_CONSTANTS.AUTO_HALF_WIDTH - 0.18;
}
