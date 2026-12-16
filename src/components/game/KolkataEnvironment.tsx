"use client";

import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GAME_CONSTANTS } from "@/game/constants";
import {
  getBridgeSteelPBR,
  getHaloSpriteTexture,
  getShopSignTexture,
  getWallPlasterPBR,
  getWetAsphaltPBR,
} from "@/game/textures";
import { getZoneStateAtDistance } from "@/game/zones";

interface KolkataEnvironmentProps {
  playerZRef: React.MutableRefObject<number>;
}

const SEG_LEN = GAME_CONSTANTS.SEGMENT_LENGTH;
const TOTAL_POOL =
  GAME_CONSTANTS.VISIBLE_SEGMENTS_AHEAD +
  GAME_CONSTANTS.VISIBLE_SEGMENTS_BEHIND +
  1;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Sagging overhead utility wires built with curved TubeGeometry splines
 */
function buildSaggingWireGeometries(roadWidth: number) {
  const half = roadWidth * 0.5 + 0.5;
  const curves = [0, 1, 2].map((idx) => {
    const zOff = (idx - 1) * 0.35;
    const sag = 0.38 + idx * 0.14;
    const h = 5.75 + idx * 0.25;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-half, h, zOff),
      new THREE.Vector3(-half * 0.45, h - sag * 0.8, zOff + 0.08),
      new THREE.Vector3(0, h - sag, zOff),
      new THREE.Vector3(half * 0.45, h - sag * 0.8, zOff - 0.08),
      new THREE.Vector3(half, h, zOff),
    ]);
    return new THREE.TubeGeometry(curve, 14, 0.018, 5, false);
  });
  return curves;
}

/**
 * Instanced blue-and-white Kolkata municipal curb railings along a gali segment
 */
const MunicipalRailings: React.FC<{ roadWidth: number }> = ({ roadWidth }) => {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const barBlueRef = useRef<THREE.InstancedMesh>(null);
  const barWhiteRef = useRef<THREE.InstancedMesh>(null);

  const sideX = roadWidth * 0.5 + 0.22;
  const postCount = 12; // 6 per side

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    let idx = 0;
    ([-1, 1] as const).forEach((side) => {
      for (let i = 0; i < 6; i++) {
        const z = -12.5 + i * 5;
        dummy.position.set(side * sideX, 0.48, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        postRef.current?.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    });
    if (postRef.current) postRef.current.instanceMatrix.needsUpdate = true;

    ([-1, 1] as const).forEach((side, sIdx) => {
      dummy.position.set(side * sideX, 0.78, 0);
      dummy.updateMatrix();
      barBlueRef.current?.setMatrixAt(sIdx, dummy.matrix);

      dummy.position.set(side * sideX, 0.46, 0);
      dummy.updateMatrix();
      barWhiteRef.current?.setMatrixAt(sIdx, dummy.matrix);
    });
    if (barBlueRef.current) barBlueRef.current.instanceMatrix.needsUpdate = true;
    if (barWhiteRef.current) barWhiteRef.current.instanceMatrix.needsUpdate = true;
  }, [sideX]);

  return (
    <group>
      <instancedMesh ref={postRef} args={[undefined, undefined, postCount]}>
        <cylinderGeometry args={[0.04, 0.045, 0.85, 8]} />
        <meshStandardMaterial color="#1D4ED8" roughness={0.45} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={barBlueRef} args={[undefined, undefined, 2]}>
        <boxGeometry args={[0.06, 0.07, SEG_LEN - 0.6]} />
        <meshStandardMaterial color="#1D4ED8" roughness={0.45} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={barWhiteRef} args={[undefined, undefined, 2]}>
        <boxGeometry args={[0.055, 0.06, SEG_LEN - 0.6]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.5} />
      </instancedMesh>
    </group>
  );
};

/**
 * Ground-floor Mistir Dokan (Sweet Shop) with glowing glass counter
 */
