"use client";

import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { GAME_CONSTANTS } from "@/game/constants";
import {
  getBillboardTexture,
  getBridgeSteelPBR,
  getCheckeredGridTexture,
  getChevronSignTexture,
  getCityTowerTexture,
  getHaloSpriteTexture,
  getHighwayGantryTexture,
  getRedWhiteDividerTexture,
  getShopSignTexture,
  getSidewalkTileTexture,
  getStripedCurbTexture,
  getWallPlasterPBR,
  getWetAsphaltPBR,
} from "@/game/textures";
import { getZoneStateAtDistance } from "@/game/zones";
import { GamePhase } from "@/types/game";
import { RivalGridAuto } from "./PlayerAuto";

interface KolkataEnvironmentProps {
  playerZRef: React.MutableRefObject<number>;
  phase: GamePhase;
  skyLighting: boolean;
  highDetail: boolean;
  gridBaseZ: number;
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

function buildSaggingWireGeometries(roadWidth: number) {
  const half = roadWidth * 0.5 + 0.5;
  return [0, 1, 2].map((idx) => {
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
}

const MunicipalRailings: React.FC<{ roadWidth: number }> = ({ roadWidth }) => {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const barBlueRef = useRef<THREE.InstancedMesh>(null);
  const barWhiteRef = useRef<THREE.InstancedMesh>(null);

  const sideX = roadWidth * 0.5 + 0.22;
  const postCount = 12;

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    let idx = 0;
    ([-1, 1] as const).forEach((side) => {
      for (let i = 0; i < 6; i++) {
        dummy.position.set(side * sideX, 0.48, -12.5 + i * 5);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        postRef.current?.setMatrixAt(idx++, dummy.matrix);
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
        <meshStandardMaterial color="#FFF7E2" emissive="#FBBF24" emissiveIntensity={0.55} />
      </mesh>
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
      <mesh position={[0, 2.55, 0.45]}>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial color="#FFFBEB" emissive="#FBBF24" emissiveIntensity={3.2} />
      </mesh>
      <sprite position={[0, 2.55, 0.5]} scale={[1.8, 1.8, 1]}>
        <spriteMaterial map={haloTex} transparent opacity={0.7} depthWrite={false} />
      </sprite>
    </group>
  );
};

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
        <meshStandardMaterial color="#27272A" emissive="#EA580C" emissiveIntensity={1.8} />
      </mesh>
      <mesh position={[-0.7, 1.28, 0.35]}>
        <cylinderGeometry args={[0.16, 0.22, 0.3, 12]} />
        <meshStandardMaterial color="#D4D4D8" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 2.55, 0.5]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#FFFBEB" emissive="#F59E0B" emissiveIntensity={3.0} />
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
    </group>
  );
};

const GaliBuilding: React.FC<{
  side: -1 | 1;
  xPos: number;
  zOffset: number;
  seed: number;
  highDetail: boolean;
}> = ({ side, xPos, zOffset, seed, highDetail }) => {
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
      <mesh position={[side === -1 ? 0.2 : -0.2, height + 0.16, 0]}>
        <boxGeometry args={[3.45, 0.34, 11.9]} />
        <meshStandardMaterial color="#7C4D33" roughness={0.88} />
      </mesh>

      {highDetail && (
        <group position={[shutterOffset + (side === -1 ? 0.48 : -0.48), 4.55, 0]}>
          <mesh>
            <boxGeometry args={[1.05, 0.12, 7.6]} />
            <meshStandardMaterial color="#52525B" roughness={0.85} />
          </mesh>
          <mesh position={[side === -1 ? 0.48 : -0.48, 0.82, 0]}>
            <boxGeometry args={[0.06, 0.06, 7.6]} />
            <meshStandardMaterial color="#18181B" metalness={0.6} roughness={0.5} />
          </mesh>
          {[-3.4, -2.0, -0.6, 0.8, 2.2, 3.4].map((bz, bi) => (
            <mesh key={bi} position={[side === -1 ? 0.48 : -0.48, 0.44, bz]}>
              <cylinderGeometry args={[0.022, 0.022, 0.78, 6]} />
              <meshStandardMaterial color="#18181B" metalness={0.6} roughness={0.5} />
            </mesh>
          ))}
        </group>
      )}

      {[5.5, 7.8].map((wy, fi) =>
        wy < height - 0.8 ? (
          <group key={fi}>
            {[-3.1, 0, 3.1].map((wz, wi) => (
              <group key={wi} position={[shutterOffset, wy, wz]} rotation={[0, facing, 0]}>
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
 * Zone 3 — Park Street & Esplanade Neon Avenue
 */
const ParkStreetSegment: React.FC<{ roadWidth: number; segIndex: number }> = ({
  roadWidth,
  segIndex,
}) => {
  const half = roadWidth * 0.5 + 1.8;
  const neonColor = segIndex % 2 === 0 ? "#FF2E93" : "#00E5B4";

  return (
    <group>
      {/* Twin Embedded Calcutta Tram Tracks down the Avenue */}
      {([-0.9, -0.35, 0.35, 0.9] as const).map((tx, i) => (
        <mesh key={i} position={[tx, 0.015, 0]}>
          <boxGeometry args={[0.06, 0.02, SEG_LEN]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}

      {/* Heritage Neon Street Arches */}
      {[-9, 6].map((az, i) => (
        <group key={i} position={[0, 0, az]}>
          <mesh position={[-roadWidth * 0.5 - 0.35, 3.8, 0]}>
            <cylinderGeometry args={[0.1, 0.13, 7.6, 10]} />
            <meshStandardMaterial color="#1E1B4B" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[roadWidth * 0.5 + 0.35, 3.8, 0]}>
            <cylinderGeometry args={[0.1, 0.13, 7.6, 10]} />
            <meshStandardMaterial color="#1E1B4B" metalness={0.6} roughness={0.35} />
          </mesh>
          {/* Neon overhead cross-arch */}
          <mesh position={[0, 7.45, 0]}>
            <boxGeometry args={[roadWidth + 0.8, 0.25, 0.25]} />
            <meshStandardMaterial color="#1E1B4B" metalness={0.6} />
          </mesh>
          <mesh position={[0, 7.25, 0]}>
            <boxGeometry args={[roadWidth * 0.72, 0.12, 0.14]} />
            <meshStandardMaterial
              color={neonColor}
              emissive={neonColor}
              emissiveIntensity={2.8}
            />
          </mesh>
        </group>
      ))}

      {/* Park Street Illuminated Colonial Mansions & Neon Cafes */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * half, 0, 0]}>
          <mesh position={[0, 5.5, 0]}>
            <boxGeometry args={[2.8, 11, SEG_LEN - 2]} />
            <meshStandardMaterial color="#1E1B3A" roughness={0.78} />
          </mesh>
          {/* Glowing magenta/gold storefront neon ribbons */}
          <mesh position={[side * -1.43, 3.1, 0]}>
            <boxGeometry args={[0.08, 0.55, 10]} />
            <meshStandardMaterial
              color={side === -1 ? "#FF2E93" : "#FFB830"}
              emissive={side === -1 ? "#FF2E93" : "#FFB830"}
              emissiveIntensity={2.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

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
      <instancedMesh ref={railInstRef} args={[undefined, undefined, 16]}>
        <cylinderGeometry args={[0.04, 0.04, 1.05, 8]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.72} roughness={0.35} />
      </instancedMesh>

      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh position={[side * sideX, deckHeight, 0]}>
            <boxGeometry args={[0.58, 0.62, SEG_LEN]} />
            <meshStandardMaterial map={steelPbr.map} metalness={0.72} roughness={0.36} />
          </mesh>
          <mesh position={[side * (roadWidth * 0.5 + 0.9), 0.16, 0]}>
            <boxGeometry args={[1.6, 0.32, SEG_LEN + 0.1]} />
            <meshStandardMaterial color="#525866" roughness={0.85} />
          </mesh>
          <mesh position={[side * (roadWidth * 0.5 + 0.35), 1.08, 0]}>
            <boxGeometry args={[0.08, 0.07, SEG_LEN]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {[-11.25, 3.75].map((gz, i) => (
        <group key={i} position={[0, deckHeight - 0.3, gz]}>
          <mesh>
            <boxGeometry args={[sideX * 2 + 0.6, 0.58, 0.55]} />
            <meshStandardMaterial map={steelPbr.map} metalness={0.72} roughness={0.36} />
          </mesh>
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
                <spriteMaterial map={haloTex} transparent opacity={0.78} depthWrite={false} />
              </sprite>
            </group>
          ))}
        </group>
      ))}

      {hasMainTower && (
        <group>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * sideX, 0, 0]}>
              <mesh position={[0, 14.5, -1.9]} rotation={[0.14, 0, 0]}>
                <boxGeometry args={[1.1, 29, 1.1]} />
                <meshStandardMaterial map={steelPbr.map} metalness={0.74} roughness={0.34} />
              </mesh>
              <mesh position={[0, 14.5, 1.9]} rotation={[-0.14, 0, 0]}>
                <boxGeometry args={[1.1, 29, 1.1]} />
                <meshStandardMaterial map={steelPbr.map} metalness={0.74} roughness={0.34} />
              </mesh>
              <mesh position={[0, 28.2, 0]}>
                <boxGeometry args={[1.45, 1.25, 2.3]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.32} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 26.8, 0]}>
            <boxGeometry args={[sideX * 2 + 1.3, 1.2, 1.15]} />
            <meshStandardMaterial map={steelPbr.map} metalness={0.74} roughness={0.34} />
          </mesh>
        </group>
      )}
    </group>
  );
};

const HooghlyFerry: React.FC<{ segIndex: number }> = ({ segIndex }) => {
  const ferryRef = useRef<THREE.Group>(null);
  const baseX = -(22 + (segIndex % 3) * 8);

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
      <mesh position={[1.08, 1.15, -0.3]}>
        <planeGeometry args={[4.2, 0.35]} />
        <meshStandardMaterial color="#FEF08A" emissive="#FBBF24" emissiveIntensity={2.2} />
      </mesh>
    </group>
  );
};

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

/**
 * Lush rounded street tree (matching reference screenshot)
 */
const LushTree: React.FC<{ position: [number, number, number]; scale?: number }> = ({
  position,
  scale = 1,
}) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 1.35, 0]} castShadow>
      <cylinderGeometry args={[0.14, 0.22, 2.7, 8]} />
      <meshStandardMaterial color="#6B4423" roughness={0.92} />
    </mesh>
    <mesh position={[0, 3.3, 0]} castShadow>
      <sphereGeometry args={[1.15, 14, 12]} />
      <meshStandardMaterial color="#4D7C0F" roughness={0.85} />
    </mesh>
    <mesh position={[-0.65, 2.85, 0.35]} castShadow>
      <sphereGeometry args={[0.78, 12, 10]} />
      <meshStandardMaterial color="#65A30D" roughness={0.85} />
    </mesh>
    <mesh position={[0.62, 2.95, -0.3]} castShadow>
      <sphereGeometry args={[0.82, 12, 10]} />
      <meshStandardMaterial color="#3F6212" roughness={0.85} />
    </mesh>
  </group>
);

/**
 * Overhead Concrete Flyover / Metro Viaduct & Pink Chevron Barriers + Billboard
 */
const CityFlyoverAndProps: React.FC<{
  roadWidth: number;
  segIndex: number;
  hasFlyover: boolean;
  hasBillboard: boolean;
}> = ({ roadWidth, segIndex, hasFlyover, hasBillboard }) => {
  const chevronTex = useMemo(() => getChevronSignTexture(), []);
  const billboardTex = useMemo(() => getBillboardTexture(), []);
  const towerSand = useMemo(() => getCityTowerTexture("sand"), []);
  const towerWarm = useMemo(() => getCityTowerTexture("warm"), []);
  const towerSlate = useMemo(() => getCityTowerTexture("slate"), []);
  const half = roadWidth * 0.5;

  return (
    <group>
      {/* Lush trees & streetlamp posts along tiled sidewalks */}
      {[-10, 5].map((tz, i) => (
        <group key={i}>
          <LushTree position={[-(half + 1.6), 0, tz]} scale={0.95 + (i % 2) * 0.15} />
          <LushTree position={[half + 1.6, 0, tz + 3]} scale={0.9 + (i % 2) * 0.2} />
          {/* Dark streetlamp pole with warm arm light */}
          <group position={[-(half + 0.8), 0, tz + 4]}>
            <mesh position={[0, 3.1, 0]}>
              <cylinderGeometry args={[0.07, 0.09, 6.2, 8]} />
              <meshStandardMaterial color="#18181B" metalness={0.5} />
            </mesh>
            <mesh position={[0.75, 6.1, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.05, 0.05, 1.5, 8]} />
              <meshStandardMaterial color="#18181B" />
            </mesh>
            <mesh position={[1.35, 6.02, 0]}>
              <boxGeometry args={[0.38, 0.08, 0.22]} />
              <meshStandardMaterial
                color="#FFFBEB"
                emissive="#FDE68A"
                emissiveIntensity={3.0}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Pink/magenta reflective chevron signs along shoulder */}
      {[-12, -7.5, -3, 1.5, 6, 10.5].map((cz, i) => (
        <group key={i} position={[half + 0.55, 0, cz]}>
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.76, 6]} />
            <meshStandardMaterial color="#27272A" />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <boxGeometry args={[0.62, 0.44, 0.06]} />
            <meshStandardMaterial
              map={chevronTex}
              emissive="#EC4899"
              emissiveMap={chevronTex}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      ))}

      {/* Glowing "AUTO RUSH" Highway Billboard */}
      {hasBillboard && (
        <group position={[half + 2.8, 0, -4]}>
          <mesh position={[0, 2.4, 0]}>
            <cylinderGeometry args={[0.16, 0.2, 4.8, 10]} />
            <meshStandardMaterial color="#3F3F46" metalness={0.6} />
          </mesh>
          <mesh position={[0, 4.9, 0]}>
            <boxGeometry args={[5.4, 2.7, 0.22]} />
            <meshStandardMaterial
              map={billboardTex}
              emissive="#FF8A3D"
              emissiveMap={billboardTex}
              emissiveIntensity={0.35}
              roughness={0.4}
            />
          </mesh>
        </group>
      )}

      {/* Concrete Overhead Flyover / Metro Viaduct */}
      {hasFlyover && (
        <group position={[0, 7.2, 0]}>
          <mesh rotation={[0, 0.12, 0]}>
            <boxGeometry args={[roadWidth + 46, 1.35, 4.4]} />
            <meshStandardMaterial color="#9E8B76" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.85, 2.15]} rotation={[0, 0.12, 0]}>
            <boxGeometry args={[roadWidth + 46, 0.55, 0.28]} />
            <meshStandardMaterial color="#B5A48E" roughness={0.82} />
          </mesh>
          {/* Tapered Concrete Viaduct Piers */}
          {[-(half + 4.8), half + 4.8].map((px, pi) => (
            <mesh key={pi} position={[px, -3.7, 0]}>
              <cylinderGeometry args={[0.72, 0.92, 7.4, 12]} />
              <meshStandardMaterial color="#8E7C68" roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {/* Distant Sunlit City Apartment & Office Towers */}
      {([-1, 1] as const).map((side) => {
        const h1 = 16 + ((segIndex * 3) % 4) * 5;
        const h2 = 13 + ((segIndex * 5) % 4) * 4.5;
        const tex1 = segIndex % 2 === 0 ? towerSand : towerWarm;
        const tex2 = segIndex % 3 === 0 ? towerSlate : towerSand;
        return (
          <group key={side} position={[side * (half + 18), 0, 0]}>
            <mesh position={[0, h1 * 0.5, -7]}>
              <boxGeometry args={[9, h1, 10]} />
              <meshStandardMaterial map={tex1} roughness={0.82} />
            </mesh>
            <mesh position={[side * 5, h2 * 0.5, 6]}>
              <boxGeometry args={[8.5, h2, 9]} />
              <meshStandardMaterial map={tex2} roughness={0.82} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Overhead Green Directional Highway Gantry (Bengali + English)
 */
const DirectionalGantry: React.FC<{
  roadWidth: number;
  variant: "howrah" | "esplanade" | "shyambazar";
}> = ({ roadWidth, variant }) => {
  const tex = useMemo(() => getHighwayGantryTexture(variant), [variant]);
  const postX = roadWidth * 0.5 + 0.55;

  return (
    <group position={[0, 0, -5]}>
      {/* Twin Steel Gantry Columns */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * postX, 3.4, 0]}>
          <cylinderGeometry args={[0.14, 0.17, 6.8, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.4} />
        </mesh>
      ))}
      {/* Truss Cross-Beam */}
      <mesh position={[0, 6.45, 0]}>
        <boxGeometry args={[postX * 2 + 0.5, 0.28, 0.28]} />
        <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.38} />
      </mesh>
      {/* Green Bengali/English Directional Signboard */}
      <mesh position={[0, 6.45, 0.22]}>
        <boxGeometry args={[Math.min(9.6, roadWidth * 0.88), 2.1, 0.14]} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
    </group>
  );
};

const WorldSegment: React.FC<{ segIndex: number; highDetail: boolean }> = ({
  segIndex,
  highDetail,
}) => {
  const asphaltPbr = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getWetAsphaltPBR();
  }, []);
  const curbTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getStripedCurbTexture();
  }, []);
  const dividerTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getRedWhiteDividerTexture();
  }, []);
  const sidewalkTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getSidewalkTileTexture();
  }, []);

  const zPos = -segIndex * SEG_LEN;
  const distMeters = segIndex * SEG_LEN;
  const { bridgeFactor, parkFactor, roadWidth, elevation, slopePitch } =
    getZoneStateAtDistance(distMeters);
  const seedA = seededRand(segIndex * 3 + 1);
  const seedB = seededRand(segIndex * 3 + 2);
  const isBridgeDominant = bridgeFactor > 0.45;
  const isParkDominant = !isBridgeDominant && parkFactor > 0.45;
  const buildingOffsetX = roadWidth * 0.5 + 2.3;

  const wireGeos = useMemo(() => buildSaggingWireGeometries(roadWidth), [roadWidth]);

  return (
    <group position={[0, elevation, zPos]}>
      <group rotation={[slopePitch, 0, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[roadWidth, SEG_LEN + 0.6]} />
          <meshStandardMaterial
            map={asphaltPbr?.map}
            roughnessMap={asphaltPbr?.roughnessMap}
            bumpMap={asphaltPbr?.bumpMap}
            bumpScale={0.015}
            color={isBridgeDominant ? "#3E434B" : isParkDominant ? "#252638" : "#2D2F34"}
            roughness={0.85}
            metalness={0.14}
          />
        </mesh>

        {/* Black-and-Yellow Striped Curbs + Paved Sidewalks */}
        <mesh position={[-(roadWidth * 0.5 + 0.18), 0.12, 0]}>
          <boxGeometry args={[0.36, 0.24, SEG_LEN + 0.4]} />
          <meshStandardMaterial map={curbTex} roughness={0.6} />
        </mesh>
        <mesh position={[roadWidth * 0.5 + 0.18, 0.12, 0]}>
          <boxGeometry args={[0.36, 0.24, SEG_LEN + 0.4]} />
          <meshStandardMaterial map={curbTex} roughness={0.6} />
        </mesh>
        {!isBridgeDominant && (
          <>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-(roadWidth * 0.5 + 2.2), 0.18, 0]}>
              <planeGeometry args={[3.7, SEG_LEN + 0.4]} />
              <meshStandardMaterial map={sidewalkTex} roughness={0.85} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[roadWidth * 0.5 + 2.2, 0.18, 0]}>
              <planeGeometry args={[3.7, SEG_LEN + 0.4]} />
              <meshStandardMaterial map={sidewalkTex} roughness={0.85} />
            </mesh>
          </>
        )}

        {[-9, 0, 9].map((dz, idx) => (
          <group key={idx} position={[0, 0.016, dz]}>
            {isBridgeDominant || isParkDominant ? (
              <>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-roadWidth * 0.25, 0, 0]}>
                  <planeGeometry args={[0.14, 3.8]} />
                  <meshBasicMaterial color="#E4E4E7" />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.16, 3.8]} />
                  <meshBasicMaterial color={isParkDominant ? "#00E5B4" : "#FACC15"} />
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

        {/* Red-and-White Striped Median Divider on wider stretches */}
        {(isBridgeDominant || isParkDominant) && (
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.26, 0.26, SEG_LEN - 2.4]} />
            <meshStandardMaterial map={dividerTex} roughness={0.55} />
          </mesh>
        )}

        {/* Overhead Green Directional Highway Gantries (Bengali + English) */}
        {segIndex > 0 && segIndex % 5 === 3 && (
          <DirectionalGantry
            roadWidth={roadWidth}
            variant={
              isBridgeDominant
                ? "esplanade"
                : isParkDominant
                  ? "shyambazar"
                  : "howrah"
            }
          />
        )}

        {!isBridgeDominant && !isParkDominant && (
          <group>
            <MunicipalRailings roadWidth={roadWidth} />
            {highDetail && (
              <CityFlyoverAndProps
                roadWidth={roadWidth}
                segIndex={segIndex}
                hasFlyover={segIndex % 4 === 2}
                hasBillboard={segIndex % 3 === 1}
              />
            )}
            <GaliBuilding
              side={-1}
              xPos={-(buildingOffsetX + 2.4)}
              zOffset={-7.5}
              seed={seedA}
              highDetail={highDetail}
            />
            <GaliBuilding
              side={1}
              xPos={buildingOffsetX + 2.4}
              zOffset={7.5}
              seed={seedB}
              highDetail={highDetail}
            />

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

        {isBridgeDominant && (
          <HowrahBridgeSpan roadWidth={roadWidth} hasMainTower={segIndex % 3 === 0} />
        )}

        {isParkDominant && (
          <>
            <ParkStreetSegment roadWidth={roadWidth} segIndex={segIndex} />
            {highDetail && (
              <CityFlyoverAndProps
                roadWidth={roadWidth}
                segIndex={segIndex}
                hasFlyover={segIndex % 4 === 2}
                hasBillboard={segIndex % 3 === 1}
              />
            )}
          </>
        )}
      </group>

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
          {highDetail && <RiverfrontSkyline segIndex={segIndex} />}
          {segIndex % 2 === 0 && <HooghlyFerry segIndex={segIndex} />}
        </group>
      )}
    </group>
  );
};

