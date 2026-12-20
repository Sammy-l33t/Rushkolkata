"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { AutoSpec, getAutoById } from "@/data/autos";
import {
  getAutoRearBodyTexture,
  getAutoUnderRingTexture,
  getAutoYellowCanopyTexture,
  getRearWindowTexture,
  getSoftShadowTexture,
  getTaillightHaloTexture,
} from "@/game/textures";

export interface PlayerAutoVisualRef {
  x: number;
  y: number;
  z: number;
  vx: number;
  speed: number;
  slopePitch: number;
  isBoosting: boolean;
  isBraking: boolean;
  isDrifting: boolean;
  isFiring?: boolean;
  throttleRatio?: number;
  isWetOrNight?: boolean;
  hornPulse: number;
  showcaseSpin: number;
}

interface PlayerAutoProps {
  visualRef: React.MutableRefObject<PlayerAutoVisualRef>;
  autoSpec: AutoSpec;
}

function buildAutoGeometries() {
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.78, 1.12);
  hoodShape.quadraticCurveTo(-0.45, 1.52, 0.25, 1.52);
  hoodShape.quadraticCurveTo(0.98, 1.5, 1.18, 1.25);
  hoodShape.lineTo(1.22, 0.72);
  hoodShape.lineTo(0.96, 0.72);
  hoodShape.lineTo(0.94, 1.24);
  hoodShape.quadraticCurveTo(0.55, 1.38, -0.72, 1.26);
  hoodShape.closePath();

  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 1.14,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 2,
    bevelSize: 0.05,
    bevelThickness: 0.05,
  });
  hoodGeo.translate(0, 0, -0.57);
  hoodGeo.rotateY(-Math.PI / 2);

  const tubShape = new THREE.Shape();
  tubShape.moveTo(-1.18, 0.22);
  tubShape.quadraticCurveTo(-1.14, 0.68, -0.82, 0.74);
  tubShape.lineTo(-0.56, 0.74);
  tubShape.lineTo(-0.52, 0.34);
  tubShape.lineTo(0.28, 0.34);
  tubShape.lineTo(0.42, 0.72);
  tubShape.lineTo(1.18, 0.72);
  tubShape.quadraticCurveTo(1.25, 0.48, 1.22, 0.18);
  tubShape.lineTo(-1.18, 0.22);

  const tubGeo = new THREE.ExtrudeGeometry(tubShape, {
    depth: 1.16,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 2,
    bevelSize: 0.045,
    bevelThickness: 0.045,
  });
  tubGeo.translate(0, 0, -0.58);
  tubGeo.rotateY(-Math.PI / 2);

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.02, 0.05),
    new THREE.Vector3(-0.18, 0.05, -0.02),
    new THREE.Vector3(0, 0.04, -0.04),
    new THREE.Vector3(0.18, 0.05, -0.02),
    new THREE.Vector3(0.34, 0.02, 0.05),
  ]);
  const barGeo = new THREE.TubeGeometry(barCurve, 16, 0.02, 10, false);

  const tirePts = [
    new THREE.Vector2(0.11, -0.09),
    new THREE.Vector2(0.18, -0.095),
    new THREE.Vector2(0.225, -0.06),
    new THREE.Vector2(0.23, 0),
    new THREE.Vector2(0.225, 0.06),
    new THREE.Vector2(0.18, 0.095),
    new THREE.Vector2(0.11, 0.09),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 24);
  tireGeo.rotateZ(Math.PI / 2);

  return { hoodGeo, tubGeo, barGeo, tireGeo };
}

let cachedGeos: ReturnType<typeof buildAutoGeometries> | null = null;
function getAutoGeometries() {
  if (!cachedGeos) cachedGeos = buildAutoGeometries();
  return cachedGeos;
}

/**
 * Static or grid-parked rival auto silhouette (for the 3D starting grid showcase)
 */