const MistirDokanBay: React.FC<{ side: -1 | 1 }> = ({ side }) => {
  const signTex = useMemo(() => getShopSignTexture("mistir"), []);
  const haloTex = useMemo(() => getHaloSpriteTexture(), []);
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const xOffset = side === -1 ? 1.56 : -1.56;

  return (
    <group position={[xOffset, 0, 0]} rotation={[0, facing, 0]}>
      <mesh position={[0, 3.65, 0.24]}>
        <boxGeometry args={[4.4, 1.35, 0.14]} />
        <meshStandardMaterial map={signTex} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.5, -0.35]}>
        <boxGeometry args={[4.2, 2.7, 0.6]} />
        <meshStandardMaterial
          color="#FFF7E2"
          emissive="#FBBF24"
          emissiveIntensity={0.55}
        />
      </mesh>
      {/* Glass display counter */}
      <mesh position={[0, 0.72, 0.34]}>
        <boxGeometry args={[3.5, 1.05, 0.72]} />
        <meshPhysicalMaterial
          color="#FDE68A"
          emissive="#F59E0B"
          emissiveIntensity={0.25}
          transparent
          opacity={0.78}
          roughness={0.12}
          clearcoat={0.8}
        />
      </mesh>
      {/* Warm hanging bulb & halo */}
      <mesh position={[0, 2.55, 0.45]}>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive="#FBBF24"
          emissiveIntensity={3.2}
        />
      </mesh>
      <sprite position={[0, 2.55, 0.5]} scale={[1.8, 1.8, 1]}>
        <spriteMaterial map={haloTex} transparent opacity={0.7} depthWrite={false} />
      </sprite>
    </group>
  );
};

/**
 * Ground-floor Cha Stall with kettle, stove, clay bhar cups, and warm hanging bulb
 */
