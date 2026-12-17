import { GAME_CONSTANTS } from "@/game/constants";
import { RouteStageId, ZoneId } from "@/types/game";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface ZoneSample {
  zone: ZoneId;
  routeStage: RouteStageId;
  transition: number; // 0 = gali, 1 = bridge, 2 = park-street
  bridgeFactor: number; // 0..1 how strongly on Howrah Bridge
  parkFactor: number; // 0..1 how strongly on Park Street
  zoneProgress: number; // 0..1 inside current zone
  routeProgress: number; // 0..1 across full route loop
  roadWidth: number;
  elevation: number;
  slopePitch: number;
}

/**
 * Computes zone blend, route stage, road width, and approach-ramp elevation
 * across North Kolkata Gali -> Howrah Bridge -> Park Street & Esplanade.
 */
export function getZoneStateAtDistance(distanceMeters: number): ZoneSample {
  const {
    GALI_END_M,
    APPROACH_END_M,
    BRIDGE_END_M,
    BRIDGE_DESCENT_END_M,
    ZONE_CYCLE_M,
    GALI_ROAD_WIDTH,
    BRIDGE_ROAD_WIDTH,
    PARK_ROAD_WIDTH,
    BRIDGE_DECK_ELEVATION,
  } = GAME_CONSTANTS;

  const d = Math.max(0, distanceMeters);
  const cyclePos = d % ZONE_CYCLE_M;
  const routeProgress = cyclePos / ZONE_CYCLE_M;

  let bridgeFactor = 0;
  let parkFactor = 0;
  let elevation = 0;
  let slopePitch = 0;
  let routeStage: RouteStageId = "north-gali";
  let zone: ZoneId = "north-gali";
  let zoneProgress = 0;
  let roadWidth = GALI_ROAD_WIDTH;

  if (cyclePos < GALI_END_M) {
    zone = "north-gali";
    routeStage = "north-gali";
    zoneProgress = cyclePos / GALI_END_M;
    roadWidth = GALI_ROAD_WIDTH;
  } else if (cyclePos < APPROACH_END_M) {
    const rampLen = APPROACH_END_M - GALI_END_M;
    const u = (cyclePos - GALI_END_M) / rampLen;
    const t = smoothstep(0, 1, u);
    bridgeFactor = t;
    elevation = BRIDGE_DECK_ELEVATION * t;
    slopePitch = Math.atan((BRIDGE_DECK_ELEVATION / rampLen) * 6 * u * (1 - u));
    zone = t >= 0.5 ? "howrah-bridge" : "north-gali";
    routeStage = "strand-approach";
    zoneProgress = u;
    roadWidth = GALI_ROAD_WIDTH + (BRIDGE_ROAD_WIDTH - GALI_ROAD_WIDTH) * t;
  } else if (cyclePos < BRIDGE_END_M) {
    bridgeFactor = 1;
    elevation = BRIDGE_DECK_ELEVATION;
    zone = "howrah-bridge";
    routeStage = "howrah-bridge";
    zoneProgress = (cyclePos - APPROACH_END_M) / (BRIDGE_END_M - APPROACH_END_M);
    roadWidth = BRIDGE_ROAD_WIDTH;
  } else if (cyclePos < BRIDGE_DESCENT_END_M) {
    const rampLen = BRIDGE_DESCENT_END_M - BRIDGE_END_M;
    const u = (cyclePos - BRIDGE_END_M) / rampLen;
    const t = smoothstep(0, 1, u);
    bridgeFactor = 1 - t;
    parkFactor = t;
    elevation = BRIDGE_DECK_ELEVATION * (1 - t);
    slopePitch = -Math.atan((BRIDGE_DECK_ELEVATION / rampLen) * 6 * u * (1 - u));
    zone = t >= 0.5 ? "park-street" : "howrah-bridge";
    routeStage = t >= 0.5 ? "park-street" : "howrah-bridge";
    zoneProgress = u;
    roadWidth = BRIDGE_ROAD_WIDTH + (PARK_ROAD_WIDTH - BRIDGE_ROAD_WIDTH) * t;
  } else {
    parkFactor = 1;
    zone = "park-street";
    routeStage = "park-street";
    zoneProgress =
      (cyclePos - BRIDGE_DESCENT_END_M) / (ZONE_CYCLE_M - BRIDGE_DESCENT_END_M);
    roadWidth = PARK_ROAD_WIDTH;
  }

  return {
    zone,
    routeStage,
    transition: bridgeFactor,
    bridgeFactor,
    parkFactor,
    zoneProgress,
    routeProgress,
    roadWidth,
    elevation,
    slopePitch,
  };
}

/**
 * Computes gusty Hooghly crosswind lateral nudge (in units/sec^2) when on Howrah Bridge.
 */
export function getCrosswindAt(
  distanceMeters: number,
  elapsedSec: number,
  bridgeFactor: number
): number {
  if (bridgeFactor < 0.25) return 0;
  const gust =
    Math.sin(elapsedSec * 0.9 + distanceMeters * 0.018) * 1.45 +
    Math.sin(elapsedSec * 2.35) * 0.65;
  return gust * bridgeFactor;
}
