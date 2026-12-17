"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  Camera,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flag,
  Flame,
  Gauge,
  Gift,
  Layers,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  Play,
  RotateCcw,
  Route,
  Settings,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { AutoSpec, KOLKATA_AUTOS } from "@/data/autos";
import { GameSettings } from "@/data/playerProgress";
import { DIFFICULTY_PRESETS, KOLKATA_TRACKS, TrackSpec } from "@/data/tracks";
import { GAME_CONSTANTS } from "@/game/constants";
import {
  DifficultyId,
  HomeTab,
  HudSnapshot,
  RouteStageId,
  TrackId,
} from "@/types/game";

interface GameHudProps {
  hud: HudSnapshot;
  sceneReady: boolean;
  coins: number;
  coinPopAmount: number | null;
  streakDay: number;
  claimedToday: boolean;
  nextBonusBoxAt: number;
  selectedAuto: AutoSpec;
  selectedAutoIndex: number;
  unlockedAutos: string[];
  selectedTrack: TrackSpec;
  unlockedTracks: TrackId[];
  trackStars: Record<TrackId, number>;
  difficulty: DifficultyId;
  activeTab: HomeTab;
  missionsCompletedCount: number;
  missionsTotalCount: number;
  settings: GameSettings;
  onChangeTab: (tab: HomeTab) => void;
  onCycleAuto: (dir: -1 | 1) => void;
  onUnlockAuto: () => void;
  onSelectTrack: (id: TrackId) => void;
  onUnlockTrack: (id: TrackId) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onOpenDailyCheckIn: () => void;
  onClaimBonusBox: () => void;
  onOpenSettings: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onStartRace: () => void;
  onRestart: () => void;
  onReturnHome: () => void;
  onTouchInput: (
    key: "left" | "right" | "accelerate" | "brake" | "horn" | "drift",
    active: boolean
  ) => void;
}

const STAGE_LABELS: Record<RouteStageId, string> = {
  "north-gali": "North Kolkata Gali",
  "strand-approach": "Strand Road Approach",
  "howrah-bridge": "Howrah Bridge",
  "park-street": "Park Street & Esplanade",
};

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Stylized miniature track artwork thumbnails for the 3 Kolkata circuits
 */
