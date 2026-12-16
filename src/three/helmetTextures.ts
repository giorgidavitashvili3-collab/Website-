import * as THREE from 'three';

export interface MaterialTextureSet {
  carbonColorMap: THREE.CanvasTexture;
  carbonBumpMap: THREE.CanvasTexture;
  brushedRoughnessMap: THREE.CanvasTexture;
  brushedBumpMap: THREE.CanvasTexture;
  matteRoughnessMap: THREE.CanvasTexture;
  leatherBumpMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createStudioTextures(maxAnisotropy: number): MaterialTextureSet {
  // 1. Carbon 2x2 Diagonal Twill Color + Bump Map
  const carbonSize = 256;
  const carbonCanvas = document.createElement('canvas');
  carbonCanvas.width = carbonSize;
  carbonCanvas.height = carbonSize;
  const cCtx = carbonCanvas.getContext('2d')!;

  const carbonBumpCanvas = document.createElement('canvas');
  carbonBumpCanvas.width = carbonSize;
  carbonBumpCanvas.height = carbonSize;
  const cbCtx = carbonBumpCanvas.getContext('2d')!;

  const cell = 16;
  for (let y = 0; y < carbonSize; y += cell) {
    for (let x = 0; x < carbonSize; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const phase = (ix + iy) % 4;
      const isWarp = phase < 2;

      // Base weave fiber gradient
      const grad = isWarp
        ? cCtx.createLinearGradient(x, y, x + cell, y)
        : cCtx.createLinearGradient(x, y, x, y + cell);
      if (isWarp) {
        grad.addColorStop(0, '#a8a8a8');
        grad.addColorStop(0.5, '#f0f0f0');
        grad.addColorStop(1, '#8c8c8c');
      } else {
        grad.addColorStop(0, '#505050');
        grad.addColorStop(0.5, '#7c7c7c');
        grad.addColorStop(1, '#3e3e3e');
      }
      cCtx.fillStyle = grad;
      cCtx.fillRect(x, y, cell, cell);

      // Subtle individual strand lines
      cCtx.strokeStyle = 'rgba(0,0,0,0.18)';
      cCtx.lineWidth = 1;
      for (let s = 3; s < cell; s += 4) {
        cCtx.beginPath();
        if (isWarp) {
          cCtx.moveTo(x, y + s);
          cCtx.lineTo(x + cell, y + s);
        } else {
          cCtx.moveTo(x + s, y);
          cCtx.lineTo(x + s, y + cell);
        }
        cCtx.stroke();
      }

      // Bump map contrast
      const bVal = isWarp ? 210 : 90;
      cbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      cbCtx.fillRect(x, y, cell, cell);
    }
  }

  const carbonColorMap = new THREE.CanvasTexture(carbonCanvas);
  carbonColorMap.colorSpace = THREE.SRGBColorSpace;
  carbonColorMap.wrapS = THREE.RepeatWrapping;
  carbonColorMap.wrapT = THREE.RepeatWrapping;
  carbonColorMap.repeat.set(16, 10);
  carbonColorMap.anisotropy = maxAnisotropy;

  const carbonBumpMap = new THREE.CanvasTexture(carbonBumpCanvas);
  carbonBumpMap.wrapS = THREE.RepeatWrapping;
  carbonBumpMap.wrapT = THREE.RepeatWrapping;
  carbonBumpMap.repeat.set(16, 10);
  carbonBumpMap.anisotropy = maxAnisotropy;

  // 2. Brushed Alloy Horizontal Grain Roughness & Bump
  const brushSize = 256;
  const brushCanvas = document.createElement('canvas');
  brushCanvas.width = brushSize;
  brushCanvas.height = brushSize;
  const bCtx = brushCanvas.getContext('2d')!;
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, brushSize, brushSize);

  for (let y = 0; y < brushSize; y++) {
    const streak = 96 + Math.floor(Math.sin(y * 1.7) * 28 + Math.cos(y * 4.3) * 18);
    bCtx.fillStyle = `rgb(${streak},${streak},${streak})`;
    bCtx.fillRect(0, y, brushSize, 1);
  }
  // Fine micro-scratches
  for (let i = 0; i < 420; i++) {
    const sy = (i * 73) % brushSize;
    const sx = (i * 137) % brushSize;
    const len = 24 + ((i * 29) % 80);
    const v = i % 2 === 0 ? 175 : 75;
    bCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    bCtx.fillRect(sx, sy, len, 1);
  }

  const brushedBumpMap = new THREE.CanvasTexture(brushCanvas);
  brushedBumpMap.wrapS = THREE.RepeatWrapping;
  brushedBumpMap.wrapT = THREE.RepeatWrapping;
  brushedBumpMap.repeat.set(4, 3);
  brushedBumpMap.anisotropy = maxAnisotropy;

