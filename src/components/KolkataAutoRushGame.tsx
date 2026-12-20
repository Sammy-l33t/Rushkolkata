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
  RaceSubPhase,
  TimeOfDay,
  TrackId,
  WeatherId,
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
    countdownStep: -1,
    fareInr: GAME_CONSTANTS.BASE_FARE_INR,
    coinsEarned: 0,
    distanceKm: 0,
    lap: 1,
    totalLaps: track.defaultLaps,
    lapTimeSec: 0,
    targetTimeSec: Math.round((track.lapLengthMeters * track.defaultLaps) / 22.5),
    racePosition: 8,
    totalRacers: 8,
    speedKmh: 0,
    gear: 1,
    rpmRatio: 0.25,
    speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
    nitroCharge: 75,
    nitroCollectedThisRun: 0,
    fireAmmo: 6,
    wrecksCount: 0,
    isSlipstream: false,
    armourLeft: 2,
    maxArmour: 2,
    fps: 60,
    zone: trackId,
    routeStage:
      trackId === "howrah-bridge"
        ? "howrah-bridge"
        : trackId === "park-street"
          ? "park-street"
          : "north-gali",
    zoneTransition: trackId === "howrah-bridge" ? 1 : 0,
    zoneProgress: 0,
    routeProgress: track.startDistanceMeters / GAME_CONSTANTS.ZONE_CYCLE_M,
    isBoosting: false,
    isBraking: false,
    isDrifting: false,
    isFiring: false,
    throttleRatio: 0,
    crosswindForce: 0,
    hornStyleCount: 0,
    nearMissCount: 0,
    challanCount: 0,
    nearPolice: false,
    policeFlash: 0,
    raceFinished: false,
    starsEarned: 0,
    starGoals: {
      finishTop3: false,
      wreckOne: false,
      underTargetTime: true,
    },
    crashReason: null,
    bestFareInr: GAME_CONSTANTS.BASE_FARE_INR,
    bestDistanceKm: 0,
    policeMarkers: [],
    rivalDots: [],
    targetReticle: { visible: false, xPct: 50, yPct: 50, targetName: "" },
    alerts: [],
  };
}

const CAMERA_ORDER: CameraMode[] = ["low", "normal", "high", "roof"];

const LOADING_MESSAGES = [
  "Warming up the engine...",
  "Building North Kolkata Gali...",
  "Heading to Howrah Bridge...",
];

