export type ZoneId = "north-gali" | "howrah-bridge" | "park-street";

export type TrackId = "north-gali" | "howrah-bridge" | "park-street";

export type DifficultyId = "easy" | "mid" | "hard";

export type CameraMode = "low" | "normal" | "high" | "roof";

export type GuidePersona = "dada" | "didi";

export type GuideLanguage = "Auto · Banglish" | "English" | "Bengali" | "Hindi";

export type TouchMode = "arrows" | "auto-gas" | "tilt";

export type ControllerVibration = "off" | "light" | "full";

export type HomeTab = "race" | "garage" | "missions" | "ranks" | "settings";

export type RouteStageId =
  | "north-gali"
  | "strand-approach"
  | "howrah-bridge"
  | "park-street";

export type GamePhase = "menu" | "playing" | "gameover";

export type ObstacleKind =
  | "police-checkpost"
  | "angry-dadu"
  | "ambassador-taxi"
  | "kolkata-minibus"
  | "street-animal"
  | "tana-rickshaw"
  | "pedestrian"
  | "nitro-canister";

export interface HudAlert {
  id: number;
  title: string;
  detail: string;
  tone: "penalty" | "bonus" | "warning" | "zone";
  timestamp: number;
}

export interface MiniMapPoliceMarker {
  id: number;
  routeProgress: number;
  aheadMeters: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  fareInr: number;
  coinsEarned: number;
  distanceKm: number;
  lap: number;
  totalLaps: number;
  lapTimeSec: number;
  racePosition: number;
  totalRacers: number;
  speedKmh: number;
  speedLimitKmh: number;
  nitroCharge: number; // 0..100
  nitroCollectedThisRun: number;
  armourLeft: number;
  maxArmour: number;
  fps: number;
  zone: ZoneId;
  routeStage: RouteStageId;
  zoneTransition: number;
  zoneProgress: number;
  routeProgress: number;
  isBoosting: boolean;
  isBraking: boolean;
  isDrifting: boolean;
  crosswindForce: number;
  hornStyleCount: number;
  nearMissCount: number;
  challanCount: number;
  nearPolice: boolean;
  policeFlash: number;
  raceFinished: boolean;
  starsEarned: number;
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
  drift: boolean;
  rearView: boolean;
  hornPressed: boolean;
  hornJustPressed: boolean;
}
