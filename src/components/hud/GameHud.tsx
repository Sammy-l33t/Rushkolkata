"use client";

import React from "react";
import {
  AlertTriangle,
  Gauge,
  Loader2,
  MapPin,
  Megaphone,
  Play,
  RotateCcw,
  Route,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { GAME_CONSTANTS } from "@/game/constants";
import { HudSnapshot, RouteStageId, ZoneId } from "@/types/game";

interface GameHudProps {
  hud: HudSnapshot;
  sceneReady: boolean;
  startZone: ZoneId;
  onSelectStartZone: (zone: ZoneId) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onRestart: () => void;
  onTouchInput: (
    key: "left" | "right" | "accelerate" | "brake" | "horn",
    active: boolean
  ) => void;
}

const STAGE_LABELS: Record<RouteStageId, string> = {
  "north-gali": "North Kolkata Gali",
  "strand-approach": "Strand Road Approach",
  "howrah-bridge": "Howrah Bridge",
  "esplanade-loop": "Esplanade Loop",
};

const RouteMiniMap: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  const {
    GALI_END_M,
    APPROACH_END_M,
    BRIDGE_END_M,
    ZONE_CYCLE_M,
  } = GAME_CONSTANTS;

  // Map routeProgress (0..1) vertically from bottom (y=138) to top (y=16)
  const progressToY = (p: number) => 138 - Math.max(0, Math.min(1, p)) * 122;

  const galiPct = GALI_END_M / ZONE_CYCLE_M;
  const approachPct = APPROACH_END_M / ZONE_CYCLE_M;
  const bridgePct = BRIDGE_END_M / ZONE_CYCLE_M;

  const yGaliEnd = progressToY(galiPct);
  const yApproachEnd = progressToY(approachPct);
  const yBridgeEnd = progressToY(bridgePct);
  const yAuto = progressToY(hud.routeProgress);

  const bridgeHighlighted =
    hud.routeStage === "howrah-bridge" || hud.routeStage === "strand-approach";

  return (
    <div className="pointer-events-auto w-56 rounded-xl border border-white/15 bg-zinc-950/75 p-3 text-xs backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-medium text-zinc-200">
          <MapPin className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.5} />
          <span>Kolkata route</span>
        </div>
        <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
          {Math.round(hud.routeProgress * 100)}%
        </span>
      </div>

      <div className="relative flex items-stretch gap-2.5">
        {/* Route SVG Track */}
        <svg
          viewBox="0 0 44 152"
          className="h-36 w-11 shrink-0 overflow-visible"
          aria-hidden="true"
        >
          {/* Blue Hooghly River strip spanning under Howrah Bridge */}
          <rect
            x="0"
            y={yBridgeEnd - 4}
            width="44"
            height={Math.max(18, yApproachEnd - yBridgeEnd + 8)}
            rx="4"
            fill="rgba(56, 189, 248, 0.22)"
            stroke={
              bridgeHighlighted
                ? "rgba(56, 189, 248, 0.55)"
                : "rgba(56, 189, 248, 0.25)"
            }
            strokeWidth="0.75"
          />

          {/* Base route line */}
          <line
            x1="22"
            y1="138"
            x2="22"
            y2="16"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Active Howrah Bridge steel span highlight */}
          <line
            x1="22"
            y1={yApproachEnd}
            x2="22"
            y2={yBridgeEnd}
            stroke={bridgeHighlighted ? "#38BDF8" : "#64748B"}
            strokeWidth={bridgeHighlighted ? "4.5" : "3.5"}
            strokeLinecap="round"
          />

          {/* Completed path trail */}
          <line
            x1="22"
            y1="138"
            x2="22"
            y2={yAuto}
            stroke="#F59E0B"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Milestone dots */}
          <circle cx="22" cy="138" r="2.8" fill="#A1A1AA" />
          <circle cx="22" cy={yGaliEnd} r="2.8" fill="#D4D4D8" />
          <circle
            cx="22"
            cy={yApproachEnd}
            r="3"
            fill={bridgeHighlighted ? "#38BDF8" : "#94A3B8"}
          />
          <circle cx="22" cy={yBridgeEnd} r="2.8" fill="#94A3B8" />
          <circle cx="22" cy="16" r="2.8" fill="#A1A1AA" />

          {/* Upcoming Traffic Police checkpost markers */}
          {hud.policeMarkers.map((pm) => {
            const py = progressToY(pm.routeProgress);
            return (
              <g key={pm.id} transform={`translate(22, ${py})`}>
                <circle r="4.2" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1" />
              </g>
            );
          })}

          {/* Live green-and-yellow auto-rickshaw marker */}
          <g transform={`translate(22, ${yAuto})`}>
            <circle r="7.5" fill="rgba(245, 158, 11, 0.25)" />
            <circle
              r="4.5"
              fill="#FACC15"
              stroke="#15803D"
              strokeWidth="2"
            />
          </g>
        </svg>

        {/* Milestone Labels aligned top-to-bottom */}
        <div className="flex flex-1 flex-col justify-between py-1 text-[11px] leading-tight">
          <div className="flex items-center justify-between">
            <span
              className={
                hud.routeStage === "esplanade-loop"
                  ? "font-medium text-amber-300"
                  : "text-zinc-400"
              }
            >
              Howrah Stn / Esplanade
            </span>
          </div>

          <div
            className={`rounded px-1.5 py-0.5 transition-colors ${
              bridgeHighlighted
                ? "bg-sky-500/20 font-medium text-sky-200"
                : "text-zinc-300"
            }`}
          >
            Howrah Bridge
            <span className="ml-1 text-[10px] text-sky-300/80">Hooghly</span>
          </div>

          <div
            className={
              hud.routeStage === "strand-approach"
                ? "font-medium text-amber-300"
                : "text-zinc-400"
            }
          >
            Strand Rd Approach
          </div>

          <div
            className={
              hud.routeStage === "north-gali"
                ? "font-medium text-amber-300"
                : "text-zinc-400"
            }
          >
            North Kolkata Gali
          </div>
        </div>
      </div>

      {hud.policeMarkers.length > 0 && (
        <div className="mt-2 flex items-center gap-1.5 border-t border-white/10 pt-1.5 text-[10px] text-zinc-400">
          <span className="inline-block h-2 w-2 rounded-full bg-red-500 ring-1 ring-white/80" />
          <span className="tabular-nums">
            Police checkpost in {Math.round(hud.policeMarkers[0].aheadMeters)}m
          </span>
        </div>
      )}
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  sceneReady,
  startZone,
  onSelectStartZone,
  isMuted,
  onToggleMute,
  onStart,
  onRestart,
  onTouchInput,
}) => {
  const stageLabel = STAGE_LABELS[hud.routeStage];
  const progressPct = Math.round(Math.max(4, Math.min(100, hud.zoneProgress * 100)));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Dramatic Police Siren Red/Blue Flash Overlay */}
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
        {/* Top-Left: Consolidated Translucent Dark-Glass Card */}
        <div className="pointer-events-auto w-64 rounded-xl border border-white/15 bg-zinc-950/75 px-4 py-3 backdrop-blur-md sm:w-72">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-medium tracking-wide text-zinc-300">
                FARE
              </span>
              <span className="font-mono text-2xl font-semibold tracking-tight text-amber-400 tabular-nums">
                {"\u20B9"}
                {hud.fareInr.toLocaleString("en-IN")}
              </span>
            </div>
            {hud.zone === "howrah-bridge" && hud.phase === "playing" && (
              <div className="flex items-center gap-1 font-mono text-[11px] text-sky-300 tabular-nums">
                <Wind className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>
                  {hud.crosswindForce >= 0 ? "E" : "W"}{" "}
                  {Math.abs(hud.crosswindForce * 12).toFixed(0)}
                </span>
              </div>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-xs text-zinc-200 tabular-nums">
            <div className="flex items-center gap-1.5">
              <Route className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
              <span className="font-mono">{hud.distanceKm.toFixed(2)} km</span>
            </div>
            <span className="text-zinc-600">|</span>
            <div className="flex items-center gap-1.5">
              <Gauge className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
              <span className="font-mono">{hud.speedKmh} km/h</span>
            </div>
          </div>

          <div className="mt-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-100">{stageLabel}</span>
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full transition-[width] duration-150 ${
                  hud.zone === "howrah-bridge" ? "bg-amber-400" : "bg-amber-500"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Top-Right: Restart + Mute Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          {hud.phase === "playing" && (
            <button
              type="button"
              onClick={onRestart}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-zinc-950/75 px-3 text-xs font-medium text-zinc-200 backdrop-blur-md transition-colors hover:bg-zinc-900 hover:text-white"
              title="Restart run"
            >
              <RotateCcw className="h-4 w-4 text-zinc-400" strokeWidth={1.5} />
              <span className="hidden sm:inline">Play Again</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Unmute audio" : "Mute audio"}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-zinc-950/75 text-zinc-200 backdrop-blur-md transition-colors hover:bg-zinc-900 hover:text-white"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-zinc-400" strokeWidth={1.5} />
            ) : (
              <Volume2 className="h-4 w-4 text-zinc-100" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Center Live Warnings & Challan / Bonus Feed */}
      {hud.phase === "playing" && (
        <div className="relative z-20 mx-auto flex w-full max-w-md flex-col items-center gap-2">
          {hud.nearPolice && (
            <div className="flex items-center gap-2.5 rounded-lg border border-red-500/45 bg-zinc-950/88 px-4 py-2 text-xs text-zinc-100 backdrop-blur-md">
              <ShieldAlert className="h-4 w-4 text-red-400" strokeWidth={1.5} />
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
                ? "border-red-500/45 text-red-200"
                : alert.tone === "bonus"
                  ? "border-emerald-500/35 text-emerald-200"
                  : alert.tone === "warning"
                    ? "border-amber-500/40 text-amber-200"
                    : "border-white/15 text-zinc-100";
            return (
              <div
                key={alert.id}
                className={`flex items-center gap-2.5 rounded-lg border bg-zinc-950/88 px-3.5 py-2 text-xs backdrop-blur-md ${borderTone}`}
              >
                {alert.tone === "penalty" || alert.tone === "warning" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                ) : (
                  <Megaphone className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                )}
                <div className="flex items-baseline gap-2">
                  <span className="font-medium">{alert.title}</span>
                  <span className="text-zinc-400">{alert.detail}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Start Menu Overlay */}
      {hud.phase === "menu" && (
        <div className="pointer-events-auto relative z-30 mx-auto my-auto w-full max-w-lg rounded-2xl border border-white/15 bg-zinc-950/90 p-6 backdrop-blur-xl sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
                Kolkata Auto Rush
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Weave North Kolkata galis and cross Howrah Bridge in a classic
                No-Refusal auto.
              </p>
            </div>
            <div className="shrink-0 whitespace-nowrap rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-medium text-amber-300">
              WB-04-E-1984
            </div>
          </div>

          {/* Zone / Map Selector */}
          <div className="mt-4">
            <div className="mb-2 text-xs font-medium text-zinc-400">
              Start in
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSelectStartZone("north-gali")}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  startZone === "north-gali"
                    ? "border-amber-400/60 bg-amber-500/15 text-zinc-50"
                    : "border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <div className="font-medium">North Kolkata Gali</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  Full route onto Howrah Bridge
                </div>
              </button>
              <button
                type="button"
                onClick={() => onSelectStartZone("howrah-bridge")}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  startZone === "howrah-bridge"
                    ? "border-sky-400/60 bg-sky-500/15 text-zinc-50"
                    : "border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <div className="font-medium">Howrah Bridge</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">
                  Twilight steel deck &amp; crosswinds
                </div>
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2">
              <span className="text-zinc-300">No Refusal boost</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                W / Up
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2">
              <span className="text-zinc-300">Brake / Checkpost</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                S / Down
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2">
              <span className="text-zinc-300">Weave lanes</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                A / D
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2">
              <span className="text-zinc-300">Scatter cows &amp; dogs</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                Space
              </kbd>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="text-xs text-zinc-400">
              Watch for Traffic Police, Angry Dadu, mini-buses, and taxis.
            </div>
            <button
              type="button"
              onClick={onStart}
              disabled={!sceneReady}
              className="flex shrink-0 items-center gap-2 rounded-lg bg-zinc-50 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-wait disabled:opacity-70"
            >
              {sceneReady ? (
                <>
                  <Play className="h-4 w-4" strokeWidth={1.5} />
                  <span>Start Meter</span>
                </>
              ) : (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  <span>Loading 3D...</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.phase === "gameover" && (
        <div className="pointer-events-auto relative z-30 mx-auto my-auto w-full max-w-md rounded-2xl border border-white/15 bg-zinc-950/92 p-6 backdrop-blur-xl sm:p-7">
          <div className="text-xs font-medium text-zinc-400">Trip ended</div>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-50">
            Meter Stopped
          </h2>
          {hud.crashReason && (
            <p className="mt-2 rounded-lg border border-red-500/30 bg-red-950/25 px-3 py-2 text-xs text-red-200">
              {hud.crashReason}
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-zinc-900/75 p-3">
              <div className="text-[11px] text-zinc-400">Final fare</div>
              <div className="mt-1 font-mono text-xl font-semibold text-amber-400 tabular-nums">
                {"\u20B9"}
                {hud.fareInr.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-zinc-900/75 p-3">
              <div className="text-[11px] text-zinc-400">Distance</div>
              <div className="mt-1 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
                {hud.distanceKm.toFixed(2)} km
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-zinc-900/75 p-3">
              <div className="text-[11px] text-zinc-400">Gap / Horn bonuses</div>
              <div className="mt-1 font-mono text-base font-medium text-zinc-100 tabular-nums">
                {hud.nearMissCount + hud.hornStyleCount}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-zinc-900/75 p-3">
              <div className="text-[11px] text-zinc-400">Police challans</div>
              <div className="mt-1 font-mono text-base font-medium text-zinc-100 tabular-nums">
                {hud.challanCount}
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
            <div className="font-mono text-xs text-zinc-400 tabular-nums">
              Best: {"\u20B9"}
              {hud.bestFareInr.toLocaleString("en-IN")} ({hud.bestDistanceKm.toFixed(2)}{" "}
              km)
            </div>
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-2 rounded-lg bg-zinc-50 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
              <span>Play Again</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Controls Hint + Touch Controls + Live Kolkata Route Mini-Map */}
      <div className="relative z-20 flex items-end justify-between gap-4">
        {hud.phase === "playing" ? (
          <>
            <div className="hidden items-center gap-3 rounded-lg border border-white/10 bg-zinc-950/75 px-3 py-1.5 text-[11px] text-zinc-400 backdrop-blur-md sm:flex">
              <span>
                <kbd className="font-mono text-zinc-200">W</kbd> Boost
              </span>
              <span>
                <kbd className="font-mono text-zinc-200">S</kbd> Brake
              </span>
              <span>
                <kbd className="font-mono text-zinc-200">A / D</kbd> Steer
              </span>
              <span>
                <kbd className="font-mono text-zinc-200">Space</kbd> Horn
              </span>
              <span className="text-zinc-600">|</span>
              <span className="font-mono text-zinc-300 tabular-nums">
                Squeezes: {hud.nearMissCount} · Horns: {hud.hornStyleCount}
              </span>
            </div>

            {/* Mobile Touch Controls */}
            <div className="pointer-events-auto flex w-full items-center justify-between sm:hidden">
              <div className="flex gap-2">
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("left", true)}
                  onPointerUp={() => onTouchInput("left", false)}
                  onPointerLeave={() => onTouchInput("left", false)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-zinc-950/85 font-mono text-sm text-zinc-100 active:bg-zinc-800"
                >
                  A
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("right", true)}
                  onPointerUp={() => onTouchInput("right", false)}
                  onPointerLeave={() => onTouchInput("right", false)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-zinc-950/85 font-mono text-sm text-zinc-100 active:bg-zinc-800"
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
                  className="flex h-12 items-center justify-center rounded-xl border border-white/15 bg-zinc-950/85 px-3 font-mono text-xs text-zinc-100 active:bg-zinc-800"
                >
                  Brake
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("horn", true)}
                  onPointerUp={() => onTouchInput("horn", false)}
                  className="flex h-12 items-center justify-center rounded-xl border border-amber-500/35 bg-zinc-950/85 px-3 font-mono text-xs text-amber-300 active:bg-zinc-800"
                >
                  Horn
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("accelerate", true)}
                  onPointerUp={() => onTouchInput("accelerate", false)}
                  onPointerLeave={() => onTouchInput("accelerate", false)}
                  className="flex h-12 items-center justify-center rounded-xl border border-white/15 bg-zinc-950/85 px-3 font-mono text-xs text-zinc-100 active:bg-zinc-800"
                >
                  Boost
                </button>
              </div>
            </div>

            <div className="hidden sm:block">
              <RouteMiniMap hud={hud} />
            </div>
          </>
        ) : (
          <div className="ml-auto hidden sm:block">
            <RouteMiniMap hud={hud} />
          </div>
        )}
      </div>
    </div>
  );
};
