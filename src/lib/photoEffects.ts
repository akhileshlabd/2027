import type { PhotoSettings } from '../types';

const processedCache = new Map<string, HTMLCanvasElement>();
const MAX_CACHE_ENTRIES = 16;

function clamp(v: number, min = 0, max = 255): number {
  return v < min ? min : v > max ? max : v;
}

function getCacheKey(settings: PhotoSettings, targetSize: number): string {
  return [
    settings.dataUrl?.slice(0, 64) ?? 'none',
    settings.dataUrl?.length ?? 0,
    settings.style,
    settings.outlineStrength,
    settings.brightness,
    settings.contrast,
    settings.saturation,
    settings.warmth,
    targetSize,
  ].join('|');
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

// Fast edge-preserving smooth approximation for crisp cel-shaded cartoon skin & clothes.
function bilateralSmooth(
  src: Uint8ClampedArray<ArrayBufferLike>,
  w: number,
  h: number,
  radius: number,
  sigmaColor: number
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(src.length);
  const inv2Sigma2 = 1 / (2 * sigmaColor * sigmaColor);
  const step = radius >= 3 ? 2 : 1;

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const cr = src[idx];
      const cg = src[idx + 1];
      const cb = src[idx + 2];

      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sw = 0;

      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);

      for (let ny = y0; ny <= y1; ny += step) {
        const rowOff = ny * w;
        for (let nx = x0; nx <= x1; nx += step) {
          const nIdx = (rowOff + nx) * 4;
          const dr = src[nIdx] - cr;
          const dg = src[nIdx + 1] - cg;
          const db = src[nIdx + 2] - cb;
          const dist2 = dr * dr + dg * dg + db * db;
          const wt = Math.exp(-dist2 * inv2Sigma2);
          sr += src[nIdx] * wt;
          sg += src[nIdx + 1] * wt;
          sb += src[nIdx + 2] * wt;
          sw += wt;
        }
      }

      out[idx] = sr / sw;
      out[idx + 1] = sg / sw;
      out[idx + 2] = sb / sw;
      out[idx + 3] = src[idx + 3];
    }
  }
  return out;
}

function adjustTone(
  data: Uint8ClampedArray,
  brightness: number,
  contrast: number,
  saturation: number,
  warmth: number
): void {
  const brightOffset = brightness * 1.4;
  const cFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  const satFactor = 1 + saturation / 100;
  const rWarm = warmth * 0.75;
  const bWarm = -warmth * 0.65;

  for (let i = 0; i < data.length; i += 4) {
    let r = cFactor * (data[i] + brightOffset - 128) + 128 + rWarm;
    let g = cFactor * (data[i + 1] + brightOffset - 128) + 128;
    let b = cFactor * (data[i + 2] + brightOffset - 128) + 128 + bWarm;

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = luma + (r - luma) * satFactor;
    g = luma + (g - luma) * satFactor;
    b = luma + (b - luma) * satFactor;

    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }
}

function computeSobelEdgeMask(src: Uint8ClampedArray, w: number, h: number): Float32Array {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    gray[i] = 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
  }
  const mag = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -gray[i - w - 1] +
        gray[i - w + 1] -
        2 * gray[i - 1] +
        2 * gray[i + 1] -
        gray[i + w - 1] +
        gray[i + w + 1];
      const gy =
        -gray[i - w - 1] -
        2 * gray[i - w] -
        gray[i - w + 1] +
        gray[i + w - 1] +
        2 * gray[i + w] +
        gray[i + w + 1];
      mag[i] = Math.min(255, Math.sqrt(gx * gx + gy * gy));
    }
  }
  return mag;
}

