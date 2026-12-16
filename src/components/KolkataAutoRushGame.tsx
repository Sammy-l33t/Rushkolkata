"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { audioEngine } from "@/audio/KolkataAudioEngine";
import { GAME_CONSTANTS } from "@/game/constants";
import { GamePhase, HudSnapshot, InputState } from "@/types/game";
import { GameHud } from "./hud/GameHud";

const KolkataGameScene = dynamic(
  () => import("./game/KolkataGameScene").then((m) => m.KolkataGameScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-zinc-950 text-xs font-mono text-zinc-400">
        Loading Kolkata 3D street...
      </div>
    ),
  }
);

const INITIAL_HUD: HudSnapshot = {
  phase: "menu",
  fareInr: GAME_CONSTANTS.BASE_FARE_INR,
  distanceKm: 0,
  speedKmh: 39,
  speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
  zone: "north-gali",
  zoneTransition: 0,
  isBoosting: false,
  isBraking: false,
  crosswindForce: 0,
  hornStyleCount: 0,
  challanCount: 0,
  nearPolice: false,
  policeFlash: 0,
  crashReason: null,
  bestFareInr: GAME_CONSTANTS.BASE_FARE_INR,
  bestDistanceKm: 0,
  alerts: [],
};

export const KolkataAutoRushGame: React.FC = () => {
  const [phase, setPhase] = useState<GamePhase>("menu");
  const [runKey, setRunKey] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    hornPressed: false,
    hornJustPressed: false,
  });

  const handleStart = useCallback(() => {
    audioEngine.init();
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...INITIAL_HUD,
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, []);

  const handleRestart = useCallback(() => {
    audioEngine.init();
    inputRef.current = {
      left: false,
      right: false,
      accelerate: false,
      brake: false,
      hornPressed: false,
      hornJustPressed: false,
    };
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...INITIAL_HUD,
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.init();
    const nextMuted = !audioEngine.getMuted();
    audioEngine.setMuted(nextMuted);
    setIsMuted(nextMuted);
  }, []);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
  }, []);

  const handleGameOver = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
    setPhase("gameover");
  }, []);

  const handleTouchInput = useCallback(
    (key: "left" | "right" | "accelerate" | "brake" | "horn", active: boolean) => {
      if (key === "horn") {
        if (active) {
          inputRef.current.hornPressed = true;
          inputRef.current.hornJustPressed = true;
        } else {
          inputRef.current.hornPressed = false;
        }
        return;
      }
      inputRef.current[key] = active;
    },
    []
  );

  // Global keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Space"
      ) {
        e.preventDefault();
      }

      if (code === "KeyA" || code === "ArrowLeft") inputRef.current.left = true;
      if (code === "KeyD" || code === "ArrowRight") inputRef.current.right = true;
      if (code === "KeyW" || code === "ArrowUp") inputRef.current.accelerate = true;
      if (code === "KeyS" || code === "ArrowDown") inputRef.current.brake = true;

      if (code === "Space" && !e.repeat) {
        inputRef.current.hornPressed = true;
        inputRef.current.hornJustPressed = true;
      }

      if (code === "Enter" && phase !== "playing") {
        if (phase === "menu") handleStart();
        else handleRestart();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === "KeyA" || code === "ArrowLeft") inputRef.current.left = false;
      if (code === "KeyD" || code === "ArrowRight") inputRef.current.right = false;
      if (code === "KeyW" || code === "ArrowUp") inputRef.current.accelerate = false;
      if (code === "KeyS" || code === "ArrowDown") inputRef.current.brake = false;
      if (code === "Space") inputRef.current.hornPressed = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, handleStart, handleRestart]);

  useEffect(() => {
    return () => {
      audioEngine.dispose();
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-zinc-950">
      <KolkataGameScene
        phase={phase}
        runKey={runKey}
        bestFareInr={hud.bestFareInr}
        bestDistanceKm={hud.bestDistanceKm}
        inputRef={inputRef}
        onHudUpdate={handleHudUpdate}
        onGameOver={handleGameOver}
      />
      <GameHud
        hud={hud}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onStart={handleStart}
        onRestart={handleRestart}
        onTouchInput={handleTouchInput}
      />
    </main>
  );
};
