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
  getRoadArrowTexture,
  getShopSignTexture,
  getSidewalkTileTexture,
  getSoftShadowTexture,
  getStartArchBannerTexture,
  getStripedCurbTexture,
  getWallPlasterPBR,
  getWetAsphaltPBR,
} from "@/game/textures";
import { getZoneStateAtDistance } from "@/game/zones";
import { GamePhase, TimeOfDay, WeatherId } from "@/types/game";
import { RivalGridAuto } from "./PlayerAuto";

interface KolkataEnvironmentProps {
  playerZRef: React.MutableRefObject<number>;
  phase: GamePhase;
  skyLighting: boolean;
  highDetail: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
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
}) => {
  const shadowTex = useMemo(
    () => (typeof document === "undefined" ? null : getSoftShadowTexture()),
    []
  );
  return (
    <group position={position} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[2.8, 2.8]} />
        <meshBasicMaterial
          map={shadowTex ?? undefined}
          color="#05070B"
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 2.7, 8]} />
        <meshStandardMaterial color="#5C3A21" roughness={0.92} />
      </mesh>
      <mesh position={[0, 3.3, 0]} castShadow>
        <sphereGeometry args={[1.18, 14, 12]} />
        <meshStandardMaterial color="#3F6B27" roughness={0.88} />
      </mesh>
      <mesh position={[-0.66, 2.85, 0.35]} castShadow>
        <sphereGeometry args={[0.8, 12, 10]} />
        <meshStandardMaterial color="#4D822E" roughness={0.88} />
      </mesh>
      <mesh position={[0.62, 2.95, -0.3]} castShadow>
        <sphereGeometry args={[0.84, 12, 10]} />
        <meshStandardMaterial color="#2E541E" roughness={0.88} />
      </mesh>
    </group>
  );
};

/**
 * Overhead Concrete Flyover / Metro Viaduct, Pink Chevron Barriers, Glowing Towers & Billboard
 */
