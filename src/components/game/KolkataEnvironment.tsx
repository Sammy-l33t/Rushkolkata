"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GAME_CONSTANTS } from "@/game/constants";
import { getZoneStateAtDistance } from "@/game/zones";
import {
  getRoadTexture,
  getShopSignTexture,
  getWallPlasterTexture,
} from "@/game/textures";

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

interface SegmentProps {
  segIndex: number;
}

/**
 * Ground-floor Mistir Dokan (Sweet Shop) with glowing glass counter, Rosogolla & Sandesh
 */
const MistirDokanBay: React.FC<{ side: -1 | 1 }> = ({ side }) => {
  const signTex = useMemo(() => getShopSignTexture("mistir"), []);
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const xOffset = side === -1 ? 1.55 : -1.55;

  return (
    <group position={[xOffset, 0, 0]} rotation={[0, facing, 0]}>
      {/* Signboard */}
      <mesh position={[0, 3.65, 0.25]}>
        <boxGeometry args={[4.4, 1.35, 0.14]} />
        <meshStandardMaterial map={signTex} roughness={0.55} />
      </mesh>
      {/* Glowing shop interior alcove */}
      <mesh position={[0, 1.5, -0.35]}>
        <boxGeometry args={[4.2, 2.7, 0.6]} />
        <meshStandardMaterial
          color="#FFF7E2"
          emissive="#FBBF24"
          emissiveIntensity={0.45}
        />
      </mesh>
      {/* Glass display counter */}
      <mesh position={[0, 0.72, 0.32]}>
        <boxGeometry args={[3.5, 1.05, 0.72]} />
        <meshStandardMaterial
          color="#FDE68A"
          emissive="#F59E0B"
          emissiveIntensity={0.28}
          transparent
          opacity={0.78}
          roughness={0.15}
        />
      </mesh>
      {/* Rosogolla & Sandesh trays inside counter */}
      {[-1.0, 0, 1.0].map((tx, idx) => (
        <group key={idx} position={[tx, 0.96, 0.34]}>
          <mesh>
            <cylinderGeometry args={[0.32, 0.28, 0.08, 12]} />
            <meshStandardMaterial color="#D4D4D8" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* White Rosogollas or Golden Sandesh */}
          {[-0.12, 0.12].map((sx, j) => (
            <mesh key={j} position={[sx, 0.08, 0]}>
              <sphereGeometry args={[0.085, 8, 8]} />
              <meshStandardMaterial
                color={idx === 1 ? "#F5C451" : "#FFFDF9"}
                roughness={0.35}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

/**
 * Ground-floor Chayer Dokan (Tea Stall) with aluminum kettle, stove, and clay bhar stacks
 */
const ChayerDokanBay: React.FC<{ side: -1 | 1 }> = ({ side }) => {
  const signTex = useMemo(() => getShopSignTexture("chayer"), []);
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const xOffset = side === -1 ? 1.55 : -1.55;

  return (
    <group position={[xOffset, 0, 0]} rotation={[0, facing, 0]}>
      <mesh position={[0, 3.65, 0.25]}>
        <boxGeometry args={[4.2, 1.3, 0.14]} />
        <meshStandardMaterial map={signTex} roughness={0.6} />
      </mesh>
      {/* Wooden counter */}
      <mesh position={[0, 0.55, 0.32]}>
        <boxGeometry args={[3.4, 0.95, 0.78]} />
        <meshStandardMaterial color="#6B3E26" roughness={0.85} />
      </mesh>
      {/* Glowing stove burner */}
      <mesh position={[-0.7, 1.07, 0.35]}>
        <cylinderGeometry args={[0.24, 0.28, 0.12, 12]} />
        <meshStandardMaterial
          color="#27272A"
          emissive="#EA580C"
          emissiveIntensity={1.6}
        />
      </mesh>
      {/* Aluminum Kettle */}
      <group position={[-0.7, 1.28, 0.35]}>
        <mesh>
          <cylinderGeometry args={[0.16, 0.22, 0.3, 12]} />
          <meshStandardMaterial color="#D4D4D8" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0.2, 0.05, 0]} rotation={[0, 0, -0.7]}>
          <cylinderGeometry args={[0.03, 0.04, 0.22, 8]} />
          <meshStandardMaterial color="#D4D4D8" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
      {/* Clay bhar cup stacks */}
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
    </group>
  );
};

/**
 * Ground-floor Mudikhana (Grocery) & Wall Ads
 */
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
  const xOffset = side === -1 ? 1.55 : -1.55;

  return (
    <group position={[xOffset, 0, 0]} rotation={[0, facing, 0]}>
      <mesh position={[0, 3.65, 0.25]}>
        <boxGeometry args={[4.2, 1.3, 0.14]} />
        <meshStandardMaterial map={signTex} roughness={0.65} />
      </mesh>
      {/* Hand-painted wall ad nearby */}
      <mesh position={[3.2, 2.2, 0.04]}>
        <planeGeometry args={[2.6, 1.05]} />
        <meshStandardMaterial map={adTex} roughness={0.8} />
      </mesh>
      {/* Grain & rice sacks */}
      {[-0.8, 0, 0.85].map((sx, i) => (
        <mesh key={i} position={[sx, 0.42, 0.36]}>
          <cylinderGeometry args={[0.32, 0.38, 0.82, 10]} />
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
 * North Kolkata Aged Ochre Building with Green Khorkhori Shutters
 */
const GaliBuilding: React.FC<{
  side: -1 | 1;
  xPos: number;
  zOffset: number;
  seed: number;
}> = ({ side, xPos, zOffset, seed }) => {
  const tint = seed < 0.48 ? "ochre" : seed < 0.8 ? "terracotta" : "cream";
  const wallTex = useMemo(() => getWallPlasterTexture(tint), [tint]);
  const height = 8.2 + Math.floor(seed * 3) * 2.2;
  const shopType = seed < 0.35 ? "mistir" : seed < 0.68 ? "chayer" : "mudikhana";
  const facing = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  const shutterOffset = side === -1 ? 1.55 : -1.55;

  return (
    <group position={[xPos, 0, zOffset]}>
      {/* Main building mass */}
      <mesh position={[0, height / 2, 0]} receiveShadow>
        <boxGeometry args={[3.0, height, 11.5]} />
        <meshStandardMaterial map={wallTex} roughness={0.9} />
      </mesh>

      {/* Cornice ledge */}
      <mesh position={[side === -1 ? 0.2 : -0.2, height + 0.15, 0]}>
        <boxGeometry args={[3.4, 0.32, 11.8]} />
        <meshStandardMaterial color="#8E5B32" roughness={0.88} />
      </mesh>

      {/* Green wooden khorkhori louvered shutters on 1st & 2nd floors */}
      {[5.3, 7.6].map((wy, fi) =>
        wy < height - 0.8 ? (
          <group key={fi}>
            {[-3.1, 0, 3.1].map((wz, wi) => (
              <group
                key={wi}
                position={[shutterOffset, wy, wz]}
                rotation={[0, facing, 0]}
              >
                {/* Dark window recess */}
                <mesh position={[0, 0, 0]}>
                  <boxGeometry args={[1.15, 1.55, 0.08]} />
                  <meshStandardMaterial color="#1E1B18" roughness={0.9} />
                </mesh>
                {/* Left & right open green khorkhori shutter leaves */}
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

      {/* Ground floor shop */}
      {shopType === "mistir" && <MistirDokanBay side={side} />}
      {shopType === "chayer" && <ChayerDokanBay side={side} />}
      {shopType === "mudikhana" && (
        <MudikhanaBay side={side} wallAdIndex={Math.floor(seed * 10)} />
      )}
    </group>
  );
};

/**
 * Iconic Howrah Bridge (Rabindra Setu) Riveted Steel Cantilever Truss Span
 */
const HowrahBridgeSpan: React.FC<{ roadWidth: number; hasMainTower: boolean }> = ({
  roadWidth,
  hasMainTower,
}) => {
  const sideX = roadWidth * 0.5 + 1.05;
  const deckHeight = 13.5;

  return (
    <group>
      {/* Left & Right Steel Truss Side Walls */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * sideX, 0, 0]}>
          {/* Lower chord & pedestrian walkway */}
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[1.4, 0.7, SEG_LEN]} />
            <meshStandardMaterial color="#646B73" metalness={0.55} roughness={0.48} />
          </mesh>
          {/* Steel vertical hangers every 7.5m */}
          {[-11.25, -3.75, 3.75, 11.25].map((hz, i) => (
            <group key={i} position={[0, 0, hz]}>
              <mesh position={[0, deckHeight * 0.5, 0]}>
                <boxGeometry args={[0.38, deckHeight, 0.38]} />
                <meshStandardMaterial color="#7C8590" metalness={0.68} roughness={0.38} />
              </mesh>
              {/* Diagonal cross-bracing */}
              <mesh position={[0, 5.2, 3.75]} rotation={[0.62, 0, 0]}>
                <boxGeometry args={[0.24, 11.2, 0.24]} />
                <meshStandardMaterial color="#707984" metalness={0.65} roughness={0.42} />
              </mesh>
            </group>
          ))}
          {/* Upper cantilever steel chord */}
          <mesh position={[0, deckHeight, 0]}>
            <boxGeometry args={[0.55, 0.6, SEG_LEN]} />
            <meshStandardMaterial color="#7C8590" metalness={0.7} roughness={0.36} />
          </mesh>
        </group>
      ))}

      {/* Overhead cross-girders connecting left & right trusses */}
      {[-11.25, 3.75].map((gz, i) => (
        <group key={i} position={[0, deckHeight - 0.3, gz]}>
          <mesh>
            <boxGeometry args={[sideX * 2 + 0.6, 0.55, 0.55]} />
            <meshStandardMaterial color="#7C8590" metalness={0.68} roughness={0.38} />
          </mesh>
          {/* Diagonal sway brace */}
          <mesh position={[0, -0.8, 0]} rotation={[0, 0, 0.14]}>
            <boxGeometry args={[sideX * 1.4, 0.22, 0.24]} />
            <meshStandardMaterial color="#68717B" metalness={0.65} roughness={0.42} />
          </mesh>
        </group>
      ))}

      {/* Iconic Giant Cantilever Main Tower every 3rd bridge segment */}
      {hasMainTower && (
        <group>
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * sideX, 0, 0]}>
              <mesh position={[0, 14.5, -1.8]} rotation={[0.14, 0, 0]}>
                <boxGeometry args={[1.05, 29, 1.05]} />
                <meshStandardMaterial color="#87919D" metalness={0.72} roughness={0.35} />
              </mesh>
              <mesh position={[0, 14.5, 1.8]} rotation={[-0.14, 0, 0]}>
                <boxGeometry args={[1.05, 29, 1.05]} />
                <meshStandardMaterial color="#87919D" metalness={0.72} roughness={0.35} />
              </mesh>
              {/* Riveted tower cap */}
              <mesh position={[0, 28.2, 0]}>
                <boxGeometry args={[1.4, 1.2, 2.2]} />
                <meshStandardMaterial color="#949EA9" metalness={0.74} roughness={0.32} />
              </mesh>
            </group>
          ))}
          {/* High portal truss linking the two main towers */}
          <mesh position={[0, 26.8, 0]}>
            <boxGeometry args={[sideX * 2 + 1.2, 1.15, 1.1]} />
            <meshStandardMaterial color="#87919D" metalness={0.72} roughness={0.34} />
          </mesh>
        </group>
      )}
    </group>
  );
};

/**
 * Passing Hooghly River Steamer visible from Howrah Bridge
 */
const RiverSteamer: React.FC<{ segIndex: number }> = ({ segIndex }) => {
  const steamerRef = useRef<THREE.Group>(null);
  const side = segIndex % 2 === 0 ? -1 : 1;
  const baseX = side * (22 + (segIndex % 3) * 7);

  useFrame((state) => {
    if (!steamerRef.current) return;
    const t = state.clock.elapsedTime;
    steamerRef.current.position.x = baseX + Math.sin(t * 0.25 + segIndex) * 4;
    steamerRef.current.position.z = ((t * 4.5 * side + segIndex * 7) % 24) - 12;
    steamerRef.current.rotation.z = Math.sin(t * 1.8 + segIndex) * 0.03;
  });

  return (
    <group ref={steamerRef} position={[baseX, -7.2, 0]}>
      {/* Hull */}
      <mesh>
        <boxGeometry args={[3.2, 1.1, 9.5]} />
        <meshStandardMaterial color="#1E293B" roughness={0.75} />
      </mesh>
      {/* White cabin */}
      <mesh position={[0, 1.05, -0.5]}>
        <boxGeometry args={[2.4, 1.1, 5.4]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.6} />
      </mesh>
      {/* Red & black smokestack */}
      <mesh position={[0, 2.0, 0.8]}>
        <cylinderGeometry args={[0.28, 0.34, 1.3, 10]} />
        <meshStandardMaterial color="#B91C1C" roughness={0.55} />
      </mesh>
    </group>
  );
};

const WorldSegment: React.FC<SegmentProps> = ({ segIndex }) => {
  const roadTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const tex = getRoadTexture();
    tex.repeat.set(2, 5);
    return tex;
  }, []);

  const zPos = -segIndex * SEG_LEN;
  const distMeters = segIndex * SEG_LEN;
  const { zone, transition, roadWidth } = getZoneStateAtDistance(distMeters);
  const seedA = seededRand(segIndex * 3 + 1);
  const seedB = seededRand(segIndex * 3 + 2);
  const isBridgeDominant = transition > 0.45;
  const buildingOffsetX = roadWidth * 0.5 + 2.25;

  return (
    <group position={[0, 0, zPos]}>
      {/* Asphalt Road Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[roadWidth, SEG_LEN + 0.1]} />
        <meshStandardMaterial
          map={roadTex}
          color={isBridgeDominant ? "#3A3F45" : "#2D2E32"}
          roughness={0.88}
        />
      </mesh>

      {/* Road Edge Curbs / Footpath */}
      <mesh position={[-(roadWidth * 0.5 + 0.4), 0.08, 0]}>
        <boxGeometry args={[0.8, 0.16, SEG_LEN + 0.1]} />
        <meshStandardMaterial color={isBridgeDominant ? "#71717A" : "#8B7D6B"} roughness={0.9} />
      </mesh>
      <mesh position={[roadWidth * 0.5 + 0.4, 0.08, 0]}>
        <boxGeometry args={[0.8, 0.16, SEG_LEN + 0.1]} />
        <meshStandardMaterial color={isBridgeDominant ? "#71717A" : "#8B7D6B"} roughness={0.9} />
      </mesh>

      {/* Dashed Lane Markings */}
      {[-9, 0, 9].map((dz, idx) => (
        <group key={idx} position={[0, 0.015, dz]}>
          {isBridgeDominant ? (
            <>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-roadWidth * 0.25, 0, 0]}>
                <planeGeometry args={[0.14, 3.8]} />
                <meshBasicMaterial color="#E4E4E7" />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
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

      {/* Zone 1: North Kolkata Gali Architecture, Shops & Overhead Wires */}
      {!isBridgeDominant && (
        <group>
          {/* Left Side Buildings */}
          <GaliBuilding side={-1} xPos={-buildingOffsetX} zOffset={-7.5} seed={seedA} />
          <GaliBuilding side={-1} xPos={-buildingOffsetX} zOffset={7.5} seed={seedB} />

          {/* Right Side Buildings */}
          <GaliBuilding side={1} xPos={buildingOffsetX} zOffset={-7.5} seed={seedB} />
          <GaliBuilding side={1} xPos={buildingOffsetX} zOffset={7.5} seed={seedA} />

          {/* Utility Poles & Tangled Overhead Electric Wires */}
          {[-9, 6].map((pz, i) => (
            <group key={i} position={[0, 0, pz]}>
              <mesh position={[-(roadWidth * 0.5 + 0.35), 3.3, 0]}>
                <cylinderGeometry args={[0.09, 0.12, 6.6, 8]} />
                <meshStandardMaterial color="#3F3F46" metalness={0.4} roughness={0.7} />
              </mesh>
              <mesh position={[roadWidth * 0.5 + 0.35, 3.3, 0]}>
                <cylinderGeometry args={[0.09, 0.12, 6.6, 8]} />
                <meshStandardMaterial color="#3F3F46" metalness={0.4} roughness={0.7} />
              </mesh>
              {/* Cross-gali electric wire bundle */}
              {[5.6, 5.95, 6.25].map((wy, wi) => (
                <mesh
                  key={wi}
                  position={[0, wy - (wi === 1 ? 0.18 : 0.08), (wi - 1) * 0.35]}
                  rotation={[0, 0, Math.PI / 2 + (wi - 1) * 0.03]}
                >
                  <cylinderGeometry args={[0.018, 0.018, roadWidth + 1.1, 6]} />
                  <meshBasicMaterial color="#18181B" />
                </mesh>
              ))}
              {/* Longitudinal wires along left & right poles */}
              {([-1, 1] as const).map((side) => (
                <mesh
                  key={side}
                  position={[side * (roadWidth * 0.5 + 0.35), 5.8, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry args={[0.02, 0.02, SEG_LEN, 6]} />
                  <meshBasicMaterial color="#18181B" />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}

      {/* Zone 2: Howrah Bridge Trusses, Hooghly River & Steamers */}
      {isBridgeDominant && (
        <group>
          <HowrahBridgeSpan
            roadWidth={roadWidth}
            hasMainTower={segIndex % 3 === 0}
          />
          {/* Shimmering Hooghly River Water Below */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -7.8, 0]}>
            <planeGeometry args={[170, SEG_LEN + 0.5]} />
            <meshStandardMaterial
              color="#1E4E5F"
              roughness={0.18}
              metalness={0.55}
            />
          </mesh>
          {/* River Steamer */}
          {segIndex % 2 === 0 && <RiverSteamer segIndex={segIndex} />}
        </group>
      )}

      {/* Keep zone variable referenced cleanly for lighting cues if needed */}
      {zone === "howrah-bridge" && transition < 0.85 && (
        <mesh position={[0, 6.5, 0]} visible={false}>
          <boxGeometry args={[0.1, 0.1, 0.1]} />
          <meshBasicMaterial />
        </mesh>
      )}
    </group>
  );
};

export const KolkataEnvironment: React.FC<KolkataEnvironmentProps> = ({
  playerZRef,
}) => {
  const [baseSeg, setBaseSeg] = React.useState(0);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);

  useFrame(({ scene }) => {
    const dist = Math.max(0, -playerZRef.current);
    const currentSeg = Math.floor(dist / SEG_LEN);
    if (currentSeg !== baseSeg) {
      setBaseSeg(currentSeg);
    }

    // Smooth atmospheric golden-hour (Gali) <-> crisp riverside sky (Howrah Bridge)
    const { transition } = getZoneStateAtDistance(dist);
    const galiSky = new THREE.Color("#EAB676");
    const bridgeSky = new THREE.Color("#93B8CC");
    const skyColor = galiSky.lerp(bridgeSky, transition);

    scene.background = skyColor;
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(skyColor);
      scene.fog.near = 38 + transition * 24;
      scene.fog.far = 145 + transition * 55;
    }

    if (sunRef.current) {
      sunRef.current.position.set(18, 26, playerZRef.current - 12);
      sunRef.current.color
        .set("#FFD39A")
        .lerp(new THREE.Color("#FFF4E0"), transition);
    }
  });

  const segmentIndices = useMemo(() => {
    const start = Math.max(0, baseSeg - GAME_CONSTANTS.VISIBLE_SEGMENTS_BEHIND);
    return Array.from({ length: TOTAL_POOL }, (_, i) => start + i);
  }, [baseSeg]);

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.78} color="#FFF0D4" />
      <directionalLight
        ref={sunRef}
        position={[18, 26, -12]}
        intensity={1.55}
        color="#FFD39A"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <hemisphereLight args={["#FFE4B5", "#3F3124", 0.52]} />
      <fog attach="fog" args={["#EAB676", 40, 150]} />

      <group>
        {segmentIndices.map((idx) => (
          <WorldSegment key={idx} segIndex={idx} />
        ))}
      </group>
    </>
  );
};
