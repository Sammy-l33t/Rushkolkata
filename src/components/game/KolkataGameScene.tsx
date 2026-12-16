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
import {
  GamePhase,
  HudAlert,
  HudSnapshot,
  InputState,
  MiniMapPoliceMarker,
  ObstacleKind,
  ZoneId,
} from "@/types/game";
import { KolkataEnvironment } from "./KolkataEnvironment";
import { ObstaclePool } from "./ObstacleModels";
import { PlayerAuto, PlayerAutoVisualRef } from "./PlayerAuto";

interface InnerWorldProps {
  phase: GamePhase;
  startZone: ZoneId;
  bestFareInr: number;
  bestDistanceKm: number;
  inputRef: React.MutableRefObject<InputState>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
}

const InnerWorld: React.FC<InnerWorldProps> = ({
  phase,
  startZone,
  bestFareInr,
  bestDistanceKm,
  inputRef,
  onHudUpdate,
  onGameOver,
}) => {
  const initialWorldDist =
    startZone === "howrah-bridge" ? GAME_CONSTANTS.BRIDGE_SPAWN_M : 0;
  const initialZ = -initialWorldDist;
  const initialZoneSample = getZoneStateAtDistance(initialWorldDist);

  const playerVisualRef = useRef<PlayerAutoVisualRef>({
    x: 0,
    y: initialZoneSample.elevation,
    z: initialZ,
    vx: 0,
    speed: GAME_CONSTANTS.BASE_SPEED,
    slopePitch: initialZoneSample.slopePitch,
    isBoosting: false,
    isBraking: false,
    hornPulse: 0,
  });

  const playerZRef = useRef(initialZ);
  const obstaclesRef = useRef<ObstacleEntity[]>([]);
  const [renderedObstacles, setRenderedObstacles] = useState<ObstacleEntity[]>([]);

  const simRef = useRef({
    x: 0,
    y: initialZoneSample.elevation,
    z: initialZ,
    tripMeters: 0,
    vx: 0,
    speed: GAME_CONSTANTS.BASE_SPEED,
    fareInr: GAME_CONSTANTS.BASE_FARE_INR,
    hornStyleCount: 0,
    nearMissCount: 0,
    challanCount: 0,
    nextSpawnZ: initialZ - 42,
    nextEntityId: 1,
    lastKind: null as ObstacleKind | null,
    lastZone: startZone,
    policeFlash: 0,
    cameraShake: 0,
    camX: 0,
    camY: initialZoneSample.elevation + 3.2,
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
      s.z -= 7.2 * delta;
      const worldDist = Math.max(0, -s.z);
      const zSample = getZoneStateAtDistance(worldDist);
      s.x = Math.sin(state.clock.elapsedTime * 0.52) * 1.15;
      s.y = zSample.elevation;
      playerZRef.current = s.z;
      playerVisualRef.current = {
        x: s.x,
        y: s.y,
        z: s.z,
        vx: Math.cos(state.clock.elapsedTime * 0.52) * 0.6,
        speed: 7.2,
        slopePitch: zSample.slopePitch,
        isBoosting: false,
        isBraking: false,
        hornPulse: 0,
      };
      cam.position.set(s.x * 0.45, s.y + 3.25, s.z + 5.75);
      cam.lookAt(s.x * 0.3, s.y + 1.35, s.z - 9);
      audioEngine.updateEngine(0.2, false, false, false, zSample.zone, zSample.transition);
      return;
    }

    if (phase === "gameover") {
      s.cameraShake = Math.max(0, s.cameraShake - delta * 2.2);
      const sx = (Math.random() - 0.5) * s.cameraShake * 0.55;
      const sy = (Math.random() - 0.5) * s.cameraShake * 0.45;
      cam.position.set(s.camX + sx, s.camY + 0.3 + sy, s.z + 6.4);
      cam.lookAt(s.x, s.y + 1.1, s.z - 5);
      audioEngine.updateEngine(0, false, false, false, s.lastZone, 0);
      return;
    }

    // Active Playing Loop
    const worldDist = Math.max(0, -s.z);
    const zSample = getZoneStateAtDistance(worldDist);
    const { zone, routeStage, transition, zoneProgress, routeProgress, elevation, slopePitch } =
      zSample;
    const elapsedSec = state.clock.elapsedTime;

    if (zone !== s.lastZone) {
      s.lastZone = zone;
      pushAlert(
        zone === "howrah-bridge" ? "Howrah Bridge (Rabindra Setu)" : "North Kolkata Gali",
        zone === "howrah-bridge"
          ? "Watch for Hooghly crosswinds and fast mini-buses"
          : "Narrow lanes, shops, and street crossings",
        "zone"
      );
    }

    // Speed control (W No-Refusal boost, S brake/drift)
    const bridgeBonus = transition * GAME_CONSTANTS.BRIDGE_SPEED_BONUS;
    const distanceScaling = Math.min(5.0, s.tripMeters / 480);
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

    const crosswind = getCrosswindAt(worldDist, elapsedSec, transition);
    s.vx += (steerInput * GAME_CONSTANTS.LATERAL_ACCEL + crosswind * 2.1) * delta;
    s.vx *= Math.exp(-GAME_CONSTANTS.LATERAL_DAMPING * delta);
    s.vx = THREE.MathUtils.clamp(
      s.vx,
      -GAME_CONSTANTS.MAX_LATERAL_SPEED,
      GAME_CONSTANTS.MAX_LATERAL_SPEED
    );

    s.x += s.vx * delta;
    const roadBound = getRoadHalfBound(worldDist);
    if (s.x < -roadBound) {
      s.x = -roadBound;
      s.vx = Math.max(0, s.vx * -0.2);
    } else if (s.x > roadBound) {
      s.x = roadBound;
      s.vx = Math.min(0, s.vx * -0.2);
    }

    const dz = s.speed * delta;
    s.z -= dz;
    s.tripMeters += dz;
    s.y = elevation;
    playerZRef.current = s.z;

    // Fare meter tick
    s.fareInr += dz * GAME_CONSTANTS.FARE_PER_METER * (input.accelerate ? 1.25 : 1);

    // Horn action (Spacebar edge trigger)
    const hornEdge = input.hornPressed && !s.lastHornHandled;
    s.lastHornHandled = input.hornPressed;
    if (hornEdge) {
      audioEngine.playHorn();
      playerVisualRef.current.hornPulse = 1.0;

      let scatteredCount = 0;
      let frozeCount = 0;

      for (const obs of obstaclesRef.current) {
        const ahead = s.z - obs.z;
        if (obs.kind === "street-animal" && !obs.scattered && !obs.frozenByLateHorn) {
          if (ahead > 9 && ahead < 30) {
            // Honked early: scatters cleanly out of the lane!
            obs.scattered = true;
            obs.scatterDir = obs.x >= s.x ? 1 : -1;
            obs.vx = obs.scatterDir * 8.8;
            scatteredCount++;
          } else if (ahead > 0.5 && ahead <= 9) {
            // Honked too late: animal freezes startled in the lane!
            obs.frozenByLateHorn = true;
            frozeCount++;
          }
        } else if (obs.kind === "pedestrian" && !obs.scattered && ahead > 4 && ahead < 26) {
          obs.scattered = true;
          obs.vx = (obs.x >= s.x ? 1 : -1) * 5.2;
        }
      }

      if (scatteredCount > 0) {
        const bonus = scatteredCount * GAME_CONSTANTS.HORN_BONUS_INR;
        s.fareInr += bonus;
        s.hornStyleCount += scatteredCount;
        audioEngine.playBonusChime();
        pushAlert("Horn Okay Please", `+\u20B9${bonus} style bonus`, "bonus");
      } else if (frozeCount > 0) {
        pushAlert("Honked Too Late", "Animal froze in the lane!", "warning");
      }
    } else {
      playerVisualRef.current.hornPulse = Math.max(
        0,
        playerVisualRef.current.hornPulse - delta * 6
      );
    }

    // RPM-linked audio & ambience update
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
    while (s.nextSpawnZ > s.z - 165) {
      const obs = createObstacle(s.nextEntityId++, s.nextSpawnZ, s.lastKind);
      s.lastKind = obs.kind;
      obstaclesRef.current.push(obs);
      s.nextSpawnZ -= getSpawnInterval(Math.max(0, -s.nextSpawnZ));
      poolChanged = true;
    }

    // Simulate obstacles & collisions
    let nearPolice = false;
    let crashReason: string | null = null;
    const policeMarkers: MiniMapPoliceMarker[] = [];

    for (const obs of obstaclesRef.current) {
      const obsDist = Math.max(0, -obs.z);
      const obsSample = getZoneStateAtDistance(obsDist);
      obs.y = obs.ragdollActive ? obs.y : obsSample.elevation;
      const obsBound = getRoadHalfBound(obsDist) + 0.4;

      if (obs.kind === "angry-dadu" || obs.kind === "pedestrian") {
        if (obs.ragdollActive) {
          obs.x += obs.ragdollVx * delta;
          obs.y += obs.ragdollVy * delta;
          obs.ragdollVy -= 26 * delta;
          obs.rotX += obs.ragdollSpin * delta;
          obs.rotZ += obs.ragdollSpin * 0.7 * delta;
          if (obs.y < obsSample.elevation) {
            obs.y = obsSample.elevation;
            obs.ragdollVy *= -0.35;
          }
        } else {
          obs.x += obs.vx * delta;
          if (!obs.scattered) {
            if (obs.x > obsBound) {
              obs.x = obsBound;
              obs.vx = -Math.abs(obs.vx);
            } else if (obs.x < -obsBound) {
              obs.x = -obsBound;
              obs.vx = Math.abs(obs.vx);
            }
          }
        }
      } else if (obs.kind === "ambassador-taxi") {
        obs.z += obs.vz * delta;
        const ahead = s.z - obs.z;
        if (!obs.oncoming && !obs.laneCutTriggered && ahead < 36 && ahead > 4) {
          obs.laneCutTriggered = true;
          audioEngine.playTaxiHorn();
        }
        if (obs.laneCutTriggered) {
          const dxTarget = obs.targetX - obs.x;
          obs.vx = THREE.MathUtils.clamp(dxTarget * 2.5, -4.2, 4.2);
          obs.x += obs.vx * delta;
        }
      } else if (obs.kind === "kolkata-minibus") {
        obs.z += obs.vz * delta;
        const ahead = s.z - obs.z;
        // Mini-buses drift toward the left lane with turn-signal blinks before merging
        if (!obs.oncoming && !obs.laneCutTriggered && ahead < 44 && ahead > 6) {
          obs.laneCutTriggered = true;
        }
        if (obs.laneCutTriggered) {
          const dxTarget = obs.targetX - obs.x;
          obs.vx = THREE.MathUtils.clamp(dxTarget * 1.4, -2.5, 2.5);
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
        obs.y = obsSample.elevation + Math.abs(Math.sin(elapsedSec * 14)) * 0.35;
      }

      const dzRel = obs.z - s.z; // negative = ahead of player

      // Passing Doppler whoosh + Gap Squeeze near-miss bonus on taxis & mini-buses
      if (obs.kind === "ambassador-taxi" || obs.kind === "kolkata-minibus") {
        const latDist = Math.abs(s.x - obs.x);
        const safeHalfW = obs.kind === "kolkata-minibus" ? 1.52 : 1.26;
        const safeHalfL = obs.kind === "kolkata-minibus" ? 3.55 : 2.55;

        if (!obs.whooshPlayed && Math.abs(dzRel) < 2.2 && latDist < 3.6) {
          obs.whooshPlayed = true;
          audioEngine.playPassingWhoosh(obs.kind === "kolkata-minibus");
        }

        if (latDist < safeHalfW && Math.abs(dzRel) < safeHalfL) {
          crashReason =
            obs.kind === "kolkata-minibus"
              ? "Collided with a Blue-and-White Kolkata Mini-Bus"
              : "Collided with a Yellow Hindustan Ambassador Taxi";
          break;
        }

        // Near-miss "Gap Squeeze" bonus when passing very close at high speed
        if (
          !obs.nearMissRewarded &&
          dzRel > safeHalfL &&
          dzRel < safeHalfL + 2.2 &&
          latDist < safeHalfW + 0.82 &&
          s.speed >= 21.5
        ) {
          obs.nearMissRewarded = true;
          s.nearMissCount += 1;
          s.fareInr += GAME_CONSTANTS.NEAR_MISS_BONUS_INR;
          s.cameraShake = Math.max(s.cameraShake, 0.28);
          audioEngine.playBonusChime();
          pushAlert(
            "Gap Squeeze",
            `+\u20B9${GAME_CONSTANTS.NEAR_MISS_BONUS_INR} close pass`,
            "bonus"
          );
        }
      } else if (obs.kind === "police-checkpost") {
        const aheadM = -dzRel;
        if (aheadM > 0 && aheadM < 450 && !obs.resolved) {
          policeMarkers.push({
            id: obs.id,
            routeProgress: obsSample.routeProgress,
            aheadMeters: aheadM,
          });
        }
        if (dzRel < 0 && dzRel > -36 && !obs.resolved) {
          nearPolice = true;
        }
        if (!obs.resolved && Math.abs(dzRel) < 1.15) {
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          if (offsetFromGap > obs.gapHalfWidth - 0.1) {
            crashReason = "Crashed into Kolkata Traffic Police barricade";
            break;
          }
        }
        if (!obs.resolved && dzRel > 0.65) {
          obs.resolved = true;
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          const slowedDown = s.speed <= GAME_CONSTANTS.POLICE_SAFE_SPEED || input.brake;
          const cleanWeave = offsetFromGap <= 0.48;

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
              "Overspeeding past Traffic Police checkpost",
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
          pushAlert("BONK! Angry Dadu", "-\u20B9100 compensation", "warning");
        }
      } else if (obs.kind === "pedestrian") {
        if (!obs.ragdollActive && Math.abs(s.x - obs.x) < 0.75 && Math.abs(dzRel) < 1.15) {
          obs.ragdollActive = true;
          obs.ragdollVy = 8.5;
          obs.ragdollVx = (obs.x >= s.x ? 1 : -1) * 6;
          obs.ragdollSpin = 10;
          s.cameraShake = 0.45;
          s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.55);
          s.fareInr = Math.max(0, s.fareInr - 80);
          audioEngine.playDaduCollision();
          pushAlert("Pedestrian Bumped", "-\u20B980 penalty", "warning");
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
              ? "Blocked by a Kolkata street cow (honk early with Space)"
              : "Tripped over a street dog (honk early with Space)";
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
      y: s.y,
      z: s.z,
      vx: s.vx,
      speed: s.speed,
      slopePitch,
      isBoosting: input.accelerate && !input.brake,
      isBraking: input.brake,
    };

    // Spring-damped chase camera lagging slightly behind lane changes + boost FOV + road jolts
    const targetFov = input.accelerate ? 64 : input.brake ? 52 : 57;
    if (cam instanceof THREE.PerspectiveCamera) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, Math.min(1, delta * 5.5));
      cam.updateProjectionMatrix();
    }

    s.camX = THREE.MathUtils.lerp(s.camX, s.x * 0.65, Math.min(1, delta * 7.5));
    s.camY = THREE.MathUtils.lerp(s.camY, s.y + 3.15, Math.min(1, delta * 8.0));

    const roadJolt = Math.sin(elapsedSec * 23) * (s.speed / 35) * 0.015;
    const shakeX = (Math.random() - 0.5) * s.cameraShake * 0.45;
    const shakeY = (Math.random() - 0.5) * s.cameraShake * 0.35 + roadJolt;
    cam.position.set(s.camX + shakeX, s.camY + shakeY, s.z + 5.65);
    cam.lookAt(s.x * 0.45, s.y + 1.25, s.z - 10.5);

    const buildSnapshot = (nextPhase: GamePhase, reason: string | null): HudSnapshot => {
      const distKm = s.tripMeters / 1000;
      const fareRounded = Math.round(s.fareInr);
      const nextBestFare = Math.max(bestFareInr, fareRounded);
      const nextBestDist = Math.max(bestDistanceKm, distKm);

      const now = performance.now();
      s.alerts = s.alerts.filter((a) => now - a.timestamp < 3200);
      policeMarkers.sort((a, b) => a.aheadMeters - b.aheadMeters);

      return {
        phase: nextPhase,
        fareInr: fareRounded,
        distanceKm: distKm,
        speedKmh: Math.round(s.speed * GAME_CONSTANTS.SPEED_DISPLAY_FACTOR),
        speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
        zone,
        routeStage,
        zoneTransition: transition,
        zoneProgress,
        routeProgress,
        isBoosting: input.accelerate && !input.brake,
        isBraking: input.brake,
        crosswindForce: crosswind,
        hornStyleCount: s.hornStyleCount,
        nearMissCount: s.nearMissCount,
        challanCount: s.challanCount,
        nearPolice,
        policeFlash: s.policeFlash,
        crashReason: reason,
        bestFareInr: nextBestFare,
        bestDistanceKm: nextBestDist,
        policeMarkers: policeMarkers.slice(0, 2),
        alerts: [...s.alerts],
      };
    };

    if (crashReason) {
      s.cameraShake = 0.95;
      audioEngine.playCrash();
      onGameOver(buildSnapshot("gameover", crashReason));
      return;
    }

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
  startZone: ZoneId;
  runKey: number;
  bestFareInr: number;
  bestDistanceKm: number;
  inputRef: React.MutableRefObject<InputState>;
  onSceneReady: () => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
}

export const KolkataGameScene: React.FC<KolkataGameSceneProps> = ({
  phase,
  startZone,
  runKey,
  bestFareInr,
  bestDistanceKm,
  inputRef,
  onSceneReady,
  onHudUpdate,
  onGameOver,
}) => {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 3.2, 5.7], fov: 57, near: 0.2, far: 280 }}
      onCreated={() => onSceneReady()}
      className="block h-full w-full"
    >
      <InnerWorld
        key={`${runKey}-${startZone}`}
        phase={phase}
        startZone={startZone}
        bestFareInr={bestFareInr}
        bestDistanceKm={bestDistanceKm}
        inputRef={inputRef}
        onHudUpdate={onHudUpdate}
        onGameOver={onGameOver}
      />
    </Canvas>
  );
};