const CityFlyoverAndProps: React.FC<{
  roadWidth: number;
  segIndex: number;
  hasFlyover: boolean;
  hasBillboard: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
  highDetail: boolean;
}> = ({ roadWidth, segIndex, hasFlyover, hasBillboard, timeOfDay, weather, highDetail }) => {
  const chevronTex = useMemo(() => getChevronSignTexture(), []);
  const billboardTex = useMemo(() => getBillboardTexture(), []);
  const haloTex = useMemo(() => getHaloSpriteTexture(), []);
  const towerSand = useMemo(() => getCityTowerTexture("sand", false), []);
  const towerSandEm = useMemo(() => getCityTowerTexture("sand", true), []);
  const towerWarm = useMemo(() => getCityTowerTexture("warm", false), []);
  const towerWarmEm = useMemo(() => getCityTowerTexture("warm", true), []);
  const towerSlate = useMemo(() => getCityTowerTexture("slate", false), []);
  const towerSlateEm = useMemo(() => getCityTowerTexture("slate", true), []);
  const half = roadWidth * 0.5;
  const isNight = timeOfDay === "night";
  const isRain = weather === "rain";
  const chevronGlow = isNight ? 2.6 : isRain ? 1.85 : 1.05;
  const windowGlow = isNight ? 1.45 : isRain ? 0.85 : timeOfDay === "sunset" ? 0.45 : 0.12;

  return (
    <group>
      {/* Lush trees & streetlamp posts along tiled sidewalks */}
      {[-10, 5].map((tz, i) => (
        <group key={i}>
          <LushTree position={[-(half + 1.8), 0, tz]} scale={0.95 + (i % 2) * 0.18} />
          <LushTree position={[half + 1.8, 0, tz + 3]} scale={0.92 + (i % 2) * 0.22} />
          {/* Dark streetlamp pole with warm arm light & glow halo */}
          <group position={[-(half + 0.85), 0, tz + 4]}>
            <mesh position={[0, 3.1, 0]}>
              <cylinderGeometry args={[0.07, 0.09, 6.2, 8]} />
              <meshStandardMaterial color="#18181B" metalness={0.55} />
            </mesh>
            <mesh position={[0.75, 6.1, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.05, 0.05, 1.5, 8]} />
              <meshStandardMaterial color="#18181B" />
            </mesh>
            <mesh position={[1.35, 6.02, 0]}>
              <boxGeometry args={[0.42, 0.09, 0.24]} />
              <meshStandardMaterial
                color="#FFFBEB"
                emissive="#FDE68A"
                emissiveIntensity={isNight ? 4.4 : 2.6}
              />
            </mesh>
            {(isNight || isRain || timeOfDay === "sunset") && (
              <>
                <sprite position={[1.35, 5.9, 0]} scale={[isNight ? 4.2 : 2.6, isNight ? 4.2 : 2.6, 1]}>
                  <spriteMaterial
                    map={haloTex}
                    transparent
                    opacity={isNight ? 0.65 : 0.35}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </sprite>
                {/* Warm streetlamp reflection pool on asphalt (Night & Rain!) */}
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.25, 0.02, 0]}>
                  <planeGeometry args={[isNight ? 4.8 : 3.4, isNight ? 6.2 : 4.2]} />
                  <meshBasicMaterial
                    map={haloTex}
                    color="#FDE68A"
                    transparent
                    opacity={isNight ? (isRain ? 0.36 : 0.24) : 0.12}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </mesh>
              </>
            )}
          </group>
        </group>
      ))}

      {/* Neon pink/magenta triple-chevron curve signs on BOTH shoulders (signature autorush.autos look) */}
      {[-12, -7.2, -2.4, 2.4, 7.2, 12].map((cz, i) => (
        <group key={i}>
          {([-1, 1] as const).map((side) =>
            side === 1 || segIndex % 2 === 0 || i % 2 === 0 ? (
              <group key={side} position={[side * (half + 0.56), 0, cz]}>
                <mesh position={[0, 0.44, 0]}>
                  <cylinderGeometry args={[0.04, 0.045, 0.88, 6]} />
                  <meshStandardMaterial color="#1F2937" />
                </mesh>
                <mesh position={[0, 0.82, 0]}>
                  <boxGeometry args={[0.92, 0.48, 0.07]} />
                  <meshStandardMaterial
                    map={chevronTex}
                    emissive="#F43F9B"
                    emissiveMap={chevronTex}
                    emissiveIntensity={chevronGlow}
                    roughness={0.35}
                  />
                </mesh>
              </group>
            ) : null
          )}
        </group>
      ))}

      {/* Glowing "AUTO RUSH" Highway Billboard */}
      {highDetail && hasBillboard && (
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
              emissiveIntensity={isNight ? 0.95 : 0.45}
              roughness={0.38}
            />
          </mesh>
        </group>
      )}

      {/* Concrete Overhead Flyover / Metro Viaduct */}
      {highDetail && hasFlyover && (
        <group position={[0, 7.2, 0]}>
          <mesh rotation={[0, 0.12, 0]}>
            <boxGeometry args={[roadWidth + 46, 1.35, 4.4]} />
            <meshStandardMaterial color={isNight ? "#374151" : "#9E8B76"} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.85, 2.15]} rotation={[0, 0.12, 0]}>
            <boxGeometry args={[roadWidth + 46, 0.55, 0.28]} />
            <meshStandardMaterial color={isNight ? "#4B5563" : "#B5A48E"} roughness={0.82} />
          </mesh>
          {/* Warm under-viaduct strip accent */}
          <mesh position={[0, -0.7, 1.8]} rotation={[0, 0.12, 0]}>
            <boxGeometry args={[roadWidth + 24, 0.08, 0.12]} />
            <meshStandardMaterial
              color="#FDE68A"
              emissive="#FBBF24"
              emissiveIntensity={isNight ? 2.4 : 0.6}
            />
          </mesh>
          {[-(half + 4.8), half + 4.8].map((px, pi) => (
            <mesh key={pi} position={[px, -3.7, 0]}>
              <cylinderGeometry args={[0.72, 0.92, 7.4, 12]} />
              <meshStandardMaterial color={isNight ? "#334155" : "#8E7C68"} roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {/* Glass-and-Concrete City Towers with Illuminated Window Grids */}
      {([-1, 1] as const).map((side) => {
        const h1 = 22 + ((segIndex * 3) % 4) * 6.5;
        const h2 = 16 + ((segIndex * 5) % 4) * 5.2;
        const set1 =
          segIndex % 2 === 0
            ? { map: towerSand, em: towerSandEm }
            : { map: towerWarm, em: towerWarmEm };
        const set2 =
          segIndex % 3 === 0
            ? { map: towerSlate, em: towerSlateEm }
            : { map: towerSand, em: towerSandEm };
        return (
          <group key={side} position={[side * (half + 17), 0, 0]}>
            <mesh position={[0, h1 * 0.5, -7]}>
              <boxGeometry args={[10.5, h1, 11.5]} />
              <meshStandardMaterial
                map={set1.map}
                emissive="#FFFFFF"
                emissiveMap={set1.em}
                emissiveIntensity={windowGlow}
                roughness={0.42}
                metalness={0.35}
              />
            </mesh>
            <mesh position={[side * 5.5, h2 * 0.5, 6.5]}>
              <boxGeometry args={[9.5, h2, 10.5]} />
              <meshStandardMaterial
                map={set2.map}
                emissive="#FFFFFF"
                emissiveMap={set2.em}
                emissiveIntensity={windowGlow * 0.9}
                roughness={0.42}
                metalness={0.35}
              />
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

const WorldSegment: React.FC<{
  segIndex: number;
  highDetail: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
}> = ({ segIndex, highDetail, timeOfDay, weather }) => {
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
  const arrowTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    return getRoadArrowTexture();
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
  const isWet = weather === "rain";
  const isNight = timeOfDay === "night";
  const roadRoughness = isWet ? 0.24 : isNight ? 0.4 : 0.66;
  const roadMetalness = isWet ? 0.55 : isNight ? 0.34 : 0.18;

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
            bumpScale={0.018}
            color={
              isNight
                ? isParkDominant
                  ? "#1A1B2E"
                  : "#212633"
                : isBridgeDominant
                  ? "#3A404B"
                  : isParkDominant
                    ? "#24263B"
                    : "#2B2E36"
            }
            roughness={roadRoughness}
            metalness={roadMetalness}
            envMapIntensity={isWet ? 1.85 : isNight ? 1.35 : 0.9}
          />
        </mesh>

        {/* Painted white forward lane arrows */}
        {arrowTex && segIndex % 2 === 0 && (
          <group position={[0, 0.019, -4]}>
            {([-roadWidth * 0.24, roadWidth * 0.24] as const).map((ax, ai) => (
              <mesh key={ai} rotation={[-Math.PI / 2, 0, 0]} position={[ax, 0, 0]}>
                <planeGeometry args={[0.92, 2.5]} />
                <meshBasicMaterial
                  map={arrowTex}
                  transparent
                  opacity={isNight ? 0.65 : 0.55}
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>
        )}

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
            <CityFlyoverAndProps
              roadWidth={roadWidth}
              segIndex={segIndex}
              hasFlyover={segIndex % 4 === 2}
              hasBillboard={segIndex % 3 === 1}
              timeOfDay={timeOfDay}
              weather={weather}
              highDetail={highDetail}
            />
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
            <CityFlyoverAndProps
              roadWidth={roadWidth}
              segIndex={segIndex}
              hasFlyover={segIndex % 4 === 2}
              hasBillboard={segIndex % 3 === 1}
              timeOfDay={timeOfDay}
              weather={weather}
              highDetail={highDetail}
            />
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
 * Custom GLSL Vertical Gradient Sky Dome with Sun Disc Glow (Morning / Sunset / Night)
 */
const SkyDome: React.FC<{
  playerZRef: React.MutableRefObject<number>;
  timeOfDay: TimeOfDay;
  weather: WeatherId;
}> = ({ playerZRef, timeOfDay, weather }) => {
  const domeRef = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color("#3D5A99") },
      uHorizon: { value: new THREE.Color("#E8A87C") },
      uSunColor: { value: new THREE.Color("#FFE4B5") },
      uSunDir: { value: new THREE.Vector3(0.32, 0.22, -0.92).normalize() },
      uSunStrength: { value: 1.0 },
      uStarStrength: { value: 0.0 },
    }),
    []
  );

  useFrame(() => {
    if (domeRef.current) {
      domeRef.current.position.set(0, 0, playerZRef.current);
    }
    const isRain = weather === "rain";
    if (timeOfDay === "morning") {
      uniforms.uZenith.value.set(isRain ? "#47607E" : "#2D6CB8");
      uniforms.uHorizon.value.set(isRain ? "#94A3B8" : "#F3DEC0");
      uniforms.uSunColor.value.set("#FFF7D6");
      uniforms.uSunDir.value.set(0.38, 0.34, -0.86).normalize();
      uniforms.uSunStrength.value = isRain ? 0.25 : 0.9;
      uniforms.uStarStrength.value = 0.0;
    } else if (timeOfDay === "night") {
      uniforms.uZenith.value.set("#040612");
      uniforms.uHorizon.value.set(isRain ? "#10172A" : "#1D1B3B");
      uniforms.uSunColor.value.set("#6366F1");
      uniforms.uSunDir.value.set(-0.25, 0.45, -0.85).normalize();
      uniforms.uSunStrength.value = isRain ? 0.08 : 0.16;
      uniforms.uStarStrength.value = isRain ? 0.0 : 0.9;
    } else {
      // Iconic autorush.autos Sunset!
      uniforms.uZenith.value.set(isRain ? "#313B5E" : "#446AA3");
      uniforms.uHorizon.value.set(isRain ? "#7D6A7D" : "#EFA979");
      uniforms.uSunColor.value.set("#FFD28A");
      uniforms.uSunDir.value.set(0.28, 0.16, -0.94).normalize();
      uniforms.uSunStrength.value = isRain ? 0.2 : 1.05;
      uniforms.uStarStrength.value = 0.0;
    }
  });

  return (
    <mesh ref={domeRef} scale={[260, 260, 260]}>
      <sphereGeometry args={[1, 24, 16]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uSunColor;
          uniform vec3 uSunDir;
          uniform float uSunStrength;
          uniform float uStarStrength;
          varying vec3 vWorldDir;
          float starHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          void main() {
            vec3 dir = normalize(vWorldDir);
            float h = clamp(dir.y * 1.15 + 0.08, 0.0, 1.0);
            vec3 col = mix(uHorizon, uZenith, pow(h, 0.62));
            float sunDot = max(dot(dir, uSunDir), 0.0);
            float halo = pow(sunDot, 10.0) * 0.45 * uSunStrength;
            float disc = smoothstep(0.992, 0.997, sunDot) * 1.35 * uSunStrength;
            col += uSunColor * (halo + disc);
            if (uStarStrength > 0.01 && dir.y > 0.08) {
              vec2 uv = floor(vec2(atan(dir.z, dir.x) * 42.0, dir.y * 92.0));
              float n = starHash(uv);
              if (n > 0.986) {
                col += vec3(0.9, 0.94, 1.0) * smoothstep(0.08, 0.32, dir.y) * uStarStrength * 0.85;
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
};

/**
 * Diagonal Falling 3D Rain Streaks (matching autorush.autos Night/Rain screenshot!)
 */
const RainStreaks: React.FC<{ playerZRef: React.MutableRefObject<number> }> = ({
  playerZRef,
}) => {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const count = 170;
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (seededRand(i * 11 + 1) - 0.5) * 34,
        y: seededRand(i * 13 + 2) * 18,
        zOff: -seededRand(i * 17 + 3) * 42 + 6,
        speed: 22 + seededRand(i * 19 + 4) * 14,
        len: 0.9 + seededRand(i * 23 + 5) * 1.4,
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, rawDelta) => {
    const mesh = rainRef.current;
    if (!mesh) return;
    const dt = Math.min(0.05, rawDelta);
    const pz = playerZRef.current;
    const { elevation } = getZoneStateAtDistance(Math.max(0, -pz));
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.y -= d.speed * dt;
      d.x -= 2.6 * dt;
      if (d.y < -0.5) {
        d.y = 16 + Math.random() * 4;
        d.x = (Math.random() - 0.5) * 34;
      }
      dummy.position.set(d.x, elevation + d.y, pz + d.zOff);
      dummy.rotation.set(0.18, 0, -0.14);
      dummy.scale.set(1, d.len, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={rainRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[0.025, 1.0, 0.025]} />
      <meshBasicMaterial
        color="#DBEAFE"
        transparent
        opacity={0.42}
        depthWrite={false}
      />
    </instancedMesh>
  );
};

/**
 * Overhead Checkered "KOLKATA GRAND PRIX" Start/Finish Arch + Live Grid Autos
 */
const StartingGridShowcase: React.FC<{ baseZ: number; phase: GamePhase; timeOfDay: TimeOfDay }> = ({
  baseZ,
  phase,
  timeOfDay,
}) => {
  const gridTex = useMemo(
    () => (typeof document === "undefined" ? null : getCheckeredGridTexture()),
    []
  );
  const bannerTex = useMemo(
    () =>
      typeof document === "undefined"
        ? null
        : getStartArchBannerTexture("KOLKATA GRAND PRIX"),
    []
  );
  const haloTex = useMemo(
    () => (typeof document === "undefined" ? null : getHaloSpriteTexture()),
    []
  );
  const dist = Math.max(0, -baseZ);
  const { elevation, slopePitch, roadWidth } = getZoneStateAtDistance(dist);
  const pillarX = roadWidth * 0.5 + 1.05;
  const isNight = timeOfDay === "night";

  return (
    <group position={[0, elevation, baseZ]} rotation={[slopePitch, 0, 0]}>
      {/* Checkered Start/Finish Line on Asphalt */}
      {gridTex && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, -2.6]}>
          <planeGeometry args={[roadWidth * 0.96, 2.25]} />
          <meshBasicMaterial map={gridTex} />
        </mesh>
      )}

      {/* Iconic Overhead "KOLKATA GRAND PRIX" Arch (visible on Home & Race Start!) */}
      <group position={[0, 0, -2.6]}>
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * pillarX, 0, 0]}>
            <mesh position={[0, 0.25, 0]} castShadow>
              <boxGeometry args={[1.05, 0.5, 1.05]} />
              <meshStandardMaterial color="#1F2937" roughness={0.85} />
            </mesh>
            <mesh position={[0, 3.05, 0]} castShadow>
              <boxGeometry args={[0.72, 5.6, 0.72]} />
              <meshStandardMaterial color={isNight ? "#475569" : "#9CA3AF"} roughness={0.78} />
            </mesh>
          </group>
        ))}

        {/* Pink-to-Orange Checkered Arch Banner */}
        <mesh position={[0, 5.25, 0]}>
          <boxGeometry args={[pillarX * 2 + 0.9, 1.85, 0.34]} />
          <meshStandardMaterial
            map={bannerTex ?? undefined}
            emissive="#FF8A3D"
            emissiveMap={bannerTex ?? undefined}
            emissiveIntensity={isNight ? 0.85 : 0.38}
            roughness={0.35}
          />
        </mesh>

        {/* Warm glowing soffit lights underneath arch */}
        {[-3.4, -1.7, 0, 1.7, 3.4].map((lx, i) => (
          <group key={i} position={[lx, 4.24, 0.12]}>
            <mesh>
              <sphereGeometry args={[0.11, 8, 8]} />
              <meshStandardMaterial color="#FFFBEB" emissive="#FDE68A" emissiveIntensity={4.0} />
            </mesh>
            <sprite scale={[2.2, 2.2, 1]}>
              <spriteMaterial
                map={haloTex ?? undefined}
                transparent
                opacity={isNight ? 0.72 : 0.4}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
        ))}
      </group>

      {phase === "menu" && (
        <>
          <RivalGridAuto autoId="park-street-rani" position={[-2.1, 0, 3.6]} />
          <RivalGridAuto autoId="howrah-express" position={[2.2, 0, 4.1]} />
          <RivalGridAuto autoId="shyambazar-shakti" position={[-0.2, 0, 7.2]} />
        </>
      )}
    </group>
  );
};

export const KolkataEnvironment: React.FC<KolkataEnvironmentProps> = ({
  playerZRef,
  phase,
  skyLighting,
  highDetail,
  timeOfDay,
  weather,
  gridBaseZ,
}) => {
  const [baseSeg, setBaseSeg] = React.useState(0);
  const sunRef = useRef<THREE.DirectionalLight>(null);

  useFrame(({ scene, gl }) => {
    gl.toneMappingExposure =
      timeOfDay === "night"
        ? weather === "rain"
          ? 1.24
          : 1.18
        : timeOfDay === "morning"
          ? 1.06
          : 1.12;
    const dist = Math.max(0, -playerZRef.current);
    const currentSeg = Math.floor(dist / SEG_LEN);
    if (currentSeg !== baseSeg) {
      setBaseSeg(currentSeg);
    }

    const { bridgeFactor, parkFactor, elevation } = getZoneStateAtDistance(dist);
    const isRain = weather === "rain";

    const horizonColor =
      timeOfDay === "morning"
        ? new THREE.Color(isRain ? "#94A3B8" : "#EBDCB9")
        : timeOfDay === "night"
          ? new THREE.Color(isRain ? "#0D1322" : "#181834")
          : new THREE.Color(isRain ? "#75667B" : "#E5A57E").lerp(
              new THREE.Color("#8B74A6"),
              Math.min(1, bridgeFactor * 0.35 + parkFactor * 0.72)
            );

    scene.background = horizonColor;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(horizonColor);
      scene.fog.density =
        (isRain ? 0.0082 : timeOfDay === "night" ? 0.0068 : 0.005) - bridgeFactor * 0.0008;
    }

    if (sunRef.current) {
      sunRef.current.position.set(
        timeOfDay === "night" ? -18 : 22,
        elevation + (timeOfDay === "morning" ? 38 : 26),
        playerZRef.current - 16
      );
      if (timeOfDay === "morning") {
        sunRef.current.color.set(isRain ? "#CBD5E1" : "#FFF3D6");
        sunRef.current.intensity = isRain ? 1.4 : 2.3;
      } else if (timeOfDay === "night") {
        sunRef.current.color.set("#818CF8");
        sunRef.current.intensity = isRain ? 0.75 : 0.95;
      } else {
        sunRef.current.color
          .set(isRain ? "#D6C5D0" : "#FFD5A1")
          .lerp(new THREE.Color("#F9A8D4"), parkFactor * 0.25);
        sunRef.current.intensity = isRain ? 1.35 : 2.15;
      }
    }
  });

  const segmentIndices = useMemo(() => {
    const start = Math.max(0, baseSeg - GAME_CONSTANTS.VISIBLE_SEGMENTS_BEHIND);
    return Array.from({ length: TOTAL_POOL }, (_, i) => start + i);
  }, [baseSeg]);

  const isNight = timeOfDay === "night";

  return (
    <>
      <SkyDome playerZRef={playerZRef} timeOfDay={timeOfDay} weather={weather} />
      {weather === "rain" && <RainStreaks playerZRef={playerZRef} />}

      {skyLighting && (
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={isNight ? 1.6 : 2.6}
            color={timeOfDay === "morning" ? "#FFFBEB" : isNight ? "#3B82F6" : "#FFB830"}
            position={[0, 10, -10]}
            scale={[24, 8, 1]}
          />
          <Lightformer
            form="rect"
            intensity={isNight ? 2.2 : 1.4}
            color="#00E5B4"
            position={[-14, 4, 0]}
            scale={[10, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={isNight ? 2.8 : 1.6}
            color="#FF2E93"
            position={[14, 4, 0]}
            scale={[10, 4, 1]}
          />
        </Environment>
      )}
      <ambientLight
        intensity={isNight ? 0.42 : weather === "rain" ? 0.58 : 0.72}
        color={isNight ? "#94A3B8" : timeOfDay === "morning" ? "#F8FAFC" : "#FFE9CC"}
      />
      <directionalLight
        ref={sunRef}
        position={[20, 28, -16]}
        intensity={isNight ? 0.9 : 2.1}
        color={isNight ? "#818CF8" : "#FFD08A"}
        castShadow={highDetail}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-normalBias={0.04}
        shadow-bias={-0.0005}
      />
      <hemisphereLight
        args={[
          isNight ? "#312E81" : timeOfDay === "morning" ? "#BAE6FD" : "#FCD39C",
          isNight ? "#0F172A" : "#27272A",
          isNight ? 0.45 : 0.65,
        ]}
      />
      <fogExp2 attach="fog" args={[isNight ? "#181834" : "#E5A57E", 0.0055]} />

      <group>
        {segmentIndices.map((idx) => (
          <WorldSegment
            key={idx}
            segIndex={idx}
            highDetail={highDetail}
            timeOfDay={timeOfDay}
            weather={weather}
          />
        ))}
        <StartingGridShowcase baseZ={gridBaseZ} phase={phase} timeOfDay={timeOfDay} />
      </group>
    </>
  );
};