const ChayerDokanBay: React.FC<{ side: -1 | 1 }> = ({ side }) => {
  const signTex = useMemo(() => getShopSignTexture("chayer"), []);
  const haloTex = useMemo(() => getHaloSpriteTexture(), []);
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const xOffset = side === -1 ? 1.56 : -1.56;

  return (
    <group position={[xOffset, 0, 0]} rotation={[0, facing, 0]}>
      <mesh position={[0, 3.65, 0.24]}>
        <boxGeometry args={[4.2, 1.3, 0.14]} />
        <meshStandardMaterial map={signTex} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.55, 0.32]}>
        <boxGeometry args={[3.4, 0.95, 0.78]} />
        <meshStandardMaterial color="#6B3E26" roughness={0.85} />
      </mesh>
      <mesh position={[-0.7, 1.07, 0.35]}>
        <cylinderGeometry args={[0.24, 0.28, 0.12, 12]} />
        <meshStandardMaterial
          color="#27272A"
          emissive="#EA580C"
          emissiveIntensity={1.8}
        />
      </mesh>
      <mesh position={[-0.7, 1.28, 0.35]}>
        <cylinderGeometry args={[0.16, 0.22, 0.3, 12]} />
        <meshStandardMaterial color="#D4D4D8" metalness={0.85} roughness={0.22} />
      </mesh>
      {[0.45, 0.85, 1.2].map((bx, i) => (
        <group key={i} position={[bx, 1.12, 0.35]}>
          {[0, 0.12, 0.24].map((by, j) => (
            <mesh key={j} position={[0, by, 0]}>
              <cylinderGeometry args={[0.085, 0.06, 0.12, 10]} />
              <meshStandardMaterial color="#B4532A" roughness={0.88} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 2.55, 0.5]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive="#F59E0B"
          emissiveIntensity={3.0}
        />
      </mesh>
      <sprite position={[0, 2.55, 0.55]} scale={[1.6, 1.6, 1]}>
        <spriteMaterial map={haloTex} transparent opacity={0.65} depthWrite={false} />
      </sprite>
    </group>
  );
};

const MudikhanaBay: React.FC<{ side: -1 | 1; wallAdIndex: number }> = ({
  side,
  wallAdIndex,
}) => {
  const signTex = useMemo(() => getShopSignTexture("mudikhana"), []);
  const adTex = useMemo(
    () => getShopSignTexture(wallAdIndex % 2 === 0 ? "wall-ad-1" : "wall-ad-2"),
    [wallAdIndex]
  );
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const xOffset = side === -1 ? 1.56 : -1.56;

  return (
    <group position={[xOffset, 0, 0]} rotation={[0, facing, 0]}>
      <mesh position={[0, 3.65, 0.24]}>
        <boxGeometry args={[4.2, 1.3, 0.14]} />
        <meshStandardMaterial map={signTex} roughness={0.65} />
      </mesh>
      <mesh position={[3.2, 2.2, 0.04]}>
        <planeGeometry args={[2.6, 1.05]} />
        <meshStandardMaterial map={adTex} roughness={0.8} />
      </mesh>
      {[-0.8, 0, 0.85].map((sx, i) => (
        <mesh key={i} position={[sx, 0.42, 0.36]}>
          <capsuleGeometry args={[0.3, 0.45, 6, 10]} />
          <meshStandardMaterial
            color={i === 1 ? "#A16207" : "#C29B61"}
            roughness={0.95}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Weathered North Kolkata Colonial Facade with Green Khorkhori Shutters & Wrought-Iron Balconies
 */
const GaliBuilding: React.FC<{
  side: -1 | 1;
  xPos: number;
  zOffset: number;
  seed: number;
}> = ({ side, xPos, zOffset, seed }) => {
  const tint = seed < 0.45 ? "brick" : seed < 0.8 ? "ochre" : "cream";
  const wallPbr = useMemo(() => getWallPlasterPBR(tint), [tint]);
  const height = 8.4 + Math.floor(seed * 3) * 2.2;
  const shopType = seed < 0.35 ? "mistir" : seed < 0.68 ? "chayer" : "mudikhana";
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const shutterOffset = side === -1 ? 1.56 : -1.56;

  return (
    <group position={[xPos, 0, zOffset]}>
      <mesh position={[0, height / 2, 0]} receiveShadow>
        <boxGeometry args={[3.0, height, 11.6]} />
        <meshStandardMaterial
          map={wallPbr.map}
          roughnessMap={wallPbr.roughnessMap}
          bumpMap={wallPbr.bumpMap}
          bumpScale={0.03}
          roughness={0.88}
        />
      </mesh>

      {/* Colonial Cornice Ledge */}
      <mesh position={[side === -1 ? 0.2 : -0.2, height + 0.16, 0]}>
        <boxGeometry args={[3.45, 0.34, 11.9]} />
        <meshStandardMaterial color="#7C4D33" roughness={0.88} />
      </mesh>

      {/* Wrought-Iron Balcony on 1st Floor */}
      <group position={[shutterOffset + (side === -1 ? 0.48 : -0.48), 4.55, 0]}>
        <mesh>
          <boxGeometry args={[1.05, 0.12, 7.6]} />
          <meshStandardMaterial color="#52525B" roughness={0.85} />
        </mesh>
        {/* Wrought-iron top rail + vertical balusters */}
        <mesh position={[side === -1 ? 0.48 : -0.48, 0.82, 0]}>
          <boxGeometry args={[0.06, 0.06, 7.6]} />
          <meshStandardMaterial color="#18181B" metalness={0.6} roughness={0.5} />
        </mesh>
        {[-3.4, -2.2, -1.0, 0.2, 1.4, 2.6, 3.4].map((bz, bi) => (
          <mesh key={bi} position={[side === -1 ? 0.48 : -0.48, 0.44, bz]}>
            <cylinderGeometry args={[0.022, 0.022, 0.78, 6]} />
            <meshStandardMaterial color="#18181B" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Green Louvered Khorkhori Shutters */}
      {[5.5, 7.8].map((wy, fi) =>
        wy < height - 0.8 ? (
          <group key={fi}>
            {[-3.1, 0, 3.1].map((wz, wi) => (
              <group
                key={wi}
                position={[shutterOffset, wy, wz]}
                rotation={[0, facing, 0]}
              >
                <mesh>
                  <boxGeometry args={[1.15, 1.55, 0.08]} />
                  <meshStandardMaterial color="#1E1B18" roughness={0.9} />
                </mesh>
                <mesh position={[-0.78, 0, 0.12]} rotation={[0, 0.35, 0]}>
                  <boxGeometry args={[0.45, 1.55, 0.07]} />
                  <meshStandardMaterial color="#1A5D3A" roughness={0.75} />
                </mesh>
                <mesh position={[0.78, 0, 0.12]} rotation={[0, -0.35, 0]}>
                  <boxGeometry args={[0.45, 1.55, 0.07]} />
                  <meshStandardMaterial color="#1A5D3A" roughness={0.75} />
                </mesh>
              </group>
            ))}
          </group>
        ) : null
      )}

      {shopType === "mistir" && <MistirDokanBay side={side} />}
      {shopType === "chayer" && <ChayerDokanBay side={side} />}
      {shopType === "mudikhana" && (
        <MudikhanaBay side={side} wallAdIndex={Math.floor(seed * 10)} />
      )}
    </group>
  );
};

/**
 * Howrah Bridge Cantilever Steel Truss Span using InstancedMesh + Warm Overhead Lamps
 */
const HowrahBridgeSpan: React.FC<{ roadWidth: number; hasMainTower: boolean }> = ({
  roadWidth,
  hasMainTower,
}) => {
  const steelPbr = useMemo(() => getBridgeSteelPBR(), []);
  const haloTex = useMemo(() => getHaloSpriteTexture(), []);
  const postInstRef = useRef<THREE.InstancedMesh>(null);
  const diagInstRef = useRef<THREE.InstancedMesh>(null);
  const railInstRef = useRef<THREE.InstancedMesh>(null);

  const sideX = roadWidth * 0.5 + 1.45;
  const deckHeight = 13.8;

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    // 8 vertical truss posts (4 per side)
    let pIdx = 0;
    ([-1, 1] as const).forEach((side) => {
      [-11.25, -3.75, 3.75, 11.25].forEach((hz) => {
        dummy.position.set(side * sideX, deckHeight * 0.5, hz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        postInstRef.current?.setMatrixAt(pIdx++, dummy.matrix);
      });
    });
    if (postInstRef.current) postInstRef.current.instanceMatrix.needsUpdate = true;

    // 8 diagonal riveted cross-braces
    let dIdx = 0;
    ([-1, 1] as const).forEach((side) => {
      [-7.5, 0, 7.5, 15].forEach((hz, j) => {
        dummy.position.set(side * sideX, 6.2, hz - 3.75);
        dummy.rotation.set(j % 2 === 0 ? 0.58 : -0.58, 0, 0);
        dummy.updateMatrix();
        diagInstRef.current?.setMatrixAt(dIdx++, dummy.matrix);
      });
    });
    if (diagInstRef.current) diagInstRef.current.instanceMatrix.needsUpdate = true;

    // 16 pedestrian guardrail posts
    let rIdx = 0;
    ([-1, 1] as const).forEach((side) => {
      for (let i = 0; i < 8; i++) {
        dummy.position.set(side * (roadWidth * 0.5 + 0.35), 0.6, -13 + i * 3.7);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        railInstRef.current?.setMatrixAt(rIdx++, dummy.matrix);
      }
    });
    if (railInstRef.current) railInstRef.current.instanceMatrix.needsUpdate = true;
  }, [roadWidth, sideX]);

  return (
    <group>
      {/* Instanced Vertical Truss Posts */}
      <instancedMesh ref={postInstRef} args={[undefined, undefined, 8]}>
        <boxGeometry args={[0.42, deckHeight, 0.42]} />
        <meshStandardMaterial
          map={steelPbr.map}
          roughnessMap={steelPbr.roughnessMap}
          bumpMap={steelPbr.bumpMap}
          bumpScale={0.025}
          metalness={0.72}
          roughness={0.38}
        />
      </instancedMesh>

      {/* Instanced Diagonal Riveted Bracing */}
      <instancedMesh ref={diagInstRef} args={[undefined, undefined, 8]}>
        <boxGeometry args={[0.26, 12.2, 0.28]} />
        <meshStandardMaterial
          map={steelPbr.map}
          bumpMap={steelPbr.bumpMap}
          bumpScale={0.02}
          metalness={0.7}
          roughness={0.4}
        />
      </instancedMesh>

      {/* Instanced Pedestrian Walkway Railings */}
      <instancedMesh ref={railInstRef} args={[undefined, undefined, 16]}>
        <cylinderGeometry args={[0.04, 0.04, 1.05, 8]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.35} />
      </instancedMesh>

      {/* Upper Chords & Pedestrian Walkways */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh position={[side * sideX, deckHeight, 0]}>
            <boxGeometry args={[0.58, 0.62, SEG_LEN]} />
            <meshStandardMaterial
              map={steelPbr.map}
              metalness={0.72}
              roughness={0.36}
            />
          </mesh>
          {/* Pedestrian walkway slab */}
          <mesh position={[side * (roadWidth * 0.5 + 0.9), 0.16, 0]}>
            <boxGeometry args={[1.6, 0.32, SEG_LEN + 0.1]} />
            <meshStandardMaterial color="#525866" roughness={0.85} />
          </mesh>
          {/* Pedestrian top horizontal handrail */}
          <mesh position={[side * (roadWidth * 0.5 + 0.35), 1.08, 0]}>
            <boxGeometry args={[0.08, 0.07, SEG_LEN]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Overhead Steel Cross-Beams + Glowing Amber Bridge Lamps */}
      {[-11.25, 3.75].map((gz, i) => (
        <group key={i} position={[0, deckHeight - 0.3, gz]}>
          <mesh>
            <boxGeometry args={[sideX * 2 + 0.6, 0.58, 0.55]} />
            <meshStandardMaterial
              map={steelPbr.map}
              metalness={0.72}
              roughness={0.36}
            />
          </mesh>
          {/* Cross-bracing struts */}
          <mesh position={[0, -0.75, 0]} rotation={[0, 0, 0.13]}>
            <boxGeometry args={[sideX * 1.4, 0.22, 0.24]} />
            <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.75, 0]} rotation={[0, 0, -0.13]}>
            <boxGeometry args={[sideX * 1.4, 0.22, 0.24]} />
            <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.4} />
          </mesh>

          {/* Left & Right Glowing Amber Overhead Lamps + Halo Sprites */}
          {([-3.6, 3.6] as const).map((lx, li) => (
            <group key={li} position={[lx, -0.45, 0]}>
              <mesh>
                <sphereGeometry args={[0.16, 10, 10]} />
                <meshStandardMaterial
                  color="#FFFBEB"
                  emissive="#FBBF24"
                  emissiveIntensity={4.0}
                />
              </mesh>
              <sprite scale={[3.4, 3.4, 1]}>
                <spriteMaterial
                  map={haloTex}
                  transparent
                  opacity={0.78}
                  depthWrite={false}
                />
              </sprite>
            </group>
          ))}
        </group>
      ))}

      {/* Iconic Twin Cantilever Main Towers */}
      {hasMainTower && (
        <group>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * sideX, 0, 0]}>
              <mesh position={[0, 14.5, -1.9]} rotation={[0.14, 0, 0]}>
                <boxGeometry args={[1.1, 29, 1.1]} />
                <meshStandardMaterial
                  map={steelPbr.map}
                  metalness={0.74}
                  roughness={0.34}
                />
              </mesh>
              <mesh position={[0, 14.5, 1.9]} rotation={[-0.14, 0, 0]}>
                <boxGeometry args={[1.1, 29, 1.1]} />
                <meshStandardMaterial
                  map={steelPbr.map}
                  metalness={0.74}
                  roughness={0.34}
                />
              </mesh>
              <mesh position={[0, 28.2, 0]}>
                <boxGeometry args={[1.45, 1.25, 2.3]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.32} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 26.8, 0]}>
            <boxGeometry args={[sideX * 2 + 1.3, 1.2, 1.15]} />
            <meshStandardMaterial
              map={steelPbr.map}
              metalness={0.74}
              roughness={0.34}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};

/**
 * Passing Hooghly Ferry Silhouette with Cabin Lights
 */
const HooghlyFerry: React.FC<{ segIndex: number }> = ({ segIndex }) => {
  const ferryRef = useRef<THREE.Group>(null);
  const side = -1; // Hooghly River vista on the left (matching reference image)
  const baseX = side * (22 + (segIndex % 3) * 8);

  useFrame((state) => {
    if (!ferryRef.current) return;
    const t = state.clock.elapsedTime;
    ferryRef.current.position.x = baseX + Math.sin(t * 0.25 + segIndex) * 3.5;
    ferryRef.current.position.z = ((t * 3.8 + segIndex * 8) % 22) - 11;
    ferryRef.current.rotation.z = Math.sin(t * 1.6 + segIndex) * 0.025;
  });

  return (
    <group ref={ferryRef} position={[baseX, -7.8, 0]}>
      <mesh>
        <capsuleGeometry args={[1.2, 7.4, 8, 12]} />
        <meshStandardMaterial color="#0F172A" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.1, -0.3]}>
        <boxGeometry args={[2.1, 1.0, 4.8]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
      </mesh>
      {/* Glowing warm cabin windows */}
      <mesh position={[1.08, 1.15, -0.3]}>
        <planeGeometry args={[4.2, 0.35]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={2.2}
        />
      </mesh>
    </group>
  );
};

/**
 * Distant Kolkata / Howrah Riverfront Skyline Silhouette with Glowing City Lights
 */
const RiverfrontSkyline: React.FC<{ segIndex: number }> = ({ segIndex }) => {
  const seed = seededRand(segIndex * 7 + 5);
  return (
    <group position={[-48 - seed * 12, -7.6, 0]}>
      {[-9, -1, 7].map((bz, i) => {
        const h = 4 + ((segIndex + i) % 4) * 2.4;
        return (
          <group key={i} position={[0, h * 0.5, bz]}>
            <mesh>
              <boxGeometry args={[5.5, h, 6.2]} />
              <meshStandardMaterial color="#181C26" roughness={0.9} />
            </mesh>
            {/* Warm riverfront city lights */}
            <mesh position={[2.8, 0.2, 0]}>
              <planeGeometry args={[4.2, h * 0.55]} />
              <meshStandardMaterial
                color="#1E293B"
                emissive="#F59E0B"
                emissiveIntensity={0.45 + (i % 2) * 0.35}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const WorldSegment: React.FC<{ segIndex: number }> = ({ segIndex }) => {
  const asphaltPbr = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getWetAsphaltPBR();
  }, []);

  const zPos = -segIndex * SEG_LEN;
  const distMeters = segIndex * SEG_LEN;
  const { transition, roadWidth, elevation, slopePitch } =
    getZoneStateAtDistance(distMeters);
  const seedA = seededRand(segIndex * 3 + 1);
  const seedB = seededRand(segIndex * 3 + 2);
  const isBridgeDominant = transition > 0.45;
  const buildingOffsetX = roadWidth * 0.5 + 2.3;

  const wireGeos = useMemo(() => buildSaggingWireGeometries(roadWidth), [roadWidth]);

  return (
    <group position={[0, elevation, zPos]}>
      {/* Sloped Road Deck Container for Approach Ramp & Bridge */}
      <group rotation={[slopePitch, 0, 0]}>
        {/* Wet PBR Asphalt Road Deck */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[roadWidth, SEG_LEN + 0.6]} />
          <meshStandardMaterial
            map={asphaltPbr?.map}
            roughnessMap={asphaltPbr?.roughnessMap}
            bumpMap={asphaltPbr?.bumpMap}
            bumpScale={0.015}
            color={isBridgeDominant ? "#3E434B" : "#2D2F34"}
            roughness={0.85}
            metalness={0.14}
          />
        </mesh>

        {/* Sidewalk Curbs */}
        <mesh position={[-(roadWidth * 0.5 + 0.45), 0.09, 0]}>
          <boxGeometry args={[0.9, 0.18, SEG_LEN + 0.4]} />
          <meshStandardMaterial
            color={isBridgeDominant ? "#64748B" : "#78716C"}
            roughness={0.88}
          />
        </mesh>
        <mesh position={[roadWidth * 0.5 + 0.45, 0.09, 0]}>
          <boxGeometry args={[0.9, 0.18, SEG_LEN + 0.4]} />
          <meshStandardMaterial
            color={isBridgeDominant ? "#64748B" : "#78716C"}
            roughness={0.88}
          />
        </mesh>

        {/* Painted Lane Markings */}
        {[-9, 0, 9].map((dz, idx) => (
          <group key={idx} position={[0, 0.016, dz]}>
            {isBridgeDominant ? (
              <>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-roadWidth * 0.25, 0, 0]}>
                  <planeGeometry args={[0.14, 3.8]} />
                  <meshBasicMaterial color="#E4E4E7" />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.16, 3.8]} />
                  <meshBasicMaterial color="#FACC15" />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[roadWidth * 0.25, 0, 0]}>
                  <planeGeometry args={[0.14, 3.8]} />
                  <meshBasicMaterial color="#E4E4E7" />
                </mesh>
              </>
            ) : (
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.14, 3.6]} />
                <meshBasicMaterial color="#FBBF24" />
              </mesh>
            )}
          </group>
        ))}

        {/* Zone 1: North Kolkata Gali */}
        {!isBridgeDominant && (
          <group>
            <MunicipalRailings roadWidth={roadWidth} />
            <GaliBuilding side={-1} xPos={-buildingOffsetX} zOffset={-7.5} seed={seedA} />
            <GaliBuilding side={-1} xPos={-buildingOffsetX} zOffset={7.5} seed={seedB} />
            <GaliBuilding side={1} xPos={buildingOffsetX} zOffset={-7.5} seed={seedB} />
            <GaliBuilding side={1} xPos={buildingOffsetX} zOffset={7.5} seed={seedA} />

            {/* Utility Poles & Curved TubeGeometry Overhead Electric Wires */}
            {[-9, 6].map((pz, i) => (
              <group key={i} position={[0, 0, pz]}>
                <mesh position={[-(roadWidth * 0.5 + 0.38), 3.3, 0]}>
                  <cylinderGeometry args={[0.08, 0.11, 6.6, 8]} />
                  <meshStandardMaterial color="#3F3F46" metalness={0.45} roughness={0.68} />
                </mesh>
                <mesh position={[roadWidth * 0.5 + 0.38, 3.3, 0]}>
                  <cylinderGeometry args={[0.08, 0.11, 6.6, 8]} />
                  <meshStandardMaterial color="#3F3F46" metalness={0.45} roughness={0.68} />
                </mesh>
                {wireGeos.map((geo, wi) => (
                  <mesh key={wi} geometry={geo}>
                    <meshBasicMaterial color="#18181B" />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        )}

        {/* Zone 2: Howrah Bridge Steel Span */}
        {isBridgeDominant && (
          <HowrahBridgeSpan
            roadWidth={roadWidth}
            hasMainTower={segIndex % 3 === 0}
          />
        )}
      </group>

      {/* Hooghly River, Riverfront Lights & Ferries Below Bridge */}
      {isBridgeDominant && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-12, -8.4, 0]}>
            <planeGeometry args={[180, SEG_LEN + 0.6]} />
            <meshPhysicalMaterial
              color="#0F2C3D"
              roughness={0.14}
              metalness={0.62}
              clearcoat={0.85}
            />
          </mesh>
          <RiverfrontSkyline segIndex={segIndex} />
          {segIndex % 2 === 0 && <HooghlyFerry segIndex={segIndex} />}
        </group>
      )}
    </group>
  );
};

export const KolkataEnvironment: React.FC<KolkataEnvironmentProps> = ({
  playerZRef,
}) => {
  const [baseSeg, setBaseSeg] = React.useState(0);
  const sunRef = useRef<THREE.DirectionalLight>(null);

  useFrame(({ scene }) => {
    const dist = Math.max(0, -playerZRef.current);
    const currentSeg = Math.floor(dist / SEG_LEN);
    if (currentSeg !== baseSeg) {
      setBaseSeg(currentSeg);
    }

    const { transition, elevation } = getZoneStateAtDistance(dist);

    // Smooth atmospheric blend: Golden-hour Gali -> Dusk Twilight Howrah Bridge
    const galiSky = new THREE.Color("#D89A5B");
    const bridgeSky = new THREE.Color("#2D3652");
    const skyColor = galiSky.lerp(bridgeSky, transition);

    scene.background = skyColor;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(skyColor);
      scene.fog.density = 0.0082 - transition * 0.0018;
    }

    if (sunRef.current) {
      sunRef.current.position.set(20, elevation + 28, playerZRef.current - 16);
      sunRef.current.color
        .set("#FFD08A")
        .lerp(new THREE.Color("#A5B4FC"), transition * 0.72);
      sunRef.current.intensity = 1.65 - transition * 0.55;
    }
  });

  const segmentIndices = useMemo(() => {
    const start = Math.max(0, baseSeg - GAME_CONSTANTS.VISIBLE_SEGMENTS_BEHIND);
    return Array.from({ length: TOTAL_POOL }, (_, i) => start + i);
  }, [baseSeg]);

  return (
    <>
      <ambientLight intensity={0.68} color="#FFE9CC" />
      <directionalLight
        ref={sunRef}
        position={[20, 28, -16]}
        intensity={1.6}
        color="#FFD08A"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <hemisphereLight args={["#FCD39C", "#27272A", 0.55]} />
      <fogExp2 attach="fog" args={["#D89A5B", 0.008]} />

      <group>
        {segmentIndices.map((idx) => (
          <WorldSegment key={idx} segIndex={idx} />
        ))}
      </group>
    </>
  );
};
