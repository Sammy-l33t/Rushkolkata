import { GAME_CONSTANTS } from "@/game/constants";
import { RouteStageId, ZoneId } from "@/types/game";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface ZoneSample {
  zone: ZoneId;
  routeStage: RouteStageId;
  transition: number; // 0 = North Kolkata Gali, 1 = Howrah Bridge
  zoneProgress: number; // 0..1 inside current zone
  routeProgress: number; // 0..1 across full route loop
  roadWidth: number;
  elevation: number; // Y height of road deck (approach ramp -> bridge -> descent)
  slopePitch: number; // radians pitch of road surface
}

/**
 * Computes smooth zone blend, route stage, road width, and approach-ramp elevation
 * at any forward distance in meters.
 */
export function getZoneStateAtDistance(distanceMeters: number): ZoneSample {
  const {
    GALI_END_M,
    APPROACH_END_M,
    BRIDGE_END_M,
    ZONE_CYCLE_M,
    GALI_ROAD_WIDTH,
    BRIDGE_ROAD_WIDTH,
    BRIDGE_DECK_ELEVATION,
  } = GAME_CONSTANTS;

  const d = Math.max(0, distanceMeters);
  const cyclePos = d % ZONE_CYCLE_M;
  const routeProgress = cyclePos / ZONE_CYCLE_M;

  let transition = 0;
  let elevation = 0;
  let slopePitch = 0;
  let routeStage: RouteStageId = "north-gali";
  let zoneProgress = 0;

  if (cyclePos < GALI_END_M) {
    transition = 0;
    elevation = 0;
    routeStage = "north-gali";
    zoneProgress = cyclePos / GALI_END_M;
  } else if (cyclePos < APPROACH_END_M) {
    // Gentle upward Strand Road approach ramp onto Howrah Bridge
    const t = smoothstep(GALI_END_M, APPROACH_END_M, cyclePos);
    transition = t;
    elevation = BRIDGE_DECK_ELEVATION * t;
    const rampLen = APPROACH_END_M - GALI_END_M;
    const u = (cyclePos - GALI_END_M) / rampLen;
    const dStep = 6 * u * (1 - u);
    slopePitch = Math.atan((BRIDGE_DECK_ELEVATION / rampLen) * dStep);
    routeStage = "strand-approach";
    zoneProgress = (cyclePos - GALI_END_M) / rampLen;
  } else if (cyclePos < BRIDGE_END_M) {
    transition = 1;
    elevation = BRIDGE_DECK_ELEVATION;
    routeStage = "howrah-bridge";
    zoneProgress = (cyclePos - APPROACH_END_M) / (BRIDGE_END_M - APPROACH_END_M);
  } else {
    // Gentle descent ramp into Howrah Station / Esplanade Loop
    const t = smoothstep(BRIDGE_END_M, ZONE_CYCLE_M, cyclePos);
    transition = 1 - t;
    elevation = BRIDGE_DECK_ELEVATION * (1 - t);
    const rampLen = ZONE_CYCLE_M - BRIDGE_END_M;
    const u = (cyclePos - BRIDGE_END_M) / rampLen;
    const dStep = 6 * u * (1 - u);
    slopePitch = -Math.atan((BRIDGE_DECK_ELEVATION / rampLen) * dStep);
    routeStage = "esplanade-loop";
    zoneProgress = u;
  }

  const zone: ZoneId = transition >= 0.5 ? "howrah-bridge" : "north-gali";
  const roadWidth = GALI_ROAD_WIDTH + (BRIDGE_ROAD_WIDTH - GALI_ROAD_WIDTH) * transition;

  return {
    zone,
    routeStage,
    transition,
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
  transition: number
): number {
  if (transition < 0.25) return 0;
  const gust =
    Math.sin(elapsedSec * 0.9 + distanceMeters * 0.018) * 1.45 +
    Math.sin(elapsedSec * 2.35) * 0.65;
  return gust * transition;
}
