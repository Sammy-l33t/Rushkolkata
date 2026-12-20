import { AutoId, KOLKATA_AUTOS } from "@/data/autos";
import { KOLKATA_TRACKS } from "@/data/tracks";
import {
  CameraMode,
  ControllerVibration,
  DifficultyId,
  GuideLanguage,
  GuidePersona,
  TimeOfDay,
  TouchMode,
  TrackId,
  WeatherId,
} from "@/types/game";

export interface DailyMissionState {
  id: "finish-race" | "collect-nitro" | "clean-bridge";
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface UpgradeLevels {
  engine: number; // 0..5 (+topSpeed & accel)
  exhaust: number; // 0..5 (+nitro efficiency)
  tyres: number; // 0..5 (+handling & grip)
}

export interface GameSettings {
  musicVol: number; // 0..100
  effectsVol: number; // 0..100
  guidePersona: GuidePersona;
  guideLanguage: GuideLanguage;
  cameraMode: CameraMode;
  skyLighting: boolean;
  highDetail: boolean;
  motionBlur: boolean;
  showFps: boolean;
  controllerVibration: ControllerVibration;
  touchMode: TouchMode;
  touchSize: "S" | "M" | "L";
  touchOpacity: number; // 25..80
  leftHanded: boolean;
  muted: boolean;
}

export interface RankEntry {
  id: string;
  trackId: TrackId;
  autoId: AutoId;
  difficulty: DifficultyId;
  fareInr: number;
  coinsEarned: number;
  distanceKm: number;
  stars: number;
  createdAt: number;
}

export interface PlayerProgress {
  coins: number;
  unlockedAutos: AutoId[];
  selectedAutoId: AutoId;
  unlockedTracks: TrackId[];
  selectedTrackId: TrackId;
  seenTrackIntros: TrackId[];
  difficulty: DifficultyId;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
  selectedLaps: 1 | 3 | 5;
  upgrades: UpgradeLevels;
  trackStars: Record<TrackId, number>;
  streakDay: number; // 1..7 (next claimable day index 1..7)
  lastCheckInDate: string | null; // YYYY-MM-DD
  claimedToday: boolean;
  nextBonusBoxAt: number; // epoch ms
  missionDate: string;
  missions: DailyMissionState[];
  allMissionsBonusClaimed: boolean;
  ranks: RankEntry[];
  settings: GameSettings;
}

export const DAILY_CHECKIN_REWARDS = [
  { day: 1, coins: 250, bonusLabel: null },
  { day: 2, coins: 400, bonusLabel: null },
  { day: 3, coins: 600, bonusLabel: null },
  { day: 4, coins: 850, bonusLabel: null },
  { day: 5, coins: 1200, bonusLabel: null },
  { day: 6, coins: 1600, bonusLabel: null },
  { day: 7, coins: 2500, bonusLabel: "Free Upgrade Token" },
] as const;

export const BONUS_BOX_INTERVAL_MS = 4 * 60 * 60 * 1000; // 4 hours

const STORAGE_KEY = "kolkata-auto-rush-progress-v2";

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function createFreshMissions(): DailyMissionState[] {
  return [
    {
      id: "finish-race",
      title: "Finish 1 race",
      target: 1,
      progress: 0,
      reward: 200,
      claimed: false,
    },
    {
      id: "collect-nitro",
      title: "Collect 10 N₂O canisters",
      target: 10,
      progress: 0,
      reward: 400,
      claimed: false,
    },
    {
      id: "clean-bridge",
      title: "Cross Howrah Bridge without a challan",
      target: 1,
      progress: 0,
      reward: 600,
      claimed: false,
    },
  ];
}

export const DEFAULT_SETTINGS: GameSettings = {
  musicVol: 80,
  effectsVol: 80,
  guidePersona: "didi",
  guideLanguage: "Auto · Banglish",
  cameraMode: "normal",
  skyLighting: true,
  highDetail: true,
  motionBlur: true,
  showFps: false,
  controllerVibration: "light",
  touchMode: "arrows",
  touchSize: "M",
  touchOpacity: 60,
  leftHanded: false,
  muted: false,
};

export function getDefaultProgress(): PlayerProgress {
  const today = getTodayKey();
  return {
    coins: 0,
    unlockedAutos: KOLKATA_AUTOS.map((a) => a.id),
    selectedAutoId: "ballygunge-classic",
    unlockedTracks: KOLKATA_TRACKS.map((t) => t.id),
    selectedTrackId: "north-gali",
    seenTrackIntros: [],
    difficulty: "easy",
    timeOfDay: "sunset",
    weather: "clear",
    selectedLaps: 1,
    upgrades: {
      engine: 0,
      exhaust: 0,
      tyres: 0,
    },
    trackStars: {
      "north-gali": 0,
      "howrah-bridge": 0,
      "park-street": 0,
    },
    streakDay: 1,
    lastCheckInDate: null,
    claimedToday: false,
    nextBonusBoxAt: 0, // Ready immediately on first visit!
    missionDate: today,
    missions: createFreshMissions(),
    allMissionsBonusClaimed: false,
    ranks: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProgress(): PlayerProgress {
  const base = getDefaultProgress();
  if (typeof window === "undefined") return base;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const today = getTodayKey();

    const sameDayCheckIn = parsed.lastCheckInDate === today;
    const sameDayMissions = parsed.missionDate === today;

    // Forgiving streak rule: if missed day, keep current streakDay waiting instead of resetting to 1
    const streakDay = Math.max(1, Math.min(7, parsed.streakDay ?? 1));

    return {
      ...base,
      ...parsed,
      unlockedAutos: KOLKATA_AUTOS.map((a) => a.id),
      unlockedTracks: KOLKATA_TRACKS.map((t) => t.id),
      seenTrackIntros: Array.isArray(parsed.seenTrackIntros)
        ? parsed.seenTrackIntros
        : [],
      timeOfDay:
        parsed.timeOfDay === "morning" ||
        parsed.timeOfDay === "sunset" ||
        parsed.timeOfDay === "night"
          ? parsed.timeOfDay
          : "sunset",
      weather:
        parsed.weather === "clear" || parsed.weather === "rain"
          ? parsed.weather
          : "clear",
      selectedLaps:
        parsed.selectedLaps === 1 ||
        parsed.selectedLaps === 3 ||
        parsed.selectedLaps === 5
          ? parsed.selectedLaps
          : 1,
      upgrades: { ...base.upgrades, ...(parsed.upgrades ?? {}) },
      trackStars: { ...base.trackStars, ...(parsed.trackStars ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      streakDay,
      claimedToday: sameDayCheckIn ? Boolean(parsed.claimedToday) : false,
      missionDate: today,
      missions:
        sameDayMissions && Array.isArray(parsed.missions)
          ? parsed.missions
          : createFreshMissions(),
      allMissionsBonusClaimed: sameDayMissions
        ? Boolean(parsed.allMissionsBonusClaimed)
        : false,
      ranks: Array.isArray(parsed.ranks) ? parsed.ranks.slice(0, 12) : [],
    };
  } catch {
    return base;
  }
}

let cachedClientProgress: PlayerProgress | null = null;
const serverDefaultProgress: PlayerProgress = getDefaultProgress();
const progressListeners = new Set<() => void>();

export function subscribeProgress(listener: () => void): () => void {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}

export function getProgressSnapshot(): PlayerProgress {
  if (typeof window === "undefined") return serverDefaultProgress;
  if (!cachedClientProgress) {
    cachedClientProgress = loadProgress();
  }
  return cachedClientProgress;
}

export function getServerProgressSnapshot(): PlayerProgress {
  return serverDefaultProgress;
}

export function mutateProgress(
  updater: (prev: PlayerProgress) => PlayerProgress
): void {
  const current = getProgressSnapshot();
  const next = updater(current);
  cachedClientProgress = next;
  saveProgress(next);
  progressListeners.forEach((fn) => fn());
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota failures
  }
}
