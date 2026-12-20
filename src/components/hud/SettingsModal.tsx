"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { GameSettings } from "@/data/playerProgress";
import {
  CameraMode,
  ControllerVibration,
  GuideLanguage,
  TouchMode,
} from "@/types/game";

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

type SettingsTab = "general" | "keyboard" | "controller" | "touch";

const GUIDE_LANGUAGES: GuideLanguage[] = [
  "Auto · Banglish",
  "English",
  "Bengali",
  "Hindi",
];

const SteppedVolumeMeter: React.FC<{
  label: string;
  value: number;
  onChange: (next: number) => void;
}> = ({ label, value, onChange }) => {
  const filledBars = Math.round(value / 10);

  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="w-20 font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
        {label}
      </span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 10))}
          aria-label={`Decrease ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-[#12152E] text-zinc-100 transition-colors hover:border-amber-400"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>

        {/* 10-bar ascending stepped volume meter */}
        <div className="flex h-8 items-end gap-1 px-1" aria-hidden="true">
          {Array.from({ length: 10 }, (_, idx) => {
            const active = idx < filledBars;
            const heightPx = 8 + idx * 2.2;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onChange((idx + 1) * 10)}
                style={{ height: `${heightPx}px` }}
                className={`w-2.5 rounded-sm transition-colors ${
                  active
                    ? "bg-gradient-to-t from-[#FF8A3D] to-[#FFD147]"
                    : "bg-white/15 hover:bg-white/25"
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onChange(Math.min(100, value + 10))}
          aria-label={`Increase ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-[#12152E] text-zinc-100 transition-colors hover:border-amber-400"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>

        <span className="w-10 text-right font-mono text-xs font-semibold text-zinc-200 tabular-nums">
          {value}%
        </span>
      </div>
    </div>
  );
};

const DualToggle: React.FC<{
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, value, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-1">
    <span className="font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
      {label}
    </span>
    <div className="flex w-44 overflow-hidden rounded-full border border-white/20 bg-[#080A1A] p-0.5">
      <button
        type="button"
        onClick={() => onChange(false)}
        className={`flex-1 rounded-full py-1 text-xs font-semibold transition-all ${
          !value
            ? "arcade-pill-gradient text-white shadow-sm"
            : "text-zinc-300 hover:text-white"
        }`}
      >
        Off
      </button>
      <button
        type="button"
        onClick={() => onChange(true)}
        className={`flex-1 rounded-full py-1 text-xs font-semibold transition-all ${
          value
            ? "arcade-pill-gradient text-white shadow-sm"
            : "text-zinc-300 hover:text-white"
        }`}
      >
        On
      </button>
    </div>
  </div>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>("general");
  const [creditsOpen, setCreditsOpen] = useState(false);

  const cycleLanguage = (dir: -1 | 1) => {
    const idx = GUIDE_LANGUAGES.indexOf(settings.guideLanguage);
    const nextIdx = (idx + dir + GUIDE_LANGUAGES.length) % GUIDE_LANGUAGES.length;
    onUpdate({ guideLanguage: GUIDE_LANGUAGES[nextIdx] });
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/25 bg-[#12132B]/95 p-5 shadow-2xl">
        {/* Bold Italic Yellow SETTINGS Header with Magenta Shadow */}
        <h2 className="settings-title-shadow text-center font-display text-3xl font-bold italic tracking-wider text-[#FFD94A] uppercase">
          SETTINGS
        </h2>

        {/* 4 Top Segmented Tabs */}
        <div className="mt-4 grid grid-cols-4 overflow-hidden rounded-full border border-white/20 bg-[#080A18] p-0.5 text-xs font-semibold">
          {(
            [
              { id: "general", label: "General" },
              { id: "keyboard", label: "Keyboard" },
              { id: "controller", label: "Controller" },
              { id: "touch", label: "Touch" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full py-1.5 transition-all ${
                tab === t.id
                  ? "arcade-pill-gradient text-white shadow"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
          {tab === "general" && (
            <>
              {/* SOUND Section */}
              <div>
                <div className="mb-1.5 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  SOUND
                </div>
                <SteppedVolumeMeter
                  label="MUSIC"
                  value={settings.musicVol}
                  onChange={(v) => onUpdate({ musicVol: v })}
                />
                <SteppedVolumeMeter
                  label="EFFECTS"
                  value={settings.effectsVol}
                  onChange={(v) => onUpdate({ effectsVol: v })}
                />

                <div className="mt-2 flex items-center justify-between gap-3 py-1">
                  <span className="font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
                    GUIDE
                  </span>
                  <div className="flex w-52 overflow-hidden rounded-full border border-white/20 bg-[#080A1A] p-0.5 text-xs font-semibold">
                    {(["dada", "didi"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => onUpdate({ guidePersona: p })}
                        className={`flex-1 rounded-full py-1 capitalize transition-all ${
                          settings.guidePersona === p
                            ? "arcade-pill-gradient text-white"
                            : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        {p === "dada" ? "Dada" : "Didi"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-3 py-1">
                  <span className="font-display text-xs font-bold tracking-wider text-zinc-200 uppercase">
                    GUIDE TALKS IN
                  </span>
                  <div className="flex w-52 items-center justify-between rounded-full border border-white/20 bg-[#080A1A] px-2.5 py-1 text-xs font-medium text-zinc-100">
                    <button
                      type="button"
                      onClick={() => cycleLanguage(-1)}
                      aria-label="Previous guide language"
                      className="text-zinc-400 hover:text-white"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="truncate px-1">{settings.guideLanguage}</span>
                    <button
                      type="button"
                      onClick={() => cycleLanguage(1)}
                      aria-label="Next guide language"
                      className="text-zinc-400 hover:text-white"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCreditsOpen((o) => !o)}
                  className="mt-2 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-zinc-300 uppercase hover:text-white"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      creditsOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                  <span>CREDITS</span>
                </button>
                {creditsOpen && (
                  <div className="mt-1.5 rounded-xl border border-white/10 bg-[#080A1A]/80 p-2.5 text-[11px] text-zinc-400">
                    Kolkata Auto Rush — Kolkata Grand Prix. Procedural Three.js 3D
                    streets &amp; Web Audio synthesis.
                  </div>
                )}
              </div>

              {/* CAMERA Section */}
              <div>
                <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  CAMERA
                </div>
                <div className="grid grid-cols-4 overflow-hidden rounded-full border border-white/20 bg-[#080A1A] p-0.5 text-xs font-semibold">
                  {(["low", "normal", "high", "roof"] as CameraMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdate({ cameraMode: mode })}
                      className={`rounded-full py-1.5 capitalize transition-all ${
                        settings.cameraMode === mode
                          ? "arcade-pill-gradient text-white"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
                  <span>In a race,</span>
                  <kbd className="rounded-md border border-white/25 bg-[#080A1A] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                    C
                  </kbd>
                  <span>or</span>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FACC15] font-mono text-[11px] font-bold text-zinc-950">
                    Y
                  </span>
                  <span>switches view.</span>
                </div>
              </div>

              {/* GRAPHICS Section */}
              <div>
                <div className="mb-1.5 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  GRAPHICS
                </div>
                <DualToggle
                  label="SKY LIGHTING (HDRI)"
                  value={settings.skyLighting}
                  onChange={(v) => onUpdate({ skyLighting: v })}
                />
                <DualToggle
                  label="HIGH DETAIL"
                  value={settings.highDetail}
                  onChange={(v) => onUpdate({ highDetail: v })}
                />
                <DualToggle
                  label="MOTION BLUR"
                  value={settings.motionBlur}
                  onChange={(v) => onUpdate({ motionBlur: v })}
                />
                <DualToggle
                  label="SHOW FRAME RATE"
                  value={settings.showFps}
                  onChange={(v) => onUpdate({ showFps: v })}
                />
              </div>
            </>
          )}

          {tab === "keyboard" && (
            <div className="space-y-2">
              <div className="font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                KEYBOARD CONTROLS
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ["W / Up", "Gas / Boost"],
                  ["S / Down", "Brake / Slow"],
                  ["A / D or Left / Right", "Steer lanes"],
                  ["Shift", "Sharp Drift"],
                  ["Space", "Nitro / Horn"],
                  ["C", "Cycle Camera"],
                  ["B", "Rear View"],
                  ["R", "Reset Race"],
                  ["M", "Mute Audio"],
                  ["Q", "Next Soundtrack"],
                ].map(([key, action]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080A1A]/90 px-3 py-2"
                  >
                    <span className="text-zinc-300">{action}</span>
                    <kbd className="rounded border border-white/20 bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "controller" && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  GAMEPAD LAYOUT
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    ["RT / R2", "Gas / Boost"],
                    ["LT / L2", "Brake"],
                    ["Left Stick", "Steer"],
                    ["A / Cross", "Nitro / Horn"],
                    ["X / Square", "Drift"],
                    ["Y / Triangle", "Switch Camera"],
                  ].map(([btn, act]) => (
                    <div
                      key={btn}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080A1A]/90 px-3 py-2"
                    >
                      <span className="text-zinc-300">{act}</span>
                      <span className="font-mono text-[11px] font-semibold text-teal-300">
                        {btn}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  VIBRATION
                </div>
                <div className="grid grid-cols-3 overflow-hidden rounded-full border border-white/20 bg-[#080A1A] p-0.5 text-xs font-semibold">
                  {(["off", "light", "full"] as ControllerVibration[]).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onUpdate({ controllerVibration: v })}
                      className={`rounded-full py-1.5 capitalize transition-all ${
                        settings.controllerVibration === v
                          ? "arcade-pill-gradient text-white"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "touch" && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  DRIVING MODE
                </div>
                <div className="grid grid-cols-3 overflow-hidden rounded-full border border-white/20 bg-[#080A1A] p-0.5 text-xs font-semibold">
                  {(
                    [
                      { id: "arrows", label: "Arrows + GAS" },
                      { id: "auto-gas", label: "Auto-gas" },
                      { id: "tilt", label: "Tilt" },
                    ] as { id: TouchMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onUpdate({ touchMode: m.id })}
                      className={`rounded-full py-1.5 transition-all ${
                        settings.touchMode === m.id
                          ? "arcade-pill-gradient text-white"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                  BUTTON SIZE
                </div>
                <div className="grid grid-cols-3 overflow-hidden rounded-full border border-white/20 bg-[#080A1A] p-0.5 text-xs font-semibold">
                  {(["S", "M", "L"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onUpdate({ touchSize: sz })}
                      className={`rounded-full py-1.5 transition-all ${
                        settings.touchSize === sz
                          ? "arcade-pill-gradient text-white"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
                    CONTROL OPACITY
                  </span>
                  <span className="font-mono text-xs text-zinc-200 tabular-nums">
                    {settings.touchOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={80}
                  step={5}
                  value={settings.touchOpacity}
                  onChange={(e) =>
                    onUpdate({ touchOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-[#FF5E3A]"
                />
              </div>

              <DualToggle
                label="LEFT-HANDED"
                value={settings.leftHanded}
                onChange={(v) => onUpdate({ leftHanded: v })}
              />
            </div>
          )}
        </div>

        {/* Full-Width Gradient DONE Button */}
        <button
          type="button"
          onClick={onClose}
          className="arcade-cta-gradient mt-4 w-full rounded-2xl py-3 font-display text-lg font-bold italic tracking-wider text-white shadow-lg transition-opacity hover:opacity-95"
        >
          DONE
        </button>
      </div>
    </div>
  );
};
