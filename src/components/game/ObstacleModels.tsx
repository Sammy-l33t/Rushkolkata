"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ObstacleEntity } from "@/game/obstacleSimulation";
import {
  getMiniBusLiveryTexture,
  getPoliceBarricadeTexture,
  getStopSignTexture,
} from "@/game/textures";
import { getZoneStateAtDistance } from "@/game/zones";

/**
 * Shared sculpted geometries for vehicles and organic models (created once)
 */
function buildObstacleGeometries() {
  // 1. Hindustan Ambassador Mk-IV curved side silhouette
  const ambyShape = new THREE.Shape();
  ambyShape.moveTo(-1.82, 0.28); // front chrome bumper
  ambyShape.quadraticCurveTo(-1.86, 0.68, -1.68, 0.78); // bulbous front fender
  ambyShape.quadraticCurveTo(-1.25, 0.84, -0.78, 0.86); // curved hood
  ambyShape.quadraticCurveTo(-0.56, 1.32, -0.2, 1.38); // sloped windshield
  ambyShape.quadraticCurveTo(0.2, 1.4, 0.62, 1.34); // domed roof
  ambyShape.quadraticCurveTo(0.95, 1.15, 1.18, 0.92); // fastback rear window
  ambyShape.quadraticCurveTo(1.62, 0.88, 1.82, 0.7); // rounded vintage trunk
  ambyShape.quadraticCurveTo(1.86, 0.45, 1.8, 0.26); // rear tail apron
  ambyShape.closePath();

  const ambyGeo = new THREE.ExtrudeGeometry(ambyShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 2,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  });
  ambyGeo.translate(0, 0, -0.74);
  ambyGeo.rotateY(-Math.PI / 2);

  // 2. Kolkata Blue-and-White Mini-Bus curved body
  const busShape = new THREE.Shape();
  busShape.moveTo(-2.75, 0.36);
  busShape.quadraticCurveTo(-2.82, 1.35, -2.65, 2.35); // curved front face
  busShape.quadraticCurveTo(-2.55, 2.65, -2.2, 2.68); // rounded roof front
  busShape.lineTo(2.4, 2.68);
  busShape.quadraticCurveTo(2.75, 2.65, 2.78, 2.35);
  busShape.lineTo(2.8, 0.42);
  busShape.closePath();

  const busGeo = new THREE.ExtrudeGeometry(busShape, {
    depth: 1.98,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 2,
    bevelSize: 0.09,
    bevelThickness: 0.09,
  });
  busGeo.translate(0, 0, -0.99);
  busGeo.rotateY(-Math.PI / 2);

  // 3. Sculpted vehicle wheel tire
  const tirePts = [
    new THREE.Vector2(0.14, -0.1),
    new THREE.Vector2(0.24, -0.105),
    new THREE.Vector2(0.29, -0.06),
    new THREE.Vector2(0.295, 0),
    new THREE.Vector2(0.29, 0.06),
    new THREE.Vector2(0.24, 0.105),
    new THREE.Vector2(0.14, 0.1),
  ];
  const carTireGeo = new THREE.LatheGeometry(tirePts, 20);
  carTireGeo.rotateZ(Math.PI / 2);

  return { ambyGeo, busGeo, carTireGeo };
}

let cachedObsGeos: ReturnType<typeof buildObstacleGeometries> | null = null;
function getObstacleGeometries() {
  if (!cachedObsGeos) cachedObsGeos = buildObstacleGeometries();
  return cachedObsGeos;
}

/**
 * Reusable smooth articulated human skeleton (capsules + rounded joints — NO Minecraft boxes)
 */
