"use client";

import React from "react";
import { Check, Flame, Sparkles, Trophy, X } from "lucide-react";
import { DAILY_CHECKIN_REWARDS } from "@/data/playerProgress";

interface DailyRewardsModalProps {
  streakDay: number;
  claimedToday: boolean;
  onClaim: () => void;
  onClose: () => void;
}

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({
  streakDay,
  claimedToday,
  onClaim,
  onClose,
}) => {
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-white/20 bg-[#12132B]/95 p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close daily streak"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#080A18] text-zinc-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold italic tracking-wide text-[#FFD94A] uppercase">
              DAILY STREAK
            </h2>
            <p className="text-xs text-zinc-400">
              All tracks &amp; autos are unlocked. Keep your daily Kolkata streak alive!
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {DAILY_CHECKIN_REWARDS.map((item) => {
            const isPast =
              item.day < streakDay || (item.day === streakDay && claimedToday);
            const isCurrent = item.day === streakDay && !claimedToday;
            const isDay7 = item.day === 7;

            return (
              <div
                key={item.day}
                className={`relative flex flex-col items-center justify-center rounded-2xl border p-3 text-center transition-all ${
                  isDay7 ? "col-span-3 flex-row justify-between px-4" : ""
                } ${
                  isCurrent
                    ? "border-[#FFB830] bg-gradient-to-br from-amber-500/25 to-pink-500/20 shadow-md"
                    : isPast
                      ? "border-emerald-400/35 bg-emerald-500/10"
                      : "border-white/10 bg-[#080A18]/80"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[11px] font-bold tracking-wider text-zinc-300 uppercase">
                    DAY {item.day}
                  </span>
                  {isPast && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                </div>

                <div className="mt-1 flex items-center gap-1 font-mono text-xs font-semibold text-[#00E5B4]">
                  {isDay7 ? (
                    <Sparkles className="h-4 w-4 text-[#00E5B4]" />
                  ) : (
                    <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span>{isDay7 ? "+1 Engine Tune" : "Streak Stamp"}</span>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={claimedToday}
          onClick={onClaim}
          className="arcade-cta-gradient mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 font-display text-base font-bold italic tracking-wider text-white shadow-lg transition-opacity hover:opacity-95 disabled:cursor-default disabled:opacity-50"
        >
          <Flame className="h-4 w-4" />
          <span>{claimedToday ? "CHECKED IN TODAY" : `STAMP DAY ${streakDay}`}</span>
        </button>
      </div>
    </div>
  );
};
