import * as THREE from 'three';

/**
 * Generates a realistic wood end-grain texture (annual growth rings, heartwood/sapwood bands,
 * fine medullary rays, and pores) procedurally on an offscreen canvas, tinted for the wood species.
 */
export function createEndGrainTexture(
  baseHex = '#5a3820',
  darkHex = '#29170b',
  sapHex = '#8d6643'
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle sapwood transition near outer edges
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, sapHex);
  grad.addColorStop(0.14, baseHex);
  grad.addColorStop(0.86, baseHex);
  grad.addColorStop(1, sapHex);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  // Concentric curved annual growth rings centered below the slab
  const cx = w * 0.5;
  const cy = h * 2.4;
  ctx.strokeStyle = darkHex;
  for (let r = 180; r < 980; r += 7.5) {
    const jitter = Math.sin(r * 0.17) * 2.2;
    ctx.lineWidth = 1.2 + (Math.sin(r * 0.31) * 0.5 + 0.5) * 1.9;
    ctx.globalAlpha = 0.24 + (Math.cos(r * 0.23) * 0.5 + 0.5) * 0.32;
    ctx.beginPath();
    ctx.ellipse(cx, cy, (r + jitter) * 1.45, r + jitter, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Fine radial medullary rays & tiny open pores
  ctx.strokeStyle = darkHex;
  for (let i = 0; i < 160; i++) {
    const angle = Math.PI * 1.18 + (i / 160) * Math.PI * 0.64;
    ctx.globalAlpha = 0.08 + ((i * 37) % 10) * 0.012;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 220, cy + Math.sin(angle) * 220);
    ctx.lineTo(cx + Math.cos(angle) * 860, cy + Math.sin(angle) * 860);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates an organic metallic pearl mica swirl texture for the internal epoxy layers.
 */
export function createPearlSwirlTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const rnd = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // Soft cloudy pearl veins flowing along the river length
  for (let i = 0; i < 95; i++) {
    const x0 = rnd(i + 1) * w - 120;
    const y0 = 0.14 * h + rnd(i + 2) * h * 0.72;
    const len = 180 + rnd(i + 3) * 340;
    const bend1 = (rnd(i + 4) - 0.5) * 140;
    const bend2 = (rnd(i + 5) - 0.5) * 140;
    const width = 4 + rnd(i + 6) * 26;

    const grad = ctx.createLinearGradient(x0, y0, x0 + len, y0 + bend2 * 0.4);
    grad.addColorStop(0, 'rgba(220, 248, 255, 0)');
    grad.addColorStop(0.28, `rgba(215, 248, 255, ${0.14 + rnd(i + 7) * 0.24})`);
    grad.addColorStop(0.65, `rgba(175, 236, 246, ${0.1 + rnd(i + 8) * 0.2})`);
    grad.addColorStop(1, 'rgba(220, 248, 255, 0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.filter = `blur(${2 + Math.round(rnd(i + 9) * 6)}px)`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(
      x0 + len * 0.33,
      y0 + bend1,
      x0 + len * 0.66,
      y0 + bend2,
      x0 + len,
      y0 + (bend1 + bend2) * 0.25
    );
    ctx.stroke();
  }

  // Crisp silky pearl wisps
  ctx.filter = 'blur(1px)';
  for (let i = 0; i < 65; i++) {
    const x0 = rnd(i + 120) * w - 80;
    const y0 = 0.16 * h + rnd(i + 121) * h * 0.68;
    const len = 140 + rnd(i + 122) * 260;
    const bend1 = (rnd(i + 123) - 0.5) * 110;
    const bend2 = (rnd(i + 124) - 0.5) * 110;

    ctx.strokeStyle = `rgba(240, 252, 255, ${0.12 + rnd(i + 125) * 0.24})`;
    ctx.lineWidth = 1.2 + rnd(i + 126) * 3.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(
      x0 + len * 0.35,
      y0 + bend1,
      x0 + len * 0.7,
      y0 + bend2,
      x0 + len,
      y0 + bend2 * 0.35
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}
