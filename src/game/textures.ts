import * as THREE from "three";

const textureCache = new Map<string, THREE.CanvasTexture>();
const dynamicRedraws: Array<() => void> = [];
let fontHookRegistered = false;

function registerFontRefresh(redraw: () => void): void {
  dynamicRedraws.push(redraw);
  if (!fontHookRegistered && typeof document !== "undefined" && "fonts" in document) {
    fontHookRegistered = true;
    void document.fonts.ready.then(() => {
      dynamicRedraws.forEach((fn) => fn());
    });
  }
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Procedural Wet Asphalt PBR textures (albedo + puddle roughness + aggregate bump)
 */
export function getWetAsphaltPBR(): PbrTextureSet {
  const cachedMap = textureCache.get("asphalt-map");
  const cachedRough = textureCache.get("asphalt-rough");
  const cachedBump = textureCache.get("asphalt-bump");
  if (cachedMap && cachedRough && cachedBump) {
    return { map: cachedMap, roughnessMap: cachedRough, bumpMap: cachedBump };
  }

  const size = 512;
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  // Base tarmac
  aCtx.fillStyle = "#26282C";
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "rgb(208, 208, 208)"; // ~0.81 dry asphalt roughness
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  // Fine mineral grain
  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 30 + Math.floor(Math.random() * 28);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    aCtx.fillRect(x, y, 2, 2);

    const bv = 90 + Math.floor(Math.random() * 75);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Worn tire-track polish strips (slightly darker & lower roughness)
  [135, 365].forEach((tx) => {
    const grad = rCtx.createLinearGradient(tx - 45, 0, tx + 45, 0);
    grad.addColorStop(0, "rgba(208,208,208,0)");
    grad.addColorStop(0.5, "rgba(95,95,95,0.65)");
    grad.addColorStop(1, "rgba(208,208,208,0)");
    rCtx.fillStyle = grad;
    rCtx.fillRect(tx - 45, 0, 90, size);

    aCtx.fillStyle = "rgba(18, 20, 24, 0.25)";
    aCtx.fillRect(tx - 32, 0, 64, size);
  });

  // Glossy wet puddles (low roughness ~0.08-0.16, slightly darker albedo)
  const puddles = [
    { x: 160, y: 120, rx: 68, ry: 95, rot: 0.2 },
    { x: 355, y: 270, rx: 82, ry: 110, rot: -0.35 },
    { x: 240, y: 420, rx: 74, ry: 68, rot: 0.5 },
    { x: 90, y: 360, rx: 46, ry: 72, rot: -0.15 },
  ];

  for (const p of puddles) {
    rCtx.save();
    rCtx.translate(p.x, p.y);
    rCtx.rotate(p.rot);
    const rg = rCtx.createRadialGradient(0, 0, 8, 0, 0, Math.max(p.rx, p.ry));
    rg.addColorStop(0, "rgb(18, 18, 18)"); // mirror-like wet center
    rg.addColorStop(0.6, "rgb(36, 36, 36)");
    rg.addColorStop(1, "rgba(208, 208, 208, 0)");
    rCtx.fillStyle = rg;
    rCtx.scale(p.rx / 60, p.ry / 60);
    rCtx.beginPath();
    rCtx.arc(0, 0, 60, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();

    aCtx.save();
    aCtx.translate(p.x, p.y);
    aCtx.rotate(p.rot);
    const ag = aCtx.createRadialGradient(0, 0, 8, 0, 0, Math.max(p.rx, p.ry));
    ag.addColorStop(0, "rgba(14, 16, 20, 0.45)");
    ag.addColorStop(1, "rgba(14, 16, 20, 0)");
    aCtx.fillStyle = ag;
    aCtx.scale(p.rx / 60, p.ry / 60);
    aCtx.beginPath();
    aCtx.arc(0, 0, 60, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();

    // Smooth flat bump inside puddles
    bCtx.save();
    bCtx.translate(p.x, p.y);
    bCtx.rotate(p.rot);
    bCtx.fillStyle = "rgba(128,128,128,0.85)";
    bCtx.scale(p.rx / 60, p.ry / 60);
    bCtx.beginPath();
    bCtx.arc(0, 0, 46, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 4);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 4);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 4);

  textureCache.set("asphalt-map", map);
  textureCache.set("asphalt-rough", roughnessMap);
  textureCache.set("asphalt-bump", bumpMap);

  return { map, roughnessMap, bumpMap };
}

/**
 * Soft-top canopy canvas texture parameterized by livery color + stitched seams & "NO REFUSAL"
 */
export function getAutoYellowCanopyTexture(canopyColor = "#F4C01E"): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const key = `auto-canopy-${canopyColor}`;
  const existingMap = textureCache.get(key);
  const existingBump = textureCache.get("auto-yellow-canopy-bump");
  if (existingMap && existingBump) {
    return { map: existingMap, bumpMap: existingBump };
  }

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext("2d")!;

  ctx.fillStyle = canopyColor;
  ctx.fillRect(0, 0, 512, 512);

  bCtx.fillStyle = "rgb(128,128,128)";
  bCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "rgba(0, 0, 0, 0.06)" : "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(0, y, 512, 2);
    bCtx.fillStyle = y % 6 === 0 ? "rgb(118,118,118)" : "rgb(138,138,138)";
    bCtx.fillRect(0, y, 512, 2);
  }

  for (let i = 0; i < 8; i++) {
    const wy = 40 + i * 58;
    const grad = bCtx.createLinearGradient(0, wy - 12, 0, wy + 12);
    grad.addColorStop(0, "rgba(128,128,128,0)");
    grad.addColorStop(0.5, "rgba(175,175,175,0.45)");
    grad.addColorStop(1, "rgba(128,128,128,0)");
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, wy - 12, 512, 24);
    ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
    ctx.fillRect(0, wy, 512, 3);
  }

  const isDarkCanopy = canopyColor.toLowerCase() === "#18181b" || canopyColor.toLowerCase() === "#0f766e";
  ctx.strokeStyle = isDarkCanopy ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.28)";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(24, 24, 464, 464);
  ctx.setLineDash([]);

  ctx.fillStyle = isDarkCanopy ? "#FFB830" : "#18181B";
  ctx.textAlign = "center";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText("NO REFUSAL", 256, 444);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = existingBump ?? new THREE.CanvasTexture(bumpCanvas);

  textureCache.set(key, map);
  textureCache.set("auto-yellow-canopy-bump", bumpMap);
  return { map, bumpMap };
}

