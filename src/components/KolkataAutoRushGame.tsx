"use client";

import React, { Component, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { audioEngine } from "@/audio/KolkataAudioEngine";
import { GAME_CONSTANTS } from "@/game/constants";
import { GamePhase, HudSnapshot, InputState, ZoneId } from "@/types/game";
import { GameHud } from "./hud/GameHud";

const KolkataGameScene = dynamic(
  () => import("./game/KolkataGameScene").then((m) => m.KolkataGameScene),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-zinc-950" />,
  }
);

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "WebGL context could not be initialized.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 px-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-zinc-900/90 p-6">
            <div className="text-sm font-medium text-zinc-100">
              3D Renderer Unavailable
            </div>
            <p className="mt-2 text-xs text-zinc-400">
              {this.state.message} Ensure hardware acceleration / WebGL is enabled
              in your browser.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function makeInitialHud(zone: ZoneId): HudSnapshot {
  const isBridge = zone === "howrah-bridge";
  return {
    phase: "menu",
    fareInr: GAME_CONSTANTS.BASE_FARE_INR,
    distanceKm: 0,
    speedKmh: 0,
    speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
    zone,
    routeStage: isBridge ? "howrah-bridge" : "north-gali",
    zoneTransition: isBridge ? 1 : 0,
    zoneProgress: 0,
    routeProgress: isBridge
      ? GAME_CONSTANTS.BRIDGE_SPAWN_M / GAME_CONSTANTS.ZONE_CYCLE_M
      : 0,
    isBoosting: false,
    isBraking: false,
    crosswindForce: 0,
    hornStyleCount: 0,
    nearMissCount: 0,
    challanCount: 0,
    nearPolice: false,
    policeFlash: 0,
    crashReason: null,
    bestFareInr: GAME_CONSTANTS.BASE_FARE_INR,
    bestDistanceKm: 0,
    policeMarkers: [],
    alerts: [],
  };
}

export const KolkataAutoRushGame: React.FC = () => {
  const [phase, setPhase] = useState<GamePhase>("menu");
  const [startZone, setStartZone] = useState<ZoneId>("north-gali");
  const [runKey, setRunKey] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => makeInitialHud("north-gali"));

  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    hornPressed: false,
    hornJustPressed: false,
  });

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleSelectStartZone = useCallback((zone: ZoneId) => {
    setStartZone(zone);
    setHud((prev) => ({
      ...makeInitialHud(zone),
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
  }, []);

  const handleStart = useCallback(() => {
    if (!sceneReady) return;
    audioEngine.init();
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...makeInitialHud(startZone),
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, [sceneReady, startZone]);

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
      ...makeInitialHud(startZone),
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, [startZone]);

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
      <SceneErrorBoundary>
        <KolkataGameScene
          phase={phase}
          startZone={startZone}
          runKey={runKey}
          bestFareInr={hud.bestFareInr}
          bestDistanceKm={hud.bestDistanceKm}
          inputRef={inputRef}
          onSceneReady={handleSceneReady}
          onHudUpdate={handleHudUpdate}
          onGameOver={handleGameOver}
        />
      </SceneErrorBoundary>
      <GameHud
        hud={hud}
        sceneReady={sceneReady}
        startZone={startZone}
        onSelectStartZone={handleSelectStartZone}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        onStart={handleStart}
        onRestart={handleRestart}
        onTouchInput={handleTouchInput}
      />
    </main>
  );
};
