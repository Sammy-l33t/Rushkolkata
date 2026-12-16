export type ZoneId = "north-gali" | "howrah-bridge";

export type RouteStageId =
  | "north-gali"
  | "strand-approach"
  | "howrah-bridge"
  | "esplanade-loop";

export type GamePhase = "menu" | "playing" | "gameover";

export type ObstacleKind =
  | "police-checkpost"
  | "angry-dadu"
  | "ambassador-taxi"
  | "kolkata-minibus"
  | "street-animal"
  | "tana-rickshaw"
  | "pedestrian";

export interface HudAlert {
  id: number;
  title: string;
  detail: string;
  tone: "penalty" | "bonus" | "warning" | "zone";
  timestamp: number;
}

export interface MiniMapPoliceMarker {
  id: number;
  routeProgress: number; // 0..1 along route cycle
  aheadMeters: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  fareInr: number;
  distanceKm: number;
  speedKmh: number;
  speedLimitKmh: number;
  zone: ZoneId;
  routeStage: RouteStageId;
  zoneTransition: number; // 0 = full gali, 1 = full bridge
  zoneProgress: number; // 0..1 within current zone
  routeProgress: number; // 0..1 across full Kolkata route loop
  isBoosting: boolean;
  isBraking: boolean;
  crosswindForce: number;
  hornStyleCount: number;
  nearMissCount: number;
  challanCount: number;
  nearPolice: boolean;
  policeFlash: number; // 0..1 overlay intensity
  crashReason: string | null;
  bestFareInr: number;
  bestDistanceKm: number;
  policeMarkers: MiniMapPoliceMarker[];
  alerts: HudAlert[];
}

export interface InputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  hornPressed: boolean;
  hornJustPressed: boolean;
}