/**
 * Glossy metal rear body panel with cooling louver vents + custom license plate
 */
export function getAutoRearBodyTexture(
  bodyColor = "#15783E",
  plateNumber = "WB-04-E-1984"
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const key = `auto-rear-${bodyColor}-${plateNumber}`;
  const existingMap = textureCache.get(key);
  const existingBump = textureCache.get("auto-rear-body-bump");
  if (existingMap && existingBump) {
    return { map: existingMap, bumpMap: existingBump };
  }

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 512;
  bumpCanvas.height = 384;
  const bCtx = bumpCanvas.getContext("2d")!;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 512, 384);

  bCtx.fillStyle = "rgb(128,128,128)";
  bCtx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = "rgba(0,0,0,0.32)";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 364);

  for (let row = 0; row < 4; row++) {
    const vy = 42 + row * 36;
    [130, 276].forEach((vx) => {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(vx, vy, 106, 16);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(vx, vy + 16, 106, 4);

      bCtx.fillStyle = "rgb(55,55,55)";
      bCtx.fillRect(vx, vy, 106, 16);
      bCtx.fillStyle = "rgb(195,195,195)";
      bCtx.fillRect(vx, vy + 16, 106, 5);
    });
  }

  ctx.fillStyle = "#E4E4E7";
  ctx.fillRect(238, 200, 36, 22);
  ctx.fillStyle = "#18181B";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  ctx.fillText("RE", 256, 215);

  ctx.fillStyle = "#FACC15";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("HORN OK PLEASE", 256, 254);

  const parts = plateNumber.split("-");
  const topLine = parts.length >= 2 ? `${parts[0]}-${parts[1]}-` : plateNumber;
  const botLine = parts.length >= 4 ? `${parts[2]}-${parts[3]}` : "";

  ctx.fillStyle = "#FACC15";
  ctx.fillRect(328, 278, 128, 66);
  ctx.strokeStyle = "#18181B";
  ctx.lineWidth = 4;
  ctx.strokeRect(328, 278, 128, 66);

  ctx.fillStyle = "#18181B";
  ctx.font = "bold 22px monospace";
  ctx.fillText(topLine, 392, 306);
  ctx.fillText(botLine, 392, 332);

  ctx.save();
  ctx.translate(76, 304);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#DC2626";
  ctx.fillRect(-16, -16, 32, 32);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 3;
  ctx.strokeRect(-16, -16, 32, 32);
  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = existingBump ?? new THREE.CanvasTexture(bumpCanvas);

  textureCache.set(key, map);
  textureCache.set("auto-rear-body-bump", bumpMap);
  return { map, bumpMap };
}

/**
 * Checkered Kolkata Grand Prix Starting Grid Line Texture
 */
