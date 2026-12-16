export type ZoneId = "north-gali" | "howrah-bridge";

export type GamePhase = "menu" | "playing" | "gameover";

export type ObstacleKind =
  | "police-checkpost"
  | "angry-dadu"
  | "ambassador-taxi"
  | "street-animal"
  | "tana-rickshaw";

export interface HudAlert {
  id: number;
  title: string;
  detail: string;
  tone: "penalty" | "bonus" | "warning" | "zone";
  timestamp: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  fareInr: number;
  distanceKm: number;
  speedKmh: number;
  speedLimitKmh: number;
  zone: ZoneId;
  zoneTransition: number; // 0 = full gali, 1 = full bridge
  isBoosting: boolean;
  isBraking: boolean;
  crosswindForce: number;
  hornStyleCount: number;
  challanCount: number;
  nearPolice: boolean;
  policeFlash: number; // 0..1 overlay intensity
  crashReason: string | null;
  bestFareInr: number;
  bestDistanceKm: number;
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