function quantizePoster(data: Uint8ClampedArray, levels: number, blend: number): void {
  const step = 255 / (levels - 1);
  for (let i = 0; i < data.length; i += 4) {
    const qr = Math.round(data[i] / step) * step;
    const qg = Math.round(data[i + 1] / step) * step;
    const qb = Math.round(data[i + 2] / step) * step;
    data[i] = clamp(data[i] * (1 - blend) + qr * blend);
    data[i + 1] = clamp(data[i + 1] * (1 - blend) + qg * blend);
    data[i + 2] = clamp(data[i + 2] * (1 - blend) + qb * blend);
  }
}

function applyBoxBlurGray(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const win = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    let sum = 0;
    const row = y * w;
    for (let x = -radius; x <= radius; x++) {
      sum += src[row + Math.min(w - 1, Math.max(0, x))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      const outX = Math.max(0, x - radius);
      const inX = Math.min(w - 1, x + radius + 1);
      sum += src[row + inX] - src[row + outX];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) {
      sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / win;
      const outY = Math.max(0, y - radius);
      const inY = Math.min(h - 1, y + radius + 1);
      sum += tmp[inY * w + x] - tmp[outY * w + x];
    }
  }

  return out;
}

export async function renderStylizedPortrait(
  img: HTMLImageElement,
  settings: PhotoSettings,
  targetSize = 460
): Promise<HTMLCanvasElement> {
  const cacheKey = getCacheKey(settings, targetSize);
  const cached = processedCache.get(cacheKey);
  if (cached) return cached;

  // Draw cover-fitted square working canvas for clean framing and effects
  const size = Math.min(540, Math.max(240, targetSize));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  const iw = img.naturalWidth || img.width || size;
  const ih = img.naturalHeight || img.height || size;
  const scale = Math.max(size / iw, size / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (settings.style !== 'original') {
    ctx.fillStyle = settings.backdropColor || '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
  }
  ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

  const imgData = ctx.getImageData(0, 0, size, size);
  let px = imgData.data;

  const hasToneAdjust =
    settings.brightness !== 0 ||
    settings.contrast !== 0 ||
    settings.saturation !== 0 ||
    settings.warmth !== 0;

  if (settings.style === 'original') {
    if (!hasToneAdjust) {
      // Preserve the uploaded photo pixels completely untouched as it is
      if (processedCache.size >= MAX_CACHE_ENTRIES) {
        const firstKey = processedCache.keys().next().value;
        if (firstKey) processedCache.delete(firstKey);
      }
      processedCache.set(cacheKey, canvas);
      return canvas;
    }
    adjustTone(px, settings.brightness, settings.contrast, settings.saturation, settings.warmth);
  } else if (settings.style === 'sticker-pop') {
    adjustTone(
      px,
      settings.brightness + 6,
      settings.contrast + 14,
      settings.saturation + 24,
      settings.warmth + 6
    );
    const smoothed = bilateralSmooth(px, size, size, 2, 26);
    const edges = computeSobelEdgeMask(smoothed, size, size);
    const inkAlpha = (settings.outlineStrength / 100) * 0.25;
    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      const e = edges[i];
      if (e > 65 && inkAlpha > 0) {
        const t = Math.min(1, ((e - 65) / 110) * inkAlpha);
        px[idx] = smoothed[idx] * (1 - t) + 34 * t;
        px[idx + 1] = smoothed[idx + 1] * (1 - t) + 26 * t;
        px[idx + 2] = smoothed[idx + 2] * (1 - t) + 38 * t;
      } else {
        px[idx] = smoothed[idx];
        px[idx + 1] = smoothed[idx + 1];
        px[idx + 2] = smoothed[idx + 2];
      }
    }
  } else if (settings.style === 'cartoon') {
    // Smooth painterly base (2 fast edge-preserving passes)
    let smoothed = bilateralSmooth(px, size, size, 3, 38);
    smoothed = bilateralSmooth(smoothed, size, size, 2, 30);

    // Punchy joyful comic palette
    adjustTone(
      smoothed,
      settings.brightness + 7,
      settings.contrast + 12,
      settings.saturation + 22,
      settings.warmth + 7
    );

    // Soft cel quantization
    quantizePoster(smoothed, 9, 0.56);

    // Espresso-charcoal comic ink contours
    const edges = computeSobelEdgeMask(smoothed, size, size);
    const inkThresh = 96 - (settings.outlineStrength / 100) * 44;
    const inkStrength = 0.25 + (settings.outlineStrength / 100) * 0.72;

    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      const e = edges[i];
      if (e > inkThresh && settings.outlineStrength > 5) {
        const edgeMix = Math.min(1, ((e - inkThresh) / 68) * inkStrength);
        smoothed[idx] = smoothed[idx] * (1 - edgeMix) + 37 * edgeMix;
        smoothed[idx + 1] = smoothed[idx + 1] * (1 - edgeMix) + 25 * edgeMix;
        smoothed[idx + 2] = smoothed[idx + 2] * (1 - edgeMix) + 36 * edgeMix;
      }
      px[idx] = smoothed[idx];
      px[idx + 1] = smoothed[idx + 1];
      px[idx + 2] = smoothed[idx + 2];
      px[idx + 3] = smoothed[idx + 3];
    }
  } else if (settings.style === 'watercolor') {
    let smoothed = bilateralSmooth(px, size, size, 4, 48);
    smoothed = bilateralSmooth(smoothed, size, size, 3, 40);
    adjustTone(
      smoothed,
      settings.brightness + 10,
      settings.contrast - 6,
      settings.saturation + 12,
      settings.warmth + 9
    );
    const edges = computeSobelEdgeMask(smoothed, size, size);
    // Lift toward warm storybook cotton paper with whisper-soft sepia edges
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const idx = i * 4;
        // Subtle deterministic paper grain
        const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 7 - 3.5;
        let r = smoothed[idx] * 0.88 + 252 * 0.12 + grain;
        let g = smoothed[idx + 1] * 0.88 + 247 * 0.12 + grain;
        let b = smoothed[idx + 2] * 0.88 + 240 * 0.12 + grain;
        const e = edges[i];
        if (e > 68) {
          const t = Math.min(0.32, ((e - 68) / 140) * (settings.outlineStrength / 100) * 0.45);
          r = r * (1 - t) + 120 * t;
          g = g * (1 - t) + 92 * t;
          b = b * (1 - t) + 86 * t;
        }
        px[idx] = clamp(r);
        px[idx + 1] = clamp(g);
        px[idx + 2] = clamp(b);
      }
    }
  } else if (settings.style === 'sketch') {
    const gray = new Float32Array(size * size);
    const inv = new Float32Array(size * size);
    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      const l = 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
      gray[i] = l;
      inv[i] = 255 - l;
    }
    const blurRadius = Math.max(4, Math.round(size / 54));
    const blurred = applyBoxBlurGray(inv, size, size, blurRadius);
    const inkBoost = 0.72 + (settings.outlineStrength / 100) * 0.55;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const idx = i * 4;
        const base = gray[i];
        const blend = blurred[i];
        let dodged = blend >= 254 ? 255 : Math.min(255, (base * 255) / (255 - blend));
        dodged = Math.pow(dodged / 255, inkBoost) * 255;
        // Warm cream sketchbook paper + graphite tone
        const grain = ((Math.sin(x * 7.13 + y * 51.7) * 19283.1) % 1) * 5 - 2.5;
        px[idx] = clamp((dodged * 0.96 + 24 * 0.04) * 0.99 + grain);
        px[idx + 1] = clamp((dodged * 0.94 + 21 * 0.06) * 0.98 + grain);
        px[idx + 2] = clamp((dodged * 0.89 + 22 * 0.11) * 0.96 + grain);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  if (processedCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = processedCache.keys().next().value;
    if (firstKey) processedCache.delete(firstKey);
  }
  processedCache.set(cacheKey, canvas);
  return canvas;
}

export function clearPortraitCache(): void {
  processedCache.clear();
}
