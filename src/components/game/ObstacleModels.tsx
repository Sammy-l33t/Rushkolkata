"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ObstacleEntity } from "@/game/obstacleSimulation";
import { getPoliceBarricadeTexture, getStopSignTexture } from "@/game/textures";
import { getZoneStateAtDistance } from "@/game/zones";

const PoliceCheckpostMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const redBeaconRef = useRef<THREE.MeshStandardMaterial>(null);
  const blueBeaconRef = useRef<THREE.MeshStandardMaterial>(null);
  const armRef = useRef<THREE.Group>(null);

  const barricadeTex = useMemo(() => getPoliceBarricadeTexture(), []);
  const stopTex = useMemo(() => getStopSignTexture(), []);

  const { roadWidth } = getZoneStateAtDistance(Math.max(0, -entity.z));
  const halfRoad = roadWidth * 0.5;
  const gapLeft = entity.gapX - entity.gapHalfWidth;
  const gapRight = entity.gapX + entity.gapHalfWidth;

  const leftWidth = Math.max(0, gapLeft - -halfRoad);
  const rightWidth = Math.max(0, halfRoad - gapRight);
  const leftCenter = -halfRoad + leftWidth * 0.5;
  const rightCenter = gapRight + rightWidth * 0.5;

  // Sergeant stands right beside the open gap
  const sergeantX = leftWidth > rightWidth ? gapLeft - 0.55 : gapRight + 0.55;

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.position.set(entity.x, entity.y, entity.z);
    }
    const t = clock.elapsedTime;
    const redOn = Math.sin(t * 14) > 0;
    if (redBeaconRef.current) redBeaconRef.current.emissiveIntensity = redOn ? 4.0 : 0.25;
    if (blueBeaconRef.current) blueBeaconRef.current.emissiveIntensity = redOn ? 0.25 : 4.0;
    if (armRef.current) {
      armRef.current.rotation.x = Math.sin(t * 5.5) * 0.16;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Left Kolkata Police Barricade */}
      {leftWidth > 0.35 && (
        <group position={[leftCenter, 0, 0]}>
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[leftWidth, 0.85, 0.28]} />
            <meshStandardMaterial map={barricadeTex} roughness={0.5} />
          </mesh>
          <mesh position={[-leftWidth * 0.42, 0.2, 0]}>
            <boxGeometry args={[0.12, 0.4, 0.56]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
          <mesh position={[leftWidth * 0.42, 0.2, 0]}>
            <boxGeometry args={[0.12, 0.4, 0.56]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      )}

      {/* Right Kolkata Police Barricade */}
      {rightWidth > 0.35 && (
        <group position={[rightCenter, 0, 0]}>
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[rightWidth, 0.85, 0.28]} />
            <meshStandardMaterial map={barricadeTex} roughness={0.5} />
          </mesh>
          <mesh position={[-rightWidth * 0.42, 0.2, 0]}>
            <boxGeometry args={[0.12, 0.4, 0.56]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
          <mesh position={[rightWidth * 0.42, 0.2, 0]}>
            <boxGeometry args={[0.12, 0.4, 0.56]} />
            <meshStandardMaterial color="#1E293B" />
          </mesh>
        </group>
      )}

      {/* Flashing Red/Blue Beacon Tripod beside gap */}
      <group position={[entity.gapX + (leftWidth > rightWidth ? 1.05 : -1.05), 0, -0.35]}>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.04, 0.16, 1.3, 8]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[-0.1, 1.36, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.18, 10]} />
          <meshStandardMaterial
            ref={redBeaconRef}
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={3}
          />
        </mesh>
        <mesh position={[0.1, 1.36, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.18, 10]} />
          <meshStandardMaterial
            ref={blueBeaconRef}
            color="#3B82F6"
            emissive="#2563EB"
            emissiveIntensity={0.3}
          />
        </mesh>
      </group>

      {/* Kolkata Traffic Police Sergeant in Iconic White Uniform */}
      <group position={[sergeantX, 0, 0.35]}>
        {/* White trousers */}
        <mesh position={[-0.1, 0.45, 0]} castShadow>
          <boxGeometry args={[0.15, 0.9, 0.16]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.65} />
        </mesh>
        <mesh position={[0.1, 0.45, 0]} castShadow>
          <boxGeometry args={[0.15, 0.9, 0.16]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.65} />
        </mesh>
        {/* White tunic */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.44, 0.58, 0.24]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.58} />
        </mesh>
        {/* Navy belt */}
        <mesh position={[0, 0.92, 0]}>
          <boxGeometry args={[0.46, 0.07, 0.26]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {/* Head */}
        <mesh position={[0, 1.6, 0]}>
          <sphereGeometry args={[0.15, 12, 12]} />
          <meshStandardMaterial color="#8D5B3C" roughness={0.65} />
        </mesh>
        {/* White Sergeant Peak Cap */}
        <mesh position={[0, 1.74, 0]}>
          <cylinderGeometry args={[0.17, 0.15, 0.1, 12]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.7, 0.14]}>
          <boxGeometry args={[0.2, 0.03, 0.12]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {/* Raised arm holding circular STOP sign facing oncoming player (+Z) */}
        <group ref={armRef} position={[0.28, 1.35, 0.05]}>
          <mesh position={[0, 0.18, 0.1]} rotation={[-0.35, 0, 0]}>
            <boxGeometry args={[0.11, 0.42, 0.11]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0, 0.44, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.04, 16]} />
            <meshStandardMaterial color="#DC2626" />
          </mesh>
          <mesh position={[0, 0.44, 0.245]}>
            <circleGeometry args={[0.22, 16]} />
            <meshBasicMaterial map={stopTex} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

const AngryDaduMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const stickArmRef = useRef<THREE.Group>(null);
  const legLeftRef = useRef<THREE.Mesh>(null);
  const legRightRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    if (entity.ragdollActive) {
      groupRef.current.rotation.set(entity.rotX, entity.rotY, entity.rotZ);
    } else {
      const facing = entity.vx >= 0 ? Math.PI / 2 : -Math.PI / 2;
      groupRef.current.rotation.set(0, facing, 0);
    }

    const t = clock.elapsedTime;
    if (stickArmRef.current) {
      stickArmRef.current.rotation.x = -0.6 + Math.sin(t * 10) * 0.48;
    }
    if (legLeftRef.current && legRightRef.current && !entity.ragdollActive) {
      legLeftRef.current.rotation.x = Math.sin(t * 6) * 0.28;
      legRightRef.current.rotation.x = -Math.sin(t * 6) * 0.28;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Dhoti legs */}
      <mesh ref={legLeftRef} position={[-0.1, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#F5F0E1" roughness={0.8} />
      </mesh>
      <mesh ref={legRightRef} position={[0.1, 0.42, 0]} castShadow>
        <boxGeometry args={[0.15, 0.82, 0.16]} />
        <meshStandardMaterial color="#F5F0E1" roughness={0.8} />
      </mesh>
      {/* Cream Bengali Panjabi kurta */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <boxGeometry args={[0.42, 0.56, 0.25]} />
        <meshStandardMaterial color="#FAF3DD" roughness={0.75} />
      </mesh>
      {/* Maroon shawl over shoulder */}
      <mesh position={[-0.14, 1.15, 0]}>
        <boxGeometry args={[0.18, 0.44, 0.28]} />
        <meshStandardMaterial color="#7F1D1D" roughness={0.88} />
      </mesh>
      {/* Head + grey hair */}
      <mesh position={[0, 1.48, 0]}>
        <sphereGeometry args={[0.15, 12, 12]} />
        <meshStandardMaterial color="#8D5B3C" roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.54, -0.04]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial color="#D4D4D8" roughness={0.9} />
      </mesh>
      {/* Raised arm waving wooden walking stick */}
      <group ref={stickArmRef} position={[0.25, 1.24, 0]}>
        <mesh position={[0, 0.16, 0.1]}>
          <boxGeometry args={[0.1, 0.36, 0.1]} />
          <meshStandardMaterial color="#FAF3DD" />
        </mesh>
        {/* Wooden walking stick */}
        <mesh position={[0, 0.36, 0.26]} rotation={[0.45, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.022, 1.15, 8]} />
          <meshStandardMaterial color="#6B3E26" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.85, 0.48]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.06, 0.024, 8, 12, Math.PI]} />
          <meshStandardMaterial color="#57311D" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
};

const AmbassadorTaxiMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const hazardLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const hazardRightRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    groupRef.current.rotation.y = THREE.MathUtils.clamp(-entity.vx * 0.04, -0.22, 0.22);

    const blink = Math.sin(clock.elapsedTime * 16) > 0;
    const hazardIntensity = entity.laneCutTriggered && blink ? 3.8 : 0.35;
    if (hazardLeftRef.current) hazardLeftRef.current.emissiveIntensity = hazardIntensity;
    if (hazardRightRef.current) hazardRightRef.current.emissiveIntensity = hazardIntensity;
  });

  return (
    <group ref={groupRef}>
      {/* Contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[1.9, 4.1]} />
        <meshBasicMaterial color="#09090B" transparent opacity={0.4} />
      </mesh>
      {/* Lower canary yellow Ambassador chassis */}
      <mesh position={[0, 0.56, 0]} castShadow>
        <boxGeometry args={[1.66, 0.68, 3.7]} />
        <meshStandardMaterial color="#FACC15" roughness={0.34} metalness={0.22} />
      </mesh>
      {/* Rounded greenhouse cabin */}
      <mesh position={[0, 1.12, 0.1]} castShadow>
        <boxGeometry args={[1.44, 0.56, 2.1]} />
        <meshStandardMaterial color="#FACC15" roughness={0.34} metalness={0.22} />
      </mesh>
      {/* Classic black-and-yellow taxi roof top + TAXI sign */}
      <mesh position={[0, 1.42, 0.1]}>
        <boxGeometry args={[1.38, 0.08, 1.95]} />
        <meshStandardMaterial color="#18181B" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.54, -0.25]}>
        <boxGeometry args={[0.48, 0.16, 0.2]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FACC15"
          emissiveIntensity={1.1}
        />
      </mesh>
      {/* Rear windshield */}
      <mesh position={[0, 1.12, 1.16]}>
        <boxGeometry args={[1.2, 0.38, 0.04]} />
        <meshStandardMaterial color="#1E293B" roughness={0.2} metalness={0.4} />
      </mesh>
      {/* Chrome rear bumper */}
      <mesh position={[0, 0.3, 1.88]}>
        <boxGeometry args={[1.7, 0.12, 0.1]} />
        <meshStandardMaterial color="#E4E4E7" metalness={0.9} roughness={0.18} />
      </mesh>
      {/* Rear Red Tail Lights & Amber Hazard Blinkers */}
      <mesh position={[-0.62, 0.6, 1.86]}>
        <boxGeometry args={[0.2, 0.14, 0.04]} />
        <meshStandardMaterial color="#DC2626" emissive="#EF4444" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0.62, 0.6, 1.86]}>
        <boxGeometry args={[0.2, 0.14, 0.04]} />
        <meshStandardMaterial color="#DC2626" emissive="#EF4444" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[-0.76, 0.6, 1.86]}>
        <boxGeometry args={[0.12, 0.14, 0.04]} />
        <meshStandardMaterial
          ref={hazardLeftRef}
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh position={[0.76, 0.6, 1.86]}>
        <boxGeometry args={[0.12, 0.14, 0.04]} />
        <meshStandardMaterial
          ref={hazardRightRef}
          color="#F59E0B"
          emissive="#F59E0B"
          emissiveIntensity={0.35}
        />
      </mesh>
      {/* Four Wheels */}
      {[
        [-0.78, 0.28, -1.15],
        [0.78, 0.28, -1.15],
        [-0.78, 0.28, 1.15],
        [0.78, 0.28, 1.15],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.28, 0.28, 0.2, 12]} />
          <meshStandardMaterial color="#18181B" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
};

const StreetAnimalMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(entity.x, entity.y, entity.z);
    if (entity.scattered) {
      groupRef.current.rotation.y = entity.scatterDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      groupRef.current.rotation.y = entity.variant === "cow" ? 0.45 : -0.35;
    }
    if (headRef.current) {
      headRef.current.rotation.x = Math.sin(clock.elapsedTime * 2.5 + entity.id) * 0.1;
    }
  });

  if (entity.variant === "dog") {
    return (
      <group ref={groupRef}>
        {/* Sleeping Pariah Street Dog */}
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.45, 0.34, 0.78]} />
          <meshStandardMaterial color="#B47B44" roughness={0.88} />
        </mesh>
        <group ref={headRef} position={[0.08, 0.28, 0.38]}>
          <mesh>
            <boxGeometry args={[0.26, 0.24, 0.32]} />
            <meshStandardMaterial color="#A16A36" roughness={0.88} />
          </mesh>
          <mesh position={[-0.09, 0.14, -0.04]}>
            <coneGeometry args={[0.05, 0.12, 6]} />
            <meshStandardMaterial color="#6B4423" />
          </mesh>
          <mesh position={[0.09, 0.14, -0.04]}>
            <coneGeometry args={[0.05, 0.12, 6]} />
            <meshStandardMaterial color="#6B4423" />
          </mesh>
        </group>
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      {/* Street Cow */}
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[0.72, 0.68, 1.45]} />
        <meshStandardMaterial color="#F5F2EB" roughness={0.85} />
      </mesh>
      {/* Brown patch */}
      <mesh position={[0.2, 0.84, 0.1]}>
        <boxGeometry args={[0.38, 0.48, 0.65]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.88} />
      </mesh>
      {/* Legs */}
      {[
        [-0.24, 0.28, -0.5],
        [0.24, 0.28, -0.5],
        [-0.24, 0.28, 0.5],
        [0.24, 0.28, 0.5],
      ].map(([lx, ly, lz], i) => (
        <mesh key={i} position={[lx, ly, lz]}>
          <boxGeometry args={[0.14, 0.56, 0.14]} />
          <meshStandardMaterial color="#EAE4D7" />
        </mesh>
      ))}
      {/* Head + Horns */}
      <group ref={headRef} position={[0, 1.02, 0.85]}>
        <mesh>
          <boxGeometry args={[0.36, 0.36, 0.46]} />
          <meshStandardMaterial color="#F5F2EB" roughness={0.85} />
        </mesh>
        <mesh position={[-0.18, 0.22, -0.05]} rotation={[0, 0, 0.45]}>
          <coneGeometry args={[0.045, 0.24, 8]} />
          <meshStandardMaterial color="#D6D3D1" />
        </mesh>
        <mesh position={[0.18, 0.22, -0.05]} rotation={[0, 0, -0.45]}>
          <coneGeometry args={[0.045, 0.24, 8]} />
          <meshStandardMaterial color="#D6D3D1" />
        </mesh>
      </group>
    </group>
  );
};

const TanaRickshawMesh: React.FC<{ entity: ObstacleEntity }> = ({ entity }) => {
  const groupRef = useRef<THREE.Group>(null);
  const wheelLeftRef = useRef<THREE.Mesh>(null);
  const wheelRightRef = useRef<THREE.Mesh>(null);
  const pullerRef = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(entity.x, entity.y, entity.z);

    if (wheelLeftRef.current) wheelLeftRef.current.rotation.x -= delta * 4.5;
    if (wheelRightRef.current) wheelRightRef.current.rotation.x -= delta * 4.5;
    if (pullerRef.current) {
      pullerRef.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.06;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Tall wooden spoked wheels */}
      <mesh ref={wheelLeftRef} position={[-0.64, 0.56, 0.2]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.54, 0.045, 8, 20]} />
        <meshStandardMaterial color="#451A03" roughness={0.85} />
      </mesh>
      <mesh ref={wheelRightRef} position={[0.64, 0.56, 0.2]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.54, 0.045, 8, 20]} />
        <meshStandardMaterial color="#451A03" roughness={0.85} />
      </mesh>

      {/* Wooden passenger carriage */}
      <mesh position={[0, 0.68, 0.25]} castShadow>
        <boxGeometry args={[1.05, 0.54, 1.0]} />
        <meshStandardMaterial color="#78350F" roughness={0.85} />
      </mesh>
      {/* Arched black cloth canopy */}
      <mesh position={[0, 1.24, 0.36]} castShadow>
        <boxGeometry args={[1.08, 0.55, 0.92]} />
        <meshStandardMaterial color="#1C1917" roughness={0.9} />
      </mesh>
      {/* Twin long pulling shafts */}
      <mesh position={[-0.36, 0.65, -0.85]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.06, 0.06, 1.8]} />
        <meshStandardMaterial color="#57260B" />
      </mesh>
      <mesh position={[0.36, 0.65, -0.85]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.06, 0.06, 1.8]} />
        <meshStandardMaterial color="#57260B" />
      </mesh>

      {/* Puller jogging ahead */}
      <group ref={pullerRef} position={[0, 0, -1.55]}>
        <mesh position={[-0.1, 0.42, 0]}>
          <boxGeometry args={[0.13, 0.8, 0.14]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0.1, 0.42, 0]}>
          <boxGeometry args={[0.13, 0.8, 0.14]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0, 1.02, 0]}>
          <boxGeometry args={[0.4, 0.5, 0.22]} />
          <meshStandardMaterial color="#CBD5E1" />
        </mesh>
        <mesh position={[0, 1.4, 0]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#7C4D33" />
        </mesh>
      </group>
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
          case "ambassador-taxi":
            return <AmbassadorTaxiMesh key={entity.id} entity={entity} />;
          case "street-animal":
            return <StreetAnimalMesh key={entity.id} entity={entity} />;
          case "tana-rickshaw":
            return <TanaRickshawMesh key={entity.id} entity={entity} />;
        }
      })}
    </group>
  );
};
