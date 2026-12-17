import { AutoId, KOLKATA_AUTOS } from "@/data/autos";
import { DIFFICULTY_PRESETS } from "@/data/tracks";
import { getZoneStateAtDistance } from "@/game/zones";
import { DifficultyId } from "@/types/game";

export interface RivalRacer {
  id: number;
  name: string;
  autoId: AutoId;
  dotColor: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  speed: number;
  basePace: number;
  targetX: number;
  laneTimer: number;
  hp: number;
  wreckedTimer: number;
  spinAngle: number;
  slipstreamActive: boolean;
}

export interface FireProjectile {
  id: number;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  ttl: number;
}

export interface ParticleItem {
  active: boolean;
  kind: "smoke" | "spark";
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

const RIVAL_ROSTER: Array<{ name: string; autoId: AutoId; dotColor: string }> = [
  { name: "Park Street Rani", autoId: "park-street-rani", dotColor: "#FF2E93" },
  { name: "Howrah Express", autoId: "howrah-express", dotColor: "#3B82F6" },
  { name: "Shyambazar Shakti", autoId: "shyambazar-shakti", dotColor: "#EF4444" },
  { name: "Tollygunge Gold", autoId: "tollygunge-gold", dotColor: "#F59E0B" },
  { name: "Salt Lake Cyber", autoId: "salt-lake-cyber", dotColor: "#00E5B4" },
  { name: "Ballygunge Bullet", autoId: "ballygunge-classic", dotColor: "#22C55E" },
  { name: "Esplanade Express", autoId: "howrah-express", dotColor: "#A855F7" },
];

export function createInitialRivals(
  startZ: number,
  difficulty: DifficultyId
): RivalRacer[] {
  const diff = DIFFICULTY_PRESETS[difficulty];
  const baseDist = Math.max(0, -startZ);
  const { elevation, roadWidth } = getZoneStateAtDistance(baseDist);
  const half = Math.max(1.8, roadWidth * 0.5 - 1.2);

  return RIVAL_ROSTER.map((cfg, idx) => {
    const row = Math.floor(idx / 2) + 1; // rows 1..4 ahead of player (8th on grid)
    const col = idx % 2 === 0 ? -1 : 1;
    const xPos = (idx === 6 ? 0 : col * Math.min(2.1, half * 0.62));
    const zPos = startZ - row * 5.2 - (idx % 2) * 1.4;
    const paceFactor = 0.88 + (6 - idx) * 0.045;
    const basePace = 21.5 * paceFactor * diff.trafficSpeedScale;
    const spec = KOLKATA_AUTOS.find((a) => a.id === cfg.autoId) ?? KOLKATA_AUTOS[0];

    return {
      id: idx + 1,
      name: cfg.name,
      autoId: spec.id,
      dotColor: cfg.dotColor,
      x: xPos,
      y: elevation,
      z: zPos,
      vx: 0,
      speed: 0,
      basePace,
      targetX: xPos,
      laneTimer: 1.5 + idx * 0.5,
      hp: 100,
      wreckedTimer: 0,
      spinAngle: 0,
      slipstreamActive: false,
    };
  });
}