export const RivalGridAuto: React.FC<{
  autoId: AutoSpec["id"];
  position: [number, number, number];
  rotationY?: number;
}> = ({ autoId, position, rotationY = 0 }) => {
  const spec = getAutoById(autoId);
  const geos = useMemo(() => getAutoGeometries(), []);
  const canopyTex = useMemo(
    () => (typeof document === "undefined" ? null : getAutoYellowCanopyTexture(spec.canopyColor)),
    [spec.canopyColor]
  );
  const rearTex = useMemo(
    () =>
      typeof document === "undefined"
        ? null
        : getAutoRearBodyTexture(spec.bodyColor, spec.plateNumber),
    [spec.bodyColor, spec.plateNumber]
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0.05]}>
        <circleGeometry args={[1.35, 20]} />
        <meshBasicMaterial color="#050507" transparent opacity={0.45} />
      </mesh>
      <mesh geometry={geos.tubGeo} castShadow>
        <meshPhysicalMaterial
          color={spec.bodyColor}
          roughness={0.26}
          metalness={0.36}
          clearcoat={0.86}
          clearcoatRoughness={0.14}
        />
      </mesh>
      <mesh geometry={geos.hoodGeo} castShadow>
        <meshStandardMaterial
          map={canopyTex?.map}
          bumpMap={canopyTex?.bumpMap}
          bumpScale={0.03}
          color={canopyTex ? "#FFFFFF" : spec.canopyColor}
          roughness={0.88}
        />
      </mesh>
      {rearTex && (
        <mesh position={[0, 0.48, 1.265]}>
          <planeGeometry args={[1.14, 0.52]} />
          <meshStandardMaterial map={rearTex.map} roughness={0.35} />
        </mesh>
      )}
      <mesh position={[0, 0.56, -1.23]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.11, 0.12, 0.08, 14]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive={spec.accentGlow}
          emissiveIntensity={2.8}
        />
      </mesh>
      {[
        [0, 0.22, -0.96],
        [-0.58, 0.22, 0.84],
        [0.58, 0.22, 0.84],
      ].map(([wx, wy, wz], i) => (
        <mesh key={i} position={[wx, wy, wz]} geometry={geos.tireGeo}>
          <meshStandardMaterial color="#18181B" roughness={0.88} />
        </mesh>
      ))}
    </group>
  );
};

