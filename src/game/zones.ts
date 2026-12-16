import { GAME_CONSTANTS } from "@/game/constants";
import { ZoneId } from "@/types/game";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes smooth zone blend (0 = North Kolkata Gali, 1 = Howrah Bridge)
 * at a given forward distance in meters.
 */
export function getZoneStateAtDistance(distanceMeters: number): {
  zone: ZoneId;
  transition: number;
  roadWidth: number;
} {
  const { GALI_LENGTH_M, ZONE_CYCLE_M, TRANSITION_WINDOW_M, GALI_ROAD_WIDTH, BRIDGE_ROAD_WIDTH } =
    GAME_CONSTANTS;

  const d = Math.max(0, distanceMeters);
  const cyclePos = d % ZONE_CYCLE_M;
  const halfWin = TRANSITION_WINDOW_M * 0.5;

  let transition = 0;

  if (cyclePos < GALI_LENGTH_M - halfWin) {
    transition = 0;
  } else if (cyclePos < GALI_LENGTH_M + halfWin) {
    transition = smoothstep(GALI_LENGTH_M - halfWin, GALI_LENGTH_M + halfWin, cyclePos);
  } else if (cyclePos < ZONE_CYCLE_M - halfWin) {
    transition = 1;
  } else {
    transition = 1 - smoothstep(ZONE_CYCLE_M - halfWin, ZONE_CYCLE_M + halfWin, cyclePos);
  }

  const zone: ZoneId = transition >= 0.5 ? "howrah-bridge" : "north-gali";
  const roadWidth = GALI_ROAD_WIDTH + (BRIDGE_ROAD_WIDTH - GALI_ROAD_WIDTH) * transition;

  return { zone, transition, roadWidth };
}

/**
 * Computes gusty Hooghly crosswind lateral nudge (in units/sec^2) when on Howrah Bridge.
 */
export function getCrosswindAt(distanceMeters: number, elapsedSec: number, transition: number): number {
  if (transition < 0.25) return 0;
  const gust =
    Math.sin(elapsedSec * 0.9 + distanceMeters * 0.018) * 1.45 +
    Math.sin(elapsedSec * 2.35) * 0.65;
  return gust * transition;
}
