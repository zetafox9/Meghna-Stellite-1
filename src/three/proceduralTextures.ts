import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates crinkled gold MLI (Multi-Layer Insulation) foil textures for the satellite bus.
 */
export function createGoldMliTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base warm Kapton gold
  cCtx.fillStyle = '#d49a38';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#4f4f4f';
  rCtx.fillRect(0, 0, size, size);

  // Crinkled diamond facets simulating stitched thermal blankets
  const cell = 24;
  for (let y = 0; y < size + cell; y += cell) {
    for (let x = 0; x < size + cell; x += cell) {
      const n1 = hash2d(x, y);
      const n2 = hash2d(x + 7, y + 13);
      const shade = Math.floor(175 + n1 * 70);
      const green = Math.floor(125 + n1 * 55);
      const blue = Math.floor(32 + n2 * 30);

      cCtx.fillStyle = `rgb(${shade},${green},${blue})`;
      cCtx.beginPath();
      cCtx.moveTo(x + (n1 - 0.5) * 8, y + (n2 - 0.5) * 8);
      cCtx.lineTo(x + cell * 0.5 + (n2 - 0.5) * 10, y - cell * 0.5);
      cCtx.lineTo(x + cell + (n1 - 0.5) * 6, y + (n1 - 0.5) * 8);
      cCtx.lineTo(x + cell * 0.5, y + cell * 0.5 + (n1 - 0.5) * 10);
      cCtx.closePath();
      cCtx.fill();

      const bVal = Math.floor(70 + n1 * 155);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.moveTo(x + (n1 - 0.5) * 8, y + (n2 - 0.5) * 8);
      bCtx.lineTo(x + cell * 0.5 + (n2 - 0.5) * 10, y - cell * 0.5);
      bCtx.lineTo(x + cell + (n1 - 0.5) * 6, y + (n1 - 0.5) * 8);
      bCtx.lineTo(x + cell * 0.5, y + cell * 0.5 + (n1 - 0.5) * 10);
      bCtx.closePath();
      bCtx.fill();

      const rVal = Math.floor(55 + n2 * 70);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x - cell / 2, y - cell / 2, cell, cell);
    }
  }

  // Subtle Kapton seam tape lines
  cCtx.strokeStyle = 'rgba(130, 84, 24, 0.55)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = 'rgb(40,40,40)';
  bCtx.lineWidth = 2;
  for (let i = 0; i < size; i += 64) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, i);
    cCtx.lineTo(size, i);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, size);
    bCtx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: setup(colorCanvas, true),
    bumpMap: setup(bumpCanvas, false),
    roughnessMap: setup(roughCanvas, false),
  };
}

/**
 * Generates high-detail silicon photovoltaic solar cell array texture.
 */
export function createSolarPanelTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = w;
  colorCanvas.height = roughCanvas.height = h;

  const cCtx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#0c1c31';
  cCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, w, h);

  const cols = 12;
  const rows = 4;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tint = hash2d(c, r);
      const red = Math.floor(14 + tint * 10);
      const green = Math.floor(42 + tint * 18);
      const blue = Math.floor(86 + tint * 28);

      cCtx.fillStyle = `rgb(${red},${green},${blue})`;
      cCtx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);

      // Subtle glossy silicon face
      rCtx.fillStyle = 'rgb(42,42,42)';
      rCtx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);

      // Fine silver micro-fingers
      cCtx.strokeStyle = 'rgba(182, 212, 240, 0.25)';
      cCtx.lineWidth = 1;
      for (let fy = r * ch + 8; fy < (r + 1) * ch - 4; fy += 8) {
        cCtx.beginPath();
        cCtx.moveTo(c * cw + 3, fy);
        cCtx.lineTo((c + 1) * cw - 3, fy);
        cCtx.stroke();
      }

      // Twin vertical busbars per cell
      cCtx.strokeStyle = 'rgba(218, 232, 245, 0.55)';
      cCtx.lineWidth = 1.2;
      cCtx.beginPath();
      cCtx.moveTo(c * cw + cw * 0.32, r * ch + 2);
      cCtx.lineTo(c * cw + cw * 0.32, (r + 1) * ch - 2);
      cCtx.moveTo(c * cw + cw * 0.68, r * ch + 2);
      cCtx.lineTo(c * cw + cw * 0.68, (r + 1) * ch - 2);
      cCtx.stroke();
    }
  }

  // Outer panel aluminum trim
  cCtx.strokeStyle = '#9aa8b8';
  cCtx.lineWidth = 6;
  cCtx.strokeRect(3, 3, w - 6, h - 6);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

/**
 * Generates weathered scorched rocket-stage metal texture for orbital debris.
 */
export function createDebrisMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f5f57';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = hash2d(i, 1) * size;
    const y = hash2d(i, 2) * size;
    const r = 4 + hash2d(i, 3) * 20;
    const dark = hash2d(i, 4) > 0.4;
    ctx.fillStyle = dark ? 'rgba(34, 24, 20, 0.28)' : 'rgba(180, 152, 134, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rivet band
  ctx.strokeStyle = 'rgba(25, 16, 12, 0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.lineTo(size, size * 0.45);
  ctx.stroke();

  // Orange thermal stripe remnant
  ctx.fillStyle = 'rgba(242, 128, 92, 0.72)';
  ctx.fillRect(0, size * 0.56, size, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Computes a pixel-aligned ocean specular mask (0 = matte land, 1 = glossy ocean)
 * directly from the loaded equirectangular Earth day image.
 */
export function createOceanMaskTexture(dayImage: HTMLImageElement): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(dayImage, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Oceans are strongly blue-dominant and relatively darker than polar ice
    const blueExcess = b - Math.max(r, g * 0.92);
    const brightness = (r + g + b) / 3;
    const isOcean = blueExcess > 10 && brightness < 165 ? 1 : 0;
    const val = isOcean ? Math.min(255, Math.max(140, Math.round(blueExcess * 5.2))) : 0;
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
    data[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Softens the static Greenland landmass highlight in the generated cloud texture
 * so drifting clouds remain realistic over the northern Atlantic.
 */
export function createCleanedCloudTexture(cloudImage: HTMLImageElement): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(cloudImage, 0, 0, w, h);

  // Soft radial fade across Greenland polar latitude region (top-center-left)
  const grad = ctx.createRadialGradient(w * 0.36, h * 0.12, 10, w * 0.36, h * 0.12, w * 0.11);
  grad.addColorStop(0, 'rgba(0,0,0,0.94)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.72)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(w * 0.18, 0, w * 0.36, h * 0.28);

  // Fade the extreme top polar cap edge slightly for clean sphere poles
  const poleTop = ctx.createLinearGradient(0, 0, 0, h * 0.08);
  poleTop.addColorStop(0, 'rgba(0,0,0,0.85)');
  poleTop.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = poleTop;
  ctx.fillRect(0, 0, w, h * 0.08);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Soft radial glow sprite used for stars, engine plumes, and beacons.
 */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Creates a small solid procedural fallback Earth canvas texture shown immediately
 * while the high-resolution generated Earth maps finish decoding.
 */
export function createFallbackEarthTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#a8c2d8');
  grad.addColorStop(0.14, '#1b4a78');
  grad.addColorStop(0.5, '#0e3c68');
  grad.addColorStop(0.86, '#1b4a78');
  grad.addColorStop(1, '#dce8f2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
