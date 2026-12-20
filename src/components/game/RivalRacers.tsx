"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { getAutoById } from "@/data/autos";
import { RivalRacer } from "@/game/rivals";
import {
  getAutoRearBodyTexture,
  getAutoYellowCanopyTexture,
  getRearWindowTexture,
  getSoftShadowTexture,
  getTaillightHaloTexture,
} from "@/game/textures";

function buildRivalAutoGeos() {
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
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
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
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  tubGeo.translate(0, 0, -0.58);
  tubGeo.rotateY(-Math.PI / 2);

  return { hoodGeo, tubGeo };
}

let cachedRivalGeos: ReturnType<typeof buildRivalAutoGeos> | null = null;
function getRivalGeos() {
  if (!cachedRivalGeos) cachedRivalGeos = buildRivalAutoGeos();
  return cachedRivalGeos;
}

const SingleRivalMesh: React.FC<{ autoId: RivalRacer["autoId"] }> = ({ autoId }) => {
  const spec = getAutoById(autoId);
  const geos = useMemo(() => getRivalGeos(), []);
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
  const softShadowTex = useMemo(
    () => (typeof document === "undefined" ? null : getSoftShadowTexture()),
    []
  );
  const rearWinTex = useMemo(
    () => (typeof document === "undefined" ? null : getRearWindowTexture()),
    []
  );
  const redHaloTex = useMemo(
    () => (typeof document === "undefined" ? null : getTaillightHaloTexture("#EF4444")),
    []
  );

  return (
    <group>
      {/* child[0]: Soft Contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0.08]}>
        <planeGeometry args={[2.35, 3.1]} />
        <meshBasicMaterial
          map={softShadowTex ?? undefined}
          color="#020308"
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </mesh>

      {/* child[1]: Rolling chassis */}
      <group>
        <mesh geometry={geos.tubGeo} castShadow>
          <meshPhysicalMaterial
            color={spec.bodyColor}
            roughness={0.26}
            metalness={0.36}
            clearcoat={0.85}
            clearcoatRoughness={0.14}
          />
        </mesh>
        <mesh geometry={geos.hoodGeo} castShadow>
          <meshStandardMaterial
            map={canopyTex?.map}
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
        {/* Rear window with glass diagonal reflection */}
        <mesh position={[0, 1.13, 1.245]} rotation={[0.08, 0, 0]}>
          <planeGeometry args={[0.62, 0.29]} />
          <meshStandardMaterial
            map={rearWinTex ?? undefined}
            color={rearWinTex ? "#FFFFFF" : "#1E293B"}
            roughness={0.12}
          />
        </mesh>
        <mesh position={[0, 0.21, 1.28]}>
          <capsuleGeometry args={[0.042, 1.15, 6, 10]} />
          <meshStandardMaterial color={spec.bumperColor} roughness={0.35} />
        </mesh>
        {([-0.48, 0.48] as const).map((tx, i) => (
          <group key={i} position={[tx, 0.44, 1.25]}>
            <mesh>
              <capsuleGeometry args={[0.045, 0.09, 6, 8]} />
              <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={2.4} />
            </mesh>
            <sprite position={[0, 0, 0.06]} scale={[0.58, 0.58, 1]}>
              <spriteMaterial
                map={redHaloTex ?? undefined}
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
        ))}
        {[
          [0, 0.22, -0.96],
          [-0.58, 0.22, 0.84],
          [0.58, 0.22, 0.84],
        ].map(([wx, wy, wz], i) => (
          <mesh key={i} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.21, 0.21, 0.16, 12]} />
            <meshStandardMaterial color="#18181B" roughness={0.88} />
          </mesh>
        ))}
      </group>

      {/* child[2]: Slipstream White Wind-Streak Lines */}
      <group visible={false}>
        {[-0.65, -0.25, 0.25, 0.65].map((wx, i) => (
          <mesh key={i} position={[wx, 0.65 + (i % 2) * 0.45, 2.2]}>
            <boxGeometry args={[0.035, 0.035, 1.4]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.78} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

const RIVAL_AUTO_IDS: RivalRacer["autoId"][] = [
  "park-street-rani",
  "howrah-express",
  "shyambazar-shakti",
  "tollygunge-gold",
  "salt-lake-cyber",
  "ballygunge-classic",
  "howrah-express",
];

export const RivalRacersPool: React.FC<{
  groupRef: React.RefObject<THREE.Group | null>;
}> = ({ groupRef }) => {
  return (
    <group ref={groupRef}>
      {RIVAL_AUTO_IDS.map((autoId, idx) => (
        <SingleRivalMesh key={idx} autoId={autoId} />
      ))}
    </group>
  );
};

export const CombatAndEffectsPool: React.FC<{
  boltsGroupRef: React.RefObject<THREE.Group | null>;
  particlesGroupRef: React.RefObject<THREE.Group | null>;
}> = ({ boltsGroupRef, particlesGroupRef }) => {
  return (
    <group>
      <group ref={boltsGroupRef}>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} visible={false}>
            <capsuleGeometry args={[0.1, 0.55, 6, 8]} />
            <meshBasicMaterial color="#FF4D8D" />
          </mesh>
        ))}
      </group>
      <group ref={particlesGroupRef}>
        {Array.from({ length: 48 }, (_, i) => (
          <mesh key={i} visible={false}>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.5} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