export const PlayerAuto: React.FC<PlayerAutoProps> = ({ visualRef, autoSpec }) => {
  const rootRef = useRef<THREE.Group>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const driverRef = useRef<THREE.Group>(null);
  const frontSteerRef = useRef<THREE.Group>(null);
  const frontWheelRef = useRef<THREE.Mesh>(null);
  const rearLeftWheelRef = useRef<THREE.Mesh>(null);
  const rearRightWheelRef = useRef<THREE.Mesh>(null);
  const handlebarRef = useRef<THREE.Group>(null);
  const tailLeftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tailRightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tailLeftHaloRef = useRef<THREE.Sprite>(null);
  const tailRightHaloRef = useRef<THREE.Sprite>(null);
  const wetReflectRef = useRef<THREE.Group>(null);
  const headlightPoolMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const gunLeftRef = useRef<THREE.Group>(null);
  const gunRightRef = useRef<THREE.Group>(null);
  const muzzleLeftRef = useRef<THREE.Mesh>(null);
  const muzzleRightRef = useRef<THREE.Mesh>(null);
  const exhaustGlowRef = useRef<THREE.Mesh>(null);
  const exhaustInnerRef = useRef<THREE.Mesh>(null);
  const underRingRef = useRef<THREE.Mesh>(null);
  const boostArcRef = useRef<THREE.Mesh>(null);

  const geos = useMemo(() => getAutoGeometries(), []);

  const underRingTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getAutoUnderRingTexture();
  }, []);

  const softShadowTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getSoftShadowTexture();
  }, []);

  const redHaloTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getTaillightHaloTexture("#EF4444");
  }, []);

  const amberHaloTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getTaillightHaloTexture("#FDE68A");
  }, []);

  const rearWindowTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getRearWindowTexture();
  }, []);

  const canopyTextures = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getAutoYellowCanopyTexture(autoSpec.canopyColor);
  }, [autoSpec.canopyColor]);

  const rearBodyTextures = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getAutoRearBodyTexture(autoSpec.bodyColor, autoSpec.plateNumber);
  }, [autoSpec.bodyColor, autoSpec.plateNumber]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const v = visualRef.current;
    if (!rootRef.current || !chassisRef.current) return;

    rootRef.current.position.set(v.x, v.y, v.z);
    rootRef.current.rotation.x = v.slopePitch;

    const t = state.clock.elapsedTime;
    const roadRipple =
      v.speed > 0.5
        ? Math.sin(t * (12 + v.speed * 0.42)) * 0.018 + Math.sin(t * 27) * 0.007
        : Math.sin(t * 16) * 0.003;

    // Dramatic 3-wheeler outward chassis roll (12°-16° = 0.21-0.28 rad during hard turns/drifts at speed)
    const speedFactor = THREE.MathUtils.clamp(v.speed / 28, 0.35, 1.25);
    const driftMul = v.isDrifting ? 1.32 : 1.0;
    const targetRoll = THREE.MathUtils.clamp(
      -v.vx * 0.026 * driftMul * speedFactor,
      -0.28,
      0.28
    );
    const targetPitch = v.isBraking ? 0.068 : v.isBoosting ? -0.055 : 0;

    // Showcase swap bounce + spin
    const swapBounce = v.showcaseSpin > 0.02 ? Math.sin(v.showcaseSpin * Math.PI) * 0.16 : 0;
    rootRef.current.rotation.y = v.showcaseSpin * Math.PI * 2;

    chassisRef.current.position.y = 0.04 + roadRipple + swapBounce;
    chassisRef.current.rotation.z = THREE.MathUtils.lerp(
      chassisRef.current.rotation.z,
      targetRoll,
      Math.min(1, delta * 11)
    );
    chassisRef.current.rotation.x = THREE.MathUtils.lerp(
      chassisRef.current.rotation.x,
      targetPitch,
      Math.min(1, delta * 9)
    );

    if (driverRef.current) {
      driverRef.current.rotation.z = THREE.MathUtils.lerp(
        driverRef.current.rotation.z,
        THREE.MathUtils.clamp(-v.vx * 0.028, -0.14, 0.14),
        Math.min(1, delta * 9)
      );
    }

    chassisRef.current.scale.setScalar(v.hornPulse > 0 ? 1 + v.hornPulse * 0.018 : 1);

    const wheelSpin = v.speed * delta * 3.1;
    if (frontWheelRef.current) frontWheelRef.current.rotation.x -= wheelSpin;
    if (rearLeftWheelRef.current) rearLeftWheelRef.current.rotation.x -= wheelSpin;
    if (rearRightWheelRef.current) rearRightWheelRef.current.rotation.x -= wheelSpin;

    const steerAngle = THREE.MathUtils.clamp(-v.vx * 0.045, -0.35, 0.35);
    if (frontSteerRef.current) {
      frontSteerRef.current.rotation.y = THREE.MathUtils.lerp(
        frontSteerRef.current.rotation.y,
        steerAngle,
        Math.min(1, delta * 14)
      );
    }
    if (handlebarRef.current) {
      handlebarRef.current.rotation.y = THREE.MathUtils.lerp(
        handlebarRef.current.rotation.y,
        steerAngle,
        Math.min(1, delta * 14)
      );
    }

    const tailIntensity = v.isBraking ? 4.8 : v.isWetOrNight ? 2.8 : 1.5;
    if (tailLeftMatRef.current) tailLeftMatRef.current.emissiveIntensity = tailIntensity;
    if (tailRightMatRef.current) tailRightMatRef.current.emissiveIntensity = tailIntensity;

    const haloScale = v.isBraking ? 1.15 : v.isWetOrNight ? 0.85 : 0.55;
    if (tailLeftHaloRef.current) {
      tailLeftHaloRef.current.scale.set(haloScale, haloScale, 1);
      tailLeftHaloRef.current.material.opacity = v.isBraking ? 0.92 : v.isWetOrNight ? 0.72 : 0.42;
    }
    if (tailRightHaloRef.current) {
      tailRightHaloRef.current.scale.set(haloScale, haloScale, 1);
      tailRightHaloRef.current.material.opacity = v.isBraking ? 0.92 : v.isWetOrNight ? 0.72 : 0.42;
    }

    if (wetReflectRef.current) {
      wetReflectRef.current.visible = Boolean(v.isWetOrNight);
    }
    if (headlightPoolMatRef.current) {
      headlightPoolMatRef.current.opacity = v.isWetOrNight ? 0.42 : 0.14;
    }

    // Twin side-mounted gun recoil & muzzle flash when firing (F)
    const firing = Boolean(v.isFiring);
    const recoil = firing ? Math.abs(Math.sin(t * 48)) * 0.08 : 0;
    if (gunLeftRef.current) gunLeftRef.current.position.z = -0.02 + recoil;
    if (gunRightRef.current) gunRightRef.current.position.z = -0.02 + recoil;
    const flashOn = firing && Math.sin(t * 55) > 0;
    if (muzzleLeftRef.current) {
      muzzleLeftRef.current.visible = flashOn;
      muzzleLeftRef.current.scale.setScalar(0.85 + Math.random() * 0.45);
    }
    if (muzzleRightRef.current) {
      muzzleRightRef.current.visible = flashOn;
      muzzleRightRef.current.scale.setScalar(0.85 + Math.random() * 0.45);
    }

    if (exhaustGlowRef.current) {
      exhaustGlowRef.current.visible = v.isBoosting;
      exhaustGlowRef.current.scale.set(
        0.9 + Math.sin(t * 48) * 0.2,
        1.0 + Math.sin(t * 36) * 0.35,
        0.9 + Math.cos(t * 42) * 0.2
      );
    }
    if (exhaustInnerRef.current) {
      exhaustInnerRef.current.visible = v.isBoosting;
      exhaustInnerRef.current.scale.setScalar(0.85 + Math.cos(t * 52) * 0.25);
    }

    if (underRingRef.current) {
      underRingRef.current.rotation.z = t * (v.isBoosting ? 0.55 : 0.14);
      const ringScale = v.isBoosting ? 1.05 : 1.0;
      underRingRef.current.scale.setScalar(ringScale);
    }
    if (boostArcRef.current) {
      const tr = THREE.MathUtils.clamp(v.throttleRatio ?? (v.isBoosting ? 0.85 : 0.2), 0.1, 1);
      boostArcRef.current.scale.setScalar(0.95 + tr * 0.12);
      boostArcRef.current.rotation.z = -Math.PI * 0.72 + (1 - tr) * 0.45;
      const mat = boostArcRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 + tr * 0.62;
      mat.color.set(v.isBoosting ? "#00E5B4" : "#E0F2FE");
    }
  });

  return (
    <group ref={rootRef}>
      {/* Soft Ground Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0.08]}>
        <planeGeometry args={[2.55, 3.35]} />
        <meshBasicMaterial
          map={softShadowTex ?? undefined}
          color="#020308"
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>

      {/* Wet Asphalt / Night Taillight Reflection Streaks */}
      <group ref={wetReflectRef} visible={false}>
        {([-0.49, 0.49] as const).map((rx, idx) => (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.02, 2.25]}>
            <planeGeometry args={[0.55, 2.15]} />
            <meshBasicMaterial
              map={redHaloTex ?? undefined}
              color="#EF4444"
              transparent
              opacity={0.48}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Segmented Arcade Under-Auto Radial Meter Ring (matching autorush.autos) */}
      {underRingTex && (
        <mesh
          ref={underRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.024, 0.05]}
        >
          <planeGeometry args={[3.55, 3.55]} />
          <meshBasicMaterial
            map={underRingTex}
            color="#FFFFFF"
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      )}
      <mesh
        ref={boostArcRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.026, 0.05]}
      >
        <ringGeometry args={[1.22, 1.48, 32, 1, 0, Math.PI * 0.95]} />
        <meshBasicMaterial
          color="#00E5B4"
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Optional Neon Underglow (Park Street Rani / Salt Lake Cyber) */}
      {autoSpec.hasUnderglow && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0.05]}>
          <ringGeometry args={[0.72, 1.28, 24]} />
          <meshBasicMaterial
            color={autoSpec.accentGlow}
            transparent
            opacity={0.42}
            depthWrite={false}
          />
        </mesh>
      )}

      <group ref={chassisRef}>
        {/* Sculpted Lower Metal Body (Realistic Metallic Automotive Enamel + Clearcoat) */}
        <mesh geometry={geos.tubGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={autoSpec.bodyColor}
            roughness={0.24}
            metalness={0.38}
            clearcoat={0.92}
            clearcoatRoughness={0.13}
            envMapIntensity={1.25}
          />
        </mesh>

        {/* Rounded Quarter Panels & Mudflaps */}
        {([-1, 1] as const).map((side) => (
          <group key={side}>
            <mesh position={[side * 0.59, 0.54, 0.72]} castShadow receiveShadow>
              <capsuleGeometry args={[0.14, 0.78, 8, 12]} />
              <meshPhysicalMaterial
                color={autoSpec.bodyColor}
                roughness={0.24}
                metalness={0.36}
                clearcoat={0.9}
                clearcoatRoughness={0.14}
                envMapIntensity={1.25}
              />
            </mesh>
            <mesh position={[side * 0.56, 0.14, 1.18]} rotation={[0.14, 0, 0]}>
              <boxGeometry args={[0.24, 0.22, 0.03]} />
              <meshStandardMaterial color="#18181B" roughness={0.92} />
            </mesh>
          </group>
        ))}

        {/* Rear Vented Panel + Custom Plate */}
        {rearBodyTextures && (
          <mesh position={[0, 0.48, 1.265]}>
            <planeGeometry args={[1.14, 0.52]} />
            <meshStandardMaterial
              map={rearBodyTextures.map}
              bumpMap={rearBodyTextures.bumpMap}
              bumpScale={0.018}
              roughness={0.35}
              metalness={0.2}
            />
          </mesh>
        )}

        {/* Rear Bumper */}
        <mesh position={[0, 0.21, 1.29]} castShadow>
          <capsuleGeometry args={[0.045, 1.18, 6, 12]} />
          <meshStandardMaterial color={autoSpec.bumperColor} roughness={0.32} metalness={0.35} />
        </mesh>

        {/* Reinforced Front Bullbar (Shyambazar Shakti) */}
        {autoSpec.hasBullbar && (
          <group position={[0, 0.34, -1.27]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.04, 0.96, 6, 10]} />
              <meshStandardMaterial color="#E4E4E7" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[-0.3, 0.14, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.3, 8]} />
              <meshStandardMaterial color="#F59E0B" metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0.3, 0.14, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.3, 8]} />
              <meshStandardMaterial color="#F59E0B" metalness={0.7} roughness={0.25} />
            </mesh>
          </group>
        )}

        {/* Muffler & Single or Twin Exhaust Pipes */}
        <group position={[-0.18, 0.14, 1.14]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.52, 12]} />
            <meshStandardMaterial color="#52525B" metalness={0.65} roughness={0.55} />
          </mesh>
          <mesh position={[0.32, -0.02, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.032, 0.24, 10]} />
            <meshStandardMaterial color="#D4D4D8" metalness={0.85} roughness={0.25} />
          </mesh>
          {autoSpec.hasTwinExhaust && (
            <mesh position={[0.42, -0.02, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.028, 0.032, 0.24, 10]} />
              <meshStandardMaterial color="#D4D4D8" metalness={0.85} roughness={0.25} />
            </mesh>
          )}
          <mesh ref={exhaustGlowRef} position={[0.32, -0.02, 0.34]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
            <coneGeometry args={[0.085, 0.56, 10]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={0.88}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={exhaustInnerRef} position={[0.32, -0.02, 0.26]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
            <coneGeometry args={[0.045, 0.34, 8]} />
            <meshBasicMaterial
              color="#FFFFFF"
              transparent
              opacity={0.95}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>

        {/* Twin Side-Mounted Mini-Guns (matching autorush.autos arcade combat look) */}
        <group ref={gunLeftRef} position={[-0.68, 0.66, -0.02]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.048, 0.44, 10]} />
            <meshStandardMaterial color="#27272A" metalness={0.82} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0, -0.34]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.028, 0.36, 8]} />
            <meshStandardMaterial color="#52525B" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.05, 0.04]}>
            <boxGeometry args={[0.08, 0.09, 0.16]} />
            <meshStandardMaterial color="#D97706" metalness={0.72} roughness={0.32} />
          </mesh>
          <mesh ref={muzzleLeftRef} position={[0, 0, -0.56]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <coneGeometry args={[0.09, 0.28, 8]} />
            <meshBasicMaterial color="#FDE047" transparent opacity={0.95} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
        <group ref={gunRightRef} position={[0.68, 0.66, -0.02]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.048, 0.44, 10]} />
            <meshStandardMaterial color="#27272A" metalness={0.82} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0, -0.34]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.028, 0.36, 8]} />
            <meshStandardMaterial color="#52525B" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.05, 0.04]}>
            <boxGeometry args={[0.08, 0.09, 0.16]} />
            <meshStandardMaterial color="#D97706" metalness={0.72} roughness={0.32} />
          </mesh>
          <mesh ref={muzzleRightRef} position={[0, 0, -0.56]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <coneGeometry args={[0.09, 0.28, 8]} />
            <meshBasicMaterial color="#FDE047" transparent opacity={0.95} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>

        {/* Sculpted Soft-Top Rexine Canopy (color=#FFFFFF prevents double-multiplying baked canvas color!) */}
        <mesh geometry={geos.hoodGeo} castShadow>
          <meshStandardMaterial
            map={canopyTextures?.map}
            bumpMap={canopyTextures?.bumpMap}
            bumpScale={0.032}
            color={canopyTextures ? "#FFFFFF" : autoSpec.canopyColor}
            roughness={0.86}
            metalness={0.04}
          />
        </mesh>

        {/* Rear Curtain with Window Cutout */}
        <group position={[0, 1.06, 1.21]} rotation={[0.08, 0, 0]}>
          <mesh>
            <boxGeometry args={[1.18, 0.68, 0.06]} />
            <meshStandardMaterial
              map={canopyTextures?.map}
              bumpMap={canopyTextures?.bumpMap}
              bumpScale={0.028}
              color={canopyTextures ? "#FFFFFF" : autoSpec.canopyColor}
              roughness={0.88}
              metalness={0.04}
            />
          </mesh>
          <mesh position={[0, 0.09, 0.036]}>
            <planeGeometry args={[0.62, 0.3]} />
            <meshStandardMaterial
              map={rearWindowTex ?? undefined}
              color={rearWindowTex ? "#FFFFFF" : "#1E293B"}
              roughness={0.1}
              metalness={0.35}
            />
          </mesh>
        </group>

        {/* Windshield + Black Rubber Gasket + Wiper Blade */}
        <mesh position={[0, 1.01, -0.82]} rotation={[-0.26, 0, 0]} castShadow>
          <boxGeometry args={[1.08, 0.56, 0.04]} />
          <meshStandardMaterial color="#18181B" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.02, -0.83]} rotation={[-0.26, 0, 0]}>
          <boxGeometry args={[0.92, 0.42, 0.05]} />
          <meshPhysicalMaterial
            color="#BAE6FD"
            roughness={0.06}
            metalness={0.1}
            transparent
            opacity={0.42}
            clearcoat={1}
          />
        </mesh>
        <mesh position={[0.08, 0.88, -0.86]} rotation={[-0.26, 0, 0.42]}>
          <boxGeometry args={[0.024, 0.36, 0.02]} />
          <meshStandardMaterial color="#09090B" roughness={0.5} />
        </mesh>

        {/* Canopy Support Struts */}
        {([-1, 1] as const).map((side) => (
          <group key={side}>
            <mesh position={[side * 0.54, 1.04, -0.76]} rotation={[-0.26, 0, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.64, 8]} />
              <meshStandardMaterial color="#18181B" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[side * 0.56, 1.04, 0.36]}>
              <cylinderGeometry args={[0.022, 0.022, 0.66, 8]} />
              <meshStandardMaterial color="#18181B" metalness={0.5} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* Articulated Seated Driver */}
        <group ref={driverRef} position={[0, 0.56, -0.22]}>
          <mesh position={[0, -0.05, 0.02]}>
            <capsuleGeometry args={[0.16, 0.24, 8, 12]} />
            <meshStandardMaterial color="#27272A" roughness={0.85} />
          </mesh>
          <mesh position={[-0.1, 0.02, -0.16]} rotation={[1.38, 0, 0]}>
            <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </mesh>
          <mesh position={[0.1, 0.02, -0.16]} rotation={[1.38, 0, 0]}>
            <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.28, 0.01]} rotation={[0.18, 0, 0]} castShadow>
            <capsuleGeometry args={[0.165, 0.26, 8, 14]} />
            <meshStandardMaterial color="#7C7662" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.58, -0.05]} castShadow>
            <sphereGeometry args={[0.125, 14, 14]} />
            <meshStandardMaterial color="#7C4D33" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.63, -0.03]}>
            <sphereGeometry args={[0.122, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#18181B" roughness={0.9} />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <mesh
              key={side}
              position={[side * 0.21, 0.33, -0.22]}
              rotation={[1.18, 0, side * -0.18]}
            >
              <capsuleGeometry args={[0.048, 0.34, 6, 10]} />
              <meshStandardMaterial color="#7C7662" roughness={0.8} />
            </mesh>
          ))}
        </group>

        {/* Chrome Handlebars + Mirrors */}
        <group ref={handlebarRef} position={[0, 0.86, -0.64]}>
          <mesh geometry={geos.barGeo}>
            <meshStandardMaterial color="#F4F4F5" metalness={0.94} roughness={0.12} />
          </mesh>
          <mesh position={[0, -0.12, 0]} rotation={[0.24, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.025, 0.28, 10]} />
            <meshStandardMaterial color="#E4E4E7" metalness={0.92} roughness={0.15} />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * 0.31, 0.02, 0.04]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.024, 0.08, 6, 8]} />
              <meshStandardMaterial color="#18181B" roughness={0.9} />
            </mesh>
          ))}
        </group>
        {([-1, 1] as const).map((side) => (
          <mesh key={side} position={[side * 0.64, 1.02, -0.74]}>
            <capsuleGeometry args={[0.045, 0.05, 6, 10]} />
            <meshStandardMaterial color="#E4E4E7" metalness={0.9} roughness={0.14} />
          </mesh>
        ))}

        {/* Tail Lights + Glowing Bloom Halos */}
        <mesh position={[-0.49, 0.44, 1.26]}>
          <capsuleGeometry args={[0.048, 0.1, 6, 10]} />
          <meshStandardMaterial
            ref={tailLeftMatRef}
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={1.5}
          />
        </mesh>
        <sprite ref={tailLeftHaloRef} position={[-0.49, 0.44, 1.32]} scale={[0.65, 0.65, 1]}>
          <spriteMaterial
            map={redHaloTex ?? undefined}
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <mesh position={[0.49, 0.44, 1.26]}>
          <capsuleGeometry args={[0.048, 0.1, 6, 10]} />
          <meshStandardMaterial
            ref={tailRightMatRef}
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={1.5}
          />
        </mesh>
        <sprite ref={tailRightHaloRef} position={[0.49, 0.44, 1.32]} scale={[0.65, 0.65, 1]}>
          <spriteMaterial
            map={redHaloTex ?? undefined}
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        {/* Front Headlight + Volumetric Cone + Warm Halo + Twin Fog Lamps (Howrah Express) */}
        <group position={[0, 0.56, -1.23]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.11, 0.12, 0.08, 16]} />
            <meshStandardMaterial
              color="#FFFBEB"
              emissive={autoSpec.accentGlow}
              emissiveIntensity={3.6}
            />
          </mesh>
          <sprite position={[0, 0, -0.08]} scale={[0.95, 0.95, 1]}>
            <spriteMaterial
              map={amberHaloTex ?? undefined}
              transparent
              opacity={0.62}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
          {autoSpec.hasTwinFogLamps &&
            ([-0.38, 0.38] as const).map((fx, i) => (
              <mesh key={i} position={[fx, -0.14, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.075, 0.08, 0.06, 12]} />
                <meshStandardMaterial
                  color="#E0F2FE"
                  emissive="#60A5FA"
                  emissiveIntensity={3.2}
                />
              </mesh>
            ))}
          <mesh position={[0, -0.14, -2.5]} rotation={[-Math.PI / 2 + 0.08, 0, 0]}>
            <coneGeometry args={[1.35, 5.0, 20, 1, true]} />
            <meshBasicMaterial
              color={autoSpec.accentGlow}
              transparent
              opacity={0.1}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>

      {/* Ground Headlight Projection Pool Ahead of Auto (pops brightly at Night & Rain!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.021, -5.2]}>
        <planeGeometry args={[3.4, 7.6]} />
        <meshBasicMaterial
          ref={headlightPoolMatRef}
          map={amberHaloTex ?? undefined}
          color={autoSpec.accentGlow}
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Three Sculpted Tires & Rims */}
      <group ref={frontSteerRef} position={[0, 0.22, -0.96]}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.22, 16, 1, false, 0, Math.PI]} />
          <meshPhysicalMaterial color={autoSpec.bodyColor} roughness={0.34} clearcoat={0.65} />
        </mesh>
        <mesh ref={frontWheelRef} geometry={geos.tireGeo} castShadow>
          <meshStandardMaterial color="#18181B" roughness={0.88} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.115, 0.115, 0.19, 14]} />
          <meshStandardMaterial
            color={autoSpec.rimColor}
            emissive={autoSpec.hasGlowingRims ? autoSpec.rimColor : "#000000"}
            emissiveIntensity={autoSpec.hasGlowingRims ? 2.2 : 0}
            metalness={0.82}
            roughness={0.26}
          />
        </mesh>
      </group>

      {[
        { ref: rearLeftWheelRef, x: -0.58 },
        { ref: rearRightWheelRef, x: 0.58 },
      ].map(({ ref, x }, idx) => (
        <group key={idx} position={[x, 0.22, 0.84]}>
          <mesh ref={ref} geometry={geos.tireGeo} castShadow>
            <meshStandardMaterial color="#18181B" roughness={0.88} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.115, 0.115, 0.19, 14]} />
            <meshStandardMaterial
              color={autoSpec.rimColor}
              emissive={autoSpec.hasGlowingRims ? autoSpec.rimColor : "#000000"}
              emissiveIntensity={autoSpec.hasGlowingRims ? 2.2 : 0}
              metalness={0.82}
              roughness={0.26}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};
