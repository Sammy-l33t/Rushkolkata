"use client";

import React, { useCallback, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { audioEngine } from "@/audio/KolkataAudioEngine";
import { AutoSpec } from "@/data/autos";
import { GameSettings, UpgradeLevels } from "@/data/playerProgress";
import { DIFFICULTY_PRESETS, TrackSpec } from "@/data/tracks";
import { GAME_CONSTANTS } from "@/game/constants";
import {
  createObstacle,
  getRoadHalfBound,
  getSpawnInterval,
  ObstacleEntity,
} from "@/game/obstacleSimulation";
import { getCrosswindAt, getZoneStateAtDistance } from "@/game/zones";
import {
  DifficultyId,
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
  isPaused: boolean;
  autoSpec: AutoSpec;
  autoSwapNonce: number;
  trackSpec: TrackSpec;
  difficulty: DifficultyId;
  upgrades: UpgradeLevels;
  settings: GameSettings;
  bestFareInr: number;
  bestDistanceKm: number;
  inputRef: React.MutableRefObject<InputState>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
}

function getGuideCallout(
  event: "start" | "bridge" | "park" | "nitro",
  settings: GameSettings
): string {
  const persona = settings.guidePersona === "dada" ? "Dada" : "Didi";
  if (settings.guideLanguage === "Bengali") {
    if (event === "start") return `${persona}: চলো, নো রিফিউজাল!`;
    if (event === "bridge") return `${persona}: হাওড়া ব্রিজ সামনে, সাবধানে!`;
    if (event === "park") return `${persona}: পার্ক স্ট্রিট নাইট রাশ!`;
    return `${persona}: নাইট্রো বুস্ট অন!`;
  }
  if (settings.guideLanguage === "Hindi") {
    if (event === "start") return `${persona}: Chalo bhai, No Refusal!`;
    if (event === "bridge") return `${persona}: Howrah Bridge par tez hawa hai!`;
    if (event === "park") return `${persona}: Park Street neon stretch!`;
    return `${persona}: Full nitro boost!`;
  }
  if (settings.guideLanguage === "English") {
    if (event === "start") return `${persona}: Green light! Push the throttle!`;
    if (event === "bridge") return `${persona}: Watch the Hooghly crosswinds!`;
    if (event === "park") return `${persona}: Park Street neon stretch ahead!`;
    return `${persona}: N2O boost engaged!`;
  }
  // Auto · Banglish
  if (event === "start") return `${persona}: Cholo guru, No Refusal!`;
  if (event === "bridge") return `${persona}: Howrah Bridge eshe geche, hawa samlao!`;
  if (event === "park") return `${persona}: Park Street neon rush!`;
  return `${persona}: Full N2O boost dada!`;
}

const InnerWorld: React.FC<InnerWorldProps> = ({
  phase,
  isPaused,
  autoSpec,
  autoSwapNonce,
  trackSpec,
  difficulty,
  upgrades,
  settings,
  bestFareInr,
  bestDistanceKm,
  inputRef,
  onHudUpdate,
  onGameOver,
}) => {
  const initialWorldDist = trackSpec.startDistanceMeters;
  const initialZ = -initialWorldDist;
  const initialZoneSample = getZoneStateAtDistance(initialWorldDist);

  const maxArmour = autoSpec.stats.armour >= 85 ? 2 : 1;

  const playerVisualRef = useRef<PlayerAutoVisualRef>({
    x: 0,
    y: initialZoneSample.elevation,
    z: initialZ,
    vx: 0,
    speed: 0,
    slopePitch: initialZoneSample.slopePitch,
    isBoosting: false,
    isBraking: false,
    isDrifting: false,
    hornPulse: 0,
    showcaseSpin: 0,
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
    nitroCharge: 60,
    nitroCollectedThisRun: 0,
    armourLeft: maxArmour,
    invulnTimer: 0,
    hornStyleCount: 0,
    nearMissCount: 0,
    challanCount: 0,
    nextSpawnZ: initialZ - 42,
    nextEntityId: 1,
    lastKind: null as ObstacleKind | null,
    lastZone: initialZoneSample.zone as ZoneId,
    policeFlash: 0,
    cameraShake: 0,
    camX: 0,
    camY: initialZoneSample.elevation + 3.2,
    alerts: [] as HudAlert[],
    nextAlertId: 1,
    hudSyncAccum: 0,
    lastHornHandled: false,
    lapStartTime: 0,
    elapsedRaceSec: 0,
    fpsFrames: 0,
    fpsAccum: 0,
    currentFps: 60,
    lastSwapNonce: autoSwapNonce,
    startCalloutSent: false,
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

    // FPS meter
    s.fpsFrames += 1;
    s.fpsAccum += rawDelta;
    if (s.fpsAccum >= 0.45) {
      s.currentFps = Math.round(s.fpsFrames / s.fpsAccum);
      s.fpsFrames = 0;
      s.fpsAccum = 0;
    }

    // Menu Live 3D Showcase on Checkered Starting Grid
    if (phase === "menu") {
      if (s.lastSwapNonce !== autoSwapNonce) {
        s.lastSwapNonce = autoSwapNonce;
        playerVisualRef.current.showcaseSpin = 1.0;
      }
      if (playerVisualRef.current.showcaseSpin > 0) {
        playerVisualRef.current.showcaseSpin = Math.max(
          0,
          playerVisualRef.current.showcaseSpin - delta * 2.1
        );
      }

      const worldDist = trackSpec.startDistanceMeters;
      const zSample = getZoneStateAtDistance(worldDist);
      s.z = -worldDist;
      s.x = 0;
      s.y = zSample.elevation;
      playerZRef.current = s.z;

      playerVisualRef.current = {
        ...playerVisualRef.current,
        x: 0,
        y: s.y,
        z: s.z,
        vx: 0,
        speed: 0,
        slopePitch: zSample.slopePitch,
        isBoosting: false,
        isBraking: false,
        isDrifting: false,
        hornPulse: 0,
      };

      // Gently orbit front-three-quarter camera around selected auto on the grid
      const t = state.clock.elapsedTime;
      const orbitX = Math.sin(t * 0.42) * 1.45 - 0.85;
      const orbitY = s.y + 1.95 + Math.sin(t * 0.65) * 0.12;
      const orbitZ = s.z - 4.35 + Math.cos(t * 0.38) * 0.3;
      cam.position.set(orbitX, orbitY, orbitZ);
      cam.lookAt(0, s.y + 0.72, s.z + 0.45);
      if (cam instanceof THREE.PerspectiveCamera) {
        cam.fov = 52;
        cam.updateProjectionMatrix();
      }
      audioEngine.updateEngine(0.15, false, false, false, zSample.zone, zSample.bridgeFactor);
      return;
    }

    if (phase === "playing" && isPaused) {
      audioEngine.updateEngine(0.1, false, false, false, s.lastZone, 0);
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

    // Active Race Simulation
    s.elapsedRaceSec += delta;
    if (!s.startCalloutSent) {
      s.startCalloutSent = true;
      pushAlert(trackSpec.name, getGuideCallout("start", settings), "zone");
    }

    if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - delta);

    const diffCfg = DIFFICULTY_PRESETS[difficulty];
    const worldDist = Math.max(0, -s.z);
    const zSample = getZoneStateAtDistance(worldDist);
    const {
      zone,
      routeStage,
      bridgeFactor,
      zoneProgress,
      routeProgress,
      elevation,
      slopePitch,
    } = zSample;
    const elapsedSec = state.clock.elapsedTime;

    if (zone !== s.lastZone) {
      s.lastZone = zone;
      if (zone === "howrah-bridge") {
        pushAlert("Howrah Bridge", getGuideCallout("bridge", settings), "zone");
      } else if (zone === "park-street") {
        pushAlert("Park Street & Esplanade", getGuideCallout("park", settings), "zone");
      } else {
        pushAlert("North Kolkata Gali", "Tight lanes and shop fronts ahead", "zone");
      }
    }

    // Auto Stats + Garage Upgrade Multipliers
    const speedBonus =
      ((autoSpec.stats.topSpeed - 55) / 45) * 6.5 + upgrades.engine * 0.9;
    const accelBonus =
      ((autoSpec.stats.acceleration - 55) / 45) * 4.5 + upgrades.engine * 0.65;
    const handlingBonus =
      ((autoSpec.stats.handling - 55) / 45) * 9.0 + upgrades.tyres * 1.4;
    const nitroDrainRate = Math.max(12, 26 - upgrades.exhaust * 2.4);

    // Touch auto-gas support
    const wantsGas =
      input.accelerate || (settings.touchMode === "auto-gas" && !input.brake);
    const usingNitro = input.hornPressed && s.nitroCharge > 4;

    if (usingNitro) {
      s.nitroCharge = Math.max(0, s.nitroCharge - nitroDrainRate * delta);
    } else {
      s.nitroCharge = Math.min(100, s.nitroCharge + (4.5 + upgrades.exhaust * 0.9) * delta);
    }

    const bridgeBonus = bridgeFactor * GAME_CONSTANTS.BRIDGE_SPEED_BONUS;
    const distanceScaling = Math.min(4.5, s.tripMeters / 520);
    const baseTop = GAME_CONSTANTS.BASE_SPEED + speedBonus * 0.55;
    const boostTop =
      GAME_CONSTANTS.BOOST_SPEED + speedBonus + (usingNitro ? 5.5 : 0);

    const targetSpeed = input.brake
      ? GAME_CONSTANTS.BRAKE_SPEED
      : wantsGas || usingNitro
        ? boostTop + bridgeBonus + distanceScaling
        : baseTop + bridgeBonus + distanceScaling * 0.5;

    const accelRate = input.brake ? 22 : (wantsGas ? 12 : 8) + accelBonus * 0.45;
    s.speed = THREE.MathUtils.lerp(s.speed, targetSpeed, Math.min(1, delta * accelRate));

    // Steering + Drift + Crosswind
    let steerInput = 0;
    if (input.left) steerInput -= 1;
    if (input.right) steerInput += 1;

    const driftMul = input.drift ? 1.28 : 1.0;
    const crosswind = getCrosswindAt(worldDist, elapsedSec, bridgeFactor);
    s.vx +=
      (steerInput * (GAME_CONSTANTS.LATERAL_ACCEL + handlingBonus) * driftMul +
        crosswind * 2.0) *
      delta;
    s.vx *= Math.exp(-GAME_CONSTANTS.LATERAL_DAMPING * delta);
    s.vx = THREE.MathUtils.clamp(
      s.vx,
      -GAME_CONSTANTS.MAX_LATERAL_SPEED * driftMul,
      GAME_CONSTANTS.MAX_LATERAL_SPEED * driftMul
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

    s.fareInr += dz * GAME_CONSTANTS.FARE_PER_METER * (wantsGas ? 1.25 : 1);

    // Spacebar Horn + Nitro Burst
    const hornEdge = input.hornPressed && !s.lastHornHandled;
    s.lastHornHandled = input.hornPressed;
    if (hornEdge) {
      audioEngine.playHorn();
      if (s.nitroCharge > 12) audioEngine.playNitroBoost();
      playerVisualRef.current.hornPulse = 1.0;

      let scatteredCount = 0;
      let frozeCount = 0;
      for (const obs of obstaclesRef.current) {
        const ahead = s.z - obs.z;
        if (obs.kind === "street-animal" && !obs.scattered && !obs.frozenByLateHorn) {
          if (ahead > 9 && ahead < 30) {
            obs.scattered = true;
            obs.scatterDir = obs.x >= s.x ? 1 : -1;
            obs.vx = obs.scatterDir * 8.8;
            scatteredCount++;
          } else if (ahead > 0.5 && ahead <= 9) {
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

    const speedRatio =
      (s.speed - GAME_CONSTANTS.BRAKE_SPEED) /
      (GAME_CONSTANTS.BOOST_SPEED - GAME_CONSTANTS.BRAKE_SPEED);
    audioEngine.updateEngine(
      speedRatio,
      wantsGas || usingNitro,
      input.brake,
      true,
      zone,
      bridgeFactor
    );

    // Spawn obstacles ahead
    let poolChanged = false;
    while (s.nextSpawnZ > s.z - 165) {
      const obs = createObstacle(s.nextEntityId++, s.nextSpawnZ, s.lastKind, difficulty);
      s.lastKind = obs.kind;
      obstaclesRef.current.push(obs);
      s.nextSpawnZ -= getSpawnInterval(Math.max(0, -s.nextSpawnZ), difficulty);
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

      const dzRel = obs.z - s.z;

      if (obs.kind === "nitro-canister") {
        if (!obs.collected && Math.abs(s.x - obs.x) < 1.05 && Math.abs(dzRel) < 1.4) {
          obs.collected = true;
          s.nitroCharge = Math.min(100, s.nitroCharge + 38);
          s.nitroCollectedThisRun += 1;
          s.fareInr += GAME_CONSTANTS.NITRO_COIN_BONUS;
          audioEngine.playNitroBoost();
          pushAlert("N2O Canister", getGuideCallout("nitro", settings), "bonus");
        }
      } else if (obs.kind === "ambassador-taxi" || obs.kind === "kolkata-minibus") {
        const latDist = Math.abs(s.x - obs.x);
        const safeHalfW = obs.kind === "kolkata-minibus" ? 1.52 : 1.26;
        const safeHalfL = obs.kind === "kolkata-minibus" ? 3.55 : 2.55;

        if (!obs.whooshPlayed && Math.abs(dzRel) < 2.2 && latDist < 3.6) {
          obs.whooshPlayed = true;
          audioEngine.playPassingWhoosh(obs.kind === "kolkata-minibus");
        }

        if (s.invulnTimer <= 0 && latDist < safeHalfW && Math.abs(dzRel) < safeHalfL) {
          if (s.armourLeft > 1) {
            s.armourLeft -= 1;
            s.invulnTimer = 1.6;
            s.speed = GAME_CONSTANTS.BRAKE_SPEED;
            s.cameraShake = 0.8;
            audioEngine.playCrash();
            pushAlert("Bullbar Armour Saved You!", "1 armour remaining", "warning");
          } else {
            crashReason =
              obs.kind === "kolkata-minibus"
                ? "Collided with a Blue-and-White Kolkata Mini-Bus"
                : "Collided with a Yellow Hindustan Ambassador Taxi";
            break;
          }
        }

        if (
          !obs.nearMissRewarded &&
          dzRel > safeHalfL &&
          dzRel < safeHalfL + 2.2 &&
          latDist < safeHalfW + 0.85 &&
          s.speed >= 21.0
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
        if (s.invulnTimer <= 0 && !obs.resolved && Math.abs(dzRel) < 1.15) {
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          if (offsetFromGap > obs.gapHalfWidth - 0.1) {
            if (s.armourLeft > 1) {
              s.armourLeft -= 1;
              s.invulnTimer = 1.6;
              obs.resolved = true;
              s.cameraShake = 0.75;
              audioEngine.playCrash();
              pushAlert("Barricade Smashed!", "Armour absorbed the hit", "warning");
            } else {
              crashReason = "Crashed into Kolkata Traffic Police barricade";
              break;
            }
          }
        }
        if (!obs.resolved && dzRel > 0.65) {
          obs.resolved = true;
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          const slowedDown = s.speed <= GAME_CONSTANTS.POLICE_SAFE_SPEED || input.brake;
          const cleanWeave = offsetFromGap <= 0.5 / diffCfg.gapStrictness;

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
        if (s.invulnTimer <= 0 && Math.abs(s.x - obs.x) < 0.92 && Math.abs(dzRel) < 1.75) {
          crashReason = "Clipped a hand-pulled Tana Rickshaw";
          break;
        }
      } else if (obs.kind === "street-animal") {
        if (
          s.invulnTimer <= 0 &&
          !obs.scattered &&
          Math.abs(s.x - obs.x) < 0.85 &&
          Math.abs(dzRel) < 1.2
        ) {
          crashReason =
            obs.variant === "cow"
              ? "Blocked by a Kolkata street cow (honk early with Space)"
              : "Tripped over a street dog (honk early with Space)";
          break;
        }
      }
    }

    const beforeLen = obstaclesRef.current.length;
    obstaclesRef.current = obstaclesRef.current.filter((obs) => obs.z < s.z + 18);
    if (obstaclesRef.current.length !== beforeLen || poolChanged) {
      setRenderedObstacles([...obstaclesRef.current]);
    }

    s.policeFlash = Math.max(0, s.policeFlash - delta * 1.15);
    s.cameraShake = Math.max(0, s.cameraShake - delta * 2.5);

    playerVisualRef.current = {
      ...playerVisualRef.current,
      x: s.x,
      y: s.y,
      z: s.z,
      vx: s.vx,
      speed: s.speed,
      slopePitch,
      isBoosting: wantsGas || usingNitro,
      isBraking: input.brake,
      isDrifting: input.drift,
    };

    // Camera modes: Low / Normal / High / Roof + B Rear View
    const camOffsets = {
      low: { y: 1.95, z: 4.5, lookY: 1.05, fov: 62 },
      normal: { y: 3.15, z: 5.65, lookY: 1.25, fov: 57 },
      high: { y: 4.65, z: 7.4, lookY: 1.1, fov: 55 },
      roof: { y: 1.78, z: -0.2, lookY: 1.25, fov: 68 },
    }[settings.cameraMode];

    const boostFovAdd = wantsGas || usingNitro ? 6 : input.brake ? -4 : 0;
    if (cam instanceof THREE.PerspectiveCamera) {
      cam.fov = THREE.MathUtils.lerp(
        cam.fov,
        camOffsets.fov + boostFovAdd,
        Math.min(1, delta * 5.5)
      );
      cam.updateProjectionMatrix();
    }

    const followFactor = settings.cameraMode === "roof" ? 1.0 : 0.65;
    s.camX = THREE.MathUtils.lerp(s.camX, s.x * followFactor, Math.min(1, delta * 9));
    s.camY = THREE.MathUtils.lerp(s.camY, s.y + camOffsets.y, Math.min(1, delta * 8.5));

    const roadJolt = Math.sin(elapsedSec * 23) * (s.speed / 35) * 0.014;
    const shakeX = (Math.random() - 0.5) * s.cameraShake * 0.45;
    const shakeY = (Math.random() - 0.5) * s.cameraShake * 0.35 + roadJolt;

    if (input.rearView) {
      cam.position.set(s.x * 0.7, s.y + 2.4, s.z - 5.2);
      cam.lookAt(s.x, s.y + 1.1, s.z + 8);
    } else {
      cam.position.set(s.camX + shakeX, s.camY + shakeY, s.z + camOffsets.z);
      cam.lookAt(s.x * (settings.cameraMode === "roof" ? 0.95 : 0.45), s.y + camOffsets.lookY, s.z - 11.5);
    }

    // Lap computation & Race Finish
    const totalTrackMeters = trackSpec.lapLengthMeters * trackSpec.defaultLaps;
    const currentLap = Math.min(
      trackSpec.defaultLaps,
      Math.floor(s.tripMeters / trackSpec.lapLengthMeters) + 1
    );
    const raceFinished = s.tripMeters >= totalTrackMeters;
    const progressRatio = Math.min(1, s.tripMeters / Math.max(1, totalTrackMeters));
    const speedFactor = Math.min(1, Math.max(0, (s.speed - 14) / 22));
    const overtakesBoost = Math.min(3, Math.floor((s.nearMissCount + s.nitroCollectedThisRun) / 2));
    const racePosition = Math.max(
      1,
      Math.min(8, Math.round(8 - progressRatio * 5.2 - speedFactor * 1.4 - overtakesBoost * 0.45))
    );

    const buildSnapshot = (
      nextPhase: GamePhase,
      reason: string | null,
      finished: boolean
    ): HudSnapshot => {
      const distKm = s.tripMeters / 1000;
      const fareRounded = Math.round(s.fareInr);
      const coinsEarned = Math.round(
        (fareRounded * 0.65 + (finished ? 180 : 0)) * diffCfg.rewardMultiplier
      );
      const stars = !finished
        ? 0
        : s.challanCount === 0 && s.nearMissCount >= 2
          ? 3
          : s.challanCount <= 1
            ? 2
            : 1;

      const now = performance.now();
      s.alerts = s.alerts.filter((a) => now - a.timestamp < 3200);
      policeMarkers.sort((a, b) => a.aheadMeters - b.aheadMeters);

      return {
        phase: nextPhase,
        fareInr: fareRounded,
        coinsEarned,
        distanceKm: distKm,
        lap: currentLap,
        totalLaps: trackSpec.defaultLaps,
        lapTimeSec: s.elapsedRaceSec,
        racePosition,
        totalRacers: 8,
        speedKmh: Math.round(s.speed * GAME_CONSTANTS.SPEED_DISPLAY_FACTOR),
        speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
        nitroCharge: Math.round(s.nitroCharge),
        nitroCollectedThisRun: s.nitroCollectedThisRun,
        armourLeft: s.armourLeft,
        maxArmour,
        fps: s.currentFps,
        zone,
        routeStage,
        zoneTransition: bridgeFactor,
        zoneProgress,
        routeProgress,
        isBoosting: wantsGas || usingNitro,
        isBraking: input.brake,
        isDrifting: input.drift,
        crosswindForce: crosswind,
        hornStyleCount: s.hornStyleCount,
        nearMissCount: s.nearMissCount,
        challanCount: s.challanCount,
        nearPolice,
        policeFlash: s.policeFlash,
        raceFinished: finished,
        starsEarned: stars,
        crashReason: reason,
        bestFareInr: Math.max(bestFareInr, fareRounded),
        bestDistanceKm: Math.max(bestDistanceKm, distKm),
        policeMarkers: policeMarkers.slice(0, 2),
        alerts: [...s.alerts],
      };
    };

    if (raceFinished) {
      audioEngine.playCoinBurst();
      onGameOver(buildSnapshot("gameover", null, true));
      return;
    }

    if (crashReason) {
      s.cameraShake = 0.95;
      audioEngine.playCrash();
      onGameOver(buildSnapshot("gameover", crashReason, false));
      return;
    }

    s.hudSyncAccum += delta;
    if (s.hudSyncAccum >= 0.05) {
      s.hudSyncAccum = 0;
      onHudUpdate(buildSnapshot("playing", null, false));
    }
  });

  return (
    <>
      <KolkataEnvironment
        playerZRef={playerZRef}
        phase={phase}
        skyLighting={settings.skyLighting}
        highDetail={settings.highDetail}
        gridBaseZ={-trackSpec.startDistanceMeters}
      />
      <PlayerAuto visualRef={playerVisualRef} autoSpec={autoSpec} />
      <ObstaclePool obstacles={renderedObstacles} />
    </>
  );
};

interface KolkataGameSceneProps {
  phase: GamePhase;
  isPaused: boolean;
  autoSpec: AutoSpec;
  autoSwapNonce: number;
  trackSpec: TrackSpec;
  difficulty: DifficultyId;
  upgrades: UpgradeLevels;
  settings: GameSettings;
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
  isPaused,
  autoSpec,
  autoSwapNonce,
  trackSpec,
  difficulty,
  upgrades,
  settings,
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
      shadows={settings.highDetail}
      dpr={settings.highDetail ? [1, 2] : [1, 1.25]}
      camera={{ position: [-0.85, 2.0, -4.3], fov: 52, near: 0.2, far: 280 }}
      onCreated={() => onSceneReady()}
      className="block h-full w-full"
    >
      <InnerWorld
        key={`${runKey}-${trackSpec.id}`}
        phase={phase}
        isPaused={isPaused}
        autoSpec={autoSpec}
        autoSwapNonce={autoSwapNonce}
        trackSpec={trackSpec}
        difficulty={difficulty}
        upgrades={upgrades}
        settings={settings}
        bestFareInr={bestFareInr}
        bestDistanceKm={bestDistanceKm}
        inputRef={inputRef}
        onHudUpdate={onHudUpdate}
        onGameOver={onGameOver}
      />
    </Canvas>
  );
};
