"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { getAutoRearCanvasTexture } from "@/game/textures";

export interface PlayerAutoVisualRef {
  x: number;
  z: number;
  vx: number;
  speed: number;
  isBoosting: boolean;
  isBraking: boolean;
  hornPulse: number;
}

interface PlayerAutoProps {
  visualRef: React.MutableRefObject<PlayerAutoVisualRef>;
}

export const PlayerAuto: React.FC<PlayerAutoProps> = ({ visualRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const frontWheelRef = useRef<THREE.Group>(null);
  const rearLeftWheelRef = useRef<THREE.Group>(null);
  const rearRightWheelRef = useRef<THREE.Group>(null);
  const handlebarRef = useRef<THREE.Group>(null);
  const tailLeftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tailRightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const boostGlowRef = useRef<THREE.Mesh>(null);

  const rearCanvasTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getAutoRearCanvasTexture();
  }, []);

  useFrame((state, delta) => {
    const v = visualRef.current;
    if (!rootRef.current || !bodyRef.current) return;

    rootRef.current.position.set(v.x, 0, v.z);

    // Suspension bounce + lean + pitch
    const t = state.clock.elapsedTime;
    const roadBounce =
      Math.sin(t * (14 + v.speed * 0.45)) * 0.022 +
      Math.sin(t * 29) * 0.008;
    const roll = THREE.MathUtils.clamp(-v.vx * 0.032, -0.18, 0.18);
    const pitch = v.isBraking ? 0.065 : v.isBoosting ? -0.055 : 0;

    bodyRef.current.position.y = 0.28 + roadBounce;
    bodyRef.current.rotation.z = THREE.MathUtils.lerp(
      bodyRef.current.rotation.z,
      roll,
      Math.min(1, delta * 12)
    );
    bodyRef.current.rotation.x = THREE.MathUtils.lerp(
      bodyRef.current.rotation.x,
      pitch,
      Math.min(1, delta * 10)
    );

    // Horn vibration nudge
    if (v.hornPulse > 0) {
      bodyRef.current.scale.setScalar(1 + v.hornPulse * 0.025);
    } else {
      bodyRef.current.scale.setScalar(1);
    }

    // Spin wheels proportionally to speed
    const wheelSpin = v.speed * delta * 2.8;
    if (frontWheelRef.current) {
      frontWheelRef.current.rotation.x -= wheelSpin;
      frontWheelRef.current.parent!.rotation.y = THREE.MathUtils.clamp(
        -v.vx * 0.045,
        -0.35,
        0.35
      );
    }
    if (rearLeftWheelRef.current) rearLeftWheelRef.current.rotation.x -= wheelSpin;
    if (rearRightWheelRef.current) rearRightWheelRef.current.rotation.x -= wheelSpin;

    // Steer chrome handlebars
    if (handlebarRef.current) {
      handlebarRef.current.rotation.y = THREE.MathUtils.lerp(
        handlebarRef.current.rotation.y,
        THREE.MathUtils.clamp(-v.vx * 0.05, -0.35, 0.35),
        Math.min(1, delta * 14)
      );
    }

    // Tail lights intensify on brake
    const tailIntensity = v.isBraking ? 3.2 : 0.7;
    if (tailLeftMatRef.current) tailLeftMatRef.current.emissiveIntensity = tailIntensity;
    if (tailRightMatRef.current) tailRightMatRef.current.emissiveIntensity = tailIntensity;

    // Turbo exhaust shimmer
    if (boostGlowRef.current) {
      boostGlowRef.current.visible = v.isBoosting;
      boostGlowRef.current.scale.z = 0.8 + Math.sin(t * 45) * 0.35;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Ground contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[1.55, 2.7]} />
        <meshBasicMaterial color="#09090b" transparent opacity={0.42} />
      </mesh>

      {/* Suspended Auto-Rickshaw Chassis & Cabin */}
      <group ref={bodyRef} position={[0, 0.28, 0]}>
        {/* Lower yellow metal tub */}
        <mesh position={[0, 0.32, 0.08]} castShadow>
          <boxGeometry args={[1.22, 0.56, 2.18]} />
          <meshStandardMaterial color="#F2B718" roughness={0.38} metalness={0.18} />
        </mesh>

        {/* Green waist band */}
        <mesh position={[0, 0.65, 0.14]} castShadow>
          <boxGeometry args={[1.25, 0.16, 2.08]} />
          <meshStandardMaterial color="#156B3B" roughness={0.42} metalness={0.14} />
        </mesh>

        {/* Tapered yellow front nose */}
        <mesh position={[0, 0.42, -1.04]} rotation={[0.24, 0, 0]} castShadow>
          <boxGeometry args={[0.88, 0.62, 0.44]} />
          <meshStandardMaterial color="#F2B718" roughness={0.35} metalness={0.2} />
        </mesh>

        {/* Front wheel mudguard (green) */}
        <mesh position={[0, 0.08, -1.05]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.28, 14, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#156B3B" roughness={0.4} />
        </mesh>

        {/* Front windshield frame & glass */}
        <mesh position={[0, 1.05, -0.78]} rotation={[-0.18, 0, 0]} castShadow>
          <boxGeometry args={[1.08, 0.62, 0.06]} />
          <meshStandardMaterial color="#163F29" roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.07, -0.79]} rotation={[-0.18, 0, 0]}>
          <boxGeometry args={[0.92, 0.44, 0.08]} />
          <meshStandardMaterial
            color="#98C8DC"
            roughness={0.12}
            metalness={0.35}
            transparent
            opacity={0.55}
          />
        </mesh>

        {/* Classic green-black canvas roof & side pillars */}
        <mesh position={[0, 1.46, 0.16]} castShadow>
          <boxGeometry args={[1.24, 0.14, 1.98]} />
          <meshStandardMaterial color="#163D27" roughness={0.85} />
        </mesh>
        {/* Curved roof crown */}
        <mesh position={[0, 1.54, 0.16]} castShadow>
          <boxGeometry args={[1.1, 0.08, 1.88]} />
          <meshStandardMaterial color="#1B4B30" roughness={0.85} />
        </mesh>

        {/* Rear cabin side walls (green) */}
        <mesh position={[-0.58, 1.06, 0.56]} castShadow>
          <boxGeometry args={[0.08, 0.72, 1.15]} />
          <meshStandardMaterial color="#163D27" roughness={0.82} />
        </mesh>
        <mesh position={[0.58, 1.06, 0.56]} castShadow>
          <boxGeometry args={[0.08, 0.72, 1.15]} />
          <meshStandardMaterial color="#163D27" roughness={0.82} />
        </mesh>

        {/* Front A-pillars */}
        <mesh position={[-0.54, 1.08, -0.66]} rotation={[-0.16, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.76, 8]} />
          <meshStandardMaterial color="#156B3B" />
        </mesh>
        <mesh position={[0.54, 1.08, -0.66]} rotation={[-0.16, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.76, 8]} />
          <meshStandardMaterial color="#156B3B" />
        </mesh>

        {/* Rear canvas hood panel with "NO REFUSAL / HORN OKAY PLEASE" */}
        <mesh position={[0, 1.05, 1.15]} castShadow>
          <boxGeometry args={[1.18, 0.74, 0.07]} />
          <meshStandardMaterial color="#173F2B" roughness={0.85} />
        </mesh>
        {rearCanvasTex && (
          <mesh position={[0, 1.05, 1.19]}>
            <planeGeometry args={[1.14, 0.7]} />
            <meshStandardMaterial map={rearCanvasTex} roughness={0.78} />
          </mesh>
        )}

        {/* Driver & passenger seats */}
        <mesh position={[0, 0.42, -0.24]}>
          <boxGeometry args={[0.56, 0.24, 0.44]} />
          <meshStandardMaterial color="#27272A" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.46, 0.58]}>
          <boxGeometry args={[1.04, 0.28, 0.5]} />
          <meshStandardMaterial color="#3F1D17" roughness={0.75} />
        </mesh>

        {/* Driver silhouette (seen from behind through cabin) */}
        <group position={[0, 0.72, -0.22]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.4, 0.44, 0.24]} />
            <meshStandardMaterial color="#3B82F6" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.52, 0]} castShadow>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#8D5B3C" roughness={0.65} />
          </mesh>
        </group>

        {/* Chrome Handlebars */}
        <group ref={handlebarRef} position={[0, 0.78, -0.62]}>
          {/* Steering stem */}
          <mesh position={[0, -0.1, 0]} rotation={[0.25, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.34, 8]} />
            <meshStandardMaterial color="#E4E4E7" metalness={0.92} roughness={0.14} />
          </mesh>
          {/* Crossbar */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 0.66, 10]} />
            <meshStandardMaterial color="#F4F4F5" metalness={0.95} roughness={0.12} />
          </mesh>
          {/* Rubber grips */}
          <mesh position={[-0.29, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.14, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.9} />
          </mesh>
          <mesh position={[0.29, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.14, 8]} />
            <meshStandardMaterial color="#18181B" roughness={0.9} />
          </mesh>
        </group>

        {/* Side Chrome Mirrors */}
        <mesh position={[-0.64, 1.05, -0.64]}>
          <boxGeometry args={[0.12, 0.09, 0.03]} />
          <meshStandardMaterial color="#E4E4E7" metalness={0.85} roughness={0.15} />
        </mesh>
        <mesh position={[0.64, 1.05, -0.64]}>
          <boxGeometry args={[0.12, 0.09, 0.03]} />
          <meshStandardMaterial color="#E4E4E7" metalness={0.85} roughness={0.15} />
        </mesh>

        {/* Front Halogen Headlight */}
        <mesh position={[0, 0.56, -1.24]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.14, 0.08, 14]} />
          <meshStandardMaterial
            color="#FFFBEB"
            emissive="#FDE68A"
            emissiveIntensity={2.1}
          />
        </mesh>

        {/* Rear Bumper (Chrome) */}
        <mesh position={[0, 0.14, 1.21]}>
          <boxGeometry args={[1.26, 0.08, 0.08]} />
          <meshStandardMaterial color="#E4E4E7" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* Tail lights */}
        <mesh position={[-0.46, 0.34, 1.19]}>
          <boxGeometry args={[0.18, 0.11, 0.04]} />
          <meshStandardMaterial
            ref={tailLeftMatRef}
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={0.8}
          />
        </mesh>
        <mesh position={[0.46, 0.34, 1.19]}>
          <boxGeometry args={[0.18, 0.11, 0.04]} />
          <meshStandardMaterial
            ref={tailRightMatRef}
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={0.8}
          />
        </mesh>

        {/* Turbo exhaust flame ("No Refusal" boost) */}
        <mesh ref={boostGlowRef} position={[-0.36, 0.08, 1.36]} visible={false}>
          <coneGeometry args={[0.09, 0.45, 8]} />
          <meshBasicMaterial color="#F97316" transparent opacity={0.85} />
        </mesh>
      </group>

      {/* Three Wheels */}
      {/* Front steered wheel */}
      <group position={[0, 0.22, -1.02]}>
        <group ref={frontWheelRef}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.16, 14]} />
            <meshStandardMaterial color="#18181B" roughness={0.85} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.18, 10]} />
            <meshStandardMaterial color="#D4D4D8" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* Rear Left Wheel */}
      <group ref={rearLeftWheelRef} position={[-0.58, 0.22, 0.84]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.18, 14]} />
          <meshStandardMaterial color="#18181B" roughness={0.85} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.11, 0.2, 10]} />
          <meshStandardMaterial color="#D4D4D8" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>

      {/* Rear Right Wheel */}
      <group ref={rearRightWheelRef} position={[0.58, 0.22, 0.84]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.18, 14]} />
          <meshStandardMaterial color="#18181B" roughness={0.85} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.11, 0.2, 10]} />
          <meshStandardMaterial color="#D4D4D8" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
};
