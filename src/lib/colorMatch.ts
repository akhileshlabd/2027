import type { PaletteOverride } from '../types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// Extracts 2 harmonious vibrant colors from the uploaded child photo using fast histogram bucketing
export function extractPaletteFromImage(img: HTMLImageElement): PaletteOverride {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return fallbackPalette();
  }
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  // 12 hue buckets weighted by saturation & mid-lightness (favors outfit/accent colors, skips white/black/skin glare)
  const buckets = Array.from({ length: 12 }, () => ({ w: 0, hSum: 0, sSum: 0, lSum: 0 }));

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 120) continue;
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 18 || l < 12 || l > 90) continue;
    const bIdx = Math.floor(h / 30) % 12;
    // Slight preference for mid-bright saturated outfit/backdrop hues
    const weight = (s / 100) * (1 - Math.abs(l - 50) / 55);
    buckets[bIdx].w += weight;
    buckets[bIdx].hSum += h * weight;
    buckets[bIdx].sSum += s * weight;
    buckets[bIdx].lSum += l * weight;
  }

  const ranked = buckets
    .map((b, idx) => ({ idx, ...b, avgH: b.w > 0 ? b.hSum / b.w : idx * 30 }))
    .filter((b) => b.w > 0.5)
    .sort((a, b) => b.w - a.w);

  if (ranked.length === 0) return fallbackPalette();

  const main = ranked[0];
  const secondaryBucket =
    ranked.find((r) => {
      const dh = Math.abs(r.avgH - main.avgH);
      return Math.min(dh, 360 - dh) >= 42;
    }) ?? { avgH: (main.avgH + 45) % 360, sSum: 0, lSum: 0, w: 0 };

  const h1 = main.avgH;
  const h2 = secondaryBucket.avgH;

  const secondaryHex = hslToHex(h1, 68, 44);
  const accentHex = hslToHex(h2, 74, 48);
  const bgSoft = hslToHex(h1, 55, 96);
  const bgAlt = hslToHex(h2, 48, 91);
  const inkHex = hslToHex(h1, 45, 16);
  const mutedHex = hslToHex(h1, 24, 38);

  return {
    id: 'photo-match',
    name: 'Photo Match',
    primary: bgSoft,
    secondary: secondaryHex,
    accent: accentHex,
    ink: inkHex,
    surface: 'rgba(255,255,255,0.9)',
    surfaceAlt: bgAlt,
    muted: mutedHex,
    badgeBg: secondaryHex,
    badgeText: '#FFFFFF',
  };
}

function fallbackPalette(): PaletteOverride {
  return {
    id: 'photo-match',
    name: 'Photo Match',
    primary: '#F5F3FF',
    secondary: '#4F46E5',
    accent: '#EC4899',
    ink: '#1E1B4B',
    surface: 'rgba(255,255,255,0.9)',
    surfaceAlt: '#EDE9FE',
    muted: '#5B5675',
    badgeBg: '#4F46E5',
    badgeText: '#FFFFFF',
  };
}
