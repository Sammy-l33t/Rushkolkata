"use client";

import React, { useRef, useState } from "react";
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
import {
  createInitialRivals,
  FireProjectile,
  ParticleItem,
  RivalRacer,
} from "@/game/rivals";
import { getCrosswindAt, getZoneStateAtDistance } from "@/game/zones";
import {
  DifficultyId,
  GamePhase,
  HudAlert,
  HudSnapshot,
  InputState,
  MiniMapPoliceMarker,
  ObstacleKind,
  TimeOfDay,
  WeatherId,
  ZoneId,
} from "@/types/game";
import { KolkataEnvironment } from "./KolkataEnvironment";
import { ObstaclePool } from "./ObstacleModels";
import { PlayerAuto, PlayerAutoVisualRef } from "./PlayerAuto";
import { CombatAndEffectsPool, RivalRacersPool } from "./RivalRacers";

interface InnerWorldProps {
  phase: GamePhase;
  isPaused: boolean;
  startCountdown: boolean;
  autoSpec: AutoSpec;
  autoSwapNonce: number;
  trackSpec: TrackSpec;
  difficulty: DifficultyId;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
  totalLaps: number;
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
  if (event === "start") return `${persona}: Cholo guru, No Refusal!`;
  if (event === "bridge") return `${persona}: Howrah Bridge eshe geche, hawa samlao!`;
  if (event === "park") return `${persona}: Park Street neon rush!`;
  return `${persona}: Full N2O boost dada!`;
}

function spawnParticleInPool(
  pool: ParticleItem[],
  kind: "smoke" | "spark",
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  scale = 1
) {
  for (let i = 0; i < pool.length; i++) {
    if (!pool[i].active) {
      pool[i].active = true;
      pool[i].kind = kind;
      pool[i].x = x;
      pool[i].y = y;
      pool[i].z = z;
      pool[i].vx = vx;
      pool[i].vy = vy;
      pool[i].vz = vz;
      pool[i].maxLife = kind === "smoke" ? 0.55 : 0.35;
      pool[i].life = pool[i].maxLife;
      pool[i].scale = scale;
      return;
    }
  }
}

function pushHudAlert(
  s: { alerts: HudAlert[]; nextAlertId: number },
  title: string,
  detail: string,
  tone: HudAlert["tone"]
) {
  const alert: HudAlert = {
    id: s.nextAlertId++,
    title,
    detail,
    tone,
    timestamp: performance.now(),
  };
  s.alerts = [alert, ...s.alerts].slice(0, 3);
}

