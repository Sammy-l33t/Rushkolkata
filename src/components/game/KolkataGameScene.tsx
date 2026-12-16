"use client";

import React, { useCallback, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { audioEngine } from "@/audio/KolkataAudioEngine";
import { GAME_CONSTANTS } from "@/game/constants";
import {
  createObstacle,
  getRoadHalfBound,
  getSpawnInterval,
  ObstacleEntity,
} from "@/game/obstacleSimulation";
import { getCrosswindAt, getZoneStateAtDistance } from "@/game/zones";
import { GamePhase, HudAlert, HudSnapshot, InputState, ObstacleKind, ZoneId } from "@/types/game";
import { KolkataEnvironment } from "./KolkataEnvironment";
import { ObstaclePool } from "./ObstacleModels";
import { PlayerAuto, PlayerAutoVisualRef } from "./PlayerAuto";

interface InnerWorldProps {
  phase: GamePhase;
  bestFareInr: number;
  bestDistanceKm: number;
  inputRef: React.MutableRefObject<InputState>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
}

const InnerWorld: React.FC<InnerWorldProps> = ({
  phase,
  bestFareInr,
  bestDistanceKm,
  inputRef,
  onHudUpdate,
  onGameOver,
}) => {

  const playerVisualRef = useRef<PlayerAutoVisualRef>({
    x: 0,
    z: 0,
    vx: 0,
    speed: GAME_CONSTANTS.BASE_SPEED,
    isBoosting: false,
    isBraking: false,
    hornPulse: 0,
  });

  const playerZRef = useRef(0);
  const obstaclesRef = useRef<ObstacleEntity[]>([]);
  const [renderedObstacles, setRenderedObstacles] = useState<ObstacleEntity[]>([]);

  // Mutable simulation state (zero GC pressure in frame loop)
  const simRef = useRef({
    x: 0,
    z: 0,
    vx: 0,
    speed: GAME_CONSTANTS.BASE_SPEED,
    fareInr: GAME_CONSTANTS.BASE_FARE_INR,
    hornStyleCount: 0,
    challanCount: 0,
    nextSpawnZ: -38,
    nextEntityId: 1,
    lastKind: null as ObstacleKind | null,
    lastZone: "north-gali" as ZoneId,
    policeFlash: 0,
    cameraShake: 0,
    alerts: [] as HudAlert[],
    nextAlertId: 1,
    hudSyncAccum: 0,
    lastHornHandled: false,
  });

  const pushAlert = useCallback(
    (title: string, detail: string, tone: HudAlert["tone"]) => {
      const s = simRef.current;
      const alert: HudAlert = {
        id: s.nextAlertId++,
        title,
        detail,
        tone,
        timestamp: performance.now(),
      };
      s.alerts = [alert, ...s.alerts].slice(0, 3);
    },
    []
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const s = simRef.current;
    const input = inputRef.current;
    const cam = state.camera;

    // Menu attract-mode gentle cruise
    if (phase === "menu") {
      s.z -= 7.5 * delta;
      s.x = Math.sin(state.clock.elapsedTime * 0.55) * 1.1;
      playerZRef.current = s.z;
      playerVisualRef.current = {
        x: s.x,
        z: s.z,
        vx: Math.cos(state.clock.elapsedTime * 0.55) * 0.6,
        speed: 7.5,
        isBoosting: false,
        isBraking: false,
        hornPulse: 0,
      };
      cam.position.set(s.x * 0.4, 3.3, s.z + 5.8);
      cam.lookAt(s.x * 0.3, 1.35, s.z - 8);
      audioEngine.updateEngine(0.25, false, false, false, "north-gali", 0);
      return;
    }

    if (phase === "gameover") {
      s.cameraShake = Math.max(0, s.cameraShake - delta * 2.2);
      const sx = (Math.random() - 0.5) * s.cameraShake * 0.55;
      const sy = (Math.random() - 0.5) * s.cameraShake * 0.45;
      cam.position.set(s.x * 0.5 + sx, 3.6 + sy, s.z + 6.4);
      cam.lookAt(s.x, 1.1, s.z - 5);
      audioEngine.updateEngine(0, false, false, false, s.lastZone, 0);
      return;
    }

    // Active Playing Loop
    const distMeters = Math.max(0, -s.z);
    const { zone, transition } = getZoneStateAtDistance(distMeters);
    const elapsedSec = state.clock.elapsedTime;

    if (zone !== s.lastZone) {
      s.lastZone = zone;
      pushAlert(
        zone === "howrah-bridge" ? "Howrah Bridge (Rabindra Setu)" : "North Kolkata Gali",
        zone === "howrah-bridge"
          ? "Watch for Hooghly crosswinds and fast traffic"
          : "Narrow lanes, shops, and street crossings",
        "zone"
      );
    }

    // Speed control (W turbo boost, S brake/drift)
    const bridgeBonus = transition * GAME_CONSTANTS.BRIDGE_SPEED_BONUS;
    const distanceScaling = Math.min(5.5, distMeters / 450);
    const targetSpeed = input.brake
      ? GAME_CONSTANTS.BRAKE_SPEED
      : input.accelerate
        ? GAME_CONSTANTS.BOOST_SPEED + bridgeBonus + distanceScaling
        : GAME_CONSTANTS.BASE_SPEED + bridgeBonus + distanceScaling * 0.6;

    const accelRate = input.brake ? 22 : input.accelerate ? 13 : 8;
    s.speed = THREE.MathUtils.lerp(s.speed, targetSpeed, Math.min(1, delta * accelRate));

    // Steering + Howrah Bridge crosswinds
    let steerInput = 0;
    if (input.left) steerInput -= 1;
    if (input.right) steerInput += 1;

    const crosswind = getCrosswindAt(distMeters, elapsedSec, transition);
    s.vx += (steerInput * GAME_CONSTANTS.LATERAL_ACCEL + crosswind * 2.2) * delta;
    s.vx *= Math.exp(-GAME_CONSTANTS.LATERAL_DAMPING * delta);
    s.vx = THREE.MathUtils.clamp(
      s.vx,
      -GAME_CONSTANTS.MAX_LATERAL_SPEED,
      GAME_CONSTANTS.MAX_LATERAL_SPEED
    );

    s.x += s.vx * delta;
    const roadBound = getRoadHalfBound(distMeters);
    if (s.x < -roadBound) {
      s.x = -roadBound;
      s.vx = Math.max(0, s.vx * -0.2);
    } else if (s.x > roadBound) {
      s.x = roadBound;
      s.vx = Math.min(0, s.vx * -0.2);
    }

    const dz = s.speed * delta;
    s.z -= dz;
    playerZRef.current = s.z;

    // Fare meter tick
    s.fareInr += dz * GAME_CONSTANTS.FARE_PER_METER * (input.accelerate ? 1.25 : 1);

    // Horn action (Spacebar edge trigger)
    const hornEdge = input.hornPressed && !s.lastHornHandled;
    s.lastHornHandled = input.hornPressed;
    if (hornEdge) {
      audioEngine.playHorn();
      playerVisualRef.current.hornPulse = 1.0;

      // Scatter any cow or sleeping dog up to 28m ahead
      let scatteredCount = 0;
      for (const obs of obstaclesRef.current) {
        const ahead = s.z - obs.z;
        if (
          obs.kind === "street-animal" &&
          !obs.scattered &&
          ahead > -1.5 &&
          ahead < 28
        ) {
          obs.scattered = true;
          obs.scatterDir = obs.x >= s.x ? 1 : -1;
          obs.vx = obs.scatterDir * 8.5;
          scatteredCount++;
        }
      }
      if (scatteredCount > 0) {
        const bonus = scatteredCount * GAME_CONSTANTS.HORN_BONUS_INR;
        s.fareInr += bonus;
        s.hornStyleCount += scatteredCount;
        audioEngine.playBonusChime();
        pushAlert(
          "Horn Okay Please",
          `+${"\u20B9"}${bonus} style bonus`,
          "bonus"
        );
      }
    } else {
      playerVisualRef.current.hornPulse = Math.max(
        0,
        playerVisualRef.current.hornPulse - delta * 6
      );
    }

    // Update engine & tabla audio
    const speedRatio =
      (s.speed - GAME_CONSTANTS.BRAKE_SPEED) /
      (GAME_CONSTANTS.BOOST_SPEED - GAME_CONSTANTS.BRAKE_SPEED);
    audioEngine.updateEngine(
      speedRatio,
      input.accelerate,
      input.brake,
      true,
      zone,
      transition
    );

    // Spawn obstacles ahead
    let poolChanged = false;
    while (s.nextSpawnZ > s.z - 155) {
      const obs = createObstacle(s.nextEntityId++, s.nextSpawnZ, s.lastKind);
      s.lastKind = obs.kind;
      obstaclesRef.current.push(obs);
      s.nextSpawnZ -= getSpawnInterval(Math.max(0, -s.nextSpawnZ));
      poolChanged = true;
    }

    // Simulate obstacles & collisions
    let nearPolice = false;
    let crashReason: string | null = null;

    for (const obs of obstaclesRef.current) {
      const obsDist = Math.max(0, -obs.z);
      const obsBound = getRoadHalfBound(obsDist) + 0.4;

      if (obs.kind === "angry-dadu") {
        if (obs.ragdollActive) {
          obs.x += obs.ragdollVx * delta;
          obs.y += obs.ragdollVy * delta;
          obs.ragdollVy -= 26 * delta;
          obs.rotX += obs.ragdollSpin * delta;
          obs.rotZ += obs.ragdollSpin * 0.7 * delta;
          if (obs.y < 0) {
            obs.y = 0;
            obs.ragdollVy *= -0.35;
          }
        } else {
          obs.x += obs.vx * delta;
          if (obs.x > obsBound) {
            obs.x = obsBound;
            obs.vx = -Math.abs(obs.vx);
          } else if (obs.x < -obsBound) {
            obs.x = -obsBound;
            obs.vx = Math.abs(obs.vx);
          }
        }
      } else if (obs.kind === "ambassador-taxi") {
        obs.z += obs.vz * delta;
        const ahead = s.z - obs.z;
        if (!obs.laneCutTriggered && ahead < 36 && ahead > 4) {
          obs.laneCutTriggered = true;
          audioEngine.playTaxiHorn();
        }
        if (obs.laneCutTriggered) {
          const dxTarget = obs.targetX - obs.x;
          obs.vx = THREE.MathUtils.clamp(dxTarget * 2.6, -4.4, 4.4);
          obs.x += obs.vx * delta;
        }
      } else if (obs.kind === "tana-rickshaw") {
        obs.z += obs.vz * delta;
        const ahead = s.z - obs.z;
        if (!obs.bellPlayed && ahead < 26 && ahead > 2) {
          obs.bellPlayed = true;
          audioEngine.playTanaBell();
        }
      } else if (obs.kind === "street-animal" && obs.scattered) {
        obs.x += obs.vx * delta;
        obs.y = Math.abs(Math.sin(elapsedSec * 14)) * 0.35;
      }

      // Check collision / checkpost pass
      const dzRel = obs.z - s.z; // negative = ahead of player

      if (obs.kind === "police-checkpost") {
        if (dzRel < 0 && dzRel > -34 && !obs.resolved) {
          nearPolice = true;
        }
        if (!obs.resolved && Math.abs(dzRel) < 1.15) {
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          if (offsetFromGap > obs.gapHalfWidth - 0.1) {
            crashReason = "Crashed into Kolkata Police barricade";
            break;
          }
        }
        // Trigger checkpost evaluation as player clears the checkpost line
        if (!obs.resolved && dzRel > 0.65) {
          obs.resolved = true;
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          const slowedDown = s.speed <= GAME_CONSTANTS.POLICE_SAFE_SPEED || input.brake;
          const cleanWeave = offsetFromGap <= 0.44;

          if (slowedDown) {
            s.fareInr += 50;
            audioEngine.playBonusChime();
            pushAlert("Checkpost Cleared", "+\u20B950 safe speed bonus", "bonus");
          } else if (cleanWeave) {
            s.fareInr += 45;
            audioEngine.playBonusChime();
            pushAlert("Gap Threaded", "+\u20B945 clean weave", "bonus");
          } else {
            s.fareInr = Math.max(0, s.fareInr - GAME_CONSTANTS.CHALLAN_PENALTY_INR);
            s.challanCount += 1;
            s.policeFlash = 1.0;
            audioEngine.playPolicePenalty();
            pushAlert(
              `\u20B9${GAME_CONSTANTS.CHALLAN_PENALTY_INR} Challan`,
              "Overspeeding past Kolkata Police sergeant",
              "penalty"
            );
          }
        }
      } else if (obs.kind === "angry-dadu") {
        if (!obs.ragdollActive && Math.abs(s.x - obs.x) < 0.85 && Math.abs(dzRel) < 1.25) {
          obs.ragdollActive = true;
          obs.ragdollVy = 13.5;
          obs.ragdollVx = (obs.x >= s.x ? 1 : -1) * 8.5;
          obs.ragdollSpin = 16;
          s.cameraShake = 0.72;
          s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.48);
          s.fareInr = Math.max(0, s.fareInr - 100);
          audioEngine.playDaduCollision();
          pushAlert("BONK! Dadu Launched", "-\u20B9100 chai compensation", "warning");
        }
      } else if (obs.kind === "ambassador-taxi") {
        if (Math.abs(s.x - obs.x) < 1.24 && Math.abs(dzRel) < 2.55) {
          crashReason = "Rear-ended a Yellow Ambassador Taxi";
          break;
        }
      } else if (obs.kind === "tana-rickshaw") {
        if (Math.abs(s.x - obs.x) < 0.92 && Math.abs(dzRel) < 1.75) {
          crashReason = "Clipped a hand-pulled Tana Rickshaw";
          break;
        }
      } else if (obs.kind === "street-animal") {
        if (!obs.scattered && Math.abs(s.x - obs.x) < 0.85 && Math.abs(dzRel) < 1.2) {
          crashReason =
            obs.variant === "cow"
              ? "Blocked by a Kolkata street cow (use Spacebar horn)"
              : "Tripped over a sleeping street dog (use Spacebar horn)";
          break;
        }
      }
    }

    // Despawn passed obstacles behind camera
    const beforeLen = obstaclesRef.current.length;
    obstaclesRef.current = obstaclesRef.current.filter((obs) => obs.z < s.z + 18);
    if (obstaclesRef.current.length !== beforeLen || poolChanged) {
      setRenderedObstacles([...obstaclesRef.current]);
    }

    // Decay visual effects
    s.policeFlash = Math.max(0, s.policeFlash - delta * 1.15);
    s.cameraShake = Math.max(0, s.cameraShake - delta * 2.5);

    // Update player visual ref
    playerVisualRef.current = {
      ...playerVisualRef.current,
      x: s.x,
      z: s.z,
      vx: s.vx,
      speed: s.speed,
      isBoosting: input.accelerate && !input.brake,
      isBraking: input.brake,
    };

    // Chase Camera with speed FOV + Dadu/crash trauma shake
    const targetFov = input.accelerate ? 63 : input.brake ? 52 : 57;
    if (cam instanceof THREE.PerspectiveCamera) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, Math.min(1, delta * 6));
      cam.updateProjectionMatrix();
    }

    const shakeX = (Math.random() - 0.5) * s.cameraShake * 0.45;
    const shakeY = (Math.random() - 0.5) * s.cameraShake * 0.35;
    cam.position.set(s.x * 0.62 + shakeX, 3.25 + shakeY, s.z + 5.7);
    cam.lookAt(s.x * 0.45, 1.25, s.z - 9.5);

    const buildSnapshot = (nextPhase: GamePhase, reason: string | null): HudSnapshot => {
      const distKm = distMeters / 1000;
      const fareRounded = Math.round(s.fareInr);
      const nextBestFare = Math.max(bestFareInr, fareRounded);
      const nextBestDist = Math.max(bestDistanceKm, distKm);

      const now = performance.now();
      s.alerts = s.alerts.filter((a) => now - a.timestamp < 3200);

      return {
        phase: nextPhase,
        fareInr: fareRounded,
        distanceKm: distKm,
        speedKmh: Math.round(s.speed * GAME_CONSTANTS.SPEED_DISPLAY_FACTOR),
        speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
        zone,
        zoneTransition: transition,
        isBoosting: input.accelerate && !input.brake,
        isBraking: input.brake,
        crosswindForce: crosswind,
        hornStyleCount: s.hornStyleCount,
        challanCount: s.challanCount,
        nearPolice,
        policeFlash: s.policeFlash,
        crashReason: reason,
        bestFareInr: nextBestFare,
        bestDistanceKm: nextBestDist,
        alerts: [...s.alerts],
      };
    };

    if (crashReason) {
      s.cameraShake = 0.95;
      audioEngine.playCrash();
      onGameOver(buildSnapshot("gameover", crashReason));
      return;
    }

    // Throttle React HUD updates to ~20Hz
    s.hudSyncAccum += delta;
    if (s.hudSyncAccum >= 0.05) {
      s.hudSyncAccum = 0;
      onHudUpdate(buildSnapshot("playing", null));
    }
  });

  return (
    <>
      <KolkataEnvironment playerZRef={playerZRef} />
      <PlayerAuto visualRef={playerVisualRef} />
      <ObstaclePool obstacles={renderedObstacles} />
    </>
  );
};

interface KolkataGameSceneProps {
  phase: GamePhase;
  runKey: number;
  bestFareInr: number;
  bestDistanceKm: number;
  inputRef: React.MutableRefObject<InputState>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
}

export const KolkataGameScene: React.FC<KolkataGameSceneProps> = ({
  phase,
  runKey,
  bestFareInr,
  bestDistanceKm,
  inputRef,
  onHudUpdate,
  onGameOver,
}) => {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 3.25, 5.7], fov: 57, near: 0.2, far: 260 }}
      className="h-full w-full block"
    >
      <InnerWorld
        key={runKey}
        phase={phase}
        bestFareInr={bestFareInr}
        bestDistanceKm={bestDistanceKm}
        inputRef={inputRef}
        onHudUpdate={onHudUpdate}
        onGameOver={onGameOver}
      />
    </Canvas>
  );
};