export function getCheckeredGridTexture(): THREE.CanvasTexture {
  const key = "checkered-start-grid";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  const cols = 16;
  const rows = 4;
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#FAFAFA" : "#111827";
      ctx.fillRect(c * cw, r * ch, cw, ch);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Kolkata Blue-and-White Mini-Bus Livery & Destination Board
 */
export function getMiniBusLiveryTexture(): THREE.CanvasTexture {
  const key = "kolkata-minibus-livery";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  // White upper half, Kolkata municipal sky/royal blue lower half
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#1D4ED8";
  ctx.fillRect(0, 128, 512, 128);

  // Classic yellow/orange waist trim stripe
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(0, 118, 512, 16);

  // Route number banner
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(110, 16, 292, 44);
  ctx.fillStyle = "#FACC15";
  ctx.textAlign = "center";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("24  HOWRAH - ESPLANADE", 256, 46);

  // Yellow plate
  ctx.fillStyle = "#FACC15";
  ctx.fillRect(206, 210, 100, 32);
  ctx.fillStyle = "#18181B";
  ctx.font = "bold 16px monospace";
  ctx.fillText("WB-04-8821", 256, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Weathered North Kolkata Colonial Brick & Ochre Plaster PBR
 */
export function getWallPlasterPBR(
  tint: "ochre" | "brick" | "cream"
): PbrTextureSet {
  const key = `colonial-wall-${tint}`;
  const m = textureCache.get(`${key}-m`);
  const r = textureCache.get(`${key}-r`);
  const b = textureCache.get(`${key}-b`);
  if (m && r && b) return { map: m, roughnessMap: r, bumpMap: b };

  const size = 256;
  const aCanvas = document.createElement("canvas");
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext("2d")!;

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  const base =
    tint === "ochre"
      ? [201, 145, 72]
      : tint === "brick"
        ? [150, 68, 48]
        : [212, 190, 152];

  aCtx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "rgb(225,225,225)";
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "rgb(128,128,128)";
  bCtx.fillRect(0, 0, size, size);

  // Subtle brick courses
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    aCtx.fillStyle =
      tint === "brick" ? "rgba(70,30,22,0.45)" : "rgba(110,65,38,0.12)";
    aCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = "rgb(95,95,95)";
    bCtx.fillRect(0, y, size, 2);

    const offset = row % 2 === 0 ? 0 : 16;
    for (let x = offset; x < size; x += 32) {
      aCtx.fillRect(x, y, 2, 16);
      bCtx.fillRect(x, y, 2, 16);
    }
  }

  // Monsoon damp patches
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 210;
    const y = Math.random() * 210;
    const w = 22 + Math.random() * 44;
    const h = 18 + Math.random() * 44;
    aCtx.fillStyle = `rgba(${base[0] - 46}, ${base[1] - 42}, ${base[2] - 34}, 0.28)`;
    aCtx.fillRect(x, y, w, h);
    rCtx.fillStyle = "rgb(155,155,155)";
    rCtx.fillRect(x, y, w, h);
  }

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  textureCache.set(`${key}-m`, map);
  textureCache.set(`${key}-r`, roughnessMap);
  textureCache.set(`${key}-b`, bumpMap);
  return { map, roughnessMap, bumpMap };
}

/**
 * Riveted Bridge Steel Texture (Howrah Bridge truss beams)
 */
export function getBridgeSteelPBR(): PbrTextureSet {
  const m = textureCache.get("bridge-steel-m");
  const r = textureCache.get("bridge-steel-r");
  const b = textureCache.get("bridge-steel-b");
  if (m && r && b) return { map: m, roughnessMap: r, bumpMap: b };

  const size = 256;
  const aCanvas = document.createElement("canvas");
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext("2d")!;

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  aCtx.fillStyle = "#6B7480";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(110,110,110)";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(120,120,120)";
  bCtx.fillRect(0, 0, size, size);

  // Steel lattice cutouts & gusset rivets
  aCtx.strokeStyle = "#4B535E";
  aCtx.lineWidth = 8;
  aCtx.strokeRect(8, 8, 240, 240);

  for (let y = 16; y < 248; y += 24) {
    [18, 238].forEach((rx) => {
      aCtx.fillStyle = "#94A3B8";
      aCtx.beginPath();
      aCtx.arc(rx, y, 4, 0, Math.PI * 2);
      aCtx.fill();

      bCtx.fillStyle = "rgb(235,235,235)";
      bCtx.beginPath();
      bCtx.arc(rx, y, 4, 0, Math.PI * 2);
      bCtx.fill();
    });
  }

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  textureCache.set("bridge-steel-m", map);
  textureCache.set("bridge-steel-r", roughnessMap);
  textureCache.set("bridge-steel-b", bumpMap);
  return { map, roughnessMap, bumpMap };
}

/**
 * Radial amber glow halo sprite for streetlamps & bridge lights
 */
export function getHaloSpriteTexture(): THREE.CanvasTexture {
  const key = "amber-halo-sprite";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(255, 243, 196, 1)");
  grad.addColorStop(0.28, "rgba(251, 191, 36, 0.72)");
  grad.addColorStop(0.65, "rgba(245, 158, 11, 0.2)");
  grad.addColorStop(1, "rgba(245, 158, 11, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getShopSignTexture(
  variant: "mistir" | "chayer" | "mudikhana" | "wall-ad-1" | "wall-ad-2"
): THREE.CanvasTexture {
  const key = `sign-${variant}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (variant === "mistir") {
      ctx.fillStyle = "#FFF3D6";
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = "#B8291E";
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 492, 172);
      ctx.strokeStyle = "#D49B27";
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 20, 472, 152);

      ctx.fillStyle = "#9E1C14";
      ctx.textAlign = "center";
      ctx.font = 'bold 48px "Noto Serif Bengali", serif';
      ctx.fillText("মিষ্টির দোকান", 256, 86);

      ctx.fillStyle = "#5A2E14";
      ctx.font = '600 24px "Noto Serif Bengali", serif';
      ctx.fillText("রসগোল্লা • সন্দেশ • মিষ্টি দই", 256, 138);
    } else if (variant === "chayer") {
      ctx.fillStyle = "#F5E2B8";
      ctx.fillRect(0, 0, 512, 192);
      ctx.fillStyle = "#8C3B19";
      ctx.fillRect(0, 0, 512, 24);
      ctx.fillRect(0, 168, 512, 24);

      ctx.fillStyle = "#3D1D0D";
      ctx.textAlign = "center";
      ctx.font = 'bold 46px "Noto Serif Bengali", serif';
      ctx.fillText("চায়ের দোকান", 256, 92);

      ctx.fillStyle = "#8C3B19";
      ctx.font = '600 22px "Noto Serif Bengali", serif';
      ctx.fillText("মাটির ভাঁড়ে স্পেশাল আদা চা", 256, 136);
    } else if (variant === "mudikhana") {
      ctx.fillStyle = "#1F4B7A";
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = "#F3C64F";
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, 488, 168);

      ctx.fillStyle = "#FFE074";
      ctx.textAlign = "center";
      ctx.font = 'bold 50px "Noto Serif Bengali", serif';
      ctx.fillText("মুদিখানা", 256, 92);

      ctx.fillStyle = "#E8EFF7";
      ctx.font = '600 22px "Noto Serif Bengali", serif';
      ctx.fillText("চাল • ডাল • সরষের তেল • মশলা", 256, 140);
    } else if (variant === "wall-ad-1") {
      ctx.fillStyle = "#D8A657";
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = "#1D3557";
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, 484, 164);
      ctx.fillStyle = "#1D3557";
      ctx.textAlign = "center";
      ctx.font = 'bold 40px "Noto Serif Bengali", serif';
      ctx.fillText("হর্ন ওকে প্লিজ", 256, 86);
      ctx.fillStyle = "#8B1E1E";
      ctx.font = '700 24px "Noto Serif Bengali", serif';
      ctx.fillText("আস্তে চালান • কলকাতা ট্রাফিক", 256, 136);
    } else {
      ctx.fillStyle = "#CE984E";
      ctx.fillRect(0, 0, 512, 192);
      ctx.fillStyle = "#144A39";
      ctx.fillRect(16, 16, 480, 160);
      ctx.fillStyle = "#F7D050";
      ctx.textAlign = "center";
      ctx.font = 'bold 40px "Noto Serif Bengali", serif';
      ctx.fillText("নো রিফিউজাল", 256, 88);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '600 23px "Noto Serif Bengali", serif';
      ctx.fillText("কলকাতা অটো পরিষেবা", 256, 138);
    }

    tex.needsUpdate = true;
  };

  draw();
  registerFontRefresh(draw);
  textureCache.set(key, tex);
  return tex;
}

export function getPoliceBarricadeTexture(): THREE.CanvasTexture {
  const key = "police-barricade";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#F3F5F8";
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = "#13478A";
  ctx.fillRect(0, 0, 512, 32);
  ctx.fillRect(0, 128, 512, 32);

  ctx.fillStyle = "#1A5CB0";
  for (let x = -40; x < 540; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 26, 32);
    ctx.lineTo(x + 6, 128);
    ctx.lineTo(x - 20, 128);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#0F2F5C";
  ctx.fillRect(58, 50, 396, 60);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("KOLKATA TRAFFIC POLICE", 256, 89);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getStopSignTexture(): THREE.CanvasTexture {
  const key = "police-stop-sign";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#D12626";
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = "bold 34px sans-serif";
  ctx.fillText("STOP", 64, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Black-and-yellow striped road curb texture
 */
export function getStripedCurbTexture(): THREE.CanvasTexture {
  const key = "striped-curb";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#FACC15" : "#18181B";
    ctx.fillRect(i * 32, 0, 32, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Light-grey tiled pedestrian sidewalk texture
 */
export function getSidewalkTileTexture(): THREE.CanvasTexture {
  const key = "sidewalk-tile";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#D4D4D8";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "#A1A1AA";
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Sunlit city apartment/office tower facade texture
 */
export function getCityTowerTexture(tone: "sand" | "slate" | "warm"): THREE.CanvasTexture {
  const key = `city-tower-${tone}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle =
    tone === "sand" ? "#C8B393" : tone === "warm" ? "#D6B792" : "#9CA3AF";
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 20; y < 490; y += 26) {
    for (let x = 16; x < 236; x += 28) {
      const lit = (x * 7 + y * 13) % 5 === 0;
      ctx.fillStyle = lit ? "#FDE68A" : "#3B4252";
      ctx.fillRect(x, y, 16, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Pink/magenta reflective chevron barrier sign
 */
export function getChevronSignTexture(): THREE.CanvasTexture {
  const key = "pink-chevron-sign";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#18181B";
  ctx.fillRect(0, 0, 128, 96);

  ctx.strokeStyle = "#F472B6";
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  [44, 82].forEach((cx) => {
    ctx.beginPath();
    ctx.moveTo(cx + 18, 20);
    ctx.lineTo(cx - 10, 48);
    ctx.lineTo(cx + 18, 76);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Glowing "AUTO RUSH" highway billboard texture
 */
export function getBillboardTexture(): THREE.CanvasTexture {
  const key = "autorush-billboard";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, "#FF4D8D");
  grad.addColorStop(0.55, "#FF8A3D");
  grad.addColorStop(1, "#FFD147");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = "#18181B";
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = "#18181B";
  ctx.textAlign = "center";
  ctx.font = "italic bold 68px sans-serif";
  ctx.fillText("AUTO RUSH", 256, 128);

  ctx.font = "bold 28px sans-serif";
  ctx.fillText("KOLKATA GRAND PRIX · NO REFUSAL", 256, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Segmented radial boost/gauge ring beneath the player's auto
 */
export function getAutoUnderRingTexture(): THREE.CanvasTexture {
  const key = "auto-under-ring";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const cx = 256;
  const cy = 256;
  const segments = 32;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2 + 0.03;
    const a1 = ((i + 1) / segments) * Math.PI * 2 - 0.03;
    const active = i >= 6 && i <= 26;
    ctx.beginPath();
    ctx.arc(cx, cy, 212, a0, a1);
    ctx.arc(cx, cy, 172, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = active ? "rgba(255, 255, 255, 0.88)" : "rgba(255, 255, 255, 0.16)";
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Red-and-white striped highway median divider texture
 */
export function getRedWhiteDividerTexture(): THREE.CanvasTexture {
  const key = "red-white-divider";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#DC2626" : "#F8FAFC";
    ctx.fillRect(i * 32, 0, 32, 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Overhead Green Directional Highway Gantry Sign (Bengali + English)
 */
export function getHighwayGantryTexture(
  variant: "howrah" | "esplanade" | "shyambazar"
): THREE.CanvasTexture {
  const key = `gantry-${variant}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const labels = {
    howrah: { en: "HOWRAH BRIDGE  ↑  2 KM", bn: "হাওড়া ব্রিজ" },
    esplanade: { en: "ESPLANADE / DHARMATALA  ↑", bn: "ধর্মতলা • পার্ক স্ট্রিট" },
    shyambazar: { en: "SHYAMBAZAR 5-POINT  ↑", bn: "শ্যামবাজার • উত্তর কলকাতা" },
  }[variant];

  const draw = () => {
    ctx.fillStyle = "#0F5E38";
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 748, 172);

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = 'bold 42px "Noto Serif Bengali", sans-serif';
    ctx.fillText(labels.bn, 384, 82);

    ctx.fillStyle = "#FDE047";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(labels.en, 384, 142);

    tex.needsUpdate = true;
  };

  draw();
  registerFontRefresh(draw);
  textureCache.set(key, tex);
  return tex;
}
