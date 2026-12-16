"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  getAutoRearBodyTexture,
  getAutoYellowCanopyTexture,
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
  hornPulse: number;
}

interface PlayerAutoProps {
  visualRef: React.MutableRefObject<PlayerAutoVisualRef>;
}

/**
 * Builds sculpted curved side-profile ExtrudeGeometry for the lower green tub
 * and curved yellow soft-top canopy.
 */
function buildAutoGeometries() {
  // 1. Curved yellow soft-top canvas canopy (side profile extruded along X)
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-0.82, 0.72); // front windshield top edge
  canopyShape.quadraticCurveTo(-0.4, 1.48, 0.2, 1.49); // arched roof crown
  canopyShape.quadraticCurveTo(0.95, 1.48, 1.15, 1.28); // rounded rear shoulder
  canopyShape.lineTo(1.22, 0.68); // rear canvas skirt
  canopyShape.lineTo(0.88, 0.68);
  canopyShape.quadraticCurveTo(0.75, 1.12, 0.1, 1.18); // inner passenger opening
  canopyShape.lineTo(-0.68, 1.16);
  canopyShape.lineTo(-0.82, 0.72);

  // Full closed hood top shell for realistic volume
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
  hoodGeo.rotateY(-Math.PI / 2); // side profile along Z (-Z front, +Z back)

  // 2. Sculpted glossy green lower body tub (side profile with front cowl & rear engine bay)
  const tubShape = new THREE.Shape();
  tubShape.moveTo(-1.18, 0.22); // front bumper tip
  tubShape.quadraticCurveTo(-1.14, 0.68, -0.82, 0.74); // curved nose cowl
  tubShape.lineTo(-0.56, 0.74);
  tubShape.lineTo(-0.52, 0.34); // driver footwell dip
  tubShape.lineTo(0.28, 0.34); // passenger floor step
  tubShape.lineTo(0.42, 0.72); // rear seat riser
  tubShape.lineTo(1.18, 0.72); // rear engine deck
  tubShape.quadraticCurveTo(1.25, 0.48, 1.22, 0.18); // rounded rear engine curve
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

  // 3. Curved Chrome Handlebar Tube
  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.02, 0.05),
    new THREE.Vector3(-0.18, 0.05, -0.02),
    new THREE.Vector3(0, 0.04, -0.04),
    new THREE.Vector3(0.18, 0.05, -0.02),
    new THREE.Vector3(0.34, 0.02, 0.05),
  ]);
  const barGeo = new THREE.TubeGeometry(barCurve, 16, 0.02, 10, false);

  // 4. Sculpted Tire Profile via LatheGeometry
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

