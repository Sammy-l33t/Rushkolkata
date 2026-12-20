"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Crosshair,
  Flag,
  Flame,
  Layers,
  Loader2,
  Megaphone,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Star,
  Sun,
  Trophy,
  Undo2,
  VolumeX,
  Wind,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { AutoSpec, KOLKATA_AUTOS } from "@/data/autos";
import { GameSettings } from "@/data/playerProgress";
import { DIFFICULTY_PRESETS, KOLKATA_TRACKS, TrackSpec } from "@/data/tracks";
import {
  DifficultyId,
  HomeTab,
  HudSnapshot,
  RaceSubPhase,
  RouteStageId,
  TimeOfDay,
  TrackId,
  WeatherId,
} from "@/types/game";

interface GameHudProps {
  hud: HudSnapshot;
  raceSubPhase: RaceSubPhase;
  loadingPct: number;
  loadingStatus: string;
  isPaused: boolean;
  sceneReady: boolean;
  streakDay: number;
  claimedToday: boolean;
  selectedAuto: AutoSpec;
  selectedAutoIndex: number;
  selectedTrack: TrackSpec;
  trackStars: Record<TrackId, number>;
  difficulty: DifficultyId;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
  selectedLaps: 1 | 3 | 5;
  activeTab: HomeTab;
  missionsCompletedCount: number;
  missionsTotalCount: number;
  settings: GameSettings;
  onChangeTab: (tab: HomeTab) => void;
  onCycleAuto: (dir: -1 | 1) => void;
  onSelectTrack: (id: TrackId) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onSelectWeather: (weather: WeatherId) => void;
  onSelectLaps: (laps: 1 | 3 | 5) => void;
  onOpenDailyCheckIn: () => void;
  onOpenSettings: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onNextTrack: () => void;
  trackName: string;
  trackToast: string | null;
  onTogglePause: () => void;
  onDismissGuide: () => void;
  onStartRace: () => void;
  onRestart: () => void;
  onReturnHome: () => void;
  onTouchInput: (
    key: "left" | "right" | "accelerate" | "brake" | "horn" | "drift" | "fire" | "rearView",
    active: boolean
  ) => void;
}

const STAGE_LABELS: Record<RouteStageId, string> = {
  "north-gali": "North Kolkata Gali",
  "strand-approach": "Strand Road Approach",
  "howrah-bridge": "Howrah Bridge",
  "park-street": "Park Street & Esplanade",
};

function formatOrdinal(n: number): string {
  if (n === 1) return "ST";
  if (n === 2) return "ND";
  if (n === 3) return "RD";
  return "TH";
}

function formatLapTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const hundredths = Math.floor((sec % 1) * 100);
  return `${mins}:${String(secs).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

const CIRCUIT_POINTS: Array<[number, number]> = [
  [22, 78],
  [48, 42],
  [66, 18],
  [76, 22],
  [70, 38],
  [84, 58],
  [84, 72],
  [54, 70],
  [22, 78],
];

function sampleCircuitPoint(progress: number): { x: number; y: number } {
  const p = ((progress % 1) + 1) % 1;
  const totalSegs = CIRCUIT_POINTS.length - 1;
  const scaled = p * totalSegs;
  const idx = Math.min(totalSegs - 1, Math.floor(scaled));
  const frac = scaled - idx;
  const [x0, y0] = CIRCUIT_POINTS[idx];
  const [x1, y1] = CIRCUIT_POINTS[idx + 1];
  return {
    x: x0 + (x1 - x0) * frac,
    y: y0 + (y1 - y0) * frac,
  };
}

/**
 * Top-Right Live Route Mini-Map with checkered start line + player & 7 CPU rivals
 */
const TinyLapMap: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  const playerPt = sampleCircuitPoint(hud.routeProgress);
  const pointsAttr = CIRCUIT_POINTS.map(([x, y]) => `${x},${y}`).join(" ");
  const bridgeSectorAttr = CIRCUIT_POINTS.slice(2, 6)
    .map(([x, y]) => `${x},${y}`)
    .join(" ");
  const startLinePt = sampleCircuitPoint(0);

  return (
    <div className="pointer-events-auto relative h-28 w-28 overflow-hidden rounded-2xl border-2 border-zinc-900/85 bg-[#ECEEEB] shadow-lg sm:h-32 sm:w-32">
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-label="Live route mini-map">
        <rect x="0" y="0" width="100" height="100" fill="#ECEEEB" />
        <polygon points="8,12 42,8 36,36 10,32" fill="#DCEBD4" />
        <polygon points="48,54 78,48 76,68 48,66" fill="#DCEBD4" />
        <path d="M 54 0 Q 68 35 60 100" stroke="#BFD9EC" strokeWidth="10" fill="none" />
        <line x1="0" y1="52" x2="100" y2="38" stroke="#FFFFFF" strokeWidth="2.5" />
        <line x1="34" y1="0" x2="46" y2="100" stroke="#FFFFFF" strokeWidth="2" />

        <polyline
          points={pointsAttr}
          fill="none"
          stroke="#1E293B"
          strokeWidth="6.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <polyline
          points={pointsAttr}
          fill="none"
          stroke="#3B82F6"
          strokeWidth="3.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <polyline
          points={bridgeSectorAttr}
          fill="none"
          stroke="#F97316"
          strokeWidth="3.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Checkered Start Line Marker */}
        <g transform={`translate(${startLinePt.x - 4}, ${startLinePt.y - 4})`}>
          <rect x="0" y="0" width="4" height="4" fill="#FFFFFF" />
          <rect x="4" y="0" width="4" height="4" fill="#18181B" />
          <rect x="0" y="4" width="4" height="4" fill="#18181B" />
          <rect x="4" y="4" width="4" height="4" fill="#FFFFFF" />
        </g>

        {/* Police checkposts */}
        {hud.policeMarkers.map((pm) => {
          const pt = sampleCircuitPoint(pm.routeProgress);
          return (
            <circle
              key={pm.id}
              cx={pt.x}
              cy={pt.y}
              r="3.2"
              fill="#DC2626"
              stroke="#FFFFFF"
              strokeWidth="0.9"
            />
          );
        })}

        {/* All 7 Live CPU Rival Colored Dots */}
        {hud.rivalDots.map((r) => {
          const pt = sampleCircuitPoint(r.routeProgress);
          return (
            <circle
              key={r.id}
              cx={pt.x}
              cy={pt.y}
              r={r.wrecked ? "2.1" : "3.0"}
              fill={r.wrecked ? "#71717A" : r.color}
              stroke="#FFFFFF"
              strokeWidth="0.8"
            />
          );
        })}

        {/* Player Marker */}
        <circle
          cx={playerPt.x}
          cy={playerPt.y}
          r="5.2"
          fill="#FF5E3A"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />

        <g transform="translate(88, 12)">
          <polygon points="0,-6 3.5,3 0,1 -3.5,3" fill="#18181B" />
          <text x="0" y="10" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#18181B">
            N
          </text>
        </g>
      </svg>
    </div>
  );
};

/**
 * Floating Telemetry Widget matching autorush.autos (Rank badge + bold km/h + green armour bar)
 */
const LeftTelemetryWidget: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  const armourPct = Math.max(0, Math.min(100, (hud.armourLeft / Math.max(1, hud.maxArmour)) * 100));

  return (
    <div className="pointer-events-none fixed bottom-28 left-4 z-20 flex flex-col items-center select-none sm:bottom-32 sm:left-24 md:left-[26%]">
      <div className="flex items-center gap-1.5">
        <span className="logo-stroke-shadow font-display text-2xl font-bold italic leading-none text-[#FF4D6D] sm:text-3xl">
          {hud.racePosition}
        </span>
        <span className="rounded border border-white/25 bg-[#0D0F22]/85 px-1.5 py-0.5 font-display text-[10px] font-bold text-[#FFD94A]">
          G{hud.gear}
        </span>
      </div>
      <div className="hud-text-shadow -mt-0.5 font-display text-4xl font-bold italic leading-none text-white tabular-nums sm:text-5xl">
        {hud.speedKmh}
      </div>
      <div className="hud-text-shadow -mt-0.5 font-display text-xs font-bold tracking-wider text-zinc-100">
        km/h
      </div>
      {/* Green Armour Bar */}
      <div className="mt-1.5 h-2.5 w-24 overflow-hidden rounded-full border-2 border-zinc-950 bg-zinc-900/90 shadow-md">
        <div
          className={`h-full rounded-full transition-[width] duration-150 ${
            armourPct > 50
              ? "bg-gradient-to-r from-[#22C55E] to-[#4ADE80]"
              : armourPct > 25
                ? "bg-[#FACC15]"
                : "bg-[#EF4444]"
          }`}
          style={{ width: `${armourPct}%` }}
        />
      </div>
    </div>
  );
};

/**
 * Circular N2O / FIRE / DRIFT Arcade Corner Gauges (matching autorush.autos)
 */
const ArcadeCornerGauges: React.FC<{
  hud: HudSnapshot;
  onTouchInput: GameHudProps["onTouchInput"];
}> = ({ hud, onTouchInput }) => {
  const n2oCirc = 2 * Math.PI * 26;
  const n2oOffset = n2oCirc * (1 - hud.nitroCharge / 100);
  const n2oReady = hud.nitroCharge >= 12;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 hidden items-end justify-between px-4 md:flex sm:px-6">
      {/* Bottom-Left: N2O Ring + FIRE Ring */}
      <div className="pointer-events-auto flex items-end gap-3.5">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onPointerDown={() => onTouchInput("horn", true)}
            onPointerUp={() => onTouchInput("horn", false)}
            onPointerLeave={() => onTouchInput("horn", false)}
            className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#0D0F22]/75 shadow-lg backdrop-blur-sm transition-transform active:scale-95"
          >
            <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke={hud.isBoosting ? "#00E5B4" : n2oReady ? "#38BDF8" : "#94A3B8"}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={n2oCirc}
                strokeDashoffset={n2oOffset}
              />
            </svg>
            <span
              className={`absolute font-display text-sm font-bold italic ${
                n2oReady ? "text-[#00E5B4]" : "text-zinc-400"
              }`}
            >
              N<sub>2</sub>O
            </span>
          </button>
          <span className="hud-text-shadow font-display text-[10px] font-bold tracking-widest text-zinc-200">
            SPACE
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onPointerDown={() => onTouchInput("fire", true)}
            onPointerUp={() => onTouchInput("fire", false)}
            onPointerLeave={() => onTouchInput("fire", false)}
            className={`relative flex h-16 w-16 items-center justify-center rounded-full border-[3px] shadow-lg transition-all active:scale-95 ${
              hud.isFiring
                ? "scale-105 border-[#FFD94A] bg-[#EF4444] shadow-[0_0_24px_rgba(255,94,58,0.9)]"
                : hud.fireAmmo > 0
                  ? "border-[#FF8A3D] bg-[#EF4444]/85 shadow-[0_0_14px_rgba(255,94,58,0.45)]"
                  : "border-zinc-500 bg-zinc-900/80"
            }`}
          >
            <div className="flex flex-col items-center justify-center leading-none text-white">
              <Crosshair className="h-5 w-5" />
              <span className="mt-0.5 font-display text-[10px] font-bold italic">
                FIRE ({hud.fireAmmo})
              </span>
            </div>
          </button>
          <span className="hud-text-shadow font-display text-[10px] font-bold tracking-widest text-zinc-200">
            F
          </span>
        </div>
      </div>

      {/* Bottom-Right: Dashed Golden DRIFT Ring */}
      <div className="pointer-events-auto flex flex-col items-center gap-1">
        <button
          type="button"
          onPointerDown={() => onTouchInput("drift", true)}
          onPointerUp={() => onTouchInput("drift", false)}
          onPointerLeave={() => onTouchInput("drift", false)}
          className={`relative flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-dashed bg-[#0D0F22]/75 shadow-lg backdrop-blur-sm transition-all active:scale-95 ${
            hud.isDrifting
              ? "scale-105 border-[#FFD94A] bg-[#FF8A3D]/25 shadow-[0_0_22px_rgba(255,217,74,0.85)]"
              : "border-[#FDE047]/80"
          }`}
        >
          <span className="rounded bg-[#FFD94A] px-2 py-0.5 font-display text-xs font-bold italic text-zinc-950 shadow">
            DRIFT
          </span>
        </button>
        <span className="hud-text-shadow font-display text-[10px] font-bold tracking-widest text-zinc-200">
          SHIFT
        </span>
      </div>
    </div>
  );
};

const TrackThumbnail: React.FC<{ trackId: TrackId }> = ({ trackId }) => {
  if (trackId === "north-gali") {
    return (
      <svg viewBox="0 0 160 86" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="galiSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6F95C4" />
            <stop offset="100%" stopColor="#DDD0BE" />
          </linearGradient>
        </defs>
        <rect width="160" height="86" fill="url(#galiSky)" />
        <rect x="6" y="18" width="38" height="44" fill="#9A3412" />
        <rect x="116" y="14" width="38" height="48" fill="#B45309" />
        <rect x="14" y="26" width="10" height="12" fill="#14532D" />
        <rect x="124" y="24" width="10" height="12" fill="#14532D" />
        <polygon points="44,58 116,58 152,86 8,86" fill="#27272A" />
        <line x1="80" y1="58" x2="80" y2="86" stroke="#FACC15" strokeWidth="2" strokeDasharray="4 3" />
      </svg>
    );
  }
  if (trackId === "howrah-bridge") {
    return (
      <svg viewBox="0 0 160 86" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="bridgeSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5D82B4" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        <rect width="160" height="86" fill="url(#bridgeSky)" />
        <rect x="0" y="60" width="46" height="26" fill="#0E3A53" />
        <polygon points="42,56 118,56 150,86 10,86" fill="#334155" />
        <path
          d="M 28 58 L 46 14 L 114 14 L 132 58 M 46 14 L 66 56 M 114 14 L 94 56 M 56 26 L 104 26"
          stroke="#475569"
          strokeWidth="2.5"
          fill="none"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 86" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="parkSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
      </defs>
      <rect width="160" height="86" fill="url(#parkSky)" />
      <rect x="8" y="16" width="32" height="44" fill="#1E1B4B" />
      <rect x="120" y="16" width="32" height="44" fill="#1E1B4B" />
      <rect x="10" y="34" width="28" height="4" fill="#FF2E93" />
      <rect x="122" y="34" width="28" height="4" fill="#FFB830" />
      <polygon points="40,56 120,56 156,86 4,86" fill="#181826" />
      <path d="M 42 22 L 118 22" stroke="#00E5B4" strokeWidth="2.5" />
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  raceSubPhase,
  loadingPct,
  loadingStatus,
  isPaused,
  sceneReady,
  streakDay,
  claimedToday,
  selectedAuto,
  selectedAutoIndex,
  selectedTrack,
  trackStars,
  difficulty,
  timeOfDay,
  weather,
  selectedLaps,
  activeTab,
  missionsCompletedCount,
  missionsTotalCount,
  settings,
  onChangeTab,
  onCycleAuto,
  onSelectTrack,
  onSelectDifficulty,
  onSelectTimeOfDay,
  onSelectWeather,
  onSelectLaps,
  onOpenDailyCheckIn,
  onOpenSettings,
  onCycleCamera,
  onToggleMute,
  onNextTrack,
  trackName,
  trackToast,
  onTogglePause,
  onDismissGuide,
  onStartRace,
  onRestart,
  onReturnHome,
  onTouchInput,
}) => {
  const [setupOpen, setSetupOpen] = useState(false);
  const [goalsExpanded, setGoalsExpanded] = useState(true);

  // Auto-collapse 3-star goals card shortly after racing begins
  useEffect(() => {
    if (hud.phase === "playing" && hud.countdownStep === -1 && hud.lapTimeSec > 6.5) {
      const timer = setTimeout(() => setGoalsExpanded(false), 10);
      return () => clearTimeout(timer);
    }
  }, [hud.phase, hud.countdownStep, hud.lapTimeSec]);

  const diffConfig = DIFFICULTY_PRESETS[difficulty];

  // HOME SCREEN OVERLAY
  if (hud.phase === "menu") {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
          <div className="pointer-events-auto select-none">
            <div className="-rotate-3 leading-none">
              <div className="logo-stroke-shadow font-display text-2xl font-bold italic tracking-wider text-[#FFD94A] uppercase sm:text-4xl">
                AUTO
              </div>
              <div className="logo-stroke-shadow -mt-1.5 font-display text-3xl font-bold italic tracking-wider text-[#FF8A3D] uppercase sm:text-5xl">
                RUSH
              </div>
            </div>
            <div className="-mt-1 -rotate-2 inline-block rounded-md border border-white/25 bg-white px-2 py-0.5 font-display text-[10px] font-bold italic tracking-wider text-zinc-950 uppercase shadow">
              KOLKATA GRAND PRIX
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDailyCheckIn}
              className="relative flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-[#0D0F22]/85 px-3 font-display text-xs font-bold tracking-wider text-zinc-100 uppercase hover:border-[#FFB830]"
            >
              <Flame className="h-3.5 w-3.5 text-[#FF5E3A]" />
              <span>DAY {streakDay}</span>
              {!claimedToday && <span className="h-2 w-2 rounded-full bg-[#00E5B4]" />}
            </button>

            <button
              type="button"
              onClick={onNextTrack}
              title={`Next Track (Q): ${trackName}`}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-white/25 bg-[#0D0F22]/85 px-3 font-mono text-[11px] font-semibold text-zinc-100 hover:border-[#00E5B4] sm:flex"
            >
              <Music className="h-3.5 w-3.5 text-[#00E5B4]" />
              <span className="max-w-[120px] truncate">{trackName}</span>
              <SkipForward className="h-3 w-3 text-zinc-400" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={settings.muted ? "Unmute audio" : "Mute audio"}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#0D0F22]/85 text-zinc-100 hover:border-white/45"
            >
              {settings.muted ? (
                <VolumeX className="h-4 w-4 text-zinc-400" />
              ) : (
                <Music className="h-4 w-4 text-zinc-100" />
              )}
            </button>
          </div>
        </div>

        <div className="pointer-events-none flex flex-col items-center gap-2.5 px-3 pb-2 sm:px-6">
          {/* Auto Switcher Bar */}
          <div className="pointer-events-auto glass-indigo flex w-full max-w-md items-center justify-between gap-2 rounded-2xl px-2.5 py-2">
            <button
              type="button"
              onClick={() => onCycleAuto(-1)}
              aria-label="Previous auto"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#080A18] text-zinc-200 hover:border-[#FFB830]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="truncate font-display text-base font-bold tracking-wider text-[#FFD94A] uppercase sm:text-lg">
                {selectedAuto.name}
              </div>
              <div className="mt-1 flex items-center justify-center gap-2 text-[11px]">
                <span className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-display font-bold text-zinc-200">
                  {selectedAuto.classTag}
                </span>
                <span className="font-mono text-[#00E5B4]">
                  {selectedAutoIndex + 1}/{KOLKATA_AUTOS.length}
                </span>
              </div>
              <div className="mt-1.5 hidden grid-cols-2 gap-x-3 gap-y-1 px-1 sm:grid">
                {[
                  { label: "SPD", val: selectedAuto.stats.topSpeed },
                  { label: "ACC", val: selectedAuto.stats.acceleration },
                  { label: "HND", val: selectedAuto.stats.handling },
                  { label: "ARM", val: selectedAuto.stats.armour },
                ].map((st) => (
                  <div key={st.label} className="flex items-center gap-1.5">
                    <span className="w-7 text-left font-display text-[9px] font-bold tracking-wider text-zinc-400">
                      {st.label}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF4D8D] to-[#FFD94A]"
                        style={{ width: `${st.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onCycleAuto(1)}
              aria-label="Next auto"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#080A18] text-zinc-200 hover:border-[#FFB830]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => onChangeTab("garage")}
              className="hidden h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#080A18] px-2.5 font-mono text-xs font-bold text-zinc-200 hover:border-white/35 sm:flex"
            >
              <Layers className="h-3.5 w-3.5 text-zinc-400" />
              <span>
                {selectedAutoIndex + 1}/{KOLKATA_AUTOS.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab("garage")}
              aria-label="Open garage"
              className="arcade-pill-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow"
            >
              <Wrench className="h-4 w-4" />
            </button>
          </div>

          {/* All-Playable Track Cards Panel */}
          <div className="pointer-events-auto glass-indigo w-full max-w-2xl rounded-2xl p-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 rounded-full border border-white/20 bg-[#080A18] px-3 py-1 text-xs font-bold text-zinc-100">
                <span>KOLKATA</span>
                <span className="rounded bg-[#FF2E93] px-1.5 py-0.5 font-display text-[10px] text-white uppercase">
                  ALL MAPS OPEN
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#00E5B4] uppercase">
                MODE: {diffConfig.label}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {KOLKATA_TRACKS.map((tr) => {
                const selected = tr.id === selectedTrack.id;
                const stars = trackStars[tr.id] ?? 0;

                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => onSelectTrack(tr.id)}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                      selected
                        ? "border-[#FF8A3D] bg-[#1A1C3A] shadow-[0_0_0_1px_rgba(255,138,61,0.5)]"
                        : "border-white/15 bg-[#090B1C]/90 hover:border-white/35"
                    }`}
                  >
                    <div className="relative h-16 w-full overflow-hidden sm:h-20">
                      <TrackThumbnail trackId={tr.id} />
                      <div className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 font-display text-[9px] font-bold tracking-wide text-zinc-100 uppercase">
                        {tr.defaultLaps} {tr.defaultLaps === 1 ? "LAP" : "LAPS"} ·{" "}
                        {selected ? diffConfig.label : tr.defaultDifficulty.toUpperCase()}
                      </div>
                      <div className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#00E5B4]">
                        PLAYABLE
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-2">
                      <div>
                        <div className="truncate font-display text-xs font-bold text-zinc-100 sm:text-sm">
                          {tr.name}
                        </div>
                        <div className="hidden truncate text-[10px] text-zinc-400 sm:block">
                          {tr.subtitle}
                        </div>
                      </div>
                      <div className="mt-1.5 flex gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3 w-3 ${
                              s <= stars
                                ? "fill-[#FFB830] text-[#FFB830]"
                                : "text-zinc-600"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {setupOpen && (
            <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
              <div className="autorush-card relative w-full max-w-md rounded-3xl p-6">
                <button
                  type="button"
                  onClick={() => setSetupOpen(false)}
                  aria-label="Close race setup"
                  className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[#0D0B1F] text-zinc-200 hover:border-white"
                >
                  <X className="h-4 w-4" />
                </button>

                <h3 className="logo-stroke-shadow font-display text-3xl font-bold italic tracking-wider text-[#FFD94A] uppercase">
                  RACE SETUP
                </h3>
                <p className="mt-0.5 text-xs text-zinc-300">Choose how you race.</p>

                <div className="mt-5 space-y-3">
                  {/* LAPS */}
                  <div className="flex items-center gap-3">
                    <span className="w-20 font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
                      LAPS
                    </span>
                    <div className="grid flex-1 grid-cols-3 overflow-hidden rounded-full border border-white/25 bg-[#090817] p-0.5">
                      {([1, 3, 5] as const).map((lap) => (
                        <button
                          key={lap}
                          type="button"
                          onClick={() => onSelectLaps(lap)}
                          className={`rounded-full py-1.5 font-display text-xs font-bold transition-all ${
                            selectedLaps === lap
                              ? "arcade-pill-gradient text-white shadow"
                              : "text-zinc-300 hover:text-white"
                          }`}
                        >
                          {lap}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* RIVALS */}
                  <div className="flex items-center gap-3">
                    <span className="w-20 font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
                      RIVALS
                    </span>
                    <div className="grid flex-1 grid-cols-3 overflow-hidden rounded-full border border-white/25 bg-[#090817] p-0.5">
                      {(["easy", "mid", "hard"] as DifficultyId[]).map((dId) => {
                        const cfg = DIFFICULTY_PRESETS[dId];
                        return (
                          <button
                            key={dId}
                            type="button"
                            onClick={() => onSelectDifficulty(dId)}
                            className={`rounded-full py-1.5 font-display text-xs font-bold capitalize transition-all ${
                              difficulty === dId
                                ? "arcade-pill-gradient text-white shadow"
                                : "text-zinc-300 hover:text-white"
                            }`}
                          >
                            {cfg.label === "MID" ? "Normal" : cfg.label.charAt(0) + cfg.label.slice(1).toLowerCase()}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* TIME */}
                  <div className="flex items-center gap-3">
                    <span className="w-20 font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
                      TIME
                    </span>
                    <div className="grid flex-1 grid-cols-3 overflow-hidden rounded-full border border-white/25 bg-[#090817] p-0.5">
                      {(["morning", "sunset", "night"] as TimeOfDay[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => onSelectTimeOfDay(t)}
                          className={`rounded-full py-1.5 font-display text-xs font-bold capitalize transition-all ${
                            timeOfDay === t
                              ? "arcade-pill-gradient text-white shadow"
                              : "text-zinc-300 hover:text-white"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* WEATHER */}
                  <div className="flex items-center gap-3">
                    <span className="w-20 font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
                      WEATHER
                    </span>
                    <div className="grid flex-1 grid-cols-2 overflow-hidden rounded-full border border-white/25 bg-[#090817] p-0.5">
                      <button
                        type="button"
                        onClick={() => onSelectWeather("clear")}
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 font-display text-xs font-bold transition-all ${
                          weather === "clear"
                            ? "arcade-pill-gradient text-white shadow"
                            : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        <Sun className="h-3.5 w-3.5" />
                        <span>Clear</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectWeather("rain")}
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 font-display text-xs font-bold transition-all ${
                          weather === "rain"
                            ? "arcade-pill-gradient text-white shadow"
                            : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        <CloudRain className="h-3.5 w-3.5" />
                        <span>Rain</span>
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSetupOpen(false)}
                  className="arcade-cta-gradient mt-6 w-full rounded-2xl border-2 border-white/90 py-3 font-display text-xl font-bold italic tracking-wider text-white uppercase transition-transform active:scale-95"
                >
                  DONE
                </button>
              </div>
            </div>
          )}

          {/* Primary CTA Row */}
          <div className="pointer-events-auto flex w-full max-w-2xl items-stretch gap-2.5">
            <button
              type="button"
              disabled={!sceneReady}
              onClick={onStartRace}
              className="arcade-cta-gradient flex flex-1 flex-col items-center justify-center rounded-2xl border border-white/70 py-2 text-white shadow-xl transition-opacity hover:opacity-95 disabled:cursor-wait disabled:opacity-70"
            >
              {sceneReady ? (
                <>
                  <span className="flex items-center gap-2 font-display text-2xl font-bold italic tracking-wider uppercase">
                    <Play className="h-5 w-5 fill-current" />
                    START RACE
                  </span>
                  <span className="text-[11px] font-medium capitalize opacity-95">
                    {selectedTrack.name} · {selectedLaps}{" "}
                    {selectedLaps === 1 ? "lap" : "laps"} ·{" "}
                    {diffConfig.label.toLowerCase()} · {timeOfDay} · {weather}
                  </span>
                </>
              ) : (
                <span className="flex items-center gap-2 py-1.5 font-display text-lg font-bold italic uppercase">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  LOADING 3D GRID...
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSetupOpen((o) => !o)}
              aria-label="Race setup and difficulty"
              className={`glass-indigo flex w-14 shrink-0 items-center justify-center rounded-2xl transition-colors ${
                setupOpen ? "border-[#FFB830] text-[#FFB830]" : "text-zinc-200 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="h-5 w-5" />
            </button>
          </div>

          <nav className="pointer-events-auto glass-indigo grid w-full max-w-2xl grid-cols-5 rounded-2xl px-2 py-1.5">
            {[
              { id: "race" as HomeTab, label: "Race", icon: Flag },
              { id: "garage" as HomeTab, label: "Garage", icon: Wrench },
              {
                id: "missions" as HomeTab,
                label: "Missions",
                icon: CalendarCheck2,
                badge: `${missionsCompletedCount}/${missionsTotalCount}`,
              },
              { id: "ranks" as HomeTab, label: "Ranks", icon: Trophy },
              { id: "settings" as HomeTab, label: "Settings", icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.id === "settings" ? onOpenSettings() : onChangeTab(item.id)
                  }
                  className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-medium transition-colors ${
                    active ? "text-[#FFB830]" : "text-zinc-300 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="absolute top-0.5 right-2 rounded-full bg-[#FF5E3A] px-1.5 font-mono text-[9px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    );
  }

  // PRE-RACE LOADING SCREEN (Diagonal-striped coral-gold progress bar over blurred gameplay preview)
  if (hud.phase === "playing" && raceSubPhase === "loading") {
    return (
      <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#070815]/65 p-6 backdrop-blur-md">
        <div className="w-full max-w-md rounded-3xl border border-white/20 bg-[#0D0F22]/90 p-6 text-center shadow-2xl">
          <div className="logo-stroke-shadow font-display text-3xl font-bold italic tracking-wider text-[#FFD94A] uppercase">
            {selectedTrack.name}
          </div>
          <div className="mt-1 font-display text-xs font-bold tracking-[0.2em] text-[#00E5B4] uppercase">
            {selectedAuto.name} · {diffConfig.label}
          </div>

          <div className="mt-6 h-4 w-full overflow-hidden rounded-full border border-white/25 bg-[#070815] p-0.5">
            <div
              className="h-full rounded-full transition-[width] duration-150"
              style={{
                width: `${loadingPct}%`,
                backgroundImage:
                  "repeating-linear-gradient(-45deg, #FF5E3A, #FF5E3A 12px, #FFB830 12px, #FFB830 24px)",
              }}
            />
          </div>

          <div className="mt-3 flex items-center justify-between font-mono text-xs text-zinc-300">
            <span>{loadingStatus}</span>
            <span className="font-bold text-[#FFB830] tabular-nums">{loadingPct}%</span>
          </div>
        </div>
      </div>
    );
  }

  // FIRST-ENTRY COMIC GUIDE POPUP (Dada / Didi in Banglish)
  if (hud.phase === "playing" && raceSubPhase === "guide") {
    const personaName = settings.guidePersona === "dada" ? "DADA" : "DIDI";
    const guideQuote =
      selectedTrack.id === "north-gali"
        ? "NOTUN RASTA! Prottek level-e 3-te star jitte hobe: Top 3, Wreck 1 auto aar Target Time!"
        : selectedTrack.id === "howrah-bridge"
          ? "HOWRAH BRIDGE! Hawa samlao, Police checkpost-e S chepe slow koro ba gap diye kato!"
          : "PARK STREET NIGHT! Tram line-e slipstream dhoro aar F chepe rival-der wreck koro!";

    return (
      <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
        <div className="w-full max-w-md rounded-3xl border-4 border-zinc-950 bg-[#FFFBEB] p-6 text-zinc-950 shadow-[0_10px_0_#FF2E93]">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-zinc-950 bg-gradient-to-br from-[#FF4D8D] to-[#FFB830] font-display text-lg font-bold italic text-white shadow">
              {personaName}
            </div>
            <div>
              <div className="inline-block rounded bg-zinc-950 px-2 py-0.5 font-display text-[10px] font-bold tracking-widest text-[#FFD94A] uppercase">
                KOLKATA RACE BRIEF
              </div>
              <h3 className="mt-0.5 font-display text-xl font-bold italic uppercase">
                {selectedTrack.name}
              </h3>
            </div>
          </div>

          <div className="relative mt-4 rounded-2xl border-2 border-zinc-950 bg-white p-4 font-sans text-sm font-semibold leading-snug text-zinc-900">
            &ldquo;{guideQuote}&rdquo;
          </div>

          <button
            type="button"
            onClick={onDismissGuide}
            className="arcade-cta-gradient mt-5 w-full rounded-2xl border-2 border-zinc-950 py-3 font-display text-lg font-bold italic tracking-wider text-white shadow-md transition-transform active:scale-95"
          >
            TAP TO CONTINUE
          </button>
        </div>
      </div>
    );
  }

  // IN-RACE & GAME OVER HUD
  const stageLabel = STAGE_LABELS[hud.routeStage];
  const touchBtnSizeClass =
    settings.touchSize === "S"
      ? "h-10 min-w-10 text-xs"
      : settings.touchSize === "L"
        ? "h-14 min-w-14 text-base"
        : "h-12 min-w-12 text-sm";

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Rain Atmospheric Vignette */}
      {weather === "rain" && hud.phase === "playing" && (
        <div className="rain-hud-vignette pointer-events-none fixed inset-0 z-0" />
      )}

      {/* Motion Blur Speed Streaks */}
      {settings.motionBlur && hud.phase === "playing" && !isPaused && hud.speedKmh > 62 && (
        <div
          className="motion-blur-streaks pointer-events-none fixed inset-0 z-0 transition-opacity duration-200"
          style={{ opacity: Math.min(0.85, (hud.speedKmh - 62) / 40) }}
        />
      )}

      {/* Soundtrack Toast */}
      {trackToast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-full border border-[#00E5B4]/55 bg-[#0D0F22]/90 px-4 py-1.5 font-mono text-xs font-semibold text-[#00E5B4] shadow-lg backdrop-blur-md">
          ♪ {trackToast}
        </div>
      )}

      {/* Police Siren Flash */}
      {hud.policeFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-75"
          style={{
            opacity: hud.policeFlash * 0.45,
            background:
              Math.floor(hud.policeFlash * 16) % 2 === 0
                ? "radial-gradient(circle at center, transparent 42%, rgba(220,38,38,0.8) 100%)"
                : "radial-gradient(circle at center, transparent 42%, rgba(37,99,235,0.8) 100%)",
          }}
        />
      )}

      {/* Auto-Lock Red Corner-Bracket Targeting Reticle [ ] */}
      {hud.phase === "playing" && hud.countdownStep === -1 && hud.targetReticle.visible && (
        <div
          className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75"
          style={{
            left: `${hud.targetReticle.xPct}%`,
            top: `${hud.targetReticle.yPct}%`,
          }}
        >
          <div className="relative h-14 w-14">
            <span className="absolute top-0 left-0 h-3.5 w-3.5 border-t-[3px] border-l-[3px] border-red-500" />
            <span className="absolute top-0 right-0 h-3.5 w-3.5 border-t-[3px] border-r-[3px] border-red-500" />
            <span className="absolute bottom-0 left-0 h-3.5 w-3.5 border-b-[3px] border-l-[3px] border-red-500" />
            <span className="absolute right-0 bottom-0 h-3.5 w-3.5 border-r-[3px] border-b-[3px] border-red-500" />
          </div>
          <div className="mt-0.5 text-center font-mono text-[9px] font-bold text-red-400">
            LOCK [F]
          </div>
        </div>
      )}

      {/* TOP BAR */}
      <div className="relative z-20 flex items-start justify-between gap-3">
        {/* Top-Left: Rank, Lap, Timer + Collapsible 3-Star Goals */}
        <div className="pointer-events-auto select-none">
          <div className="flex items-baseline gap-2.5">
            <div className="logo-stroke-shadow font-display text-3xl font-bold italic text-white tabular-nums sm:text-4xl">
              {hud.racePosition}
              <span className="text-lg text-[#FFD94A]">
                {formatOrdinal(hud.racePosition)}
              </span>
              <span className="ml-1 text-base text-zinc-300">
                /{hud.totalRacers}
              </span>
            </div>
            <div className="logo-stroke-shadow font-display text-base font-bold italic text-[#FFD94A] uppercase sm:text-lg">
              LAP {hud.lap}/{hud.totalLaps}
            </div>
          </div>

          <div className="logo-stroke-shadow -mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
            {formatLapTime(hud.lapTimeSec)}
          </div>

          {/* Collapsible 3-Star Goals Card */}
          {hud.phase === "playing" && (
            <div className="mt-2 w-52">
              <button
                type="button"
                onClick={() => setGoalsExpanded((g) => !g)}
                className="flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0D0F22]/80 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur-sm"
              >
                <Star className="h-3 w-3 fill-[#FFB830] text-[#FFB830]" />
                <span>3-Star Goals</span>
                {goalsExpanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
              {goalsExpanded && (
                <div className="mt-1 space-y-1 rounded-xl border border-white/15 bg-[#0D0F22]/80 p-2 text-[11px] backdrop-blur-md">
                  {[
                    { label: "Finish in top 3", done: hud.starGoals.finishTop3 },
                    { label: "Wreck 1 auto", done: hud.starGoals.wreckOne },
                    {
                      label: `Finish under ${formatLapTime(hud.targetTimeSec)}`,
                      done: hud.starGoals.underTargetTime,
                    },
                  ].map((g) => (
                    <div key={g.label} className="flex items-center gap-1.5">
                      <span
                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-full ${
                          g.done ? "bg-[#00E5B4] text-zinc-950" : "bg-white/15 text-transparent"
                        }`}
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                      <span className={g.done ? "text-[#00E5B4]" : "text-zinc-200"}>
                        {g.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Music + Camera + Pause + Tiny Lap Map + Fare Pill Underneath */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            {settings.showFps && (
              <div className="rounded-full border border-white/20 bg-zinc-950/75 px-2.5 py-1 font-mono text-[11px] font-bold text-[#00E5B4] tabular-nums">
                {hud.fps} FPS
              </div>
            )}
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-[#141730]/85 text-white shadow-md hover:border-[#FFB830]"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNextTrack}
              title={`Next Track (Q): ${trackName}`}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-[#141730]/85 text-white shadow-md hover:border-[#00E5B4]"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={settings.muted ? "Unmute audio" : "Mute audio"}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-[#141730]/85 text-white shadow-md hover:border-[#FFB830]"
            >
              {settings.muted ? (
                <VolumeX className="h-4 w-4 text-zinc-400" />
              ) : (
                <Music className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={isPaused ? "Resume race" : "Pause race"}
              className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white/90 bg-[#FF5E3A] text-white shadow-md hover:opacity-90"
            >
              {isPaused ? (
                <Play className="h-4 w-4 fill-current" />
              ) : (
                <Pause className="h-4 w-4 fill-current" />
              )}
            </button>
          </div>

          <TinyLapMap hud={hud} />

          {/* Fare / Score Pill + Live THROTTLE Bar Directly Underneath Mini-Map */}
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2 rounded-full border border-white/25 bg-[#0D0F22]/85 px-3 py-1 font-mono text-xs font-bold text-[#FFB830] shadow backdrop-blur-sm tabular-nums">
              <span>{stageLabel}</span>
              <span className="text-zinc-500">·</span>
              <span>
                {"\u20B9"}
                {hud.fareInr.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex items-center gap-1.5 pr-1">
              <span className="hud-text-shadow font-display text-[10px] font-bold tracking-widest text-zinc-200">
                THROTTLE
              </span>
              <div className="h-2 w-20 overflow-hidden rounded-full border border-white/30 bg-[#0D0F22]/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF4D8D] via-[#FF8A3D] to-[#FFD94A] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.throttleRatio * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Telemetry Widget beside Auto + Circular Corner Gauges (matching autorush.autos) */}
      {hud.phase === "playing" && <LeftTelemetryWidget hud={hud} />}
      {hud.phase === "playing" && !isPaused && (
        <ArcadeCornerGauges hud={hud} onTouchInput={onTouchInput} />
      )}

      {/* Sweeping Grid Countdown Overlay (3 -> 2 -> 1 -> CHOLO!) */}
      {hud.phase === "playing" && hud.countdownStep >= 0 && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <div className="logo-stroke-shadow font-display text-6xl font-bold italic tracking-wider text-[#FFD94A] uppercase sm:text-8xl">
            {hud.countdownStep > 0 ? hud.countdownStep : "CHOLO! (চলো!)"}
          </div>
        </div>
      )}

      {/* Center Warnings, SLIPSTREAM Banner & Alerts */}
      {hud.phase === "playing" && !isPaused && hud.countdownStep === -1 && (
        <div className="relative z-20 mx-auto flex w-full max-w-md flex-col items-center gap-2">
          {hud.isSlipstream && (
            <div className="logo-stroke-shadow rounded-full border border-[#00E5B4]/70 bg-[#0D0F22]/85 px-5 py-1 font-display text-lg font-bold italic tracking-wider text-[#00E5B4] uppercase shadow-lg">
              SLIPSTREAM! +12% SPEED
            </div>
          )}

          {hud.nearPolice && (
            <div className="flex items-center gap-2.5 rounded-xl border border-red-500/45 bg-[#0D0F22]/90 px-4 py-2 text-xs text-zinc-100 backdrop-blur-md">
              <ShieldAlert className="h-4 w-4 text-red-400" />
              <span>
                Police checkpost ahead. Hold{" "}
                <kbd className="rounded border border-white/20 bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px]">
                  S
                </kbd>{" "}
                below {hud.speedLimitKmh} km/h or thread the gap
              </span>
            </div>
          )}

          {hud.alerts.map((alert) => {
            const borderTone =
              alert.tone === "penalty"
                ? "border-red-500/50 text-red-200"
                : alert.tone === "bonus"
                  ? "border-[#00E5B4]/45 text-[#00E5B4]"
                  : alert.tone === "warning"
                    ? "border-amber-500/45 text-amber-200"
                    : "border-white/20 text-zinc-100";
            return (
              <div
                key={alert.id}
                className={`flex items-center gap-2.5 rounded-xl border bg-[#0D0F22]/90 px-3.5 py-2 text-xs backdrop-blur-md ${borderTone}`}
              >
                {alert.tone === "penalty" || alert.tone === "warning" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <Megaphone className="h-4 w-4 shrink-0" />
                )}
                <div className="flex items-baseline gap-2">
                  <span className="font-semibold">{alert.title}</span>
                  <span className="text-zinc-300">{alert.detail}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === "playing" && isPaused && (
        <div className="pointer-events-auto glass-indigo relative z-30 mx-auto my-auto w-full max-w-xs rounded-3xl p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold italic tracking-wider text-[#FFD94A] uppercase">
            RACE PAUSED
          </h2>
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={onTogglePause}
              className="arcade-cta-gradient w-full rounded-2xl py-2.5 font-display text-base font-bold italic tracking-wider text-white"
            >
              RESUME
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full rounded-2xl border border-white/20 bg-[#080A18] py-2.5 font-display text-sm font-bold tracking-wider text-zinc-200 uppercase hover:border-white/40"
            >
              SETTINGS
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full rounded-2xl border border-white/20 bg-[#080A18] py-2.5 font-display text-sm font-bold tracking-wider text-zinc-200 uppercase hover:border-white/40"
            >
              RESTART
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="w-full rounded-2xl border border-white/15 bg-transparent py-2 font-display text-xs font-bold tracking-wider text-zinc-400 uppercase hover:text-white"
            >
              HOME GRID
            </button>
          </div>
        </div>
      )}

      {/* Race Complete / Game Over Modal */}
      {hud.phase === "gameover" && (
        <div className="pointer-events-auto glass-indigo relative z-30 mx-auto my-auto w-full max-w-md rounded-3xl p-6 shadow-2xl sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-zinc-400">
                {selectedTrack.name} · {diffConfig.label} · #{hud.racePosition}/8
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold italic tracking-wider text-[#FFD94A] uppercase">
                {hud.raceFinished ? "RACE COMPLETE" : "METER STOPPED"}
              </h2>
            </div>
            {hud.raceFinished && (
              <div className="flex gap-1">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-6 w-6 ${
                      s <= hud.starsEarned
                        ? "fill-[#FFB830] text-[#FFB830]"
                        : "text-zinc-600"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {hud.crashReason && (
            <p className="mt-2.5 rounded-xl border border-red-500/35 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {hud.crashReason}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-[#080A18]/85 p-3">
              <div className="text-[11px] text-zinc-400">Fare meter</div>
              <div className="mt-0.5 font-mono text-xl font-bold text-[#FFB830] tabular-nums">
                {"\u20B9"}
                {hud.fareInr.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#080A18]/85 p-3">
              <div className="text-[11px] text-zinc-400">Lap time</div>
              <div className="mt-0.5 font-mono text-xl font-bold text-[#00E5B4] tabular-nums">
                {formatLapTime(hud.lapTimeSec)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#080A18]/85 p-3">
              <div className="text-[11px] text-zinc-400">Wrecks / N2O</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                {hud.wrecksCount} wrecked · {hud.nitroCollectedThisRun} N2O
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#080A18]/85 p-3">
              <div className="text-[11px] text-zinc-400">Squeezes / Challans</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                {hud.nearMissCount + hud.hornStyleCount} · {hud.challanCount}
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={onReturnHome}
              className="flex-1 rounded-2xl border border-white/20 bg-[#080A18] py-3 font-display text-sm font-bold tracking-wider text-zinc-200 uppercase hover:border-white/40 hover:text-white"
            >
              HOME GRID
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="arcade-cta-gradient flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 font-display text-base font-bold italic tracking-wider text-white shadow-lg"
            >
              <RotateCcw className="h-4 w-4" />
              <span>RACE AGAIN</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Desktop Legend + Responsive Touch Controls (matching screenshot) */}
      <div className="relative z-20 flex items-end justify-between gap-4">
        {hud.phase === "playing" && (
          <>
            <div className="hidden" />

            {/* Responsive Touch Buttons (matching autorush.autos mobile layout) */}
            <div
              className={`pointer-events-auto flex w-full items-end justify-between md:hidden ${
                settings.leftHanded ? "flex-row-reverse" : ""
              }`}
              style={{ opacity: settings.touchOpacity / 100 }}
            >
              {/* Bottom-Left: FIRE + REAR above << / >> */}
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("fire", true)}
                    onPointerUp={() => onTouchInput("fire", false)}
                    className={`flex flex-col items-center justify-center rounded-xl border border-white/30 bg-[#0D0F22]/85 px-2.5 font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                  >
                    <Crosshair className="h-4 w-4 text-red-400" />
                    <span className="text-[9px]">FIRE</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("rearView", true)}
                    onPointerUp={() => onTouchInput("rearView", false)}
                    onPointerLeave={() => onTouchInput("rearView", false)}
                    className={`flex flex-col items-center justify-center rounded-xl border border-white/30 bg-[#0D0F22]/85 px-2.5 font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                  >
                    <Undo2 className="h-4 w-4" />
                    <span className="text-[9px]">REAR</span>
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("left", true)}
                    onPointerUp={() => onTouchInput("left", false)}
                    onPointerLeave={() => onTouchInput("left", false)}
                    className={`flex items-center justify-center rounded-xl border border-white/30 bg-[#0D0F22]/85 px-4 font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                  >
                    {"<<"}
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("right", true)}
                    onPointerUp={() => onTouchInput("right", false)}
                    onPointerLeave={() => onTouchInput("right", false)}
                    className={`flex items-center justify-center rounded-xl border border-white/30 bg-[#0D0F22]/85 px-4 font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                  >
                    {">>"}
                  </button>
                </div>
              </div>

              {/* Bottom-Right: N2O + BRAKE + DRIFT + tall GAS */}
              <div className="flex items-end gap-2">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("horn", true)}
                    onPointerUp={() => onTouchInput("horn", false)}
                    onPointerLeave={() => onTouchInput("horn", false)}
                    className={`flex items-center justify-center gap-1 rounded-xl border border-[#00E5B4]/60 bg-[#0D0F22]/85 px-3 font-display font-bold text-[#00E5B4] active:bg-zinc-800 ${touchBtnSizeClass}`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>N2O</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("brake", true)}
                    onPointerUp={() => onTouchInput("brake", false)}
                    onPointerLeave={() => onTouchInput("brake", false)}
                    className={`flex items-center justify-center rounded-xl border border-white/30 bg-[#0D0F22]/85 px-3 font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                  >
                    BRAKE
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("drift", true)}
                    onPointerUp={() => onTouchInput("drift", false)}
                    onPointerLeave={() => onTouchInput("drift", false)}
                    className="flex h-12 items-center justify-center rounded-xl border border-white/30 bg-[#0D0F22]/85 px-3.5 font-display text-xs font-bold text-white active:bg-zinc-800"
                  >
                    DRIFT
                  </button>
                  {settings.touchMode === "arrows" && (
                    <button
                      type="button"
                      onPointerDown={() => onTouchInput("accelerate", true)}
                      onPointerUp={() => onTouchInput("accelerate", false)}
                      onPointerLeave={() => onTouchInput("accelerate", false)}
                      className="arcade-cta-gradient flex h-20 items-center justify-center rounded-xl border border-white/40 px-4 font-display text-sm font-bold text-white shadow-lg"
                    >
                      GAS
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="mx-auto hidden items-center gap-2 rounded-full border border-white/20 bg-[#0D0F22]/75 px-3.5 py-1 font-mono text-[11px] text-zinc-200 backdrop-blur-sm md:flex">
              <Wind className="h-3.5 w-3.5 text-[#00E5B4]" />
              <span>Wrecks: {hud.wrecksCount}</span>
              <span>·</span>
              <span>C: Cam · Q: Music · B: Rear · R: Reset</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