const ArticulatedPerson: React.FC<{
  shirtColor: string;
  pantsColor: string;
  skinColor?: string;
  capColor?: string;
  hairColor?: string;
  shawlColor?: string;
  walkPhaseRef?: React.MutableRefObject<number>;
  rightArmRaised?: boolean;
  children?: React.ReactNode;
}> = ({
  shirtColor,
  pantsColor,
  skinColor = "#8D5B3C",
  capColor,
  hairColor = "#1C1917",
  shawlColor,
  rightArmRaised = false,
  children,
}) => {
  return (
    <group>
      {/* Left & Right Articulated Legs */}
      <mesh position={[-0.1, 0.44, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.62, 6, 10]} />
        <meshStandardMaterial color={pantsColor} roughness={0.78} />
      </mesh>
      <mesh position={[0.1, 0.44, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.62, 6, 10]} />
        <meshStandardMaterial color={pantsColor} roughness={0.78} />
      </mesh>
      {/* Shoes */}
      <mesh position={[-0.1, 0.06, 0.04]}>
        <capsuleGeometry args={[0.06, 0.1, 4, 8]} />
        <meshStandardMaterial color="#18181B" roughness={0.85} />
      </mesh>
      <mesh position={[0.1, 0.06, 0.04]}>
        <capsuleGeometry args={[0.06, 0.1, 4, 8]} />
        <meshStandardMaterial color="#18181B" roughness={0.85} />
      </mesh>

      {/* Rounded Torso */}
      <mesh position={[0, 1.08, 0]} castShadow>
        <capsuleGeometry args={[0.18, 0.36, 8, 14]} />
        <meshStandardMaterial color={shirtColor} roughness={0.74} />
      </mesh>

      {shawlColor && (
        <mesh position={[-0.11, 1.15, 0.02]} rotation={[0.1, 0, 0.24]}>
          <capsuleGeometry args={[0.085, 0.38, 6, 10]} />
          <meshStandardMaterial color={shawlColor} roughness={0.88} />
        </mesh>
      )}

      {/* Left Arm */}
      <mesh position={[-0.24, 1.06, 0]} rotation={[0, 0, 0.14]} castShadow>
        <capsuleGeometry args={[0.055, 0.38, 6, 10]} />
        <meshStandardMaterial color={shirtColor} roughness={0.76} />
      </mesh>

      {/* Right Arm (optionally raised for waving/baton) */}
      {!rightArmRaised && (
        <mesh position={[0.24, 1.06, 0]} rotation={[0, 0, -0.14]} castShadow>
          <capsuleGeometry args={[0.055, 0.38, 6, 10]} />
          <meshStandardMaterial color={shirtColor} roughness={0.76} />
        </mesh>
      )}

      {/* Neck & Head */}
      <mesh position={[0, 1.42, 0]}>
        <cylinderGeometry args={[0.055, 0.065, 0.1, 10]} />
        <meshStandardMaterial color={skinColor} roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.56, 0]} castShadow>
        <sphereGeometry args={[0.135, 16, 16]} />
        <meshStandardMaterial color={skinColor} roughness={0.66} />
      </mesh>

      {/* Hair or Cap */}
      {capColor ? (
        <group position={[0, 1.66, 0]}>
          <mesh>
            <cylinderGeometry args={[0.155, 0.14, 0.09, 16]} />
            <meshStandardMaterial color={capColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.03, 0.12]} rotation={[0.15, 0, 0]}>
            <cylinderGeometry args={[0.13, 0.14, 0.02, 12, 1, false, -1.1, 2.2]} />
            <meshStandardMaterial color="#0F172A" roughness={0.4} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, 1.6, -0.02]}>
          <sphereGeometry args={[0.132, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color={hairColor} roughness={0.9} />
        </mesh>
      )}

      {children}
    </group>
  );
};

const PoliceCheckpostMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const redBeaconRef = useRef<THREE.MeshStandardMaterial>(null);
  const blueBeaconRef = useRef<THREE.MeshStandardMaterial>(null);
  const armRef = useRef<THREE.Group>(null);

  const barricadeTex = useMemo(() => getPoliceBarricadeTexture(), []);
  const stopTex = useMemo(() => getStopSignTexture(), []);

  const { roadWidth, slopePitch } = getZoneStateAtDistance(Math.max(0, -entity.z));
  const halfRoad = roadWidth * 0.5;
  const gapLeft = entity.gapX - entity.gapHalfWidth;
  const gapRight = entity.gapX + entity.gapHalfWidth;

  const leftWidth = Math.max(0, gapLeft - -halfRoad);
  const rightWidth = Math.max(0, halfRoad - gapRight);
  const leftCenter = -halfRoad + leftWidth * 0.5;
  const rightCenter = gapRight + rightWidth * 0.5;
  const sergeantX = leftWidth > rightWidth ? gapLeft - 0.62 : gapRight + 0.62;

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.position.set(entity.x, entity.y, entity.z);
      groupRef.current.rotation.x = slopePitch;
    }
    const t = clock.elapsedTime;
    const redOn = Math.sin(t * 14) > 0;
    if (redBeaconRef.current) redBeaconRef.current.emissiveIntensity = redOn ? 4.2 : 0.25;
    if (blueBeaconRef.current) blueBeaconRef.current.emissiveIntensity = redOn ? 0.25 : 4.2;
    if (armRef.current) {
      armRef.current.rotation.x = Math.sin(t * 5.2) * 0.18;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Left & Right Tubular Metal Kolkata Traffic Police Barricades */}
      {[
        { width: leftWidth, center: leftCenter },
        { width: rightWidth, center: rightCenter },
      ].map(
        ({ width, center }, idx) =>
          width > 0.35 && (
            <group key={idx} position={[center, 0, 0]}>
              <mesh position={[0, 0.72, 0]} castShadow>
                <boxGeometry args={[width, 0.62, 0.08]} />
                <meshStandardMaterial
                  map={barricadeTex}
                  roughness={0.38}
                  metalness={0.35}
                />
              </mesh>
              {/* Tubular steel A-frame supports */}
              {[-width * 0.42, width * 0.42].map((lx, j) => (
                <group key={j} position={[lx, 0, 0]}>
                  <mesh position={[0, 0.52, -0.16]} rotation={[0.25, 0, 0]}>
                    <cylinderGeometry args={[0.025, 0.025, 1.05, 8]} />
                    <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0.52, 0.16]} rotation={[-0.25, 0, 0]}>
                    <cylinderGeometry args={[0.025, 0.025, 1.05, 8]} />
                    <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.3} />
                  </mesh>
                </group>
              ))}
            </group>
          )
      )}

      {/* Flashing Red/Blue Beacon Post beside open gap */}
      <group position={[entity.gapX + (leftWidth > rightWidth ? 1.15 : -1.15), 0, -0.35]}>
        <mesh position={[0, 0.68, 0]}>
          <cylinderGeometry args={[0.035, 0.12, 1.36, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[-0.1, 1.4, 0]}>
          <capsuleGeometry args={[0.065, 0.08, 6, 10]} />
          <meshStandardMaterial
            ref={redBeaconRef}
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={3.5}
          />
        </mesh>
        <mesh position={[0.1, 1.4, 0]}>
          <capsuleGeometry args={[0.065, 0.08, 6, 10]} />
          <meshStandardMaterial
            ref={blueBeaconRef}
            color="#3B82F6"
            emissive="#2563EB"
            emissiveIntensity={0.3}
          />
        </mesh>
      </group>

      {/* Smooth Articulated Traffic Police Sergeant in White Uniform */}
      <group position={[sergeantX, 0, 0.35]}>
        <ArticulatedPerson
          shirtColor="#F8FAFC"
          pantsColor="#F1F5F9"
          capColor="#FFFFFF"
          rightArmRaised
        >
          {/* Navy utility belt */}
          <mesh position={[0, 0.88, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.07, 14]} />
            <meshStandardMaterial color="#0F172A" roughness={0.5} />
          </mesh>
          {/* Raised arm waving glowing baton & STOP sign */}
          <group ref={armRef} position={[0.24, 1.24, 0.04]}>
            <mesh position={[0, 0.18, 0.12]} rotation={[-0.45, 0, -0.12]}>
              <capsuleGeometry args={[0.05, 0.32, 6, 10]} />
              <meshStandardMaterial color="#F8FAFC" />
            </mesh>
            {/* Glowing traffic baton */}
            <mesh position={[0, 0.42, 0.24]} rotation={[0.2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.42, 10]} />
              <meshStandardMaterial
                color="#FCA5A5"
                emissive="#EF4444"
                emissiveIntensity={2.4}
              />
            </mesh>
            {/* STOP sign paddle */}
            <mesh position={[0.08, 0.56, 0.26]}>
              <cylinderGeometry args={[0.22, 0.22, 0.03, 18]} />
              <meshStandardMaterial color="#DC2626" />
            </mesh>
            <mesh position={[0.08, 0.56, 0.28]}>
              <circleGeometry args={[0.2, 18]} />
              <meshBasicMaterial map={stopTex} />
            </mesh>
          </group>
        </ArticulatedPerson>
      </group>
    </group>
  );
};

const AngryDaduMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const umbrellaArmRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    if (entity.ragdollActive) {
      groupRef.current.rotation.set(entity.rotX, entity.rotY, entity.rotZ);
    } else {
      const facing = entity.vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
      groupRef.current.rotation.set(0, facing, 0);
    }
    if (umbrellaArmRef.current) {
      umbrellaArmRef.current.rotation.x = -0.55 + Math.sin(clock.elapsedTime * 11) * 0.52;
    }
  });

  return (
    <group ref={groupRef}>
      <ArticulatedPerson
        shirtColor="#FAF3DD"
        pantsColor="#F5F0E1"
        hairColor="#E4E4E7"
        shawlColor="#7F1D1D"
        rightArmRaised
      >
        {/* Raised arm waving folded Bengali black umbrella */}
        <group ref={umbrellaArmRef} position={[0.24, 1.24, 0]}>
          <mesh position={[0, 0.16, 0.12]} rotation={[-0.4, 0, 0]}>
            <capsuleGeometry args={[0.048, 0.3, 6, 10]} />
            <meshStandardMaterial color="#FAF3DD" />
          </mesh>
          {/* Folded umbrella shaft + fabric cone */}
          <mesh position={[0, 0.42, 0.26]} rotation={[0.45, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.048, 1.05, 10]} />
            <meshStandardMaterial color="#18181B" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.85, 0.48]} rotation={[0.45, 0, Math.PI / 2]}>
            <torusGeometry args={[0.05, 0.018, 8, 12, Math.PI]} />
            <meshStandardMaterial color="#78350F" roughness={0.5} />
          </mesh>
        </group>
      </ArticulatedPerson>
    </group>
  );
};

const PedestrianMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const shirtColor = entity.id % 2 === 0 ? "#0EA5E9" : "#E11D48";
  const pantsColor = entity.id % 3 === 0 ? "#1E293B" : "#3F3F46";

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const bob = Math.abs(Math.sin(clock.elapsedTime * 7 + entity.id)) * 0.04;
    groupRef.current.position.set(entity.x, entity.y + bob, entity.z);
    groupRef.current.rotation.y = entity.vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
  });

  return (
    <group ref={groupRef}>
      <ArticulatedPerson shirtColor={shirtColor} pantsColor={pantsColor} />
    </group>
  );
};

const AmbassadorTaxiMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const hazardLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const hazardRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const geos = useMemo(() => getObstacleGeometries(), []);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const { slopePitch } = getZoneStateAtDistance(Math.max(0, -entity.z));
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    const yaw = entity.oncoming ? Math.PI : 0;
    const turnLean = THREE.MathUtils.clamp(-entity.vx * 0.04, -0.2, 0.2);
    groupRef.current.rotation.set(slopePitch, yaw + turnLean, 0);

    const blink = Math.sin(clock.elapsedTime * 16) > 0;
    const hazardIntensity = entity.laneCutTriggered && blink ? 4.2 : 0.3;
    if (hazardLeftRef.current) hazardLeftRef.current.emissiveIntensity = hazardIntensity;
    if (hazardRightRef.current) hazardRightRef.current.emissiveIntensity = hazardIntensity;
  });

  return (
    <group ref={groupRef}>
      {/* Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <circleGeometry args={[1.95, 24]} />
        <meshBasicMaterial color="#050507" transparent opacity={0.46} />
      </mesh>

      {/* Sculpted Glossy Canary-Yellow Hindustan Ambassador Body */}
      <mesh geometry={geos.ambyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#EAB308"
          roughness={0.28}
          metalness={0.22}
          clearcoat={0.85}
          clearcoatRoughness={0.14}
        />
      </mesh>

      {/* Curved Dark Tinted Windshields (front & rear) */}
      <mesh position={[0, 1.12, -0.52]} rotation={[-0.68, 0, 0]}>
        <boxGeometry args={[1.26, 0.44, 0.06]} />
        <meshPhysicalMaterial color="#0F172A" roughness={0.12} clearcoat={1} />
      </mesh>
      <mesh position={[0, 1.1, 0.92]} rotation={[0.62, 0, 0]}>
        <boxGeometry args={[1.22, 0.42, 0.06]} />
        <meshPhysicalMaterial color="#0F172A" roughness={0.12} clearcoat={1} />
      </mesh>

      {/* Classic Roof TAXI Illuminated Sign */}
      <mesh position={[0, 1.49, -0.05]}>
        <capsuleGeometry args={[0.075, 0.34, 6, 10]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FACC15"
          emissiveIntensity={1.6}
        />
      </mesh>

      {/* Chrome Front & Rear Curved Bumpers */}
      <mesh position={[0, 0.3, -1.86]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.055, 1.54, 6, 12]} />
        <meshStandardMaterial color="#E4E4E7" metalness={0.94} roughness={0.14} />
      </mesh>
      <mesh position={[0, 0.3, 1.86]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.055, 1.54, 6, 12]} />
        <meshStandardMaterial color="#E4E4E7" metalness={0.94} roughness={0.14} />
      </mesh>

      {/* Round Vintage Headlights */}
      {([-0.56, 0.56] as const).map((hx, i) => (
        <mesh key={i} position={[hx, 0.64, -1.84]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 0.06, 14]} />
          <meshStandardMaterial
            color="#FFFBEB"
            emissive="#FDE68A"
            emissiveIntensity={3.2}
          />
        </mesh>
      ))}

      {/* Vertical Oval Red Taillights & Amber Blinkers */}
      {([-0.62, 0.62] as const).map((tx, i) => (
        <mesh key={i} position={[tx, 0.62, 1.84]}>
          <capsuleGeometry args={[0.055, 0.14, 6, 10]} />
          <meshStandardMaterial
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={2.2}
          />
        </mesh>
      ))}
      <mesh position={[-0.75, 0.62, 1.83]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial
          ref={hazardLeftRef}
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.3}
        />
      </mesh>
      <mesh position={[0.75, 0.62, 1.83]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial
          ref={hazardRightRef}
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.3}
        />
      </mesh>

      {/* 4 Sculpted Tires + Chrome Hubcaps */}
      {[
        [-0.78, 0.29, -1.16],
        [0.78, 0.29, -1.16],
        [-0.78, 0.29, 1.12],
        [0.78, 0.29, 1.12],
      ].map(([wx, wy, wz], idx) => (
        <group key={idx} position={[wx, wy, wz]}>
          <mesh geometry={geos.carTireGeo} castShadow>
            <meshStandardMaterial color="#18181B" roughness={0.86} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.14, 0.14, 0.22, 14]} />
            <meshStandardMaterial color="#E4E4E7" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const KolkataMiniBusMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftBlinkRef = useRef<THREE.MeshStandardMaterial>(null);
  const geos = useMemo(() => getObstacleGeometries(), []);
  const liveryTex = useMemo(() => getMiniBusLiveryTexture(), []);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const { slopePitch } = getZoneStateAtDistance(Math.max(0, -entity.z));
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    const yaw = entity.oncoming ? Math.PI : 0;
    const turnLean = THREE.MathUtils.clamp(-entity.vx * 0.03, -0.14, 0.14);
    groupRef.current.rotation.set(slopePitch, yaw + turnLean, 0);

    if (leftBlinkRef.current) {
      const blinkOn = entity.laneCutTriggered && Math.sin(clock.elapsedTime * 15) > 0;
      leftBlinkRef.current.emissiveIntensity = blinkOn ? 4.2 : 0.2;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <circleGeometry args={[2.9, 24]} />
        <meshBasicMaterial color="#050507" transparent opacity={0.5} />
      </mesh>

      {/* Sculpted Curved Bus Shell */}
      <mesh geometry={geos.busGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#1D4ED8"
          roughness={0.36}
          metalness={0.2}
          clearcoat={0.65}
        />
      </mesh>

      {/* White Upper Cabin Band */}
      <mesh position={[0, 1.98, 0]}>
        <boxGeometry args={[2.18, 1.1, 5.45]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.42} />
      </mesh>

      {/* Orange Waist Belt */}
      <mesh position={[0, 1.38, 0]}>
        <boxGeometry args={[2.2, 0.16, 5.5]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.4} />
      </mesh>

      {/* Front & Rear Livery / Route Board Panels */}
      <mesh position={[0, 1.48, -2.81]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.95, 1.95]} />
        <meshStandardMaterial map={liveryTex} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.48, 2.84]}>
        <planeGeometry args={[1.95, 1.95]} />
        <meshStandardMaterial map={liveryTex} roughness={0.45} />
      </mesh>

      {/* Dark Window Strip Along Sides & Front */}
      <mesh position={[0, 1.94, 0]}>
        <boxGeometry args={[2.22, 0.58, 4.9]} />
        <meshPhysicalMaterial color="#0F172A" roughness={0.14} clearcoat={0.9} />
      </mesh>

      {/* Steel Roof Rack */}
      <mesh position={[0, 2.8, 0.3]}>
        <boxGeometry args={[1.85, 0.08, 3.8]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.35} />
      </mesh>

      {/* Glowing Twin Headlights */}
      {([-0.72, 0.72] as const).map((hx, i) => (
        <mesh key={i} position={[hx, 0.78, -2.84]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.06, 14]} />
          <meshStandardMaterial
            color="#FFFBEB"
            emissive="#FDE68A"
            emissiveIntensity={3.5}
          />
        </mesh>
      ))}

      {/* Tail Lights & Left Turn Blinker */}
      {([-0.78, 0.78] as const).map((tx, i) => (
        <mesh key={i} position={[tx, 0.78, 2.86]}>
          <capsuleGeometry args={[0.06, 0.16, 6, 10]} />
          <meshStandardMaterial
            color="#EF4444"
            emissive="#DC2626"
            emissiveIntensity={2.1}
          />
        </mesh>
      ))}
      <mesh position={[-0.95, 0.78, 2.86]}>
        <sphereGeometry args={[0.07, 10, 10]} />
        <meshStandardMaterial
          ref={leftBlinkRef}
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.2}
        />
      </mesh>

      {/* 4 Bus Wheels */}
      {[
        [-0.98, 0.36, -1.75],
        [0.98, 0.36, -1.75],
        [-0.98, 0.36, 1.75],
        [0.98, 0.36, 1.75],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]} scale={1.25} geometry={geos.carTireGeo} castShadow>
          <meshStandardMaterial color="#18181B" roughness={0.88} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Smooth sculpted organic Cow & Pariah Street Dog (NO boxy voxel shapes)
 */
const StreetAnimalMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    if (entity.scattered) {
      groupRef.current.rotation.y = entity.scatterDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      groupRef.current.rotation.y = entity.variant === "cow" ? 0.5 : -0.4;
    }
    if (headRef.current && !entity.frozenByLateHorn) {
      headRef.current.rotation.x = Math.sin(clock.elapsedTime * 2.6 + entity.id) * 0.12;
    }
  });

  if (entity.variant === "dog") {
    return (
      <group ref={groupRef}>
        {/* Smooth organic Street Dog torso */}
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.16, 0.42, 8, 14]} />
          <meshStandardMaterial color="#B47B44" roughness={0.88} />
        </mesh>
        {/* Legs */}
        {[
          [-0.1, 0.14, -0.2],
          [0.1, 0.14, -0.2],
          [-0.1, 0.14, 0.2],
          [0.1, 0.14, 0.2],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]}>
            <capsuleGeometry args={[0.04, 0.18, 4, 8]} />
            <meshStandardMaterial color="#9E6835" roughness={0.9} />
          </mesh>
        ))}
        {/* Curved Tail */}
        <mesh position={[0, 0.36, -0.34]} rotation={[0.7, 0, 0]}>
          <capsuleGeometry args={[0.03, 0.2, 4, 8]} />
          <meshStandardMaterial color="#9E6835" />
        </mesh>
        {/* Neck, Snout & Floppy Ears */}
        <group ref={headRef} position={[0, 0.4, 0.28]}>
          <mesh>
            <sphereGeometry args={[0.13, 12, 12]} />
            <meshStandardMaterial color="#A86F3B" roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.03, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.06, 0.08, 6, 10]} />
            <meshStandardMaterial color="#7C4E27" roughness={0.85} />
          </mesh>
          <mesh position={[-0.1, 0.07, -0.01]} rotation={[0, 0, 0.35]}>
            <coneGeometry args={[0.04, 0.11, 8]} />
            <meshStandardMaterial color="#6B4423" />
          </mesh>
          <mesh position={[0.1, 0.07, -0.01]} rotation={[0, 0, -0.35]}>
            <coneGeometry args={[0.04, 0.11, 8]} />
            <meshStandardMaterial color="#6B4423" />
          </mesh>
        </group>
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      {/* Smooth organic Street Cow barrel torso */}
      <mesh position={[0, 0.74, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.33, 0.72, 10, 16]} />
        <meshStandardMaterial color="#F5F2EB" roughness={0.86} />
      </mesh>
      {/* Characteristic Zebu hump */}
      <mesh position={[0, 1.05, 0.28]} castShadow>
        <sphereGeometry args={[0.19, 12, 12]} />
        <meshStandardMaterial color="#EAE4D7" roughness={0.86} />
      </mesh>
      {/* Organic brown patch */}
      <mesh position={[0.18, 0.78, -0.05]}>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.88} />
      </mesh>
      {/* 4 Sculpted Legs */}
      {[
        [-0.2, 0.32, -0.36],
        [0.2, 0.32, -0.36],
        [-0.2, 0.32, 0.36],
        [0.2, 0.32, 0.36],
      ].map(([lx, ly, lz], i) => (
        <mesh key={i} position={[lx, ly, lz]} castShadow>
          <capsuleGeometry args={[0.065, 0.46, 6, 10]} />
          <meshStandardMaterial color="#EAE4D7" roughness={0.86} />
        </mesh>
      ))}
      {/* Tail */}
      <mesh position={[0, 0.72, -0.58]} rotation={[-0.25, 0, 0]}>
        <capsuleGeometry args={[0.025, 0.44, 4, 8]} />
        <meshStandardMaterial color="#D6D3D1" />
      </mesh>
      {/* Neck, Head, Snout & Curved Horns */}
      <group ref={headRef} position={[0, 0.94, 0.62]}>
        <mesh rotation={[-0.45, 0, 0]}>
          <capsuleGeometry args={[0.16, 0.26, 8, 12]} />
          <meshStandardMaterial color="#F5F2EB" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.04, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.12, 0.16, 8, 12]} />
          <meshStandardMaterial color="#E7E0D3" roughness={0.85} />
        </mesh>
        {/* Curved horns */}
        <mesh position={[-0.14, 0.18, 0.12]} rotation={[0.2, 0, 0.55]}>
          <coneGeometry args={[0.035, 0.24, 10]} />
          <meshStandardMaterial color="#D6D3D1" roughness={0.5} />
        </mesh>
        <mesh position={[0.14, 0.18, 0.12]} rotation={[0.2, 0, -0.55]}>
          <coneGeometry args={[0.035, 0.24, 10]} />
          <meshStandardMaterial color="#D6D3D1" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
};

const TanaRickshawMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const wheelLeftRef = useRef<THREE.Group>(null);
  const wheelRightRef = useRef<THREE.Group>(null);
  const pullerRef = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const { slopePitch } = getZoneStateAtDistance(Math.max(0, -entity.z));
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    groupRef.current.rotation.x = slopePitch;

    if (wheelLeftRef.current) wheelLeftRef.current.rotation.x -= delta * 4.5;
    if (wheelRightRef.current) wheelRightRef.current.rotation.x -= delta * 4.5;
    if (pullerRef.current) {
      pullerRef.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.05;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Tall Spoked Wheels */}
      {[
        { ref: wheelLeftRef, x: -0.64 },
        { ref: wheelRightRef, x: 0.64 },
      ].map(({ ref, x }, idx) => (
        <group key={idx} ref={ref} position={[x, 0.56, 0.2]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.54, 0.038, 10, 24]} />
            <meshStandardMaterial color="#451A03" roughness={0.82} />
          </mesh>
          {[0, 1, 2, 3].map((s) => (
            <mesh key={s} rotation={[(s * Math.PI) / 4, 0, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 1.04, 6]} />
              <meshStandardMaterial color="#78350F" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Curved Wooden Carriage & Folded Black Hood */}
      <mesh position={[0, 0.68, 0.25]} castShadow>
        <capsuleGeometry args={[0.42, 0.38, 8, 12]} />
        <meshStandardMaterial color="#78350F" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.18, 0.35]} rotation={[0.15, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.48, 0.48, 1.08, 16, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#1C1917" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Twin Curved Wooden Pulling Shafts */}
      {([-0.36, 0.36] as const).map((sx, i) => (
        <mesh key={i} position={[sx, 0.65, -0.82]} rotation={[Math.PI / 2 + 0.1, 0, 0]}>
          <capsuleGeometry args={[0.028, 1.72, 6, 8]} />
          <meshStandardMaterial color="#57260B" roughness={0.8} />
        </mesh>
      ))}

      {/* Articulated Puller Jogging Ahead */}
      <group ref={pullerRef} position={[0, 0, -1.56]} rotation={[0, Math.PI, 0]}>
        <ArticulatedPerson shirtColor="#CBD5E1" pantsColor="#334155" />
      </group>
    </group>
  );
};

const NitroCanisterMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.visible = !entity.collected;
    const bob = Math.sin(clock.elapsedTime * 4.5 + entity.id) * 0.14;
    groupRef.current.position.set(entity.x, entity.y + 0.72 + bob, entity.z);
    groupRef.current.rotation.y = clock.elapsedTime * 2.8 + entity.id;
    groupRef.current.rotation.z = 0.22;
  });

  return (
    <group ref={groupRef}>
      {/* Tall Electric Green Vertical Light Pillar */}
      <mesh position={[0, 4.5, 0]} rotation={[0, 0, -0.22]}>
        <cylinderGeometry args={[0.26, 0.42, 10.5, 14, 1, true]} />
        <meshBasicMaterial
          color="#00E5B4"
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <capsuleGeometry args={[0.22, 0.46, 8, 14]} />
        <meshStandardMaterial
          color="#00E5B4"
          emissive="#00E5B4"
          emissiveIntensity={2.8}
          metalness={0.55}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.12, 10]} />
        <meshStandardMaterial color="#E4E4E7" metalness={0.85} roughness={0.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.68, 0]}>
        <ringGeometry args={[0.3, 0.52, 16]} />
        <meshBasicMaterial color="#00E5B4" transparent opacity={0.58} />
      </mesh>
    </group>
  );
};

const BoostAmmoPickupMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.visible = !entity.collected;
    const bob = Math.sin(clock.elapsedTime * 4.2 + entity.id) * 0.14;
    groupRef.current.position.set(entity.x, entity.y + 0.72 + bob, entity.z);
    groupRef.current.rotation.y = -clock.elapsedTime * 2.5 + entity.id;
  });

  return (
    <group ref={groupRef}>
      {/* Tall Amber-Orange Vertical Light Pillar */}
      <mesh position={[0, 4.5, 0]}>
        <cylinderGeometry args={[0.26, 0.42, 10.5, 14, 1, true]} />
        <meshBasicMaterial
          color="#FF8A3D"
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[0.45, 0.45, 0]}>
        <octahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial
          color="#FFB830"
          emissive="#FF5E3A"
          emissiveIntensity={2.8}
          metalness={0.45}
          roughness={0.2}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.68, 0]}>
        <ringGeometry args={[0.3, 0.52, 16]} />
        <meshBasicMaterial color="#FFB830" transparent opacity={0.58} />
      </mesh>
    </group>
  );
};

export const ObstaclePool: React.FC<{ obstacles: ObstacleEntity[] }> = ({
  obstacles,
}) => {
  return (
    <group>
      {obstacles.map((entity) => {
        switch (entity.kind) {
          case "police-checkpost":
            return <PoliceCheckpostMesh key={entity.id} entity={entity} />;
          case "angry-dadu":
            return <AngryDaduMesh key={entity.id} entity={entity} />;
          case "pedestrian":
            return <PedestrianMesh key={entity.id} entity={entity} />;
          case "ambassador-taxi":
            return <AmbassadorTaxiMesh key={entity.id} entity={entity} />;
          case "kolkata-minibus":
            return <KolkataMiniBusMesh key={entity.id} entity={entity} />;
          case "street-animal":
            return <StreetAnimalMesh key={entity.id} entity={entity} />;
          case "tana-rickshaw":
            return <TanaRickshawMesh key={entity.id} entity={entity} />;
          case "nitro-canister":
            return <NitroCanisterMesh key={entity.id} entity={entity} />;
          case "boost-ammo":
            return <BoostAmmoPickupMesh key={entity.id} entity={entity} />;
        }
      })}
    </group>
  );
};
