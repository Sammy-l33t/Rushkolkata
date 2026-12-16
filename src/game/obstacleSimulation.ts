import { GAME_CONSTANTS } from "@/game/constants";
import { getZoneStateAtDistance } from "@/game/zones";
import { ObstacleKind } from "@/types/game";

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  // Police checkpost gap center & half-width
  gapX: number;
  gapHalfWidth: number;
  // Dynamic states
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
  variant: "cow" | "dog";
  oncoming: boolean; // oncoming traffic on Howrah Bridge right/far lanes
}

export function pickObstacleKind(
  distanceMeters: number,
  lastKind: ObstacleKind | null
): ObstacleKind {
  const { zone } = getZoneStateAtDistance(distanceMeters);
  const r = Math.random();

  if (zone === "howrah-bridge") {
    if (r < 0.42) return "ambassador-taxi";
    if (r < 0.72) return "kolkata-minibus";
    if (r < 0.88 && lastKind !== "police-checkpost") return "police-checkpost";
    return "ambassador-taxi";
  }

  // North Kolkata Gali mix
  if (r < 0.18 && lastKind !== "police-checkpost") return "police-checkpost";
  if (r < 0.34) return "angry-dadu";
  if (r < 0.5) return "street-animal";
  if (r < 0.64) return "tana-rickshaw";
  if (r < 0.76) return "pedestrian";
  if (r < 0.9) return "ambassador-taxi";
  return "kolkata-minibus";
}

export function createObstacle(
  id: number,
  spawnZ: number,
  lastKind: ObstacleKind | null
): ObstacleEntity {
  const dist = Math.max(0, -spawnZ);
  const { zone, roadWidth, elevation } = getZoneStateAtDistance(dist);
  const kind = pickObstacleKind(dist, lastKind);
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
    variant: "cow",
    oncoming: false,
  };

  if (kind === "police-checkpost") {
    const gapX = (Math.random() * 2 - 1) * Math.max(0.8, halfRoad - 0.85);
    return {
      ...base,
      gapX,
      gapHalfWidth: 1.22,
    };
  }

  if (kind === "angry-dadu" || kind === "pedestrian") {
    const startLeft = Math.random() < 0.5;
    const startX = startLeft ? -halfRoad - 0.35 : halfRoad + 0.35;
    const walkSpeed = kind === "angry-dadu" ? 1.5 : 1.9;
    return {
      ...base,
      x: startX,
      vx: startLeft ? walkSpeed : -walkSpeed,
      targetX: -startX,
    };
  }

  if (kind === "ambassador-taxi") {
    const oncoming = zone === "howrah-bridge" && Math.random() < 0.34;
    const laneX = oncoming
      ? 1.5 + Math.random() * (halfRoad - 1.5)
      : zone === "howrah-bridge"
        ? -halfRoad + Math.random() * (halfRoad + 0.8)
        : randX();
    const cutDir = laneX > 0 ? -1 : 1;
    const targetX = oncoming
      ? laneX
      : Math.max(-halfRoad, Math.min(halfRoad, laneX + cutDir * (1.8 + Math.random() * 1.4)));
    const taxiSpeed = oncoming ? 13.5 : zone === "howrah-bridge" ? -13.5 : -9.0;
    return {
      ...base,
      x: laneX,
      vz: taxiSpeed,
      targetX,
      oncoming,
    };
  }

  if (kind === "kolkata-minibus") {
    const oncoming = zone === "howrah-bridge" && Math.random() < 0.42;
    const startX = oncoming
      ? 2.0 + Math.random() * Math.max(0.5, halfRoad - 2.0)
      : Math.min(halfRoad - 0.4, 0.6 + Math.random() * 2.2);
    // Non-oncoming mini-buses drift toward the left lane with turn-signal blinks
    const targetX = oncoming
      ? startX
      : Math.max(-halfRoad + 0.45, startX - (2.4 + Math.random() * 1.4));
    return {
      ...base,
      x: startX,
      vz: oncoming ? 12.0 : -10.5,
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

  // street-animal (cow or dog)
  return {
    ...base,
    kind: "street-animal",
    x: randX(),
    scatterDir: Math.random() < 0.5 ? -1 : 1,
    variant: Math.random() < 0.55 ? "cow" : "dog",
  };
}

export function getSpawnInterval(distanceMeters: number): number {
  const { zone } = getZoneStateAtDistance(distanceMeters);
  const difficultyRamp = Math.min(8, distanceMeters / 280);
  const base = zone === "howrah-bridge" ? 23 : 25;
  return Math.max(15, base - difficultyRamp + Math.random() * 5.5);
}

export function getRoadHalfBound(distanceMeters: number): number {
  const { roadWidth } = getZoneStateAtDistance(distanceMeters);
  return roadWidth * 0.5 - GAME_CONSTANTS.AUTO_HALF_WIDTH - 0.18;
}
