"use client";

import React from "react";
import {
  AlertTriangle,
  Gauge,
  Megaphone,
  Navigation,
  Play,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { HudSnapshot } from "@/types/game";

interface GameHudProps {
  hud: HudSnapshot;
  isMuted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onRestart: () => void;
  onTouchInput: (key: "left" | "right" | "accelerate" | "brake" | "horn", active: boolean) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  isMuted,
  onToggleMute,
  onStart,
  onRestart,
  onTouchInput,
}) => {
  const zoneLabel =
    hud.zone === "howrah-bridge" ? "Howrah Bridge" : "North Kolkata Gali";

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
        {/* Left: Digital Auto Fare Meter + Distance + Zone */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Fare Meter */}
          <div className="flex items-baseline gap-3 rounded-xl border border-white/10 bg-zinc-950/85 px-4 py-2.5 backdrop-blur-md">
            <div>
              <div className="text-[11px] font-medium text-zinc-400">
                Fare meter
              </div>
              <div className="font-mono text-2xl font-semibold tracking-tight text-amber-400 tabular-nums">
                {"\u20B9"}
                {hud.fareInr.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="h-7 w-px bg-white/10" />
            <div>
              <div className="text-[11px] font-medium text-zinc-400">
                Distance
              </div>
              <div className="font-mono text-lg font-medium text-zinc-100 tabular-nums">
                {hud.distanceKm.toFixed(2)} km
              </div>
            </div>
            <div className="hidden h-7 w-px bg-white/10 sm:block" />
            <div className="hidden sm:block">
              <div className="text-[11px] font-medium text-zinc-400">Speed</div>
              <div className="flex items-center gap-1.5 font-mono text-lg font-medium text-zinc-100 tabular-nums">
                <Gauge className="h-4 w-4 text-zinc-400" strokeWidth={1.5} />
                <span>{hud.speedKmh} km/h</span>
              </div>
            </div>
          </div>

          {/* Zone Indicator */}
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/85 px-3.5 py-2.5 backdrop-blur-md">
            <span
              className={`h-2 w-2 rounded-full ${
                hud.zone === "howrah-bridge" ? "bg-sky-400" : "bg-amber-400"
              }`}
            />
            <div>
              <div className="text-[11px] font-medium text-zinc-400">Zone</div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-zinc-100">
                <Navigation className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.5} />
                <span>{zoneLabel}</span>
              </div>
            </div>
          </div>

          {/* Howrah Bridge Crosswind Indicator */}
          {hud.zone === "howrah-bridge" && hud.phase === "playing" && (
            <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/85 px-3.5 py-2.5 backdrop-blur-md md:flex">
              <Wind className="h-4 w-4 text-zinc-400" strokeWidth={1.5} />
              <div>
                <div className="text-[11px] font-medium text-zinc-400">
                  Crosswind
                </div>
                <div className="font-mono text-xs font-medium text-zinc-200 tabular-nums">
                  {hud.crosswindForce >= 0 ? "East" : "West"}{" "}
                  {Math.abs(hud.crosswindForce * 12).toFixed(0)} km/h
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Stats + Mute Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          {hud.phase === "playing" && (
            <button
              type="button"
              onClick={onRestart}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950/85 px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-white"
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
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-zinc-950/85 text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-white"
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
            <div className="flex items-center gap-2.5 rounded-lg border border-red-500/40 bg-zinc-950/90 px-4 py-2 text-xs text-zinc-100 backdrop-blur-md">
              <ShieldAlert className="h-4 w-4 text-red-400" strokeWidth={1.5} />
              <span>
                Police checkpost ahead. Hold{" "}
                <kbd className="rounded border border-white/20 bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px]">
                  S
                </kbd>{" "}
                below {hud.speedLimitKmh} km/h or weave the gap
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
                className={`flex items-center gap-2.5 rounded-lg border bg-zinc-950/90 px-3.5 py-2 text-xs backdrop-blur-md ${borderTone}`}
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
        <div className="pointer-events-auto relative z-30 mx-auto my-auto w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-950/90 p-6 backdrop-blur-xl sm:p-8">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
                Kolkata Auto Rush
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Weave North Kolkata galis and cross Howrah Bridge in a classic
                No-Refusal auto.
              </p>
            </div>
            <div className="hidden rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-amber-400 sm:block">
              WB-04-E-1984
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2.5">
              <span className="text-zinc-300">No Refusal boost</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                W / Up
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2.5">
              <span className="text-zinc-300">Brake / Checkpost</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                S / Down
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2.5">
              <span className="text-zinc-300">Weave lanes</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                A / D
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/70 px-3 py-2.5">
              <span className="text-zinc-300">Scatter cows &amp; dogs</span>
              <kbd className="rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-zinc-100">
                Space
              </kbd>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4">
            <div className="text-xs text-zinc-400">
              Watch for Traffic Police checkposts, Angry Dadu, and Ambassador
              taxis.
            </div>
            <button
              type="button"
              onClick={onStart}
              className="flex shrink-0 items-center gap-2 rounded-lg bg-zinc-50 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              <Play className="h-4 w-4" strokeWidth={1.5} />
              <span>Start Meter</span>
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.phase === "gameover" && (
        <div className="pointer-events-auto relative z-30 mx-auto my-auto w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950/92 p-6 backdrop-blur-xl sm:p-7">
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
              <div className="text-[11px] text-zinc-400">Horn Okay bonuses</div>
              <div className="mt-1 font-mono text-base font-medium text-zinc-100 tabular-nums">
                {hud.hornStyleCount}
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

      {/* Bottom Controls Hint (Desktop) + Touch Controls (Mobile) */}
      <div className="relative z-20 flex items-end justify-between">
        {hud.phase === "playing" && (
          <>
            <div className="hidden items-center gap-3 rounded-lg border border-white/10 bg-zinc-950/80 px-3 py-1.5 text-[11px] text-zinc-400 backdrop-blur-md sm:flex">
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
                  className="flex h-12 px-3 items-center justify-center rounded-xl border border-white/15 bg-zinc-950/85 font-mono text-xs text-zinc-100 active:bg-zinc-800"
                >
                  Brake
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("horn", true)}
                  onPointerUp={() => onTouchInput("horn", false)}
                  className="flex h-12 px-3 items-center justify-center rounded-xl border border-amber-500/35 bg-zinc-950/85 font-mono text-xs text-amber-300 active:bg-zinc-800"
                >
                  Horn
                </button>
                <button
                  type="button"
                  onPointerDown={() => onTouchInput("accelerate", true)}
                  onPointerUp={() => onTouchInput("accelerate", false)}
                  onPointerLeave={() => onTouchInput("accelerate", false)}
                  className="flex h-12 px-3 items-center justify-center rounded-xl border border-white/15 bg-zinc-950/85 font-mono text-xs text-zinc-100 active:bg-zinc-800"
                >
                  Boost
                </button>
              </div>
            </div>

            <div className="hidden font-mono text-[11px] text-zinc-400 sm:block tabular-nums">
              Horn bonuses: {hud.hornStyleCount} · Challans: {hud.challanCount}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
