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
      // Warm cream & vermilion traditional Bengali sweet shop signboard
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
      // Terracotta & chai-amber tea stall signboard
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
      // Classic cobalt blue & mustard grocery sign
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
      // Hand-painted ochre wall mural ad
      ctx.fillStyle = "#D8A657";
      ctx.fillRect(0, 0, 512, 192);
      ctx.fillStyle = "rgba(95, 58, 22, 0.14)";
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(i * 90, 0, 32, 192);
      }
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
      // Vintage Bengali wall stencil ad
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

export function getAutoRearCanvasTexture(): THREE.CanvasTexture {
  const key = "auto-rear-canvas";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = () => {
    // Classic dark green/black canvas hood back with yellow/red Kolkata lettering
    ctx.fillStyle = "#173F2B";
    ctx.fillRect(0, 0, 256, 192);

    ctx.strokeStyle = "#F4C430";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 172);

    // Clear plastic rear window look
    ctx.fillStyle = "#102119";
    ctx.fillRect(48, 24, 160, 56);
    ctx.strokeStyle = "#2E6A4B";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 24, 160, 56);

    ctx.fillStyle = "#F4C430";
    ctx.textAlign = "center";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("NO REFUSAL", 128, 112);

    ctx.fillStyle = "#F05438";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("HORN OKAY PLEASE", 128, 140);

    ctx.fillStyle = "#E6E6E6";
    ctx.font = "600 13px monospace";
    ctx.fillText("WB-04-E-1984", 128, 166);
    tex.needsUpdate = true;
  };

  draw();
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  // Kolkata Police white & royal blue barricade
  ctx.fillStyle = "#F3F5F8";
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = "#13478A";
  ctx.fillRect(0, 0, 512, 36);
  ctx.fillRect(0, 124, 512, 36);

  // Diagonal blue warning chevrons
  ctx.fillStyle = "#1A5CB0";
  for (let x = -40; x < 540; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 36);
    ctx.lineTo(x + 26, 36);
    ctx.lineTo(x + 6, 124);
    ctx.lineTo(x - 20, 124);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#0F2F5C";
  ctx.fillRect(96, 52, 320, 56);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText("KOLKATA POLICE", 256, 90);

  tex.needsUpdate = true;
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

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

  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getRoadTexture(): THREE.CanvasTexture {
  const key = "road-asphalt";
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;

  ctx.fillStyle = "#2E3033";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 38 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tram/worn tire tracks
  ctx.fillStyle = "rgba(20,20,22,0.22)";
  ctx.fillRect(48, 0, 26, 256);
  ctx.fillRect(182, 0, 26, 256);

  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getWallPlasterTexture(tint: "ochre" | "terracotta" | "cream"): THREE.CanvasTexture {
  const key = `plaster-${tint}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;

  const base =
    tint === "ochre"
      ? [209, 154, 76]
      : tint === "terracotta"
        ? [184, 102, 72]
        : [218, 198, 158];

  ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  ctx.fillRect(0, 0, 256, 256);

  // Aged Kolkata monsoon damp patches & brick peeks
  for (let i = 0; i < 16; i++) {
    const x = Math.random() * 220;
    const y = Math.random() * 220;
    const w = 18 + Math.random() * 44;
    const h = 14 + Math.random() * 38;
    ctx.fillStyle = `rgba(${base[0] - 42}, ${base[1] - 40}, ${base[2] - 34}, 0.25)`;
    ctx.fillRect(x, y, w, h);
  }

  // Occasional exposed red Calcutta brick patch
  ctx.fillStyle = "rgba(135, 58, 42, 0.36)";
  ctx.fillRect(36, 172, 48, 24);
  ctx.fillRect(168, 48, 38, 18);

  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}