const TrackThumbnail: React.FC<{ trackId: TrackId }> = ({ trackId }) => {
  if (trackId === "north-gali") {
    return (
      <svg viewBox="0 0 160 86" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="galiSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>
        </defs>
        <rect width="160" height="86" fill="url(#galiSky)" />
        <rect x="6" y="18" width="38" height="44" fill="#9A3412" />
        <rect x="116" y="14" width="38" height="48" fill="#B45309" />
        <rect x="14" y="26" width="10" height="12" fill="#14532D" />
        <rect x="124" y="24" width="10" height="12" fill="#14532D" />
        <polygon points="44,58 116,58 152,86 8,86" fill="#27272A" />
        <line x1="80" y1="58" x2="80" y2="86" stroke="#FACC15" strokeWidth="2" strokeDasharray="4 3" />
        <path d="M 44 20 Q 80 30 116 18" stroke="#09090B" strokeWidth="1.3" fill="none" />
      </svg>
    );
  }
  if (trackId === "howrah-bridge") {
    return (
      <svg viewBox="0 0 160 86" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="bridgeSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#3B4268" />
          </linearGradient>
        </defs>
        <rect width="160" height="86" fill="url(#bridgeSky)" />
        <rect x="0" y="60" width="46" height="26" fill="#0E3A53" />
        <polygon points="42,56 118,56 150,86 10,86" fill="#334155" />
        <path
          d="M 28 58 L 46 14 L 114 14 L 132 58 M 46 14 L 66 56 M 114 14 L 94 56 M 56 26 L 104 26"
          stroke="#94A3B8"
          strokeWidth="2.5"
          fill="none"
        />
        <circle cx="62" cy="30" r="2.5" fill="#FDE047" />
        <circle cx="98" cy="30" r="2.5" fill="#FDE047" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 86" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="parkSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#110E2C" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
      </defs>
      <rect width="160" height="86" fill="url(#parkSky)" />
      <rect x="8" y="16" width="32" height="44" fill="#1E1B4B" />
      <rect x="120" y="16" width="32" height="44" fill="#1E1B4B" />
      <rect x="10" y="34" width="28" height="4" fill="#FF2E93" />
      <rect x="122" y="34" width="28" height="4" fill="#FFB830" />
      <polygon points="40,56 120,56 156,86 4,86" fill="#181826" />
      <line x1="76" y1="56" x2="72" y2="86" stroke="#94A3B8" strokeWidth="1.5" />
      <line x1="84" y1="56" x2="88" y2="86" stroke="#94A3B8" strokeWidth="1.5" />
      <path d="M 42 22 L 118 22" stroke="#00E5B4" strokeWidth="2.5" />
    </svg>
  );
};

/**
 * Compact Bottom-Right Live Kolkata Route Mini-Map
 */
const RouteMiniMap: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  const { GALI_END_M, APPROACH_END_M, BRIDGE_END_M, ZONE_CYCLE_M } = GAME_CONSTANTS;
  const progressToY = (p: number) => 136 - Math.max(0, Math.min(1, p)) * 120;

  const yGaliEnd = progressToY(GALI_END_M / ZONE_CYCLE_M);
  const yApproachEnd = progressToY(APPROACH_END_M / ZONE_CYCLE_M);
  const yBridgeEnd = progressToY(BRIDGE_END_M / ZONE_CYCLE_M);
  const yAuto = progressToY(hud.routeProgress);
  const bridgeHighlighted =
    hud.routeStage === "howrah-bridge" || hud.routeStage === "strand-approach";

  return (
    <div className="pointer-events-auto glass-indigo w-56 rounded-2xl p-3 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wide text-zinc-100 uppercase">
          <MapPin className="h-3.5 w-3.5 text-[#FFB830]" strokeWidth={1.75} />
          <span>Kolkata Route</span>
        </div>
        <span className="font-mono text-[10px] text-[#00E5B4] tabular-nums">
          {Math.round(hud.routeProgress * 100)}%
        </span>
      </div>

      <div className="relative flex items-stretch gap-2.5">
        <svg viewBox="0 0 44 150" className="h-36 w-11 shrink-0 overflow-visible" aria-hidden="true">
          <rect
            x="0"
            y={yBridgeEnd - 4}
            width="44"
            height={Math.max(18, yApproachEnd - yBridgeEnd + 8)}
            rx="4"
            fill="rgba(0, 229, 180, 0.16)"
            stroke={bridgeHighlighted ? "rgba(0, 229, 180, 0.65)" : "rgba(0, 229, 180, 0.25)"}
            strokeWidth="0.85"
          />
          <line x1="22" y1="136" x2="22" y2="16" stroke="rgba(255,255,255,0.18)" strokeWidth="3" strokeLinecap="round" />
          <line
            x1="22"
            y1={yApproachEnd}
            x2="22"
            y2={yBridgeEnd}
            stroke={bridgeHighlighted ? "#00E5B4" : "#64748B"}
            strokeWidth={bridgeHighlighted ? "4.5" : "3.5"}
            strokeLinecap="round"
          />
          <line x1="22" y1="136" x2="22" y2={yAuto} stroke="#FFB830" strokeWidth="3" strokeLinecap="round" />
          <circle cx="22" cy="136" r="2.8" fill="#A1A1AA" />
          <circle cx="22" cy={yGaliEnd} r="2.6" fill="#D4D4D8" />
          <circle cx="22" cy={yApproachEnd} r="2.8" fill={bridgeHighlighted ? "#00E5B4" : "#94A3B8"} />
          <circle cx="22" cy={yBridgeEnd} r="2.6" fill="#94A3B8" />
          <circle cx="22" cy="16" r="2.8" fill="#FF2E93" />

          {hud.policeMarkers.map((pm) => (
            <g key={pm.id} transform={`translate(22, ${progressToY(pm.routeProgress)})`}>
              <circle r="4.2" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1" />
            </g>
          ))}

          <g transform={`translate(22, ${yAuto})`}>
            <circle r="7.5" fill="rgba(255, 184, 48, 0.25)" />
            <circle r="4.5" fill="#FACC15" stroke="#15803D" strokeWidth="2" />
          </g>
        </svg>

        <div className="flex flex-1 flex-col justify-between py-0.5 text-[11px] leading-tight">
          <div className={hud.routeStage === "park-street" ? "font-semibold text-[#FF2E93]" : "text-zinc-400"}>
            Park St / Esplanade
          </div>
          <div
            className={`rounded px-1.5 py-0.5 ${
              bridgeHighlighted ? "bg-[#00E5B4]/15 font-semibold text-[#00E5B4]" : "text-zinc-300"
            }`}
          >
            Howrah Bridge
          </div>
          <div className={hud.routeStage === "strand-approach" ? "font-semibold text-amber-300" : "text-zinc-400"}>
            Strand Rd Approach
          </div>
          <div className={hud.routeStage === "north-gali" ? "font-semibold text-amber-300" : "text-zinc-400"}>
            North Kolkata Gali
          </div>
        </div>
      </div>
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  sceneReady,
  coins,
  coinPopAmount,
  streakDay,
  claimedToday,
  nextBonusBoxAt,
  selectedAuto,
  selectedAutoIndex,
  unlockedAutos,
  selectedTrack,
  unlockedTracks,
  trackStars,
  difficulty,
  activeTab,
  missionsCompletedCount,
  missionsTotalCount,
  settings,
  onChangeTab,
  onCycleAuto,
  onUnlockAuto,
  onSelectTrack,
  onUnlockTrack,
  onSelectDifficulty,
  onOpenDailyCheckIn,
  onClaimBonusBox,
  onOpenSettings,
  onCycleCamera,
  onToggleMute,
  onStartRace,
  onRestart,
  onReturnHome,
  onTouchInput,
}) => {
  const [setupOpen, setSetupOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const bonusRemaining = Math.max(0, nextBonusBoxAt - nowMs);
  const bonusReady = bonusRemaining === 0;
  const isAutoUnlocked = unlockedAutos.includes(selectedAuto.id);
  const isTrackUnlocked = unlockedTracks.includes(selectedTrack.id);
  const diffConfig = DIFFICULTY_PRESETS[difficulty];

  // Next locked track for progress bar below track cards
  const nextLockedTrack = KOLKATA_TRACKS.find((t) => !unlockedTracks.includes(t.id));

  // MENU HOME SCREEN (autorush.autos style)
  if (hud.phase === "menu") {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
        {/* Top Bar: Tilted Logo + Daily Gift + Coins + Streak + Mute */}
        <div className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
          {/* Tilted AUTO RUSH + KOLKATA GRAND PRIX Ribbon */}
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

          {/* Right Pill Chips */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {/* 4-Hour Free Bonus Box */}
            <button
              type="button"
              onClick={bonusReady ? onClaimBonusBox : undefined}
              className={`flex h-9 items-center gap-1.5 rounded-full border px-3 font-mono text-xs font-bold tabular-nums transition-transform ${
                bonusReady
                  ? "animate-pulse border-[#00E5B4] bg-[#00E5B4]/20 text-[#00E5B4] hover:scale-105"
                  : "border-white/20 bg-[#0D0F22]/85 text-zinc-200"
              }`}
              title={bonusReady ? "Open free 4-hour coin box" : "Next free bonus box"}
            >
              <Gift className="h-3.5 w-3.5 text-[#FFB830]" />
              <span>{bonusReady ? "OPEN" : formatCountdown(bonusRemaining)}</span>
            </button>

            {/* Coins Balance Pill */}
            <div className="relative flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-[#0D0F22]/85 px-3 font-mono text-xs font-bold text-zinc-100 tabular-nums">
              <Coins className="h-3.5 w-3.5 text-[#FFB830]" />
              <span>{coins.toLocaleString("en-IN")}</span>
              {coinPopAmount !== null && (
                <span className="animate-coin-pop absolute -bottom-5 right-1 font-mono text-xs font-bold text-[#00E5B4]">
                  +{coinPopAmount}
                </span>
              )}
            </div>

            {/* Day Streak Check-in Pill */}
            <button
              type="button"
              onClick={onOpenDailyCheckIn}
              className="relative flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-[#0D0F22]/85 px-3 font-display text-xs font-bold tracking-wider text-zinc-100 uppercase hover:border-[#FFB830]"
            >
              <Flame className="h-3.5 w-3.5 text-[#FF5E3A]" />
              <span>DAY {streakDay}</span>
              {!claimedToday && (
                <span className="h-2 w-2 rounded-full bg-[#00E5B4]" />
              )}
            </button>

            {/* Mute Toggle */}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={settings.muted ? "Unmute audio" : "Mute audio"}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#0D0F22]/85 text-zinc-200 hover:border-white/40 hover:text-white"
            >
              {settings.muted ? (
                <VolumeX className="h-4 w-4 text-zinc-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-zinc-100" />
              )}
            </button>
          </div>
        </div>

        {/* Lower Showcase Dock: Auto Switcher + Track Cards + CTA + Bottom Nav */}
        <div className="pointer-events-none flex flex-col items-center gap-2.5 px-3 pb-2 sm:px-6">
          {/* Auto Switcher Bar centered below 3D auto */}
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
              <div className="mt-0.5 flex items-center justify-center gap-2 text-[11px]">
                <span className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-display font-bold text-zinc-200">
                  {selectedAuto.classTag}
                </span>
                {isAutoUnlocked ? (
                  <span className="font-mono text-[#00E5B4]">
                    {selectedAutoIndex + 1}/{KOLKATA_AUTOS.length}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 font-mono font-bold text-amber-300">
                    <Lock className="h-3 w-3" />
                    {selectedAuto.price.toLocaleString("en-IN")}
                  </span>
                )}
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

          {/* Track Cards Panel */}
          <div className="pointer-events-auto glass-indigo w-full max-w-2xl rounded-2xl p-3">
            {/* Region Pill */}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 rounded-full border border-white/20 bg-[#080A18] px-3 py-1 text-xs font-bold text-zinc-100">
                <span>KOLKATA</span>
                <span className="rounded bg-[#FF2E93] px-1.5 py-0.5 font-display text-[10px] text-white uppercase">
                  GRAND PRIX
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <span className="font-mono text-[#00E5B4]">
                  {diffConfig.rewardMultiplier}× COINS
                </span>
                <span>·</span>
                <span className="uppercase">{diffConfig.label}</span>
              </div>
            </div>

            {/* 3 Track Cards */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {KOLKATA_TRACKS.map((tr) => {
                const selected = tr.id === selectedTrack.id;
                const unlocked = unlockedTracks.includes(tr.id);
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
                      <div className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {unlocked ? (
                          <span className="text-[#00E5B4]">FREE</span>
                        ) : (
                          <span className="flex items-center gap-1 text-amber-300">
                            <Lock className="h-2.5 w-2.5" />
                            {tr.price.toLocaleString("en-IN")}
                          </span>
                        )}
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

            {/* Unlock Progress Bar */}
            {nextLockedTrack && (
              <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-white/10 bg-[#080A18]/85 px-3 py-1.5 text-xs">
                <span className="shrink-0 font-semibold text-zinc-200">
                  {nextLockedTrack.name}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF4D8D] to-[#FFB830]"
                    style={{
                      width: `${Math.min(100, (coins / nextLockedTrack.price) * 100)}%`,
                    }}
                  />
                </div>
                <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                  <Coins className="h-3 w-3" />
                  {Math.min(coins, nextLockedTrack.price).toLocaleString("en-IN")} /{" "}
                  {nextLockedTrack.price.toLocaleString("en-IN")}
                </span>
              </div>
            )}
          </div>

          {/* Difficulty Drawer (when Race Setup Sliders tapped) */}
          {setupOpen && (
            <div className="pointer-events-auto glass-indigo w-full max-w-2xl rounded-2xl p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-display font-bold tracking-wider text-[#FFB830] uppercase">
                  RACE DIFFICULTY
                </span>
                <span className="text-[11px] text-zinc-400">{diffConfig.description}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["easy", "mid", "hard"] as DifficultyId[]).map((dId) => {
                  const cfg = DIFFICULTY_PRESETS[dId];
                  const active = difficulty === dId;
                  return (
                    <button
                      key={dId}
                      type="button"
                      onClick={() => onSelectDifficulty(dId)}
                      className={`rounded-xl border px-3 py-2 text-center transition-all ${
                        active
                          ? "arcade-pill-gradient border-transparent text-white shadow"
                          : "border-white/15 bg-[#080A18] text-zinc-300 hover:border-white/35"
                      }`}
                    >
                      <div className="font-display text-xs font-bold">{cfg.label}</div>
                      <div className="font-mono text-[10px] opacity-85">
                        {cfg.rewardMultiplier}× Coins
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary CTA Row: Wide START RACE / UNLOCK + Race Setup Sliders */}
          <div className="pointer-events-auto flex w-full max-w-2xl items-stretch gap-2.5">
            {!isAutoUnlocked ? (
              <button
                type="button"
                disabled={coins < selectedAuto.price}
                onClick={onUnlockAuto}
                className="arcade-cta-gradient flex flex-1 flex-col items-center justify-center rounded-2xl py-2.5 text-white shadow-xl transition-opacity hover:opacity-95 disabled:opacity-45"
              >
                <span className="font-display text-xl font-bold italic tracking-wider uppercase">
                  UNLOCK {selectedAuto.name}
                </span>
                <span className="font-mono text-xs opacity-90">
                  {coins >= selectedAuto.price
                    ? `Spend ${selectedAuto.price.toLocaleString("en-IN")} coins`
                    : `Need ${(selectedAuto.price - coins).toLocaleString("en-IN")} more coins`}
                </span>
              </button>
            ) : !isTrackUnlocked ? (
              <button
                type="button"
                disabled={coins < selectedTrack.price}
                onClick={() => onUnlockTrack(selectedTrack.id)}
                className="arcade-cta-gradient flex flex-1 flex-col items-center justify-center rounded-2xl py-2.5 text-white shadow-xl transition-opacity hover:opacity-95 disabled:opacity-45"
              >
                <span className="font-display text-xl font-bold italic tracking-wider uppercase">
                  UNLOCK {selectedTrack.name}
                </span>
                <span className="font-mono text-xs opacity-90">
                  {coins >= selectedTrack.price
                    ? `Spend ${selectedTrack.price.toLocaleString("en-IN")} coins`
                    : `Need ${(selectedTrack.price - coins).toLocaleString("en-IN")} more coins`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!sceneReady}
                onClick={onStartRace}
                className="arcade-cta-gradient flex flex-1 flex-col items-center justify-center rounded-2xl py-2 text-white shadow-xl transition-opacity hover:opacity-95 disabled:cursor-wait disabled:opacity-70"
              >
                {sceneReady ? (
                  <>
                    <span className="flex items-center gap-2 font-display text-2xl font-bold italic tracking-wider uppercase">
                      <Play className="h-5 w-5 fill-current" />
                      START RACE
                    </span>
                    <span className="text-[11px] font-medium opacity-95">
                      {selectedTrack.name} · {selectedTrack.defaultLaps}{" "}
                      {selectedTrack.defaultLaps === 1 ? "lap" : "laps"} ·{" "}
                      {diffConfig.label}
                    </span>
                  </>
                ) : (
                  <span className="flex items-center gap-2 py-1.5 font-display text-lg font-bold italic uppercase">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    LOADING 3D GRID...
                  </span>
                )}
              </button>
            )}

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

          {/* Bottom Navigation Bar */}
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
                    item.id === "settings"
                      ? onOpenSettings()
                      : onChangeTab(item.id)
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

  // IN-RACE & GAME OVER HUD
  const stageLabel = STAGE_LABELS[hud.routeStage];
  const progressPct = Math.round(Math.max(4, Math.min(100, hud.zoneProgress * 100)));
  const touchBtnSizeClass =
    settings.touchSize === "S"
      ? "h-10 min-w-10 text-xs"
      : settings.touchSize === "L"
        ? "h-14 min-w-14 text-base"
        : "h-12 min-w-12 text-sm";

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Motion Blur Speed Streaks Overlay */}
      {settings.motionBlur && hud.phase === "playing" && hud.speedKmh > 62 && (
        <div
          className="motion-blur-streaks pointer-events-none fixed inset-0 z-0 transition-opacity duration-200"
          style={{ opacity: Math.min(0.85, (hud.speedKmh - 62) / 40) }}
        />
      )}

      {/* Dramatic Police Siren Flash Overlay */}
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

      {/* Top HUD Bar */}
      <div className="relative z-20 flex items-start justify-between gap-4">
        {/* Top-Left Consolidated Dark-Glass Card */}
        <div className="pointer-events-auto glass-indigo w-64 rounded-2xl px-4 py-3 sm:w-72">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-xs font-bold tracking-wider text-zinc-300 uppercase">
                FARE
              </span>
              <span className="font-mono text-2xl font-bold tracking-tight text-[#FFB830] tabular-nums">
                {"\u20B9"}
                {hud.fareInr.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {hud.maxArmour > 1 && (
                <span className="flex items-center gap-0.5 font-mono text-[11px] text-[#00E5B4]">
                  <Shield className="h-3.5 w-3.5" />
                  {hud.armourLeft}
                </span>
              )}
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-200">
                LAP {hud.lap}/{hud.totalLaps}
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-xs text-zinc-200 tabular-nums">
            <div className="flex items-center gap-1.5">
              <Route className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
              <span className="font-mono">{hud.distanceKm.toFixed(2)} km</span>
            </div>
            <span className="text-zinc-600">|</span>
            <div className="flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
              <span className="font-display font-bold">{hud.speedKmh} km/h</span>
            </div>
          </div>

          {/* Zone Progress Bar */}
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-100">{stageLabel}</span>
              {hud.zone === "howrah-bridge" && hud.phase === "playing" && (
                <span className="flex items-center gap-1 font-mono text-[10px] text-[#00E5B4] tabular-nums">
                  <Wind className="h-3 w-3" />
                  {Math.abs(hud.crosswindForce * 12).toFixed(0)} km/h
                </span>
              )}
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF4D8D] to-[#FFB830] transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* N2O Nitro Bar */}
          <div className="mt-2 flex items-center gap-2">
            <Zap className="h-3 w-3 shrink-0 text-[#00E5B4]" />
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#00E5B4] transition-[width] duration-100"
                style={{ width: `${hud.nitroCharge}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#00E5B4] tabular-nums">
              N2O
            </span>
          </div>
        </div>

        {/* Top-Right Controls + Optional FPS */}
        <div className="pointer-events-auto flex items-center gap-2">
          {settings.showFps && (
            <div className="glass-indigo rounded-xl px-2.5 py-2 font-mono text-xs font-bold text-[#00E5B4] tabular-nums">
              {hud.fps} FPS
            </div>
          )}
          <button
            type="button"
            onClick={onCycleCamera}
            title="Switch Camera (C)"
            className="glass-indigo flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-zinc-200 hover:text-white"
          >
            <Camera className="h-4 w-4 text-[#FFB830]" />
            <span className="hidden capitalize sm:inline">{settings.cameraMode}</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            title="Restart Race (R)"
            className="glass-indigo flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-zinc-200 hover:text-white"
          >
            <RotateCcw className="h-4 w-4 text-zinc-300" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="glass-indigo flex h-10 w-10 items-center justify-center rounded-xl text-zinc-200 hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.muted ? "Unmute audio" : "Mute audio"}
            className="glass-indigo flex h-10 w-10 items-center justify-center rounded-xl text-zinc-200 hover:text-white"
          >
            {settings.muted ? (
              <VolumeX className="h-4 w-4 text-zinc-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-zinc-100" />
            )}
          </button>
        </div>
      </div>

      {/* Center Warnings & Guide Callouts */}
      {hud.phase === "playing" && (
        <div className="relative z-20 mx-auto flex w-full max-w-md flex-col items-center gap-2">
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

      {/* Race Complete / Game Over Overlay */}
      {hud.phase === "gameover" && (
        <div className="pointer-events-auto glass-indigo relative z-30 mx-auto my-auto w-full max-w-md rounded-3xl p-6 shadow-2xl sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-zinc-400">
                {selectedTrack.name} · {diffConfig.label}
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
              <div className="text-[11px] text-zinc-400">Coins earned</div>
              <div className="mt-0.5 flex items-center gap-1 font-mono text-xl font-bold text-[#00E5B4] tabular-nums">
                <Coins className="h-4 w-4" />+{hud.coinsEarned.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#080A18]/85 p-3">
              <div className="text-[11px] text-zinc-400">Distance / N2O</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-100 tabular-nums">
                {hud.distanceKm.toFixed(2)} km · {hud.nitroCollectedThisRun} N2O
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

      {/* Bottom Controls Hint + Touch Controls + Route Mini-Map */}
      <div className="relative z-20 flex items-end justify-between gap-4">
        {hud.phase === "playing" && (
          <>
            <div className="glass-indigo hidden items-center gap-3 rounded-xl px-3 py-1.5 text-[11px] text-zinc-300 sm:flex">
              <span><kbd className="font-mono text-[#FFB830]">W</kbd> Gas</span>
              <span><kbd className="font-mono text-[#FFB830]">S</kbd> Brake</span>
              <span><kbd className="font-mono text-[#FFB830]">A/D</kbd> Steer</span>
              <span><kbd className="font-mono text-[#FFB830]">Shift</kbd> Drift</span>
              <span><kbd className="font-mono text-[#00E5B4]">Space</kbd> Horn/N2O</span>
              <span><kbd className="font-mono text-zinc-200">C</kbd> Cam</span>
              <span><kbd className="font-mono text-zinc-200">B</kbd> Rear</span>
            </div>

            {/* Mobile Touch Controls respecting Touch Settings */}
            <div
              className={`pointer-events-auto flex w-full items-center justify-between sm:hidden ${
                settings.leftHanded ? "flex-row-reverse" : ""
              }`}
              style={{ opacity: settings.touchOpacity / 100 }}
            >
              <div className="flex gap-2">
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("left", true)}
                  onPointerUp={() => onTouchInput("left", false)}
                  onPointerLeave={() => onTouchInput("left", false)}
                  className={`flex items-center justify-center rounded-xl border border-white/25 bg-[#0D0F22] font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                >
                  A
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("right", true)}
                  onPointerUp={() => onTouchInput("right", false)}
                  onPointerLeave={() => onTouchInput("right", false)}
                  className={`flex items-center justify-center rounded-xl border border-white/25 bg-[#0D0F22] font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                >
                  D
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("brake", true)}
                  onPointerUp={() => onTouchInput("brake", false)}
                  onPointerLeave={() => onTouchInput("brake", false)}
                  className={`flex items-center justify-center rounded-xl border border-white/25 bg-[#0D0F22] px-3 font-display font-bold text-white active:bg-zinc-800 ${touchBtnSizeClass}`}
                >
                  BRK
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("horn", true)}
                  onPointerUp={() => onTouchInput("horn", false)}
                  className={`flex items-center justify-center rounded-xl border border-[#00E5B4]/60 bg-[#0D0F22] px-3 font-display font-bold text-[#00E5B4] active:bg-zinc-800 ${touchBtnSizeClass}`}
                >
                  N2O
                </button>
                {settings.touchMode === "arrows" && (
                  <button
                    type="button"
                    onPointerDown={() => onTouchInput("accelerate", true)}
                    onPointerUp={() => onTouchInput("accelerate", false)}
                    onPointerLeave={() => onTouchInput("accelerate", false)}
                    className={`arcade-pill-gradient flex items-center justify-center rounded-xl px-3 font-display font-bold text-white ${touchBtnSizeClass}`}
                  >
                    GAS
                  </button>
                )}
              </div>
            </div>

            <div className="hidden sm:block">
              <RouteMiniMap hud={hud} />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
