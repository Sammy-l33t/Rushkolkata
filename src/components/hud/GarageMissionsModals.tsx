"use client";

import React from "react";
import {
  CheckCircle2,
  Coins,
  Flame,
  Lock,
  Sparkles,
  Star,
  Trophy,
  Wrench,
  X,
} from "lucide-react";
import { AutoId, KOLKATA_AUTOS } from "@/data/autos";
import { DailyMissionState, RankEntry, UpgradeLevels } from "@/data/playerProgress";
import { KOLKATA_TRACKS } from "@/data/tracks";

interface GarageModalProps {
  coins: number;
  selectedAutoId: AutoId;
  unlockedAutos: AutoId[];
  upgrades: UpgradeLevels;
  onSelectAuto: (id: AutoId) => void;
  onUnlockAuto: (id: AutoId) => void;
  onUpgradePart: (part: keyof UpgradeLevels) => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  coins,
  selectedAutoId,
  unlockedAutos,
  upgrades,
  onSelectAuto,
  onUnlockAuto,
  onUpgradePart,
  onClose,
}) => {
  const currentAuto =
    KOLKATA_AUTOS.find((a) => a.id === selectedAutoId) ?? KOLKATA_AUTOS[0];

  const upgradeSpecs: Array<{
    key: keyof UpgradeLevels;
    label: string;
    desc: string;
  }> = [
    { key: "engine", label: "Engine Bore", desc: "+Top Speed & Acceleration" },
    { key: "exhaust", label: "Tuned Exhaust", desc: "+N2O Efficiency & Recharge" },
    { key: "tyres", label: "Grip Tyres", desc: "+Cornering & Drift Control" },
  ];

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/20 bg-[#12132B]/95 p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close garage"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#080A18] text-zinc-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center justify-between pr-10">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5E3A]/20 text-[#FFB830]">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold italic tracking-wide text-[#FFD94A] uppercase">
                KOLKATA GARAGE
              </h2>
              <p className="text-xs text-zinc-400">{currentAuto.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-[#080A18] px-3 py-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span>{coins.toLocaleString("en-IN")}</span>
          </div>
        </div>

        <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
          {/* Current Auto Stat Bars */}
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-white/10 bg-[#080A18]/80 p-3.5">
            {[
              { label: "Top Speed", val: Math.min(100, currentAuto.stats.topSpeed + upgrades.engine * 4) },
              { label: "Acceleration", val: Math.min(100, currentAuto.stats.acceleration + upgrades.engine * 4) },
              { label: "Handling", val: Math.min(100, currentAuto.stats.handling + upgrades.tyres * 4) },
              { label: "Armour", val: currentAuto.stats.armour },
            ].map((s) => (
              <div key={s.label}>
                <div className="flex justify-between text-[11px] text-zinc-300">
                  <span>{s.label}</span>
                  <span className="font-mono text-amber-300 tabular-nums">{s.val}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00E5B4] to-[#FFB830]"
                    style={{ width: `${s.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Performance Upgrades */}
          <div>
            <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
              PERFORMANCE UPGRADES
            </div>
            <div className="space-y-2">
              {upgradeSpecs.map((u) => {
                const lvl = upgrades[u.key];
                const maxed = lvl >= 5;
                const cost = 350 + lvl * 350;
                const canAfford = coins >= cost;
                return (
                  <div
                    key={u.key}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#080A18]/80 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">
                        {u.label}{" "}
                        <span className="ml-1 font-mono text-[11px] text-[#00E5B4]">
                          LV {lvl}/5
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">{u.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgradePart(u.key)}
                      className="shrink-0 rounded-xl bg-gradient-to-r from-[#FF4D8D] to-[#FF8A3D] px-3 py-1.5 font-mono text-xs font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-40"
                    >
                      {maxed ? "MAX" : `₹${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6 Auto Collection Selector */}
          <div>
            <div className="mb-2 font-display text-[11px] font-bold tracking-[0.2em] text-[#FFB830] uppercase">
              AUTO COLLECTION ({unlockedAutos.length}/{KOLKATA_AUTOS.length})
            </div>
            <div className="grid grid-cols-2 gap-2">
              {KOLKATA_AUTOS.map((auto) => {
                const unlocked = unlockedAutos.includes(auto.id);
                const active = selectedAutoId === auto.id;
                const canAfford = coins >= auto.price;
                return (
                  <div
                    key={auto.id}
                    className={`flex flex-col justify-between rounded-2xl border p-3 transition-all ${
                      active
                        ? "border-[#FFB830] bg-amber-500/15"
                        : "border-white/10 bg-[#080A18]/80"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-white/40"
                          style={{ backgroundColor: auto.bodyColor }}
                        />
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-display text-[10px] font-bold text-zinc-200">
                          {auto.classTag}
                        </span>
                      </div>
                      <div className="mt-1.5 font-display text-xs font-bold text-zinc-100">
                        {auto.name}
                      </div>
                      <div className="mt-0.5 text-[10px] text-zinc-400">
                        {auto.tagline}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked && !canAfford}
                      onClick={() =>
                        unlocked ? onSelectAuto(auto.id) : onUnlockAuto(auto.id)
                      }
                      className={`mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl py-1.5 font-display text-xs font-bold transition-opacity ${
                        active
                          ? "bg-[#00E5B4] text-zinc-950"
                          : unlocked
                            ? "border border-white/20 bg-white/10 text-white hover:bg-white/20"
                            : canAfford
                              ? "arcade-pill-gradient text-white"
                              : "bg-white/5 text-zinc-500"
                      }`}
                    >
                      {active ? (
                        "SELECTED"
                      ) : unlocked ? (
                        "DRIVE"
                      ) : (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>{auto.price.toLocaleString("en-IN")}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="arcade-cta-gradient mt-4 w-full rounded-2xl py-2.5 font-display text-base font-bold italic tracking-wider text-white"
        >
          BACK TO GRID
        </button>
      </div>
    </div>
  );
};

interface MissionsModalProps {
  missions: DailyMissionState[];
  allBonusClaimed: boolean;
  onClaimMission: (id: DailyMissionState["id"]) => void;
  onClaimAllBonus: () => void;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  missions,
  allBonusClaimed,
  onClaimMission,
  onClaimAllBonus,
  onClose,
}) => {
  const allComplete = missions.every((m) => m.progress >= m.target);

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-white/20 bg-[#12132B]/95 p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close missions"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#080A18] text-zinc-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00E5B4]/20 text-[#00E5B4]">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold italic tracking-wide text-[#FFD94A] uppercase">
              DAILY MISSIONS
            </h2>
            <p className="text-xs text-zinc-400">
              Complete all 3 for a +500 coin Grand Prix bonus.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            const ready = m.progress >= m.target && !m.claimed;
            return (
              <div
                key={m.id}
                className="rounded-2xl border border-white/10 bg-[#080A18]/85 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-zinc-100">{m.title}</div>
                  <div className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                    +{m.reward}
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00E5B4] to-[#FFB830]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    {Math.min(m.progress, m.target)}/{m.target}
                  </span>
                  {m.claimed ? (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Claimed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimMission(m.id)}
                      className="rounded-lg arcade-pill-gradient px-2.5 py-1 font-display text-[11px] font-bold text-white disabled:opacity-35"
                    >
                      CLAIM
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#FFB830]/40 bg-amber-500/10 p-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#FFB830]" />
            <div>
              <div className="text-xs font-bold text-zinc-100">All-3 Completion Bonus</div>
              <div className="font-mono text-[11px] text-amber-300">+500 Free Coins</div>
            </div>
          </div>
          <button
            type="button"
            disabled={!allComplete || allBonusClaimed}
            onClick={onClaimAllBonus}
            className="rounded-xl arcade-cta-gradient px-3.5 py-1.5 font-display text-xs font-bold text-white disabled:opacity-40"
          >
            {allBonusClaimed ? "CLAIMED" : "CLAIM +500"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface RanksModalProps {
  ranks: RankEntry[];
  trackStars: Record<string, number>;
  onClose: () => void;
}

export const RanksModal: React.FC<RanksModalProps> = ({
  ranks,
  trackStars,
  onClose,
}) => {
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col rounded-3xl border border-white/20 bg-[#12132B]/95 p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close ranks"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#080A18] text-zinc-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold italic tracking-wide text-[#FFD94A] uppercase">
              GRAND PRIX RANKS
            </h2>
            <p className="text-xs text-zinc-400">Your personal Kolkata circuit records</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {KOLKATA_TRACKS.map((tr) => {
            const stars = trackStars[tr.id] ?? 0;
            return (
              <div
                key={tr.id}
                className="rounded-2xl border border-white/10 bg-[#080A18]/80 p-2.5 text-center"
              >
                <div className="truncate text-[11px] font-semibold text-zinc-200">
                  {tr.name}
                </div>
                <div className="mt-1 flex justify-center gap-0.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`h-3.5 w-3.5 ${
                        s <= stars
                          ? "fill-[#FFB830] text-[#FFB830]"
                          : "text-zinc-600"
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
          {ranks.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#080A18]/60 p-6 text-center text-xs text-zinc-400">
              Complete a race to record your first Kolkata Grand Prix lap!
            </div>
          ) : (
            ranks.map((r, idx) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#080A18]/85 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-sm font-bold text-[#FFB830] tabular-nums">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="font-semibold text-zinc-100">
                      {KOLKATA_TRACKS.find((t) => t.id === r.trackId)?.name ?? r.trackId}
                    </div>
                    <div className="text-[10px] text-zinc-400 uppercase">
                      {r.difficulty} · {r.distanceKm.toFixed(2)} km
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-amber-300 tabular-nums">
                    {"\u20B9"}
                    {r.fareInr.toLocaleString("en-IN")}
                  </div>
                  <div className="text-[10px] text-[#00E5B4] tabular-nums">
                    +{r.coinsEarned} coins
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
