"use client";

import React, {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import { audioEngine } from "@/audio/KolkataAudioEngine";
import { AutoId, getAutoById, KOLKATA_AUTOS } from "@/data/autos";
import {
  BONUS_BOX_INTERVAL_MS,
  DAILY_CHECKIN_REWARDS,
  DailyMissionState,
  GameSettings,
  getProgressSnapshot,
  getServerProgressSnapshot,
  getTodayKey,
  mutateProgress,
  subscribeProgress,
  UpgradeLevels,
} from "@/data/playerProgress";
import { getTrackById } from "@/data/tracks";
import { GAME_CONSTANTS } from "@/game/constants";
import {
  CameraMode,
  DifficultyId,
  GamePhase,
  HomeTab,
  HudSnapshot,
  InputState,
  TrackId,
} from "@/types/game";
import { DailyRewardsModal } from "./hud/DailyRewardsModal";
import { GameHud } from "./hud/GameHud";
import {
  GarageModal,
  MissionsModal,
  RanksModal,
} from "./hud/GarageMissionsModals";
import { SettingsModal } from "./hud/SettingsModal";

const KolkataGameScene = dynamic(
  () => import("./game/KolkataGameScene").then((m) => m.KolkataGameScene),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-[#070815]" />,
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
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#070815] px-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#0D0F22] p-6">
            <div className="text-sm font-semibold text-zinc-100">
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

function makeInitialHud(trackId: TrackId): HudSnapshot {
  const track = getTrackById(trackId);
  return {
    phase: "menu",
    fareInr: GAME_CONSTANTS.BASE_FARE_INR,
    coinsEarned: 0,
    distanceKm: 0,
    lap: 1,
    totalLaps: track.defaultLaps,
    lapTimeSec: 0,
    speedKmh: 0,
    speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
    nitroCharge: 60,
    nitroCollectedThisRun: 0,
    armourLeft: 1,
    maxArmour: 1,
    fps: 60,
    zone: trackId,
    routeStage: trackId === "howrah-bridge" ? "howrah-bridge" : trackId === "park-street" ? "park-street" : "north-gali",
    zoneTransition: trackId === "howrah-bridge" ? 1 : 0,
    zoneProgress: 0,
    routeProgress: track.startDistanceMeters / GAME_CONSTANTS.ZONE_CYCLE_M,
    isBoosting: false,
    isBraking: false,
    isDrifting: false,
    crosswindForce: 0,
    hornStyleCount: 0,
    nearMissCount: 0,
    challanCount: 0,
    nearPolice: false,
    policeFlash: 0,
    raceFinished: false,
    starsEarned: 0,
    crashReason: null,
    bestFareInr: GAME_CONSTANTS.BASE_FARE_INR,
    bestDistanceKm: 0,
    policeMarkers: [],
    alerts: [],
  };
}

const CAMERA_ORDER: CameraMode[] = ["low", "normal", "high", "roof"];

export const KolkataAutoRushGame: React.FC = () => {
  const progress = useSyncExternalStore(
    subscribeProgress,
    getProgressSnapshot,
    getServerProgressSnapshot
  );

  const [phase, setPhase] = useState<GamePhase>("menu");
  const [runKey, setRunKey] = useState(0);
  const [autoSwapNonce, setAutoSwapNonce] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [activeTab, setActiveTab] = useState<HomeTab>("race");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const dailyAutoPromptedRef = useRef(false);
  const [coinPopAmount, setCoinPopAmount] = useState<number | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    makeInitialHud(progress.selectedTrackId)
  );

  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    drift: false,
    rearView: false,
    hornPressed: false,
    hornJustPressed: false,
  });

  const selectedAuto = getAutoById(progress.selectedAutoId);
  const selectedAutoIndex = KOLKATA_AUTOS.findIndex(
    (a) => a.id === progress.selectedAutoId
  );
  const selectedTrack = getTrackById(progress.selectedTrackId);

  const triggerCoinPop = useCallback((amount: number) => {
    setCoinPopAmount(amount);
    setTimeout(() => setCoinPopAmount(null), 1150);
  }, []);

  // Auto-open Daily Check-In once per day on first visit if unclaimed
  useEffect(() => {
    if (dailyAutoPromptedRef.current || progress.claimedToday) return;
    dailyAutoPromptedRef.current = true;
    const timer = setTimeout(() => {
      setDailyModalOpen(true);
    }, 550);
    return () => clearTimeout(timer);
  }, [progress.claimedToday]);

  // Sync audio levels whenever settings change
  useEffect(() => {
    audioEngine.setMusicVolume(progress.settings.musicVol);
    audioEngine.setEffectsVolume(progress.settings.effectsVol);
    audioEngine.setMuted(progress.settings.muted);
  }, [
    progress.settings.musicVol,
    progress.settings.effectsVol,
    progress.settings.muted,
  ]);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    audioEngine.init();
    mutateProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.init();
    mutateProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  }, []);

  const handleCycleCamera = useCallback(() => {
    mutateProgress((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev.settings.cameraMode);
      const nextMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
      return {
        ...prev,
        settings: { ...prev.settings, cameraMode: nextMode },
      };
    });
  }, []);

  const handleCycleAuto = useCallback((dir: -1 | 1) => {
    audioEngine.init();
    setAutoSwapNonce((n) => n + 1);
    mutateProgress((prev) => {
      const curIdx = KOLKATA_AUTOS.findIndex((a) => a.id === prev.selectedAutoId);
      const nextIdx =
        (curIdx + dir + KOLKATA_AUTOS.length) % KOLKATA_AUTOS.length;
      return { ...prev, selectedAutoId: KOLKATA_AUTOS[nextIdx].id };
    });
  }, []);

  const handleSelectAuto = useCallback((id: AutoId) => {
    setAutoSwapNonce((n) => n + 1);
    mutateProgress((prev) => ({ ...prev, selectedAutoId: id }));
  }, []);

  const handleUnlockAuto = useCallback(
    (autoId?: AutoId) => {
      const targetId = autoId ?? progress.selectedAutoId;
      const spec = getAutoById(targetId);
      mutateProgress((prev) => {
        if (prev.unlockedAutos.includes(targetId) || prev.coins < spec.price) {
          return prev;
        }
        audioEngine.playCoinBurst();
        triggerCoinPop(0);
        return {
          ...prev,
          coins: prev.coins - spec.price,
          unlockedAutos: [...prev.unlockedAutos, targetId],
          selectedAutoId: targetId,
        };
      });
    },
    [progress.selectedAutoId, triggerCoinPop]
  );

  const handleSelectTrack = useCallback((id: TrackId) => {
    const tr = getTrackById(id);
    mutateProgress((prev) => ({
      ...prev,
      selectedTrackId: id,
      difficulty: tr.defaultDifficulty,
    }));
  }, []);

  const handleUnlockTrack = useCallback((id: TrackId) => {
    const tr = getTrackById(id);
    mutateProgress((prev) => {
      if (prev.unlockedTracks.includes(id) || prev.coins < tr.price) {
        return prev;
      }
      audioEngine.playCoinBurst();
      return {
        ...prev,
        coins: prev.coins - tr.price,
        unlockedTracks: [...prev.unlockedTracks, id],
        selectedTrackId: id,
        difficulty: tr.defaultDifficulty,
      };
    });
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: DifficultyId) => {
    mutateProgress((prev) => ({ ...prev, difficulty }));
  }, []);

  const handleUpgradePart = useCallback((part: keyof UpgradeLevels) => {
    mutateProgress((prev) => {
      const lvl = prev.upgrades[part];
      const cost = 350 + lvl * 350;
      if (lvl >= 5 || prev.coins < cost) return prev;
      audioEngine.playCoinBurst();
      return {
        ...prev,
        coins: prev.coins - cost,
        upgrades: { ...prev.upgrades, [part]: lvl + 1 },
      };
    });
  }, []);

  const handleClaimDailyCheckIn = useCallback(() => {
    mutateProgress((prev) => {
      if (prev.claimedToday) return prev;
      const rewardItem =
        DAILY_CHECKIN_REWARDS[prev.streakDay - 1] ?? DAILY_CHECKIN_REWARDS[0];
      audioEngine.playCoinBurst();
      triggerCoinPop(rewardItem.coins);
      const nextDay = prev.streakDay >= 7 ? 1 : prev.streakDay + 1;
      const bonusUpgrade =
        prev.streakDay === 7 && prev.upgrades.engine < 5
          ? { ...prev.upgrades, engine: prev.upgrades.engine + 1 }
          : prev.upgrades;
      return {
        ...prev,
        coins: prev.coins + rewardItem.coins,
        lastCheckInDate: getTodayKey(),
        claimedToday: true,
        streakDay: nextDay,
        upgrades: bonusUpgrade,
      };
    });
  }, [triggerCoinPop]);

  const handleClaimBonusBox = useCallback(() => {
    const reward = 150 + Math.floor(Math.random() * 8) * 50; // +150 to +500
    mutateProgress((prev) => {
      if (Date.now() < prev.nextBonusBoxAt) return prev;
      audioEngine.playCoinBurst();
      triggerCoinPop(reward);
      return {
        ...prev,
        coins: prev.coins + reward,
        nextBonusBoxAt: Date.now() + BONUS_BOX_INTERVAL_MS,
      };
    });
  }, [triggerCoinPop]);

  const handleClaimMission = useCallback(
    (id: DailyMissionState["id"]) => {
      mutateProgress((prev) => {
        const target = prev.missions.find((m) => m.id === id);
        if (!target || target.claimed || target.progress < target.target) {
          return prev;
        }
        audioEngine.playCoinBurst();
        triggerCoinPop(target.reward);
        return {
          ...prev,
          coins: prev.coins + target.reward,
          missions: prev.missions.map((m) =>
            m.id === id ? { ...m, claimed: true } : m
          ),
        };
      });
    },
    [triggerCoinPop]
  );

  const handleClaimAllMissionsBonus = useCallback(() => {
    mutateProgress((prev) => {
      const allDone = prev.missions.every((m) => m.progress >= m.target);
      if (!allDone || prev.allMissionsBonusClaimed) return prev;
      audioEngine.playCoinBurst();
      triggerCoinPop(500);
      return {
        ...prev,
        coins: prev.coins + 500,
        allMissionsBonusClaimed: true,
      };
    });
  }, [triggerCoinPop]);

  const handleStartRace = useCallback(() => {
    if (!sceneReady) return;
    if (
      !progress.unlockedAutos.includes(progress.selectedAutoId) ||
      !progress.unlockedTracks.includes(progress.selectedTrackId)
    ) {
      return;
    }
    audioEngine.init();
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...makeInitialHud(progress.selectedTrackId),
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, [
    sceneReady,
    progress.unlockedAutos,
    progress.selectedAutoId,
    progress.unlockedTracks,
    progress.selectedTrackId,
  ]);

  const handleRestart = useCallback(() => {
    audioEngine.init();
    inputRef.current = {
      left: false,
      right: false,
      accelerate: false,
      brake: false,
      drift: false,
      rearView: false,
      hornPressed: false,
      hornJustPressed: false,
    };
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...makeInitialHud(progress.selectedTrackId),
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, [progress.selectedTrackId]);

  const handleReturnHome = useCallback(() => {
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...makeInitialHud(progress.selectedTrackId),
      phase: "menu",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("menu");
  }, [progress.selectedTrackId]);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
  }, []);

  const handleGameOver = useCallback(
    (snapshot: HudSnapshot) => {
      setHud(snapshot);
      setPhase("gameover");

      // Credit coins, update stars, ranks & daily missions
      mutateProgress((prev) => {
        const crossedBridgeClean =
          (prev.selectedTrackId === "howrah-bridge" ||
            snapshot.zone === "howrah-bridge" ||
            snapshot.distanceKm >= 0.72) &&
          snapshot.challanCount === 0;

        const nextMissions = prev.missions.map((m) => {
          if (m.id === "finish-race" && snapshot.raceFinished) {
            return { ...m, progress: Math.min(m.target, m.progress + 1) };
          }
          if (m.id === "collect-nitro") {
            return {
              ...m,
              progress: Math.min(
                m.target,
                m.progress + snapshot.nitroCollectedThisRun
              ),
            };
          }
          if (m.id === "clean-bridge" && crossedBridgeClean) {
            return { ...m, progress: 1 };
          }
          return m;
        });

        const nextStars = {
          ...prev.trackStars,
          [prev.selectedTrackId]: Math.max(
            prev.trackStars[prev.selectedTrackId] ?? 0,
            snapshot.starsEarned
          ),
        };

        const newRank = {
          id: `${Date.now()}`,
          trackId: prev.selectedTrackId,
          autoId: prev.selectedAutoId,
          difficulty: prev.difficulty,
          fareInr: snapshot.fareInr,
          coinsEarned: snapshot.coinsEarned,
          distanceKm: snapshot.distanceKm,
          stars: snapshot.starsEarned,
          createdAt: Date.now(),
        };

        const nextRanks = [newRank, ...prev.ranks]
          .sort((a, b) => b.fareInr - a.fareInr)
          .slice(0, 10);

        return {
          ...prev,
          coins: prev.coins + snapshot.coinsEarned,
          missions: nextMissions,
          trackStars: nextStars,
          ranks: nextRanks,
        };
      });
    },
    []
  );

  const handleTouchInput = useCallback(
    (
      key: "left" | "right" | "accelerate" | "brake" | "horn" | "drift",
      active: boolean
    ) => {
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
      if (code === "ShiftLeft" || code === "ShiftRight") inputRef.current.drift = true;
      if (code === "KeyB") inputRef.current.rearView = true;

      if (code === "Space" && !e.repeat) {
        inputRef.current.hornPressed = true;
        inputRef.current.hornJustPressed = true;
      }

      if (code === "KeyC" && !e.repeat) handleCycleCamera();
      if (code === "KeyM" && !e.repeat) handleToggleMute();
      if (code === "KeyR" && !e.repeat && phase === "playing") handleRestart();

      if (code === "Enter" && phase !== "playing" && !settingsOpen && !dailyModalOpen) {
        if (phase === "menu") handleStartRace();
        else handleRestart();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === "KeyA" || code === "ArrowLeft") inputRef.current.left = false;
      if (code === "KeyD" || code === "ArrowRight") inputRef.current.right = false;
      if (code === "KeyW" || code === "ArrowUp") inputRef.current.accelerate = false;
      if (code === "KeyS" || code === "ArrowDown") inputRef.current.brake = false;
      if (code === "ShiftLeft" || code === "ShiftRight") inputRef.current.drift = false;
      if (code === "KeyB") inputRef.current.rearView = false;
      if (code === "Space") inputRef.current.hornPressed = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [
    phase,
    settingsOpen,
    dailyModalOpen,
    handleCycleCamera,
    handleToggleMute,
    handleStartRace,
    handleRestart,
  ]);

  useEffect(() => {
    return () => {
      audioEngine.dispose();
    };
  }, []);

  const missionsCompletedCount = progress.missions.filter(
    (m) => m.progress >= m.target
  ).length;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#070815]">
      <SceneErrorBoundary>
        <KolkataGameScene
          phase={phase}
          autoSpec={selectedAuto}
          autoSwapNonce={autoSwapNonce}
          trackSpec={selectedTrack}
          difficulty={progress.difficulty}
          upgrades={progress.upgrades}
          settings={progress.settings}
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
        coins={progress.coins}
        coinPopAmount={coinPopAmount}
        streakDay={progress.streakDay}
        claimedToday={progress.claimedToday}
        nextBonusBoxAt={progress.nextBonusBoxAt}
        selectedAuto={selectedAuto}
        selectedAutoIndex={selectedAutoIndex}
        unlockedAutos={progress.unlockedAutos}
        selectedTrack={selectedTrack}
        unlockedTracks={progress.unlockedTracks}
        trackStars={progress.trackStars}
        difficulty={progress.difficulty}
        activeTab={activeTab}
        missionsCompletedCount={missionsCompletedCount}
        missionsTotalCount={progress.missions.length}
        settings={progress.settings}
        onChangeTab={(tab) => setActiveTab(tab)}
        onCycleAuto={handleCycleAuto}
        onUnlockAuto={() => handleUnlockAuto()}
        onSelectTrack={handleSelectTrack}
        onUnlockTrack={handleUnlockTrack}
        onSelectDifficulty={handleSelectDifficulty}
        onOpenDailyCheckIn={() => setDailyModalOpen(true)}
        onClaimBonusBox={handleClaimBonusBox}
        onOpenSettings={() => setSettingsOpen(true)}
        onCycleCamera={handleCycleCamera}
        onToggleMute={handleToggleMute}
        onStartRace={handleStartRace}
        onRestart={handleRestart}
        onReturnHome={handleReturnHome}
        onTouchInput={handleTouchInput}
      />

      {activeTab === "garage" && phase === "menu" && (
        <GarageModal
          coins={progress.coins}
          selectedAutoId={progress.selectedAutoId}
          unlockedAutos={progress.unlockedAutos}
          upgrades={progress.upgrades}
          onSelectAuto={handleSelectAuto}
          onUnlockAuto={(id) => handleUnlockAuto(id)}
          onUpgradePart={handleUpgradePart}
          onClose={() => setActiveTab("race")}
        />
      )}

      {activeTab === "missions" && phase === "menu" && (
        <MissionsModal
          missions={progress.missions}
          allBonusClaimed={progress.allMissionsBonusClaimed}
          onClaimMission={handleClaimMission}
          onClaimAllBonus={handleClaimAllMissionsBonus}
          onClose={() => setActiveTab("race")}
        />
      )}

      {activeTab === "ranks" && phase === "menu" && (
        <RanksModal
          ranks={progress.ranks}
          trackStars={progress.trackStars}
          onClose={() => setActiveTab("race")}
        />
      )}

      {dailyModalOpen && (
        <DailyRewardsModal
          streakDay={progress.streakDay}
          claimedToday={progress.claimedToday}
          onClaim={handleClaimDailyCheckIn}
          onClose={() => setDailyModalOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={progress.settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
};
