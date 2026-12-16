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
  scatterDir: number;
  ragdollActive: boolean;
  ragdollVy: number;
  ragdollVx: number;
  ragdollSpin: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  resolved: boolean; // passed / penalized / rewarded
  bellPlayed: boolean;
  variant: "cow" | "dog";
}

export function pickObstacleKind(
  distanceMeters: number,
  lastKind: ObstacleKind | null
): ObstacleKind {
  const { zone } = getZoneStateAtDistance(distanceMeters);
  const r = Math.random();

  if (zone === "howrah-bridge") {
    // Dense commuter traffic + checkposts on Howrah Bridge (no cows/dadu on bridge deck)
    if (r < 0.56) return "ambassador-taxi";
    if (r < 0.8 && lastKind !== "police-checkpost") return "police-checkpost";
    if (r < 0.92) return "tana-rickshaw";
    return "ambassador-taxi";
  }

  // North Kolkata Gali mix
  if (r < 0.23 && lastKind !== "police-checkpost") return "police-checkpost";
  if (r < 0.44) return "angry-dadu";
  if (r < 0.66) return "street-animal";
  if (r < 0.84) return "tana-rickshaw";
  return "ambassador-taxi";
}

export function createObstacle(
  id: number,
  spawnZ: number,
  lastKind: ObstacleKind | null
): ObstacleEntity {
  const dist = Math.max(0, -spawnZ);
  const { zone, roadWidth } = getZoneStateAtDistance(dist);
  const kind = pickObstacleKind(dist, lastKind);
  const halfRoad = roadWidth * 0.5 - 0.95;

  const randX = () => (Math.random() * 2 - 1) * halfRoad;

  if (kind === "police-checkpost") {
    const gapX = (Math.random() * 2 - 1) * (halfRoad - 0.8);
    return {
      id,
      kind,
      x: 0,
      y: 0,
      z: spawnZ,
      vx: 0,
      vz: 0,
      gapX,
      gapHalfWidth: 1.12,
      laneCutTriggered: false,
      targetX: 0,
      scattered: false,
      scatterDir: 1,
      ragdollActive: false,
      ragdollVy: 0,
      ragdollVx: 0,
      ragdollSpin: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      resolved: false,
      bellPlayed: false,
      variant: "cow",
    };
  }

  if (kind === "angry-dadu") {
    const startLeft = Math.random() < 0.5;
    const startX = startLeft ? -halfRoad - 0.5 : halfRoad + 0.5;
    return {
      id,
      kind,
      x: startX,
      y: 0,
      z: spawnZ,
      vx: startLeft ? 1.55 : -1.55,
      vz: 0,
      gapX: 0,
      gapHalfWidth: 0,
      laneCutTriggered: false,
      targetX: -startX,
      scattered: false,
      scatterDir: 1,
      ragdollActive: false,
      ragdollVy: 0,
      ragdollVx: 0,
      ragdollSpin: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      resolved: false,
      bellPlayed: false,
      variant: "cow",
    };
  }

  if (kind === "ambassador-taxi") {
    const startX = randX();
    const cutDir = startX > 0 ? -1 : 1;
    const targetX = Math.max(
      -halfRoad,
      Math.min(halfRoad, startX + cutDir * (2.2 + Math.random() * 1.6))
    );
    const taxiSpeed = zone === "howrah-bridge" ? 12.5 : 8.5;
    return {
      id,
      kind,
      x: startX,
      y: 0,
      z: spawnZ,
      vx: 0,
      vz: -taxiSpeed, // drives forward along -Z
      gapX: 0,
      gapHalfWidth: 0,
      laneCutTriggered: false,
      targetX,
      scattered: false,
      scatterDir: 1,
      ragdollActive: false,
      ragdollVy: 0,
      ragdollVx: 0,
      ragdollSpin: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      resolved: false,
      bellPlayed: false,
      variant: "cow",
    };
  }

  if (kind === "tana-rickshaw") {
    return {
      id,
      kind,
      x: randX(),
      y: 0,
      z: spawnZ,
      vx: 0,
      vz: -4.2, // slow moving forward
      gapX: 0,
      gapHalfWidth: 0,
      laneCutTriggered: false,
      targetX: 0,
      scattered: false,
      scatterDir: 1,
      ragdollActive: false,
      ragdollVy: 0,
      ragdollVx: 0,
      ragdollSpin: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      resolved: false,
      bellPlayed: false,
      variant: "cow",
    };
  }

  // street-animal (cow or dog)
  return {
    id,
    kind: "street-animal",
    x: randX(),
    y: 0,
    z: spawnZ,
    vx: 0,
    vz: 0,
    gapX: 0,
    gapHalfWidth: 0,
    laneCutTriggered: false,
    targetX: 0,
    scattered: false,
    scatterDir: Math.random() < 0.5 ? -1 : 1,
    ragdollActive: false,
    ragdollVy: 0,
    ragdollVx: 0,
    ragdollSpin: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    resolved: false,
    bellPlayed: false,
    variant: Math.random() < 0.55 ? "cow" : "dog",
  };
}

export function getSpawnInterval(distanceMeters: number): number {
  const { zone } = getZoneStateAtDistance(distanceMeters);
  const difficultyRamp = Math.min(8, distanceMeters / 260);
  const base = zone === "howrah-bridge" ? 24 : 26;
  return Math.max(15, base - difficultyRamp + Math.random() * 6);
}

export function getRoadHalfBound(distanceMeters: number): number {
  const { roadWidth } = getZoneStateAtDistance(distanceMeters);
  return roadWidth * 0.5 - GAME_CONSTANTS.AUTO_HALF_WIDTH - 0.15;
}