/**
 * Live 3D Checkered Starting Grid + Colorful Rival Autos behind player auto on Home screen
 */
const StartingGridShowcase: React.FC<{ baseZ: number }> = ({ baseZ }) => {
  const gridTex = useMemo(
    () => (typeof document === "undefined" ? null : getCheckeredGridTexture()),
    []
  );
  const dist = Math.max(0, -baseZ);
  const { elevation, slopePitch, roadWidth } = getZoneStateAtDistance(dist);

  return (
    <group position={[0, elevation, baseZ]} rotation={[slopePitch, 0, 0]}>
      {gridTex && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -1.6]}>
          <planeGeometry args={[roadWidth * 0.92, 2.1]} />
          <meshBasicMaterial map={gridTex} />
        </mesh>
      )}
      <RivalGridAuto autoId="park-street-rani" position={[-2.1, 0, 3.6]} />
      <RivalGridAuto autoId="howrah-express" position={[2.2, 0, 4.1]} />
      <RivalGridAuto autoId="shyambazar-shakti" position={[-0.2, 0, 7.2]} />
    </group>
  );
};

export const KolkataEnvironment: React.FC<KolkataEnvironmentProps> = ({
  playerZRef,
  phase,
  skyLighting,
  highDetail,
  gridBaseZ,
}) => {
  const [baseSeg, setBaseSeg] = React.useState(0);
  const sunRef = useRef<THREE.DirectionalLight>(null);

  useFrame(({ scene }) => {
    const dist = Math.max(0, -playerZRef.current);
    const currentSeg = Math.floor(dist / SEG_LEN);
    if (currentSeg !== baseSeg) {
      setBaseSeg(currentSeg);
    }

    const { bridgeFactor, parkFactor, elevation } = getZoneStateAtDistance(dist);

    const galiSky = new THREE.Color("#7FA1CE");
    const bridgeSky = new THREE.Color("#748CB8");
    const parkSky = new THREE.Color("#4F4E7B");

    const skyColor = galiSky
      .clone()
      .lerp(bridgeSky, bridgeFactor)
      .lerp(parkSky, parkFactor);

    scene.background = skyColor;
    if (scene.fog instanceof THREE.FogExp2) {
      // Warm golden-hour peach-violet horizon fog so dark asphalt & rivals pop
      const horizonFog = new THREE.Color("#E2AC98").lerp(
        new THREE.Color("#8B74A6"),
        Math.min(1, bridgeFactor * 0.45 + parkFactor * 0.85)
      );
      scene.fog.color.copy(horizonFog);
      scene.fog.density = 0.0056 - bridgeFactor * 0.001;
    }

    if (sunRef.current) {
      sunRef.current.position.set(22, elevation + 32, playerZRef.current - 16);
      sunRef.current.color
        .set("#FFE3B3")
        .lerp(new THREE.Color("#FFD5A1"), bridgeFactor * 0.5)
        .lerp(new THREE.Color("#F9A8D4"), parkFactor * 0.35);
      sunRef.current.intensity = 1.98 - parkFactor * 0.3;
    }
  });

  const segmentIndices = useMemo(() => {
    const start = Math.max(0, baseSeg - GAME_CONSTANTS.VISIBLE_SEGMENTS_BEHIND);
    return Array.from({ length: TOTAL_POOL }, (_, i) => start + i);
  }, [baseSeg]);

  return (
    <>
      {skyLighting && (
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#FFB830"
            position={[0, 10, -10]}
            scale={[20, 6, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.5}
            color="#00E5B4"
            position={[-14, 4, 0]}
            scale={[10, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#FF2E93"
            position={[14, 4, 0]}
            scale={[10, 4, 1]}
          />
        </Environment>
      )}
      <ambientLight intensity={0.7} color="#FFE9CC" />
      <directionalLight
        ref={sunRef}
        position={[20, 28, -16]}
        intensity={1.6}
        color="#FFD08A"
        castShadow={highDetail}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <hemisphereLight args={["#FCD39C", "#27272A", 0.55]} />
      <fogExp2 attach="fog" args={["#D89A5B", 0.008]} />

      <group>
        {segmentIndices.map((idx) => (
          <WorldSegment key={idx} segIndex={idx} highDetail={highDetail} />
        ))}
        {phase === "menu" && <StartingGridShowcase baseZ={gridBaseZ} />}
      </group>
    </>
  );
};
