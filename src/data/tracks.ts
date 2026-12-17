import { DifficultyId, TrackId } from "@/types/game";

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  price: number; // 0 = FREE
  defaultLaps: number;
  defaultDifficulty: DifficultyId;
  lapLengthMeters: number;
  startDistanceMeters: number;
  accentColor: string;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  rewardMultiplier: number;
  trafficSpeedScale: number;
  spawnIntervalScale: number;
  nitroRate: number; // probability boost for N2O canisters
  gapStrictness: number;
  description: string;
}

export const KOLKATA_TRACKS: TrackSpec[] = [
  {
    id: "north-gali",
    name: "North Kolkata Gali",
    subtitle: "Narrow galis + tram tracks",
    price: 0,
    defaultLaps: 1,
    defaultDifficulty: "easy",
    lapLengthMeters: 620,
    startDistanceMeters: 0,
    accentColor: "#FFB830",
  },
  {
    id: "howrah-bridge",
    name: "Howrah Bridge",
    subtitle: "Cantilever trusses + Hooghly",
    price: 750,
    defaultLaps: 2,
    defaultDifficulty: "mid",
    lapLengthMeters: 780,
    startDistanceMeters: 760,
    accentColor: "#00E5B4",
  },
  {
    id: "park-street",
    name: "Park Street & Esplanade",
    subtitle: "Neon avenue + heavy traffic",
    price: 1500,
    defaultLaps: 3,
    defaultDifficulty: "hard",
    lapLengthMeters: 850,
    startDistanceMeters: 1620,
    accentColor: "#FF2E93",
  },
];

export const DIFFICULTY_PRESETS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: "easy",
    label: "EASY",
    rewardMultiplier: 1.0,
    trafficSpeedScale: 0.85,
    spawnIntervalScale: 1.24,
    nitroRate: 0.34,
    gapStrictness: 0.85,
    description: "Lighter traffic, wider gaps & frequent N₂O canisters",
  },
  mid: {
    id: "mid",
    label: "MID",
    rewardMultiplier: 1.5,
    trafficSpeedScale: 1.0,
    spawnIntervalScale: 1.0,
    nitroRate: 0.24,
    gapStrictness: 1.0,
    description: "Lane-drifting mini-buses & active Police checkposts",
  },
  hard: {
    id: "hard",
    label: "HARD",
    rewardMultiplier: 2.5,
    trafficSpeedScale: 1.2,
    spawnIntervalScale: 0.8,
    nitroRate: 0.18,
    gapStrictness: 1.15,
    description: "Dense rush-hour traffic, fast rivals & strict checkposts",
  },
};

export function getTrackById(id: TrackId): TrackSpec {
  return KOLKATA_TRACKS.find((t) => t.id === id) ?? KOLKATA_TRACKS[0];
}