const InnerWorld: React.FC<InnerWorldProps> = ({
  phase,
  isPaused,
  startCountdown,
  autoSpec,
  autoSwapNonce,
  trackSpec,
  difficulty,
  timeOfDay,
  weather,
  totalLaps,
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

  const maxArmour = autoSpec.stats.armour >= 85 ? 3 : 2;
  const targetTimeSec = Math.round(
    (trackSpec.lapLengthMeters * totalLaps) / 22.5
  );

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
    isFiring: false,
    throttleRatio: 0.25,
    isWetOrNight: timeOfDay === "night" || weather === "rain",
    hornPulse: 0,
    showcaseSpin: 0,
  });

  const playerZRef = useRef(initialZ);
  const rivalsGroupRef = useRef<THREE.Group | null>(null);
  const boltsGroupRef = useRef<THREE.Group | null>(null);
  const particlesGroupRef = useRef<THREE.Group | null>(null);
  const obstaclesRef = useRef<ObstacleEntity[]>([]);
  const [renderedObstacles, setRenderedObstacles] = useState<ObstacleEntity[]>([]);

  const projVecRef = useRef(new THREE.Vector3());

  const simRef = useRef({
    rivals: createInitialRivals(initialZ, difficulty) as RivalRacer[],
    bolts: Array.from({ length: 12 }, (_, i) => ({
      id: i,
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      ttl: 0,
    })) as FireProjectile[],
    particles: Array.from({ length: 48 }, () => ({
      active: false,
      kind: "smoke" as const,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      scale: 1,
    })) as ParticleItem[],
    x: 0,
    y: initialZoneSample.elevation,
    z: initialZ,
    tripMeters: 0,
    vx: 0,
    speed: 0,
    fareInr: GAME_CONSTANTS.BASE_FARE_INR,
    nitroCharge: 75,
    nitroCollectedThisRun: 0,
    fireAmmo: 6,
    wrecksCount: 0,
    armourLeft: maxArmour,
    invulnTimer: 0,
    hornStyleCount: 0,
    nearMissCount: 0,
    challanCount: 0,
    nextSpawnZ: initialZ - 48,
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
    lastFireHandled: false,
    smokeCooldown: 0,
    countdownTimer: startCountdown ? 3.2 : -1,
    lastBeepStep: 4,
    elapsedRaceSec: 0,
    fpsFrames: 0,
    fpsAccum: 0,
    currentFps: 60,
    lastSwapNonce: autoSwapNonce,
    startCalloutSent: false,
  });

  useFrame((state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const s = simRef.current;
    const input = inputRef.current;
    const cam = state.camera;

    const syncThreePools = () => {
      if (rivalsGroupRef.current) {
        rivalsGroupRef.current.children.forEach((obj, idx) => {
          const rival = s.rivals[idx];
          if (!rival) return;
          const { slopePitch } = getZoneStateAtDistance(Math.max(0, -rival.z));
          obj.position.set(rival.x, rival.y, rival.z);
          obj.rotation.set(slopePitch, rival.spinAngle, 0);
          const bodyObj = obj.children[1];
          if (bodyObj) {
            bodyObj.rotation.z = THREE.MathUtils.clamp(-rival.vx * 0.04, -0.22, 0.22);
          }
          const windObj = obj.children[2];
          if (windObj) {
            windObj.visible = rival.slipstreamActive && rival.wreckedTimer <= 0;
            windObj.children.forEach((wChild, wi) => {
              wChild.position.z = 1.6 + ((state.clock.elapsedTime * 14 + wi * 1.4) % 4.5);
            });
          }
        });
      }

      if (boltsGroupRef.current) {
        boltsGroupRef.current.children.forEach((obj, idx) => {
          const b = s.bolts[idx];
          if (!b || !b.active) {
            obj.visible = false;
          } else {
            obj.visible = true;
            obj.position.set(b.x, b.y, b.z);
          }
        });
      }

      if (particlesGroupRef.current) {
        particlesGroupRef.current.children.forEach((obj, idx) => {
          const p = s.particles[idx];
          const mesh = obj as THREE.Mesh;
          if (!p || !p.active) {
            mesh.visible = false;
          } else {
            mesh.visible = true;
            mesh.position.set(p.x, p.y, p.z);
            const ratio = Math.max(0, p.life / p.maxLife);
            const sc =
              p.kind === "smoke"
                ? p.scale * (1 + (1 - ratio) * 1.4)
                : p.scale * ratio;
            mesh.scale.setScalar(Math.max(0.05, sc));
            const mat = mesh.material as THREE.MeshBasicMaterial;
            mat.color.set(p.kind === "smoke" ? "#F8FAFC" : "#FBBF24");
            mat.opacity = p.kind === "smoke" ? ratio * 0.45 : ratio * 0.92;
          }
        });
      }
    };

    s.fpsFrames += 1;
    s.fpsAccum += rawDelta;
    if (s.fpsAccum >= 0.45) {
      s.currentFps = Math.round(s.fpsFrames / s.fpsAccum);
      s.fpsFrames = 0;
      s.fpsAccum = 0;
    }

    // Update particles always for smooth decay
    for (let i = 0; i < s.particles.length; i++) {
      const p = s.particles[i];
      if (!p.active) continue;
      p.life -= delta;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;
      if (p.kind === "spark") p.vy -= 12 * delta;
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
        isFiring: false,
        throttleRatio: 0.35,
        isWetOrNight: timeOfDay === "night" || weather === "rain",
        hornPulse: 0,
      };

      const t = state.clock.elapsedTime;
      // Frame auto right-center facing forward under the KOLKATA GRAND PRIX arch
      const orbitX = -2.15 + Math.sin(t * 0.35) * 0.75;
      const orbitY = s.y + 1.85 + Math.sin(t * 0.55) * 0.1;
      const orbitZ = s.z + 4.45 + Math.cos(t * 0.32) * 0.28;
      cam.position.set(orbitX, orbitY, orbitZ);
      cam.lookAt(0.15, s.y + 1.15, s.z - 5.5);
      if (cam instanceof THREE.PerspectiveCamera) {
        cam.fov = 52;
        cam.updateProjectionMatrix();
      }
      audioEngine.updateEngine(
        0.15,
        false,
        false,
        false,
        zSample.zone,
        zSample.bridgeFactor,
        1,
        weather === "rain"
      );
      syncThreePools();
      return;
    }

    if (phase === "playing" && isPaused) {
      audioEngine.updateEngine(0.1, false, false, false, s.lastZone, 0, 1, weather === "rain");
      syncThreePools();
      return;
    }

    if (phase === "gameover") {
      s.cameraShake = Math.max(0, s.cameraShake - delta * 2.2);
      const sx = (Math.random() - 0.5) * s.cameraShake * 0.55;
      const sy = (Math.random() - 0.5) * s.cameraShake * 0.45;
      cam.position.set(s.camX + sx, s.camY + 0.3 + sy, s.z + 6.4);
      cam.lookAt(s.x, s.y + 1.1, s.z - 5);
      audioEngine.updateEngine(0, false, false, false, s.lastZone, 0, 1, weather === "rain");
      syncThreePools();
      return;
    }

    // Sweeping Camera Orbit Countdown (3 -> 2 -> 1 -> CHOLO!)
    if (s.countdownTimer > 0) {
      s.countdownTimer = Math.max(0, s.countdownTimer - delta);
      const countdownStep =
        s.countdownTimer > 2.2
          ? 3
          : s.countdownTimer > 1.2
            ? 2
            : s.countdownTimer > 0.35
              ? 1
              : 0;

      if (countdownStep < s.lastBeepStep) {
        s.lastBeepStep = countdownStep;
        audioEngine.playCountdownBeep(countdownStep === 0);
      }

      // Sweep camera smoothly from front-left 3/4 grid view into behind-auto chase view
      const sweepProgress = 1 - s.countdownTimer / 3.2;
      const angle = (1 - sweepProgress) * Math.PI * 0.85;
      const radius = 5.6 + (1 - sweepProgress) * 2.8;
      cam.position.set(
        s.x + Math.sin(angle) * radius,
        s.y + 2.5 + (1 - sweepProgress) * 1.4,
        s.z + Math.cos(angle) * radius
      );
      cam.lookAt(s.x, s.y + 1.1, s.z - 4.5);
      syncThreePools();

      s.hudSyncAccum += delta;
      if (s.hudSyncAccum >= 0.05) {
        s.hudSyncAccum = 0;
        onHudUpdate({
          phase: "playing",
          countdownStep,
          fareInr: Math.round(s.fareInr),
          coinsEarned: 0,
          distanceKm: 0,
          lap: 1,
          totalLaps,
          lapTimeSec: 0,
          targetTimeSec,
          racePosition: 8,
          totalRacers: 8,
          speedKmh: 0,
          gear: 1,
          rpmRatio: 0.25,
          speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
          nitroCharge: Math.round(s.nitroCharge),
          nitroCollectedThisRun: 0,
          fireAmmo: s.fireAmmo,
          wrecksCount: 0,
          isSlipstream: false,
          armourLeft: s.armourLeft,
          maxArmour,
          fps: s.currentFps,
          zone: s.lastZone,
          routeStage: initialZoneSample.routeStage,
          zoneTransition: initialZoneSample.bridgeFactor,
          zoneProgress: initialZoneSample.zoneProgress,
          routeProgress: initialZoneSample.routeProgress,
          isBoosting: false,
          isBraking: false,
          isDrifting: false,
          isFiring: false,
          throttleRatio: 0.2,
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
          bestFareInr,
          bestDistanceKm,
          policeMarkers: [],
          rivalDots: s.rivals.map((r) => ({
            id: r.id,
            routeProgress: getZoneStateAtDistance(Math.max(0, -r.z)).routeProgress,
            color: r.dotColor,
            wrecked: false,
          })),
          targetReticle: { visible: false, xPct: 50, yPct: 50, targetName: "" },
          alerts: [],
        });
      }
      return;
    }

    // Active Racing Simulation
    s.elapsedRaceSec += delta;
    if (!s.startCalloutSent) {
      s.startCalloutSent = true;
      pushHudAlert(s,"CHOLO! (চলো!)", getGuideCallout("start", settings), "zone");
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
        pushHudAlert(s,"Howrah Bridge", getGuideCallout("bridge", settings), "zone");
      } else if (zone === "park-street") {
        pushHudAlert(s,"Park Street & Esplanade", getGuideCallout("park", settings), "zone");
      } else {
        pushHudAlert(s,"North Kolkata Gali", "Tight lanes and shop fronts ahead", "zone");
      }
    }

    // Simulate 7 CPU Rival Auto-Rickshaws + Check Slipstream Drafting
    let isSlipstream = false;
    let lockedRival: RivalRacer | null = null;
    let lockedDist = 999;

    const rivalDots = s.rivals.map((rival) => {
      const rDist = Math.max(0, -rival.z);
      const rSample = getZoneStateAtDistance(rDist);
      rival.y = rSample.elevation;
      const rHalf = Math.max(1.5, rSample.roadWidth * 0.5 - 1.1);

      if (rival.wreckedTimer > 0) {
        rival.wreckedTimer -= delta;
        rival.speed = Math.max(0, rival.speed - 18 * delta);
        rival.spinAngle += 10 * delta;
        rival.z -= rival.speed * delta;
        rival.slipstreamActive = false;
        if (rival.wreckedTimer <= 0) {
          rival.hp = 100;
          rival.spinAngle = 0;
        }
      } else {
        rival.laneTimer -= delta;
        if (rival.laneTimer <= 0) {
          rival.laneTimer = 1.6 + Math.random() * 2.2;
          rival.targetX = (Math.random() * 2 - 1) * rHalf;
        }
        const dx = rival.targetX - rival.x;
        rival.vx = THREE.MathUtils.clamp(dx * 2.2, -5.2, 5.2);
        rival.x = THREE.MathUtils.clamp(rival.x + rival.vx * delta, -rHalf, rHalf);

        // Rubber-band slightly so races stay exciting & competitive
        const gapToPlayer = s.z - rival.z; // positive if rival is ahead
        const rubberBand =
          gapToPlayer > 75 ? -3.2 : gapToPlayer < -45 ? 4.2 : 0;
        const targetRivalSpeed = Math.max(
          14,
          rival.basePace + rubberBand + rSample.bridgeFactor * 3.5
        );
        rival.speed = THREE.MathUtils.lerp(
          rival.speed,
          targetRivalSpeed,
          Math.min(1, delta * 3.5)
        );
        rival.z -= rival.speed * delta;

        // Check Slipstream (player within 18m directly behind this rival)
        const aheadM = s.z - rival.z;
        const inDraft =
          aheadM > 1.8 && aheadM < 18.0 && Math.abs(rival.x - s.x) < 1.35;
        rival.slipstreamActive = inDraft;
        if (inDraft) isSlipstream = true;

        // Auto-Lock Targeting check (ahead 2m..38m, |dx| < 3.4m)
        if (aheadM > 2 && aheadM < 38 && Math.abs(rival.x - s.x) < 3.4) {
          if (aheadM < lockedDist) {
            lockedDist = aheadM;
            lockedRival = rival;
          }
        }
      }

      return {
        id: rival.id,
        routeProgress: rSample.routeProgress,
        color: rival.dotColor,
        wrecked: rival.wreckedTimer > 0,
      };
    });

    // Project 3D target reticle into screen space
    let targetReticle = { visible: false, xPct: 50, yPct: 50, targetName: "" };
    if (lockedRival) {
      const lr: RivalRacer = lockedRival;
      projVecRef.current.set(lr.x, lr.y + 0.85, lr.z).project(cam);
      if (projVecRef.current.z < 1) {
        const xPct = (projVecRef.current.x * 0.5 + 0.5) * 100;
        const yPct = (-projVecRef.current.y * 0.5 + 0.5) * 100;
        if (xPct > 4 && xPct < 96 && yPct > 4 && yPct < 92) {
          targetReticle = {
            visible: true,
            xPct,
            yPct,
            targetName: lr.name,
          };
        }
      }
    }

    // Fire (F) Projectile Launch
    const fireEdge = input.firePressed && !s.lastFireHandled;
    s.lastFireHandled = input.firePressed;
    if (fireEdge && s.fireAmmo > 0) {
      const slot = s.bolts.find((b) => !b.active);
      if (slot) {
        s.fireAmmo -= 1;
        slot.active = true;
        slot.x = s.x;
        slot.y = s.y + 0.72;
        slot.z = s.z - 1.4;
        slot.ttl = 1.1;
        if (lockedRival) {
          const lr: RivalRacer = lockedRival;
          const dzLead = lr.z - slot.z;
          const flightTime = Math.max(0.1, Math.abs(dzLead) / 55);
          slot.vx = (lr.x - slot.x) / flightTime;
          slot.vz = -(s.speed + 55);
        } else {
          slot.vx = 0;
          slot.vz = -(s.speed + 55);
        }
        audioEngine.playFireShot();
      }
    }

    // Update active Fire bolts & check hit on rivals
    for (let bi = 0; bi < s.bolts.length; bi++) {
      const bolt = s.bolts[bi];
      if (!bolt.active) continue;
      bolt.ttl -= delta;
      if (bolt.ttl <= 0) {
        bolt.active = false;
        continue;
      }
      bolt.x += bolt.vx * delta;
      bolt.z += bolt.vz * delta;

      for (const rival of s.rivals) {
        if (rival.wreckedTimer > 0) continue;
        if (Math.abs(bolt.x - rival.x) < 1.1 && Math.abs(bolt.z - rival.z) < 1.65) {
          bolt.active = false;
          rival.hp -= 55;
          s.cameraShake = Math.max(s.cameraShake, 0.35);
          for (let k = 0; k < 8; k++) {
            spawnParticleInPool(
              s.particles,
              "spark",
              rival.x,
              rival.y + 0.7,
              rival.z,
              (Math.random() - 0.5) * 9,
              3 + Math.random() * 5,
              (Math.random() - 0.5) * 6,
              1.1
            );
          }
          if (rival.hp <= 0) {
            rival.wreckedTimer = 3.5;
            s.wrecksCount += 1;
            s.fareInr += 120;
            audioEngine.playRivalWreck();
            pushHudAlert(s,"WRECKED!", `${rival.name} spun out (+₹120)`, "bonus");
          } else {
            audioEngine.playBumpSparks();
          }
          break;
        }
      }
    }

    // Player Speed, Gear & Slipstream (+12% top speed)
    const speedBonus =
      ((autoSpec.stats.topSpeed - 55) / 45) * 6.5 + upgrades.engine * 0.9;
    const accelBonus =
      ((autoSpec.stats.acceleration - 55) / 45) * 4.5 + upgrades.engine * 0.65;
    const handlingBonus =
      ((autoSpec.stats.handling - 55) / 45) * 9.0 + upgrades.tyres * 1.4;
    const nitroDrainRate = Math.max(12, 26 - upgrades.exhaust * 2.4);

    const wantsGas =
      input.accelerate || (settings.touchMode === "auto-gas" && !input.brake);
    const usingNitro = input.hornPressed && s.nitroCharge > 4;

    if (usingNitro) {
      s.nitroCharge = Math.max(0, s.nitroCharge - nitroDrainRate * delta);
    } else {
      s.nitroCharge = Math.min(100, s.nitroCharge + (4.8 + upgrades.exhaust * 0.9) * delta);
    }

    const bridgeBonus = bridgeFactor * GAME_CONSTANTS.BRIDGE_SPEED_BONUS;
    const slipstreamMul = isSlipstream ? 1.12 : 1.0;
    const baseTop = (GAME_CONSTANTS.BASE_SPEED + speedBonus * 0.55) * slipstreamMul;
    const boostTop =
      (GAME_CONSTANTS.BOOST_SPEED + speedBonus + (usingNitro ? 6.0 : 0)) *
      slipstreamMul;

    const targetSpeed = input.brake
      ? GAME_CONSTANTS.BRAKE_SPEED
      : wantsGas || usingNitro
        ? boostTop + bridgeBonus
        : baseTop + bridgeBonus;

    const accelRate = input.brake ? 22 : (wantsGas ? 12 : 8) + accelBonus * 0.45;
    s.speed = THREE.MathUtils.lerp(s.speed, targetSpeed, Math.min(1, delta * accelRate));

    // Steering + Drift + Tire Smoke Puffs + Side-Wall Forgiving Bump
    let steerInput = 0;
    if (input.left) steerInput -= 1;
    if (input.right) steerInput += 1;

    const driftMul = input.drift ? 1.3 : 1.0;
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
    if (s.x < -roadBound || s.x > roadBound) {
      const hitWallSpeed = Math.abs(s.vx);
      s.x = THREE.MathUtils.clamp(s.x, -roadBound, roadBound);
      s.vx = -s.vx * 0.35;
      if (hitWallSpeed > 3.5) {
        s.cameraShake = Math.max(s.cameraShake, 0.25);
        audioEngine.playBumpSparks();
        for (let k = 0; k < 4; k++) {
          spawnParticleInPool(
            s.particles,
            "spark",
            s.x + (s.x > 0 ? 0.5 : -0.5),
            s.y + 0.35,
            s.z,
            (Math.random() - 0.5) * 6,
            2 + Math.random() * 4,
            s.speed * 0.3,
            0.85
          );
        }
      }
    }

    // Emit white tire-smoke puffs when turning hard or drifting
    s.smokeCooldown -= delta;
    if ((input.drift || Math.abs(s.vx) > 4.4) && s.speed > 14 && s.smokeCooldown <= 0) {
      s.smokeCooldown = 0.045;
      [-0.56, 0.56].forEach((wx) => {
        spawnParticleInPool(
          s.particles,
          "smoke",
          s.x + wx,
          s.y + 0.14,
          s.z + 0.95,
          -s.vx * 0.12 + (Math.random() - 0.5) * 0.8,
          0.6 + Math.random() * 0.7,
          2.5,
          0.95
        );
      });
    }

    const dz = s.speed * delta;
    s.z -= dz;
    s.tripMeters += dz;
    s.y = elevation;
    playerZRef.current = s.z;

    s.fareInr += dz * GAME_CONSTANTS.FARE_PER_METER * (wantsGas ? 1.25 : 1);

    // Rival Auto Forgiving Bump & Wreck Physics
    for (const rival of s.rivals) {
      if (rival.wreckedTimer > 0) continue;
      const dx = s.x - rival.x;
      const dzR = s.z - rival.z;
      if (Math.abs(dx) < 1.25 && Math.abs(dzR) < 2.2) {
        const pushDir = dx >= 0 ? 1 : -1;
        s.x += pushDir * 0.32;
        rival.x -= pushDir * 0.32;
        s.vx = pushDir * 7.2;
        rival.vx = -pushDir * 7.2;
        s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.88);
        s.cameraShake = Math.max(s.cameraShake, 0.42);
        rival.hp -= 38;
        audioEngine.playBumpSparks();
        for (let k = 0; k < 6; k++) {
          spawnParticleInPool(
            s.particles,
            "spark",
            (s.x + rival.x) * 0.5,
            s.y + 0.55,
            (s.z + rival.z) * 0.5,
            (Math.random() - 0.5) * 8,
            2.5 + Math.random() * 4,
            (Math.random() - 0.5) * 5,
            1.0
          );
        }
        if (rival.hp <= 0) {
          rival.wreckedTimer = 3.5;
          s.wrecksCount += 1;
          s.fareInr += 120;
          audioEngine.playRivalWreck();
          pushHudAlert(s,"RIVAL WRECKED!", `${rival.name} spun out (+₹120)`, "bonus");
        }
      }
    }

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
        pushHudAlert(s,"Horn Okay Please", `+\u20B9${bonus} style bonus`, "bonus");
      } else if (frozeCount > 0) {
        pushHudAlert(s,"Honked Too Late", "Animal froze in the lane!", "warning");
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
    const liveGear = Math.max(
      1,
      Math.min(6, Math.ceil((s.speed * GAME_CONSTANTS.SPEED_DISPLAY_FACTOR) / 18))
    );
    audioEngine.updateEngine(
      speedRatio,
      wantsGas || usingNitro,
      input.brake,
      true,
      zone,
      bridgeFactor,
      liveGear,
      weather === "rain"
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

    // Simulate obstacles & forgiving collisions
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
        if (!obs.collected && Math.abs(s.x - obs.x) < 1.15 && Math.abs(dzRel) < 1.55) {
          obs.collected = true;
          s.nitroCharge = Math.min(100, s.nitroCharge + 40);
          s.nitroCollectedThisRun += 1;
          s.fareInr += GAME_CONSTANTS.NITRO_COIN_BONUS;
          audioEngine.playNitroBoost();
          pushHudAlert(s,"N2O Canister", getGuideCallout("nitro", settings), "bonus");
        }
      } else if (obs.kind === "boost-ammo") {
        if (!obs.collected && Math.abs(s.x - obs.x) < 1.15 && Math.abs(dzRel) < 1.55) {
          obs.collected = true;
          s.fireAmmo = Math.min(12, s.fireAmmo + 3);
          s.nitroCharge = Math.min(100, s.nitroCharge + 22);
          audioEngine.playBonusChime();
          pushHudAlert(s,"Ammo + Boost", "+3 Fire charges & N2O surge", "bonus");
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
          // Side-bump bounce vs heavy hit
          const sideBump = latDist > safeHalfW * 0.55;
          if (sideBump || s.armourLeft > 1) {
            if (!sideBump) s.armourLeft -= 1;
            s.invulnTimer = 1.1;
            const bounceDir = s.x >= obs.x ? 1 : -1;
            s.vx = bounceDir * 9.5;
            s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.65);
            s.cameraShake = 0.65;
            audioEngine.playBumpSparks();
            for (let k = 0; k < 6; k++) {
              spawnParticleInPool(
                s.particles,
                "spark",
                s.x,
                s.y + 0.5,
                s.z,
                (Math.random() - 0.5) * 8,
                3 + Math.random() * 4,
                0,
                1.0
              );
            }
            pushHudAlert(s,
              sideBump ? "Side Scrape!" : "Armour Absorbed Hit!",
              `${s.armourLeft} armour left`,
              "warning"
            );
          } else {
            crashReason =
              obs.kind === "kolkata-minibus"
                ? "Head-on collision with a Kolkata Mini-Bus"
                : "Head-on collision with a Yellow Ambassador Taxi";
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
          pushHudAlert(s,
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
            obs.resolved = true;
            s.invulnTimer = 1.0;
            s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.52);
            s.cameraShake = 0.72;
            s.fareInr = Math.max(0, s.fareInr - 250);
            audioEngine.playBumpSparks();
            pushHudAlert(s,"Barricade Smashed!", "-₹250 fine · Keep moving!", "warning");
          }
        }
        if (!obs.resolved && dzRel > 0.65) {
          obs.resolved = true;
          const offsetFromGap = Math.abs(s.x - obs.gapX);
          const slowedDown = s.speed <= GAME_CONSTANTS.POLICE_SAFE_SPEED || input.brake;
          const cleanWeave = offsetFromGap <= 0.52 / diffCfg.gapStrictness;

          if (slowedDown) {
            s.fareInr += 50;
            audioEngine.playBonusChime();
            pushHudAlert(s,"Checkpost Cleared", "+\u20B950 safe speed bonus", "bonus");
          } else if (cleanWeave) {
            s.fareInr += 45;
            audioEngine.playBonusChime();
            pushHudAlert(s,"Gap Threaded", "+\u20B945 clean weave", "bonus");
          } else {
            s.fareInr = Math.max(0, s.fareInr - GAME_CONSTANTS.CHALLAN_PENALTY_INR);
            s.challanCount += 1;
            s.policeFlash = 1.0;
            audioEngine.playPolicePenalty();
            pushHudAlert(s,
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
          s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.55);
          s.fareInr = Math.max(0, s.fareInr - 100);
          audioEngine.playDaduCollision();
          pushHudAlert(s,"BONK! Angry Dadu", "-\u20B9100 compensation", "warning");
        }
      } else if (obs.kind === "pedestrian") {
        if (!obs.ragdollActive && Math.abs(s.x - obs.x) < 0.75 && Math.abs(dzRel) < 1.15) {
          obs.ragdollActive = true;
          obs.ragdollVy = 8.5;
          obs.ragdollVx = (obs.x >= s.x ? 1 : -1) * 6;
          obs.ragdollSpin = 10;
          s.cameraShake = 0.45;
          s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.6);
          s.fareInr = Math.max(0, s.fareInr - 80);
          audioEngine.playDaduCollision();
          pushHudAlert(s,"Pedestrian Bumped", "-\u20B980 penalty", "warning");
        }
      } else if (obs.kind === "tana-rickshaw" || obs.kind === "street-animal") {
        const hitAnimal =
          obs.kind === "street-animal" &&
          !obs.scattered &&
          Math.abs(s.x - obs.x) < 0.85 &&
          Math.abs(dzRel) < 1.2;
        const hitTana =
          obs.kind === "tana-rickshaw" &&
          Math.abs(s.x - obs.x) < 0.92 &&
          Math.abs(dzRel) < 1.75;

        if (s.invulnTimer <= 0 && (hitAnimal || hitTana)) {
          s.invulnTimer = 1.1;
          s.speed = Math.max(GAME_CONSTANTS.BRAKE_SPEED, s.speed * 0.55);
          s.cameraShake = 0.58;
          audioEngine.playBumpSparks();
          if (obs.kind === "street-animal") obs.scattered = true;
          pushHudAlert(s,
            obs.kind === "tana-rickshaw" ? "Clipped Tana Rickshaw!" : "Animal Bump!",
            "Honk early with Space",
            "warning"
          );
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

    const throttleRatioVal = THREE.MathUtils.clamp(
      (s.speed - GAME_CONSTANTS.BRAKE_SPEED) /
        (GAME_CONSTANTS.BOOST_SPEED - GAME_CONSTANTS.BRAKE_SPEED),
      0.08,
      1
    );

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
      isFiring: input.firePressed && s.fireAmmo > 0,
      throttleRatio: throttleRatioVal,
      isWetOrNight: timeOfDay === "night" || weather === "rain",
    };

    const camOffsets = {
      low: { y: 1.95, z: 4.5, lookY: 1.05, fov: 62 },
      normal: { y: 3.15, z: 5.65, lookY: 1.25, fov: 57 },
      high: { y: 4.65, z: 7.4, lookY: 1.1, fov: 55 },
      roof: { y: 1.78, z: -0.2, lookY: 1.25, fov: 68 },
    }[settings.cameraMode];

    const boostFovAdd =
      wantsGas || usingNitro || isSlipstream ? 7 : input.brake ? -4 : 0;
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
      cam.lookAt(
        s.x * (settings.cameraMode === "roof" ? 0.95 : 0.45),
        s.y + camOffsets.lookY,
        s.z - 11.5
      );
    }

    // Lap computation, Real 8-Racer Position & 6-Gear RPM
    const totalTrackMeters = trackSpec.lapLengthMeters * totalLaps;
    const currentLap = Math.min(
      totalLaps,
      Math.floor(s.tripMeters / trackSpec.lapLengthMeters) + 1
    );
    const raceFinished = s.tripMeters >= totalTrackMeters;

    let aheadCount = 0;
    for (const rival of s.rivals) {
      if (rival.z < s.z) aheadCount++;
    }
    const racePosition = 1 + aheadCount;

    const speedKmh = Math.round(s.speed * GAME_CONSTANTS.SPEED_DISPLAY_FACTOR);
    const gear = Math.max(1, Math.min(6, Math.ceil(speedKmh / 18)));
    const gearMin = (gear - 1) * 18;
    const rpmRatio = THREE.MathUtils.clamp((speedKmh - gearMin) / 18, 0.28, 0.98);

    const buildSnapshot = (
      nextPhase: GamePhase,
      reason: string | null,
      finished: boolean
    ): HudSnapshot => {
      const distKm = s.tripMeters / 1000;
      const fareRounded = Math.round(s.fareInr);
      const starGoals = {
        finishTop3: racePosition <= 3,
        wreckOne: s.wrecksCount >= 1,
        underTargetTime: s.elapsedRaceSec <= targetTimeSec,
      };
      const stars = !finished
        ? 0
        : Math.max(
            1,
            (starGoals.finishTop3 ? 1 : 0) +
              (starGoals.wreckOne ? 1 : 0) +
              (starGoals.underTargetTime ? 1 : 0)
          );

      const now = performance.now();
      s.alerts = s.alerts.filter((a) => now - a.timestamp < 3200);
      policeMarkers.sort((a, b) => a.aheadMeters - b.aheadMeters);

      return {
        phase: nextPhase,
        countdownStep: -1,
        fareInr: fareRounded,
        coinsEarned: 0,
        distanceKm: distKm,
        lap: currentLap,
        totalLaps,
        lapTimeSec: s.elapsedRaceSec,
        targetTimeSec,
        racePosition,
        totalRacers: 8,
        speedKmh,
        gear,
        rpmRatio,
        speedLimitKmh: GAME_CONSTANTS.POLICE_SPEED_LIMIT_KMH,
        nitroCharge: Math.round(s.nitroCharge),
        nitroCollectedThisRun: s.nitroCollectedThisRun,
        fireAmmo: s.fireAmmo,
        wrecksCount: s.wrecksCount,
        isSlipstream,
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
        isFiring: input.firePressed && s.fireAmmo > 0,
        throttleRatio: throttleRatioVal,
        crosswindForce: crosswind,
        hornStyleCount: s.hornStyleCount,
        nearMissCount: s.nearMissCount,
        challanCount: s.challanCount,
        nearPolice,
        policeFlash: s.policeFlash,
        raceFinished: finished,
        starsEarned: stars,
        starGoals,
        crashReason: reason,
        bestFareInr: Math.max(bestFareInr, fareRounded),
        bestDistanceKm: Math.max(bestDistanceKm, distKm),
        policeMarkers: policeMarkers.slice(0, 2),
        rivalDots,
        targetReticle,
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
    syncThreePools();
  });

  return (
    <>
      <KolkataEnvironment
        playerZRef={playerZRef}
        phase={phase}
        skyLighting={settings.skyLighting}
        highDetail={settings.highDetail}
        timeOfDay={timeOfDay}
        weather={weather}
        gridBaseZ={-trackSpec.startDistanceMeters}
      />
      <PlayerAuto visualRef={playerVisualRef} autoSpec={autoSpec} />
      <RivalRacersPool groupRef={rivalsGroupRef} />
      <CombatAndEffectsPool
        boltsGroupRef={boltsGroupRef}
        particlesGroupRef={particlesGroupRef}
      />
      <ObstaclePool obstacles={renderedObstacles} />
    </>
  );
};

interface KolkataGameSceneProps {
  phase: GamePhase;
  isPaused: boolean;
  startCountdown: boolean;
  autoSpec: AutoSpec;
  autoSwapNonce: number;
  trackSpec: TrackSpec;
  difficulty: DifficultyId;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
  totalLaps: number;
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
  startCountdown,
  autoSpec,
  autoSwapNonce,
  trackSpec,
  difficulty,
  timeOfDay,
  weather,
  totalLaps,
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
      camera={{ position: [-2.1, 1.9, 4.4], fov: 54, near: 0.2, far: 300 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: timeOfDay === "night" ? 1.18 : 1.08,
      }}
      onCreated={() => onSceneReady()}
      className="block h-full w-full"
    >
      <InnerWorld
        key={`${runKey}-${trackSpec.id}-${totalLaps}`}
        phase={phase}
        isPaused={isPaused}
        startCountdown={startCountdown}
        autoSpec={autoSpec}
        autoSwapNonce={autoSwapNonce}
        trackSpec={trackSpec}
        difficulty={difficulty}
        timeOfDay={timeOfDay}
        weather={weather}
        totalLaps={totalLaps}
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