  const brushedRoughnessMap = new THREE.CanvasTexture(brushCanvas);
  brushedRoughnessMap.wrapS = THREE.RepeatWrapping;
  brushedRoughnessMap.wrapT = THREE.RepeatWrapping;
  brushedRoughnessMap.repeat.set(4, 3);
  brushedRoughnessMap.anisotropy = maxAnisotropy;

  // 3. Matte Satin Micro-Grain
  const matteSize = 128;
  const matteCanvas = document.createElement('canvas');
  matteCanvas.width = matteSize;
  matteCanvas.height = matteSize;
  const mCtx = matteCanvas.getContext('2d')!;
  const imgData = mCtx.createImageData(matteSize, matteSize);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const n = 175 + ((i * 19 + ((i >> 2) * 31)) % 36);
    imgData.data[i] = n;
    imgData.data[i + 1] = n;
    imgData.data[i + 2] = n;
    imgData.data[i + 3] = 255;
  }
  mCtx.putImageData(imgData, 0, 0);
  const matteRoughnessMap = new THREE.CanvasTexture(matteCanvas);
  matteRoughnessMap.wrapS = THREE.RepeatWrapping;
  matteRoughnessMap.wrapT = THREE.RepeatWrapping;
  matteRoughnessMap.repeat.set(8, 6);

  // 4. Quilted / Perforated Leather Interior Bump
  const leatherSize = 128;
  const leatherCanvas = document.createElement('canvas');
  leatherCanvas.width = leatherSize;
  leatherCanvas.height = leatherSize;
  const lCtx = leatherCanvas.getContext('2d')!;
  lCtx.fillStyle = '#c8c8c8';
  lCtx.fillRect(0, 0, leatherSize, leatherSize);
  lCtx.strokeStyle = '#555555';
  lCtx.lineWidth = 2;
  const step = 32;
  for (let i = -leatherSize; i < leatherSize * 2; i += step) {
    lCtx.beginPath();
    lCtx.moveTo(i, 0);
    lCtx.lineTo(i + leatherSize, leatherSize);
    lCtx.stroke();
    lCtx.beginPath();
    lCtx.moveTo(i + leatherSize, 0);
    lCtx.lineTo(i, leatherSize);
    lCtx.stroke();
  }
  const leatherBumpMap = new THREE.CanvasTexture(leatherCanvas);
  leatherBumpMap.wrapS = THREE.RepeatWrapping;
  leatherBumpMap.wrapT = THREE.RepeatWrapping;
  leatherBumpMap.repeat.set(6, 4);
  leatherBumpMap.anisotropy = maxAnisotropy;

  // 5. Soft Radial Studio Contact Shadow
  const shadowSize = 256;
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowSize;
  shadowCanvas.height = shadowSize;
  const sCtx = shadowCanvas.getContext('2d')!;
  const radGrad = sCtx.createRadialGradient(
    shadowSize / 2,
    shadowSize / 2,
    10,
    shadowSize / 2,
    shadowSize / 2,
    shadowSize / 2
  );
  radGrad.addColorStop(0, 'rgba(28, 25, 25, 0.34)');
  radGrad.addColorStop(0.45, 'rgba(28, 25, 25, 0.15)');
  radGrad.addColorStop(0.78, 'rgba(28, 25, 25, 0.04)');
  radGrad.addColorStop(1, 'rgba(28, 25, 25, 0)');
  sCtx.fillStyle = radGrad;
  sCtx.fillRect(0, 0, shadowSize, shadowSize);
  const shadowMap = new THREE.CanvasTexture(shadowCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    carbonColorMap,
    carbonBumpMap,
    brushedRoughnessMap,
    brushedBumpMap,
    matteRoughnessMap,
    leatherBumpMap,
    shadowMap,
    dispose: () => {
      carbonColorMap.dispose();
      carbonBumpMap.dispose();
      brushedRoughnessMap.dispose();
      brushedBumpMap.dispose();
      matteRoughnessMap.dispose();
      leatherBumpMap.dispose();
      shadowMap.dispose();
    },
  };
}

export function createMonogramTexture(
  letters: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(0, 0, size, size);

  // Subtle brass inner ring
  ctx.strokeStyle = 'rgba(28, 28, 28, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.41, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp monogram typography
  const clean = (letters || 'AM').toUpperCase().slice(0, 2);
  ctx.fillStyle = '#1C1C1C';
  ctx.font = '700 102px "Libre Baskerville", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWingBadgeTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1C1C1C';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#F3EFE6';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#F3EFE6';
  ctx.font = '500 54px "Red Hat Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO.01', w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