export const KolkataAutoRushGame: React.FC = () => {
  const progress = useSyncExternalStore(
    subscribeProgress,
    getProgressSnapshot,
    getServerProgressSnapshot
  );

  const [phase, setPhase] = useState<GamePhase>("menu");
  const [raceSubPhase, setRaceSubPhase] = useState<RaceSubPhase>("racing");
  const [loadingPct, setLoadingPct] = useState(0);
  const [loadingStatus, setLoadingStatus] = useState(LOADING_MESSAGES[0]);
  const [isPaused, setIsPaused] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [autoSwapNonce, setAutoSwapNonce] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [activeTab, setActiveTab] = useState<HomeTab>("race");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [trackName, setTrackName] = useState(() => audioEngine.getCurrentTrackInfo().title);
  const [trackToast, setTrackToast] = useState<string | null>(null);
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
    firePressed: false,
  });

  const selectedAuto = getAutoById(progress.selectedAutoId);
  const selectedAutoIndex = KOLKATA_AUTOS.findIndex(
    (a) => a.id === progress.selectedAutoId
  );
  const selectedTrack = getTrackById(progress.selectedTrackId);

  useEffect(() => {
    audioEngine.setMusicVolume(progress.settings.musicVol);
    audioEngine.setEffectsVolume(progress.settings.effectsVol);
    audioEngine.setMuted(progress.settings.muted);
  }, [
    progress.settings.musicVol,
    progress.settings.effectsVol,
    progress.settings.muted,
  ]);

  // Animated Loading Progress Stepper
  useEffect(() => {
    if (phase !== "playing" || raceSubPhase !== "loading") return;
    let pct = 8;
    const timer = setInterval(() => {
      pct = Math.min(100, pct + 14);
      setLoadingPct(pct);
      const msgIdx = pct < 40 ? 0 : pct < 75 ? 1 : 2;
      setLoadingStatus(LOADING_MESSAGES[msgIdx]);
      if (pct >= 100) {
        clearInterval(timer);
        const alreadySeen = progress.seenTrackIntros.includes(
          progress.selectedTrackId
        );
        if (alreadySeen) {
          setRaceSubPhase("countdown");
          setRunKey((k) => k + 1);
        } else {
          setRaceSubPhase("guide");
        }
      }
    }, 150);
    return () => clearInterval(timer);
  }, [phase, raceSubPhase, progress.seenTrackIntros, progress.selectedTrackId]);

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

  const handleNextTrack = useCallback(() => {
    const info = audioEngine.nextTrack();
    setTrackName(info.title);
    setTrackToast(`${info.title} · ${info.vibe}`);
    setTimeout(() => setTrackToast(null), 2600);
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

  const handleSelectTrack = useCallback((id: TrackId) => {
    const tr = getTrackById(id);
    mutateProgress((prev) => ({
      ...prev,
      selectedTrackId: id,
      difficulty: tr.defaultDifficulty,
    }));
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: DifficultyId) => {
    mutateProgress((prev) => ({ ...prev, difficulty }));
  }, []);

  const handleSelectTimeOfDay = useCallback((timeOfDay: TimeOfDay) => {
    mutateProgress((prev) => ({ ...prev, timeOfDay }));
  }, []);

  const handleSelectWeather = useCallback((weather: WeatherId) => {
    mutateProgress((prev) => ({ ...prev, weather }));
  }, []);

  const handleSelectLaps = useCallback((selectedLaps: 1 | 3 | 5) => {
    mutateProgress((prev) => ({ ...prev, selectedLaps }));
  }, []);

  const handleUpgradePart = useCallback((part: keyof UpgradeLevels) => {
    mutateProgress((prev) => {
      const lvl = prev.upgrades[part];
      if (lvl >= 5) return prev;
      audioEngine.playBonusChime();
      return {
        ...prev,
        upgrades: { ...prev.upgrades, [part]: lvl + 1 },
      };
    });
  }, []);

  const handleClaimDailyCheckIn = useCallback(() => {
    mutateProgress((prev) => {
      if (prev.claimedToday) return prev;
      audioEngine.playCoinBurst();
      const nextDay = prev.streakDay >= 7 ? 1 : prev.streakDay + 1;
      const bonusUpgrade =
        prev.streakDay === 7 && prev.upgrades.engine < 5
          ? { ...prev.upgrades, engine: prev.upgrades.engine + 1 }
          : prev.upgrades;
      return {
        ...prev,
        lastCheckInDate: getTodayKey(),
        claimedToday: true,
        streakDay: nextDay,
        upgrades: bonusUpgrade,
      };
    });
  }, []);

  const handleClaimMission = useCallback((id: DailyMissionState["id"]) => {
    mutateProgress((prev) => {
      const target = prev.missions.find((m) => m.id === id);
      if (!target || target.claimed || target.progress < target.target) {
        return prev;
      }
      audioEngine.playCoinBurst();
      return {
        ...prev,
        missions: prev.missions.map((m) =>
          m.id === id ? { ...m, claimed: true } : m
        ),
      };
    });
  }, []);

  const handleClaimAllMissionsBonus = useCallback(() => {
    mutateProgress((prev) => {
      const allDone = prev.missions.every((m) => m.progress >= m.target);
      if (!allDone || prev.allMissionsBonusClaimed) return prev;
      audioEngine.playCoinBurst();
      return {
        ...prev,
        allMissionsBonusClaimed: true,
      };
    });
  }, []);

  const handleStartRace = useCallback(() => {
    if (!sceneReady) return;
    audioEngine.init();
    if (progress.weather === "rain") {
      audioEngine.setTrackByIndex(3);
    } else if (progress.timeOfDay === "night") {
      audioEngine.setTrackByIndex(2);
    } else if (progress.selectedTrackId === "north-gali") {
      audioEngine.setTrackByIndex(1);
    } else {
      audioEngine.setTrackByIndex(0);
    }
    setTrackName(audioEngine.getCurrentTrackInfo().title);
    setIsPaused(false);
    setLoadingPct(8);
    setLoadingStatus(LOADING_MESSAGES[0]);
    setRaceSubPhase("loading");
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...makeInitialHud(progress.selectedTrackId),
      phase: "playing",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("playing");
  }, [sceneReady, progress.selectedTrackId, progress.weather, progress.timeOfDay]);

  const handleDismissGuide = useCallback(() => {
    audioEngine.init();
    mutateProgress((prev) => ({
      ...prev,
      seenTrackIntros: prev.seenTrackIntros.includes(prev.selectedTrackId)
        ? prev.seenTrackIntros
        : [...prev.seenTrackIntros, prev.selectedTrackId],
    }));
    setRaceSubPhase("countdown");
    setRunKey((k) => k + 1);
  }, []);

  const handleRestart = useCallback(() => {
    audioEngine.init();
    setIsPaused(false);
    setRaceSubPhase("countdown");
    inputRef.current = {
      left: false,
      right: false,
      accelerate: false,
      brake: false,
      drift: false,
      rearView: false,
      hornPressed: false,
      hornJustPressed: false,
      firePressed: false,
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
    setIsPaused(false);
    setRaceSubPhase("racing");
    setRunKey((k) => k + 1);
    setHud((prev) => ({
      ...makeInitialHud(progress.selectedTrackId),
      phase: "menu",
      bestFareInr: prev.bestFareInr,
      bestDistanceKm: prev.bestDistanceKm,
    }));
    setPhase("menu");
  }, [progress.selectedTrackId]);

  const handleTogglePause = useCallback(() => {
    if (phase === "playing" && raceSubPhase !== "loading" && raceSubPhase !== "guide") {
      setIsPaused((p) => !p);
    }
  }, [phase, raceSubPhase]);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
  }, []);

  const handleGameOver = useCallback((snapshot: HudSnapshot) => {
    setIsPaused(false);
    setHud(snapshot);
    setPhase("gameover");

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
        coinsEarned: 0,
        distanceKm: snapshot.distanceKm,
        stars: snapshot.starsEarned,
        createdAt: Date.now(),
      };

      const nextRanks = [newRank, ...prev.ranks]
        .sort((a, b) => b.fareInr - a.fareInr)
        .slice(0, 10);

      return {
        ...prev,
        missions: nextMissions,
        trackStars: nextStars,
        ranks: nextRanks,
      };
    });
  }, []);

  const handleTouchInput = useCallback(
    (
      key:
        | "left"
        | "right"
        | "accelerate"
        | "brake"
        | "horn"
        | "drift"
        | "fire"
        | "rearView",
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
      if (key === "fire") {
        inputRef.current.firePressed = active;
        return;
      }
      inputRef.current[key] = active;
    },
    []
  );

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
      if (code === "KeyF") inputRef.current.firePressed = true;

      if (code === "Space" && !e.repeat) {
        inputRef.current.hornPressed = true;
        inputRef.current.hornJustPressed = true;
      }

      if (code === "KeyC" && !e.repeat) handleCycleCamera();
      if (code === "KeyM" && !e.repeat) handleToggleMute();
      if (code === "KeyQ" && !e.repeat) handleNextTrack();
      if (code === "Escape" && !e.repeat && phase === "playing") handleTogglePause();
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
      if (code === "KeyF") inputRef.current.firePressed = false;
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
    handleNextTrack,
    handleTogglePause,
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

  const freezeForOverlay =
    isPaused || raceSubPhase === "loading" || raceSubPhase === "guide";

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#070815]">
      <SceneErrorBoundary>
        <KolkataGameScene
          phase={phase}
          isPaused={freezeForOverlay}
          startCountdown={raceSubPhase === "countdown" || raceSubPhase === "racing"}
          autoSpec={selectedAuto}
          autoSwapNonce={autoSwapNonce}
          trackSpec={selectedTrack}
          difficulty={progress.difficulty}
          timeOfDay={progress.timeOfDay}
          weather={progress.weather}
          totalLaps={progress.selectedLaps}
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
        raceSubPhase={raceSubPhase}
        loadingPct={loadingPct}
        loadingStatus={loadingStatus}
        isPaused={isPaused}
        sceneReady={sceneReady}
        streakDay={progress.streakDay}
        claimedToday={progress.claimedToday}
        selectedAuto={selectedAuto}
        selectedAutoIndex={selectedAutoIndex}
        selectedTrack={selectedTrack}
        trackStars={progress.trackStars}
        difficulty={progress.difficulty}
        timeOfDay={progress.timeOfDay}
        weather={progress.weather}
        selectedLaps={progress.selectedLaps}
        activeTab={activeTab}
        missionsCompletedCount={missionsCompletedCount}
        missionsTotalCount={progress.missions.length}
        settings={progress.settings}
        onChangeTab={(tab) => setActiveTab(tab)}
        onCycleAuto={handleCycleAuto}
        onSelectTrack={handleSelectTrack}
        onSelectDifficulty={handleSelectDifficulty}
        onSelectTimeOfDay={handleSelectTimeOfDay}
        onSelectWeather={handleSelectWeather}
        onSelectLaps={handleSelectLaps}
        onOpenDailyCheckIn={() => setDailyModalOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onCycleCamera={handleCycleCamera}
        onToggleMute={handleToggleMute}
        onNextTrack={handleNextTrack}
        trackName={trackName}
        trackToast={trackToast}
        onTogglePause={handleTogglePause}
        onDismissGuide={handleDismissGuide}
        onStartRace={handleStartRace}
        onRestart={handleRestart}
        onReturnHome={handleReturnHome}
        onTouchInput={handleTouchInput}
      />

      {activeTab === "garage" && phase === "menu" && (
        <GarageModal
          selectedAutoId={progress.selectedAutoId}
          upgrades={progress.upgrades}
          onSelectAuto={handleSelectAuto}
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