export const PlayerAuto: React.FC<PlayerAutoProps> = ({ visualRef }) => {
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
  const exhaustGlowRef = useRef<THREE.Mesh>(null);

  const geos = useMemo(() => buildAutoGeometries(), []);

  const canopyTextures = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getAutoYellowCanopyTexture();
  }, []);

  const rearBodyTextures = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getAutoRearBodyTexture();
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const v = visualRef.current;
    if (!rootRef.current || !chassisRef.current) return;

    rootRef.current.position.set(v.x, v.y, v.z);
    rootRef.current.rotation.x = v.slopePitch;

    // Realistic 3-wheeler suspension bounce, outward cornering lean & accel/brake pitch
    const t = state.clock.elapsedTime;
    const roadRipple =
      Math.sin(t * (12 + v.speed * 0.42)) * 0.018 +
      Math.sin(t * 27) * 0.007;

    // 3-wheelers lean subtly outward during sharp weaves
    const targetRoll = THREE.MathUtils.clamp(-v.vx * 0.036, -0.2, 0.2);
    const targetPitch = v.isBraking ? 0.068 : v.isBoosting ? -0.05 : 0;

    chassisRef.current.position.y = 0.04 + roadRipple;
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

    if (v.hornPulse > 0) {
      chassisRef.current.scale.setScalar(1 + v.hornPulse * 0.018);
    } else {
      chassisRef.current.scale.setScalar(1);
    }

    // Spin wheels proportionally to speed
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

    // Tail lights brighten sharply when braking
    const tailIntensity = v.isBraking ? 4.4 : 1.1;
    if (tailLeftMatRef.current) tailLeftMatRef.current.emissiveIntensity = tailIntensity;
    if (tailRightMatRef.current) tailRightMatRef.current.emissiveIntensity = tailIntensity;

    if (exhaustGlowRef.current) {
      exhaustGlowRef.current.visible = v.isBoosting;
      exhaustGlowRef.current.scale.setScalar(0.85 + Math.sin(t * 42) * 0.28);
    }
  });

  return (
    <group ref={rootRef}>
      {/* Soft Ground Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0.05]}>
        <circleGeometry args={[1.38, 24]} />
        <meshBasicMaterial color="#050507" transparent opacity={0.48} />
      </mesh>

      {/* Suspended Auto Chassis */}
      <group ref={chassisRef}>
        {/* Glossy Green Sculpted Lower Metal Body */}
        <mesh geometry={geos.tubGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#157A3F"
            roughness={0.32}
            metalness={0.22}
            clearcoat={0.75}
            clearcoatRoughness={0.18}
          />
        </mesh>

        {/* Rounded Green Rear Side Quarter Panels & Wheel Arches */}
        {([-1, 1] as const).map((side) => (
          <group key={side}>
            <mesh
              position={[side * 0.59, 0.54, 0.72]}
              castShadow
              receiveShadow
            >
              <capsuleGeometry args={[0.14, 0.78, 8, 12]} />
              <meshPhysicalMaterial
                color="#157A3F"
                roughness={0.32}
                metalness={0.22}
                clearcoat={0.72}
              />
            </mesh>
            {/* Rubber Rear Mudflaps */}
            <mesh position={[side * 0.56, 0.14, 1.18]} rotation={[0.14, 0, 0]}>
              <boxGeometry args={[0.24, 0.22, 0.03]} />
              <meshStandardMaterial color="#18181B" roughness={0.92} />
            </mesh>
          </group>
        ))}

        {/* Rear Vented Panel + WB-04-E-1984 Plate */}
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

        {/* Yellow Rear Metal Bumper Strip (matching reference) */}
        <mesh position={[0, 0.21, 1.29]} castShadow>
          <capsuleGeometry args={[0.045, 1.18, 6, 12]} />
          <meshStandardMaterial color="#FACC15" roughness={0.35} metalness={0.25} />
        </mesh>

        {/* Muffler & Exhaust Pipe Under Rear */}
        <group position={[-0.18, 0.14, 1.14]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.52, 12]} />
            <meshStandardMaterial color="#52525B" metalness={0.65} roughness={0.55} />
          </mesh>
          <mesh position={[0.32, -0.02, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.032, 0.24, 10]} />
            <meshStandardMaterial color="#71717A" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh ref={exhaustGlowRef} position={[0.32, -0.02, 0.28]} visible={false}>
            <coneGeometry args={[0.06, 0.28, 10]} />
            <meshBasicMaterial color="#FB923C" transparent opacity={0.85} />
          </mesh>
        </group>

        {/* Sculpted Yellow Soft-Top Canvas Canopy */}
        <mesh geometry={geos.hoodGeo} castShadow>
          <meshStandardMaterial
            map={canopyTextures?.map}
            bumpMap={canopyTextures?.bumpMap}
            bumpScale={0.025}
            color="#F4C01E"
            roughness={0.82}
          />
        </mesh>

        {/* Yellow Canvas Rear Curtain with "NO REFUSAL" & Rear Window */}
        <group position={[0, 1.06, 1.21]} rotation={[0.08, 0, 0]}>
          <mesh>
            <boxGeometry args={[1.18, 0.68, 0.06]} />
            <meshStandardMaterial
              map={canopyTextures?.map}
              bumpMap={canopyTextures?.bumpMap}
              bumpScale={0.022}
              color="#F4C01E"
              roughness={0.84}
            />
          </mesh>
          {/* Rear Tinted Plastic Window Cutout */}
          <mesh position={[0, 0.09, 0.035]}>
            <boxGeometry args={[0.58, 0.28, 0.02]} />
            <meshStandardMaterial
              color="#1E293B"
              roughness={0.18}
              metalness={0.35}
            />
          </mesh>
        </group>

        {/* Front Windshield Frame & Curved Glass */}
        <mesh position={[0, 1.01, -0.82]} rotation={[-0.26, 0, 0]} castShadow>
          <boxGeometry args={[1.08, 0.56, 0.04]} />
          <meshStandardMaterial color="#14532D" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.02, -0.83]} rotation={[-0.26, 0, 0]}>
          <boxGeometry args={[0.92, 0.42, 0.05]} />
          <meshPhysicalMaterial
            color="#BAE6FD"
            roughness={0.08}
            metalness={0.1}
            transparent
            opacity={0.45}
            clearcoat={1}
          />
        </mesh>

        {/* Side Canopy Support Struts (tubular steel) */}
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

        {/* Realistic Articulated Seated Driver Silhouette (NO blocky cubes) */}
        <group ref={driverRef} position={[0, 0.56, -0.22]}>
          {/* Seat cushion */}
          <mesh position={[0, -0.05, 0.02]}>
            <capsuleGeometry args={[0.16, 0.24, 8, 12]} />
            <meshStandardMaterial color="#27272A" roughness={0.85} />
          </mesh>
          {/* Seated thighs */}
          <mesh position={[-0.1, 0.02, -0.16]} rotation={[1.38, 0, 0]}>
            <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </mesh>
          <mesh position={[0.1, 0.02, -0.16]} rotation={[1.38, 0, 0]}>
            <capsuleGeometry args={[0.075, 0.24, 6, 10]} />
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </mesh>
          {/* Khaki/olive collared shirt torso leaning slightly forward */}
          <mesh position={[0, 0.28, 0.01]} rotation={[0.18, 0, 0]} castShadow>
            <capsuleGeometry args={[0.165, 0.26, 8, 14]} />
            <meshStandardMaterial color="#7C7662" roughness={0.82} />
          </mesh>
          {/* Head & dark hair */}
          <mesh position={[0, 0.58, -0.05]} castShadow>
            <sphereGeometry args={[0.125, 14, 14]} />
            <meshStandardMaterial color="#7C4D33" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.63, -0.03]}>
            <sphereGeometry args={[0.122, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#18181B" roughness={0.9} />
          </mesh>
          {/* Arms reaching forward to chrome handlebars */}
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

        {/* Chrome Handlebars + Side Mirrors */}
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

        {/* Chrome Side Mirrors */}
        {([-1, 1] as const).map((side) => (
          <mesh key={side} position={[side * 0.64, 1.02, -0.74]}>
            <capsuleGeometry args={[0.045, 0.05, 6, 10]} />
            <meshStandardMaterial color="#E4E4E7" metalness={0.9} roughness={0.14} />
          </mesh>
        ))}

        {/* Vertical Glowing Red/Amber Tail Lights */}
        <mesh position={[-0.49, 0.44, 1.26]}>
          <capsuleGeometry args={[0.048, 0.1, 6, 10]} />
          <meshStandardMaterial
            ref={tailLeftMatRef}
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={1.1}
          />
        </mesh>
        <mesh position={[0.49, 0.44, 1.26]}>
          <capsuleGeometry args={[0.048, 0.1, 6, 10]} />
          <meshStandardMaterial
            ref={tailRightMatRef}
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={1.1}
          />
        </mesh>

        {/* Front Halogen Headlight + Warm Volumetric Light Cone */}
        <group position={[0, 0.56, -1.23]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.11, 0.12, 0.08, 16]} />
            <meshStandardMaterial
              color="#FFFBEB"
              emissive="#FDE68A"
              emissiveIntensity={3.2}
            />
          </mesh>
          {/* Translucent Volumetric Headlight Beam Cone */}
          <mesh position={[0, -0.14, -2.5]} rotation={[-Math.PI / 2 + 0.08, 0, 0]}>
            <coneGeometry args={[1.35, 5.0, 20, 1, true]} />
            <meshBasicMaterial
              color="#FEF08A"
              transparent
              opacity={0.09}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>

      {/* Three Sculpted Tires & Steel Rims */}
      <group ref={frontSteerRef} position={[0, 0.22, -0.96]}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.22, 16, 1, false, 0, Math.PI]} />
          <meshPhysicalMaterial color="#157A3F" roughness={0.34} clearcoat={0.65} />
        </mesh>
        <mesh ref={frontWheelRef} geometry={geos.tireGeo} castShadow>
          <meshStandardMaterial color="#18181B" roughness={0.88} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.115, 0.115, 0.19, 14]} />
          <meshStandardMaterial color="#D4D4D8" metalness={0.82} roughness={0.26} />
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
            <meshStandardMaterial color="#D4D4D8" metalness={0.82} roughness={0.26} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
