import type { LabelHitBox, PaletteOverride, ProjectState, TemplateConfig, TemplateId } from '../types';

export const SIGNATURE_TEMPLATE_IDS = new Set<TemplateId>([
  'unicorn-castle',
  'monster-pop',
  'princess-fairy',
  'blush-brush',
  'study-doodle',
  'winter-frost',
  'unicorn-dream',
  'space-hero',
  'jungle-friends',
]);

const MULTILINGUAL_FALLBACK =
  '"Noto Sans Devanagari", "Noto Sans Malayalam", "Noto Sans Tamil", "Noto Sans Arabic", "Noto Sans SC", system-ui, sans-serif';

const RTL_REGEX = /[\u0590-\u08FF]/;

function fontSpec(weight: string, px: number, family: string): string {
  return `${weight} ${px}px "${family}", ${MULTILINGUAL_FALLBACK}`;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  idealPx: number,
  minPx: number,
  weight: string,
  family: string
): number {
  let px = idealPx;
  while (px > minPx) {
    ctx.font = fontSpec(weight, px, family);
    if (ctx.measureText(text).width <= maxW) break;
    px -= Math.max(0.6, (px - minPx) * 0.14);
  }
  return Math.max(minPx, px);
}

// Deterministic pseudo-random generator so brush masks never flicker between renders
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBrushMask(w: number, h: number, expandPx: number, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(4, Math.round(w));
  c.height = Math.max(4, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rnd = mulberry32(seed);
  ctx.fillStyle = '#000000';

  const pad = Math.max(2, expandPx * 0.55);
  const innerW = c.width - pad * 2;
  const innerH = c.height - pad * 2;

  // Solid center core so faces always stay 100% opaque
  ctx.beginPath();
  ctx.ellipse(c.width / 2, c.height / 2, innerW * 0.41, innerH * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal dry-brush bristle strokes radiating out like real painted edges
  const rows = 44;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const y = c.height * (0.08 + t * 0.84);
    const dy = (t - 0.5) * 2;
    const envelope = Math.sqrt(Math.max(0.08, 1 - dy * dy * 0.94));
    const jitter = (rnd() - 0.42) * c.width * 0.16;
    const strokeW = Math.max(c.width * 0.3, innerW * envelope * 0.9 + jitter + expandPx * 0.8);
    const strokeH = Math.max(2, (c.height / rows) * (1.25 + rnd() * 0.95));
    const xOff = (rnd() - 0.5) * c.width * 0.08;
    const cx = c.width / 2 + xOff;

    ctx.beginPath();
    ctx.roundRect(cx - strokeW / 2, y - strokeH / 2, strokeW, strokeH, strokeH * 0.5);
    ctx.fill();

    // Occasional fine dry-brush tail streak on left/right
    if (rnd() > 0.35) {
      const side = rnd() > 0.5 ? 1 : -1;
      const tailW = c.width * (0.08 + rnd() * 0.1);
      const tailX = cx + side * (strokeW / 2 - tailW * 0.2);
      ctx.globalAlpha = 0.45 + rnd() * 0.45;
      ctx.beginPath();
      ctx.roundRect(tailX - tailW / 2, y - strokeH * 0.28, tailW, Math.max(1.2, strokeH * 0.48), strokeH * 0.3);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  return c;
}

function drawBrushSplashPhoto(
  ctx: CanvasRenderingContext2D,
  portraitCanvas: HTMLCanvasElement,
  project: ProjectState,
  splashColor: string,
  x: number,
  y: number,
  w: number,
  h: number,
  mm: number,
  seed: number
): void {
  const { zoom, panX, panY, rotation, flipX } = project.photo;

  // 1. Soft wider dry-brush paint wash behind photo
  const haloW = w + mm * 5.2;
  const haloH = h + mm * 4.4;
  const haloMask = buildBrushMask(haloW, haloH, mm * 2.2, seed + 17);
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloMask.width;
  haloCanvas.height = haloMask.height;
  const hctx = haloCanvas.getContext('2d');
  if (hctx) {
    hctx.fillStyle = splashColor;
    hctx.fillRect(0, 0, haloCanvas.width, haloCanvas.height);
    hctx.globalCompositeOperation = 'destination-in';
    hctx.drawImage(haloMask, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.drawImage(haloCanvas, x - (haloW - w) / 2, y - (haloH - h) / 2);
  ctx.restore();

  // 2. Photo composited cleanly through feathered dry-brush mask
  const pCanvas = document.createElement('canvas');
  pCanvas.width = Math.max(4, Math.round(w));
  pCanvas.height = Math.max(4, Math.round(h));
  const pctx = pCanvas.getContext('2d');
  if (!pctx) return;

  pctx.fillStyle = project.photo.backdropColor || '#FFFFFF';
  pctx.fillRect(0, 0, pCanvas.width, pCanvas.height);

  const rx = pCanvas.width / 2;
  const ry = pCanvas.height / 2;
  const drawSize = Math.max(pCanvas.width, pCanvas.height);
  pctx.save();
  pctx.translate(rx + (panX / 100) * rx, ry + (panY / 100) * ry);
  pctx.rotate((rotation * Math.PI) / 180);
  pctx.scale(flipX ? -zoom : zoom, zoom);
  pctx.drawImage(portraitCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  pctx.restore();

  const innerMask = buildBrushMask(pCanvas.width, pCanvas.height, 0, seed);
  pctx.globalCompositeOperation = 'destination-in';
  pctx.drawImage(innerMask, 0, 0);
  ctx.drawImage(pCanvas, x, y);
}

// ---------- Hand-drawn crisp 300 DPI vector doodle helpers ----------

function drawWireHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, size * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    const s = size * (pass === 0 ? 1 : 0.88);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.42);
    ctx.bezierCurveTo(-s * 0.72, -s * 0.02, -s * 0.56, -s * 0.65, 0, -s * 0.24);
    ctx.bezierCurveTo(s * 0.56, -s * 0.65, s * 0.72, -s * 0.02, 0, s * 0.42);
    ctx.stroke();
    ctx.rotate(pass === 0 ? 0.08 : 0);
    ctx.globalAlpha = 0.7;
  }
  ctx.restore();
}

function drawOutlineStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stroke: string, fill?: string, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.65, r * 0.16);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawLightbulb(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = Math.max(0.7, s * 0.085);
  ctx.strokeStyle = '#1E293B';
  ctx.lineCap = 'round';

  // Rays
  for (let i = 0; i < 7; i++) {
    const a = (-Math.PI * 1.1) + (i / 6) * (Math.PI * 1.2);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62 - s * 0.12);
    ctx.lineTo(Math.cos(a) * s * 0.84, Math.sin(a) * s * 0.84 - s * 0.12);
    ctx.stroke();
  }
  // Bulb glass
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, -s * 0.12, s * 0.4, Math.PI * 0.72, Math.PI * 0.28, false);
  ctx.quadraticCurveTo(s * 0.22, s * 0.34, s * 0.18, s * 0.42);
  ctx.lineTo(-s * 0.18, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.22, s * 0.34, Math.cos(Math.PI * 0.72) * s * 0.4, Math.sin(Math.PI * 0.72) * s * 0.4 - s * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Filament
  ctx.beginPath();
  ctx.moveTo(-s * 0.11, s * 0.34);
  ctx.lineTo(-s * 0.08, s * 0.06);
  ctx.quadraticCurveTo(0, -s * 0.06, s * 0.08, s * 0.06);
  ctx.lineTo(s * 0.11, s * 0.34);
  ctx.stroke();

  // Base screw
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(-s * 0.17, s * 0.41, s * 0.34, s * 0.18, s * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPaperPlane(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.25);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(0.7, s * 0.08);
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, 0);
  ctx.lineTo(s * 0.65, -s * 0.36);
  ctx.lineTo(s * 0.24, s * 0.48);
  ctx.lineTo(-s * 0.06, s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#BFDBFE';
  ctx.beginPath();
  ctx.moveTo(-s * 0.06, s * 0.18);
  ctx.lineTo(s * 0.65, -s * 0.36);
  ctx.lineTo(s * 0.04, s * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBooksAndPencils(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(0.7, s * 0.055);
  ctx.lineJoin = 'round';

  const books = [
    { y: s * 0.18, color: '#38BDF8', h: s * 0.2 },
    { y: -s * 0.01, color: '#2563EB', h: s * 0.2 },
    { y: -s * 0.21, color: '#FB923C', h: s * 0.21 },
  ];
  for (const b of books) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(-s * 0.55, b.y, s * 1.1, b.h, s * 0.06);
    ctx.fill();
    ctx.stroke();
    // White pages strip
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(-s * 0.44, b.y + b.h * 0.28, s * 0.96, b.h * 0.42);
  }

  // Pencils poking out top
  const pencils = [
    { x: -s * 0.2, rot: -0.35, color: '#EF4444' },
    { x: s * 0.02, rot: -0.05, color: '#FACC15' },
    { x: s * 0.24, rot: 0.28, color: '#22C55E' },
  ];
  for (const p of pencils) {
    ctx.save();
    ctx.translate(p.x, -s * 0.22);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(-s * 0.075, -s * 0.52, s * 0.15, s * 0.48, s * 0.03);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(-s * 0.075, -s * 0.52);
    ctx.lineTo(0, -s * 0.68);
    ctx.lineTo(s * 0.075, -s * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBackpack(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(0.7, s * 0.06);
  ctx.lineJoin = 'round';

  // Top handle
  ctx.beginPath();
  ctx.arc(0, -s * 0.45, s * 0.16, Math.PI, 0);
  ctx.stroke();

  // Side pocket
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(-s * 0.48, -s * 0.04, s * 0.96, s * 0.42, s * 0.12);
  ctx.fill();
  ctx.stroke();

  // Main bag body
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.roundRect(-s * 0.39, -s * 0.44, s * 0.78, s * 0.92, s * 0.24);
  ctx.fill();
  ctx.stroke();

  // Front golden pocket
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.roundRect(-s * 0.25, s * 0.05, s * 0.5, s * 0.3, s * 0.08);
  ctx.fill();
  ctx.stroke();

  // Star emblem
  drawOutlineStar(ctx, 0, -s * 0.14, s * 0.13, '#0F172A', '#FDE047');
  ctx.restore();
}

function drawSnowflake(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.65, r * 0.13);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(-r * 0.26, -r * 0.8);
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(r * 0.26, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnowman(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Twig arms
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = Math.max(0.7, s * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, s * 0.06);
  ctx.lineTo(-s * 0.54, -s * 0.16);
  ctx.moveTo(s * 0.22, s * 0.06);
  ctx.lineTo(s * 0.54, -s * 0.14);
  ctx.stroke();

  // Body + head with soft blue shade
  for (const [yy, rr] of [[s * 0.26, s * 0.34], [-s * 0.22, s * 0.24]]) {
    const g = ctx.createRadialGradient(-rr * 0.3, yy - rr * 0.3, rr * 0.1, 0, yy, rr);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, yy, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scarf
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.roundRect(-s * 0.24, -s * 0.04, s * 0.48, s * 0.14, s * 0.06);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(s * 0.04, s * 0.04, s * 0.14, s * 0.3, s * 0.05);
  ctx.fill();

  // Buttons
  ctx.fillStyle = '#0F172A';
  for (const by of [s * 0.22, s * 0.36]) {
    ctx.beginPath();
    ctx.arc(0, by, s * 0.042, 0, Math.PI * 2);
    ctx.fill();
  }

  // Knit beanie
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.arc(0, -s * 0.32, s * 0.22, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#60A5FA';
  ctx.beginPath();
  ctx.roundRect(-s * 0.24, -s * 0.36, s * 0.48, s * 0.11, s * 0.05);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -s * 0.56, s * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Eyes + carrot nose + smile
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-s * 0.08, -s * 0.22, s * 0.032, 0, Math.PI * 2);
  ctx.arc(s * 0.08, -s * 0.22, s * 0.032, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.18);
  ctx.lineTo(s * 0.18, -s * 0.14);
  ctx.lineTo(0, -s * 0.11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPenguin(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Feet
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.ellipse(-s * 0.16, s * 0.44, s * 0.13, s * 0.07, -0.1, 0, Math.PI * 2);
  ctx.ellipse(s * 0.16, s * 0.44, s * 0.13, s * 0.07, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.34, s * 0.39, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flippers
  ctx.beginPath();
  ctx.ellipse(-s * 0.36, s * 0.1, s * 0.1, s * 0.22, 0.45, 0, Math.PI * 2);
  ctx.ellipse(s * 0.36, s * 0.04, s * 0.1, s * 0.22, -0.55, 0, Math.PI * 2);
  ctx.fill();
  // White belly & face
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.14, s * 0.23, s * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.18, s * 0.23, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scarf
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.roundRect(-s * 0.26, -s * 0.02, s * 0.52, s * 0.11, s * 0.05);
  ctx.fill();
  // Beanie
  ctx.beginPath();
  ctx.arc(0, -s * 0.3, s * 0.24, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#60A5FA';
  ctx.beginPath();
  ctx.roundRect(-s * 0.26, -s * 0.34, s * 0.52, s * 0.1, s * 0.05);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -s * 0.56, s * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Eyes + beak + cheeks
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-s * 0.09, -s * 0.19, s * 0.042, 0, Math.PI * 2);
  ctx.arc(s * 0.09, -s * 0.19, s * 0.042, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-s * 0.1, -s * 0.205, s * 0.015, 0, Math.PI * 2);
  ctx.arc(s * 0.08, -s * 0.205, s * 0.015, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(-s * 0.07, -s * 0.13);
  ctx.lineTo(s * 0.07, -s * 0.13);
  ctx.lineTo(0, -s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnowCabin(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(0.6, s * 0.03);
  ctx.beginPath();
  ctx.roundRect(-s * 0.42, -s * 0.05, s * 0.84, s * 0.48, s * 0.04);
  ctx.fill();
  ctx.stroke();

  // Roof
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(-s * 0.54, -s * 0.02);
  ctx.lineTo(0, -s * 0.48);
  ctx.lineTo(s * 0.54, -s * 0.02);
  ctx.closePath();
  ctx.fill();
  // Snow cap on roof
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.02);
  ctx.quadraticCurveTo(-s * 0.25, -s * 0.22, 0, -s * 0.48);
  ctx.quadraticCurveTo(s * 0.25, -s * 0.22, s * 0.5, -s * 0.02);
  ctx.quadraticCurveTo(s * 0.2, -s * 0.08, 0, -s * 0.34);
  ctx.quadraticCurveTo(-s * 0.2, -s * 0.08, -s * 0.5, -s * 0.02);
  ctx.fill();

  // Warm glowing windows + door
  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#64748B';
  ctx.fillRect(-s * 0.3, s * 0.08, s * 0.19, s * 0.19);
  ctx.strokeRect(-s * 0.3, s * 0.08, s * 0.19, s * 0.19);
  ctx.fillRect(s * 0.11, s * 0.08, s * 0.19, s * 0.19);
  ctx.strokeRect(s * 0.11, s * 0.08, s * 0.19, s * 0.19);
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.roundRect(-s * 0.08, s * 0.12, s * 0.16, s * 0.31, s * 0.03);
  ctx.fill();
  ctx.restore();
}

function drawRocket(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.55);
  // Flame
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, s * 0.36);
  ctx.quadraticCurveTo(0, s * 0.72, s * 0.14, s * 0.36);
  ctx.closePath();
  ctx.fill();
  // Fins
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, s * 0.12);
  ctx.lineTo(-s * 0.42, s * 0.42);
  ctx.lineTo(-s * 0.14, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.2, s * 0.12);
  ctx.lineTo(s * 0.42, s * 0.42);
  ctx.lineTo(s * 0.14, s * 0.34);
  ctx.closePath();
  ctx.fill();
  // Body
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = Math.max(0.7, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.56);
  ctx.quadraticCurveTo(s * 0.28, -s * 0.12, s * 0.2, s * 0.36);
  ctx.lineTo(-s * 0.2, s * 0.36);
  ctx.quadraticCurveTo(-s * 0.28, -s * 0.12, 0, -s * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Nose cone
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.56);
  ctx.quadraticCurveTo(s * 0.14, -s * 0.34, s * 0.17, -s * 0.22);
  ctx.lineTo(-s * 0.17, -s * 0.22);
  ctx.quadraticCurveTo(-s * 0.14, -s * 0.34, 0, -s * 0.56);
  ctx.closePath();
  ctx.fill();
  // Window
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(0, s * 0.02, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRingedPlanet(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = r * 0.28;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.65, r * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRainbowArc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  const colors = ['#F472B6', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA'];
  ctx.save();
  ctx.lineCap = 'round';
  colors.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.arc(cx, cy, r - i * r * 0.135, Math.PI, 0, false);
    ctx.stroke();
  });
  ctx.restore();
}

function drawMagicHeartBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Pastel wings
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#C084FC';
  ctx.lineWidth = Math.max(0.6, s * 0.06);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.56, -s * 0.06, s * 0.34, s * 0.16, dir * -0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Pink heart
  ctx.fillStyle = '#F472B6';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.36);
  ctx.bezierCurveTo(-s * 0.58, -s * 0.04, -s * 0.46, -s * 0.52, 0, -s * 0.18);
  ctx.bezierCurveTo(s * 0.46, -s * 0.52, s * 0.58, -s * 0.04, 0, s * 0.36);
  ctx.fill();
  ctx.restore();
}

function drawMonsteraLeaf(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.42, s * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = Math.max(0.7, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.56);
  ctx.lineTo(0, -s * 0.5);
  ctx.stroke();
  ctx.restore();
}

// Colorful circular field icons (like Image 3!)
function drawFieldIconBadge(
  ctx: CanvasRenderingContext2D,
  kind: 'class' | 'roll' | 'subject' | 'school' | 'phone',
  cx: number,
  cy: number,
  r: number,
  colors: { bg: string }
): void {
  ctx.save();
  ctx.fillStyle = colors.bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(0.7, r * 0.15);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'class') {
    // Graduation cap
    ctx.beginPath();
    ctx.moveTo(0 + cx, cy - r * 0.36);
    ctx.lineTo(cx + r * 0.52, cy - r * 0.06);
    ctx.lineTo(cx, cy + r * 0.24);
    ctx.lineTo(cx - r * 0.52, cy - r * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.48, cy - r * 0.04);
    ctx.lineTo(cx + r * 0.48, cy + r * 0.34);
    ctx.stroke();
  } else if (kind === 'roll') {
    // Clipboard
    ctx.strokeRect(cx - r * 0.34, cy - r * 0.32, r * 0.68, r * 0.72);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.18, cy - r * 0.08);
    ctx.lineTo(cx + r * 0.18, cy - r * 0.08);
    ctx.moveTo(cx - r * 0.18, cy + r * 0.14);
    ctx.lineTo(cx + r * 0.18, cy + r * 0.14);
    ctx.stroke();
  } else if (kind === 'subject') {
    // Open book
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.26);
    ctx.lineTo(cx - r * 0.42, cy - r * 0.34);
    ctx.lineTo(cx - r * 0.42, cy + r * 0.28);
    ctx.lineTo(cx, cy + r * 0.36);
    ctx.lineTo(cx + r * 0.42, cy + r * 0.28);
    ctx.lineTo(cx + r * 0.42, cy - r * 0.34);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.26);
    ctx.lineTo(cx, cy + r * 0.36);
    ctx.stroke();
  } else {
    // School building
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.44);
    ctx.lineTo(cx + r * 0.46, cy - r * 0.06);
    ctx.lineTo(cx - r * 0.46, cy - r * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - r * 0.32, cy - r * 0.02, r * 0.64, r * 0.42);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(cx - r * 0.1, cy + r * 0.14, r * 0.2, r * 0.26);
  }
  ctx.restore();
}

function drawCurvedRibbon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  text: string,
  fill: string,
  textColor: string,
  accentStar: string,
  mm: number
): void {
  ctx.save();
  // Folded ribbon tails
  ctx.fillStyle = fill;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.56, cy - h * 0.36, w * 0.16, h * 0.88, mm * 0.7);
  ctx.roundRect(cx + w * 0.4, cy - h * 0.36, w * 0.16, h * 0.88, mm * 0.7);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Main curved banner pill
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, h * 0.45);
  ctx.fill();

  // Inner dashed stitch rim
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(0.55, mm * 0.2);
  ctx.setLineDash([mm * 0.9, mm * 0.7]);
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.47, cy - h * 0.4, w * 0.94, h * 0.8, h * 0.38);
  ctx.stroke();
  ctx.setLineDash([]);

  // Flanking tiny stars
  drawOutlineStar(ctx, cx - w * 0.39, cy, h * 0.2, accentStar, accentStar);
  drawOutlineStar(ctx, cx + w * 0.39, cy, h * 0.2, accentStar, accentStar);

  ctx.fillStyle = textColor;
  ctx.font = fontSpec('700', Math.max(mm * 1.9, h * 0.56), 'Plus Jakarta Sans');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + mm * 0.08);
  ctx.restore();
}

function drawDottedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string,
  mm: number
): void {
  if (x2 <= x1 + mm) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.7, mm * 0.28);
  ctx.lineCap = 'round';
  ctx.setLineDash([0.1, mm * 1.1]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

// ---------- New Fairytale Unicorn, Monster Pop & Fairy Palace Vector Art ----------

function drawGoldCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = Math.max(0.6, s * 0.06);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.56, s * 0.34);
  ctx.lineTo(-s * 0.64, -s * 0.24);
  ctx.lineTo(-s * 0.24, s * 0.04);
  ctx.lineTo(0, -s * 0.44);
  ctx.lineTo(s * 0.24, s * 0.04);
  ctx.lineTo(s * 0.64, -s * 0.24);
  ctx.lineTo(s * 0.56, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jewels & tip pearls
  for (const [jx, jy, col] of [
    [-s * 0.64, -s * 0.26, '#F472B6'],
    [0, -s * 0.46, '#38BDF8'],
    [s * 0.64, -s * 0.26, '#F472B6'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(jx, jy, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#EC4899';
  ctx.beginPath();
  ctx.arc(0, s * 0.18, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawButterfly(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  for (const dir of [-1, 1]) {
    const wg = ctx.createLinearGradient(0, -s * 0.4, dir * s * 0.6, s * 0.3);
    wg.addColorStop(0, '#F472B6');
    wg.addColorStop(0.55, '#C084FC');
    wg.addColorStop(1, '#38BDF8');
    ctx.fillStyle = wg;
    ctx.strokeStyle = '#6B21A8';
    ctx.lineWidth = Math.max(0.5, s * 0.04);
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.34, -s * 0.18, s * 0.36, s * 0.26, dir * -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.24, s * 0.2, s * 0.22, s * 0.18, dir * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(dir * s * 0.4, -s * 0.22, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4C1D95';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.08, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCuteUnicorn(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, flip = false): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (flip) ctx.scale(-1, 1);

  // Rainbow flowing tail
  for (const [col, off] of [['#F472B6', -0.08], ['#FACC15', 0], ['#38BDF8', 0.08], ['#A78BFA', 0.15]] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(-s * 0.42, s * (0.14 + off), s * 0.22, s * 0.11, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body & sitting legs
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#C084FC';
  ctx.lineWidth = Math.max(0.55, s * 0.035);
  ctx.beginPath();
  ctx.ellipse(-s * 0.06, s * 0.22, s * 0.34, s * 0.28, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cute hooves
  for (const hx of [-s * 0.22, s * 0.12]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(hx - s * 0.08, s * 0.28, s * 0.16, s * 0.26, s * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.roundRect(hx - s * 0.08, s * 0.45, s * 0.16, s * 0.09, s * 0.04);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(s * 0.12, -s * 0.18, s * 0.26, s * 0.23, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Snout
  ctx.fillStyle = '#FCE7F3';
  ctx.beginPath();
  ctx.ellipse(s * 0.32, -s * 0.12, s * 0.13, s * 0.11, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Golden spiral horn
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#D97706';
  ctx.beginPath();
  ctx.moveTo(s * 0.12, -s * 0.38);
  ctx.lineTo(s * 0.28, -s * 0.72);
  ctx.lineTo(s * 0.24, -s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rainbow mane puffs
  for (const [mx, my, col] of [
    [-s * 0.06, -s * 0.34, '#F472B6'],
    [-s * 0.16, -s * 0.18, '#A78BFA'],
    [-s * 0.12, -s * 0.02, '#38BDF8'],
    [s * 0.06, -s * 0.4, '#FDE047'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mx, my, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eye, blush & flank heart
  ctx.fillStyle = '#1E1B4B';
  ctx.beginPath();
  ctx.arc(s * 0.19, -s * 0.21, s * 0.042, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(s * 0.175, -s * 0.225, s * 0.015, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,114,182,0.5)';
  ctx.beginPath();
  ctx.ellipse(s * 0.21, -s * 0.11, s * 0.05, s * 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFairyCastle(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#9D174D';
  ctx.lineWidth = Math.max(0.5, s * 0.028);

  const turrets = [
    { x: -s * 0.46, w: s * 0.24, h: s * 0.56, roof: '#A855F7', body: '#FBCFE8' },
    { x: s * 0.22, w: s * 0.24, h: s * 0.56, roof: '#38BDF8', body: '#FBCFE8' },
    { x: -s * 0.22, w: s * 0.44, h: s * 0.72, roof: '#EC4899', body: '#FCE7F3' },
  ];
  for (const t of turrets) {
    ctx.fillStyle = t.body;
    ctx.fillRect(t.x, s * 0.42 - t.h, t.w, t.h);
    ctx.strokeRect(t.x, s * 0.42 - t.h, t.w, t.h);
    ctx.fillStyle = t.roof;
    ctx.beginPath();
    ctx.moveTo(t.x - s * 0.04, s * 0.42 - t.h);
    ctx.lineTo(t.x + t.w / 2, s * 0.42 - t.h - s * 0.36);
    ctx.lineTo(t.x + t.w + s * 0.04, s * 0.42 - t.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // tiny flag
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.moveTo(t.x + t.w / 2, s * 0.42 - t.h - s * 0.36);
    ctx.lineTo(t.x + t.w / 2 + s * 0.14, s * 0.42 - t.h - s * 0.3);
    ctx.lineTo(t.x + t.w / 2, s * 0.42 - t.h - s * 0.24);
    ctx.closePath();
    ctx.fill();
  }
  // Arched castle gate
  ctx.fillStyle = '#9D4E6B';
  ctx.beginPath();
  ctx.moveTo(-s * 0.11, s * 0.42);
  ctx.lineTo(-s * 0.11, s * 0.22);
  ctx.arc(0, s * 0.22, s * 0.11, Math.PI, 0);
  ctx.lineTo(s * 0.11, s * 0.42);
  ctx.closePath();
  ctx.fill();
  // Windows
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(0, -s * 0.08, s * 0.06, 0, Math.PI * 2);
  ctx.arc(-s * 0.34, s * 0.04, s * 0.045, 0, Math.PI * 2);
  ctx.arc(s * 0.34, s * 0.04, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOrangeMonster(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = Math.max(0.7, s * 0.06);
  ctx.lineCap = 'round';
  // Arms & legs
  ctx.beginPath();
  ctx.moveTo(-s * 0.28, s * 0.02); ctx.lineTo(-s * 0.56, -s * 0.12);
  ctx.moveTo(s * 0.28, s * 0.02); ctx.lineTo(s * 0.56, -s * 0.1);
  ctx.moveTo(-s * 0.14, s * 0.34); ctx.lineTo(-s * 0.18, s * 0.58);
  ctx.moveTo(s * 0.14, s * 0.34); ctx.lineTo(s * 0.18, s * 0.58);
  ctx.stroke();

  // Fuzzy orange body
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-s * 0.38, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.34, 0, -s * 0.36);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.34, s * 0.38, s * 0.34);
  ctx.closePath();
  ctx.fill();

  // Cute party hat
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(-s * 0.15, -s * 0.32);
  ctx.lineTo(0, -s * 0.64);
  ctx.lineTo(s * 0.15, -s * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F472B6';
  ctx.beginPath();
  ctx.arc(0, -s * 0.66, s * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // Googly eyes & happy smile
  for (const ex of [-s * 0.12, s * 0.12]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex, -s * 0.08, s * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex, -s * 0.08, s * 0.048, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(0, s * 0.12, s * 0.14, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawTealMonster(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  ctx.fillStyle = '#14B8A6';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.38, 0, Math.PI * 2);
  ctx.fill();
  // Cute little horns
  for (const hx of [-s * 0.22, s * 0.18]) {
    ctx.beginPath();
    ctx.roundRect(hx - s * 0.06, -s * 0.5, s * 0.12, s * 0.24, s * 0.06);
    ctx.fill();
  }
  // Waving arm
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = Math.max(0.7, s * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.32, 0); ctx.lineTo(-s * 0.54, -s * 0.16);
  ctx.stroke();
  for (const [ex, er] of [[-s * 0.12, s * 0.09], [s * 0.12, s * 0.075]] as const) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(ex, -s * 0.08, er, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath(); ctx.arc(ex, -s * 0.08, er * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(0, s * 0.14, s * 0.12, 0, Math.PI); ctx.fill();
  ctx.restore();
}

function drawYellowCyclops(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#CA8A04';
  ctx.lineWidth = Math.max(0.7, s * 0.065);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.04); ctx.lineTo(-s * 0.52, -s * 0.14);
  ctx.moveTo(s * 0.3, s * 0.04); ctx.lineTo(s * 0.52, s * 0.18);
  ctx.moveTo(-s * 0.12, s * 0.32); ctx.lineTo(-s * 0.16, s * 0.56);
  ctx.moveTo(s * 0.12, s * 0.32); ctx.lineTo(s * 0.16, s * 0.56);
  ctx.stroke();
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -s * 0.08, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, -s * 0.08, s * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, s * 0.16, s * 0.12, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawUnicornCastleLabel(
  ctx: CanvasRenderingContext2D,
  opts: Parameters<typeof drawSignatureLabel>[1]
): LabelHitBox[] {
  const { tpl, project, portraitCanvas, subjectText, fullW, fullH, trimX, trimY, trimW, trimH, mm, qrCanvas } = opts;
  const f = project.fields;
  const hitBoxes: LabelHitBox[] = [];
  const addHit = (region: LabelHitBox['region'], x: number, y: number, w: number, h: number) => {
    hitBoxes.push({ region, x: x / fullW, y: y / fullH, w: w / fullW, h: h / fullH });
  };
  const displayFont = project.fontOverride === 'template' ? tpl.defaultFontDisplay : project.fontOverride;
  const bodyFont = tpl.defaultFontBody;
  const hasPhoto = f.showPhoto && Boolean(portraitCanvas);

  // Dreamy lavender-pink sparkly outer sky
  const bg = ctx.createLinearGradient(0, 0, fullW, fullH);
  bg.addColorStop(0, '#F5B8E1');
  bg.addColorStop(0.5, '#C4B5FD');
  bg.addColorStop(1, '#E9D5FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, fullW, fullH);

  // Sparkle dots in outer border
  const rnd = mulberry32(707);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(253,224,71,0.85)';
    ctx.beginPath();
    ctx.arc(rnd() * fullW, rnd() * fullH, mm * (0.4 + rnd() * 0.65), 0, Math.PI * 2);
    ctx.fill();
  }

  // Big scalloped white cloud frame with dashed lilac stitch border
  const padX = mm * 3.8;
  const padY = mm * 3.4;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(trimX + padX, trimY + padY, trimW - padX * 2, trimH - padY * 2, mm * 9);
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = '#9333EA';
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = Math.max(0.55, mm * 0.24);
  ctx.setLineDash([mm * 1.1, mm * 0.8]);
  ctx.beginPath();
  ctx.roundRect(trimX + padX + mm * 0.9, trimY + padY + mm * 0.9, trimW - (padX + mm * 0.9) * 2, trimH - (padY + mm * 0.9) * 2, mm * 8.2);
  ctx.stroke();
  ctx.restore();

  // Left circular photo window
  const pR = trimH * 0.255;
  const pCx = trimX + trimW * 0.21;
  const pCy = trimY + trimH * 0.47;
  if (hasPhoto && portraitCanvas) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(pCx, pCy, pR + mm * 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = Math.max(0.8, mm * 0.42);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.arc(pCx, pCy, pR, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = project.photo.backdropColor || '#FDF2F8';
    ctx.fillRect(pCx - pR, pCy - pR, pR * 2, pR * 2);
    const { zoom, panX, panY, rotation, flipX } = project.photo;
    ctx.translate(pCx + (panX / 100) * pR, pCy + (panY / 100) * pR);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipX ? -zoom : zoom, zoom);
    ctx.drawImage(portraitCanvas, -pR, -pR, pR * 2, pR * 2);
    ctx.restore();
    addHit('photo', pCx - pR, pCy - pR, pR * 2, pR * 2);
  }

  // Right typography & thin pastel write-in lines
  const tx = trimX + (hasPhoto ? trimW * 0.365 : trimW * 0.11);
  const tw = trimX + trimW * (hasPhoto ? 0.855 : 0.89) - tx;
  const centerX = tx + tw / 2;

  ctx.fillStyle = '#6B1340';
  ctx.font = fontSpec('700', Math.max(mm * 2.1, trimH * 0.068), 'Playfair Display');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Hello, My Name is', centerX, trimY + mm * 5.8);

  const nameStr = f.name.trim() || 'Your Child Name';
  const nameRtl = RTL_REGEX.test(nameStr);
  const namePx = fitText(ctx, nameStr, tw * 0.96, trimH * 0.16, mm * 3.0, '700', displayFont);
  ctx.font = fontSpec('700', namePx, displayFont);
  ctx.fillStyle = '#831843';
  ctx.textAlign = nameRtl ? 'right' : 'center';
  ctx.fillText(nameStr, nameRtl ? tx + tw : centerX, trimY + mm * 10.2);
  addHit('name', tx, trimY + mm * 10, tw, namePx * 1.15);

  const rowY0 = trimY + mm * 21.8;
  const rowGap = mm * 5.0;
  const lblPx = Math.max(mm * 1.9, mm * 2.35);
  const qrSize = f.showQr && qrCanvas ? Math.min(trimH * 0.22, mm * 10.5) : 0;
  const rowsEnd = tx + tw - (qrSize ? qrSize + mm * 1.8 : 0);

  const drawThinLineRow = (x: number, endX: number, y: number, lbl: string, val: string) => {
    ctx.font = fontSpec('700', lblPx, bodyFont);
    ctx.fillStyle = '#6B1340';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(lbl, x, y);
    const lx = x + ctx.measureText(lbl).width + mm * 1.2;
    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = Math.max(0.55, mm * 0.24);
    ctx.beginPath(); ctx.moveTo(lx, y + mm * 0.4); ctx.lineTo(endX, y + mm * 0.4); ctx.stroke();
    if (val.trim()) {
      const vPx = fitText(ctx, val.trim(), Math.max(mm * 4, endX - lx - mm * 0.4), lblPx * 0.98, mm * 1.5, '700', bodyFont);
      ctx.font = fontSpec('700', vPx, bodyFont);
      ctx.fillStyle = '#4C1D95';
      ctx.fillText(val.trim(), lx + mm * 0.5, y - mm * 0.1);
    }
  };

  if (f.showClass && f.showSection) {
    const mid = tx + (rowsEnd - tx) * 0.58;
    drawThinLineRow(tx, mid - mm * 1.6, rowY0, f.classLabel || 'Class', f.className);
    drawThinLineRow(mid, rowsEnd, rowY0, f.sectionLabel || 'Div', f.section);
  } else {
    drawThinLineRow(tx, rowsEnd, rowY0, f.classLabel || 'Class', f.showClass ? f.className : '');
  }
  drawThinLineRow(tx, rowsEnd, rowY0 + rowGap, f.rollLabel || 'Roll No', f.showRollNo ? f.rollNo : '');
  drawThinLineRow(tx, rowsEnd, rowY0 + rowGap * 2, f.subjectLabel || 'Subject', f.showSubject ? subjectText : '');
  drawThinLineRow(tx, rowsEnd - mm * 4, rowY0 + rowGap * 3, 'School', f.showSchool ? f.school : '');
  addHit('school', tx, rowY0 + rowGap * 3 - lblPx, rowsEnd - tx, lblPx * 1.6);

  // Foreground fairytale decorations
  drawRainbowArc(ctx, trimX + mm * 9.5, trimY + mm * 11, mm * 7.8);
  drawGoldCrown(ctx, trimX + trimW * 0.34, trimY + mm * 4.4, mm * 4.2, -0.2);
  drawButterfly(ctx, trimX + trimW * 0.91, trimY + mm * 9.2, mm * 5.2, -0.2);
  drawCuteUnicorn(ctx, trimX + mm * 9.8, trimY + trimH - mm * 9.2, mm * 10.5, false);
  drawFairyCastle(ctx, trimX + trimW * 0.32, trimY + trimH - mm * 6.8, mm * 9.5);
  drawCuteUnicorn(ctx, trimX + trimW * 0.89, trimY + trimH - mm * 9.5, mm * 10.2, true);
  drawWireHeart(ctx, trimX + trimW * 0.72, trimY + trimH - mm * 4.2, mm * 4.2, '#EC4899', -0.15);

  if (qrSize > 0 && qrCanvas) {
    const qx = tx + tw - qrSize;
    const qy = trimY + trimH - padY - mm * 2 - qrSize;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(qx - mm * 0.6, qy - mm * 0.6, qrSize + mm * 1.2, qrSize + mm * 1.2, mm * 1); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, qx, qy, qrSize, qrSize);
    ctx.restore();
  }
  return hitBoxes;
}

function drawMonsterPopLabel(
  ctx: CanvasRenderingContext2D,
  opts: Parameters<typeof drawSignatureLabel>[1]
): LabelHitBox[] {
  const { tpl, project, portraitCanvas, subjectText, fullW, fullH, trimX, trimY, trimW, trimH, mm, qrCanvas } = opts;
  const f = project.fields;
  const hitBoxes: LabelHitBox[] = [];
  const addHit = (region: LabelHitBox['region'], x: number, y: number, w: number, h: number) => {
    hitBoxes.push({ region, x: x / fullW, y: y / fullH, w: w / fullW, h: h / fullH });
  };
  const displayFont = project.fontOverride === 'template' ? tpl.defaultFontDisplay : project.fontOverride;
  const bodyFont = tpl.defaultFontBody;
  const hasPhoto = f.showPhoto && Boolean(portraitCanvas);

  // Clean crisp white canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, fullW, fullH);

  // Right-side FULL-BLEED wavy organic photo!
  if (hasPhoto && portraitCanvas) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(fullW, 0);
    ctx.lineTo(trimX + trimW * 0.64, 0);
    ctx.bezierCurveTo(
      trimX + trimW * 0.54, trimY + trimH * 0.25,
      trimX + trimW * 0.65, trimY + trimH * 0.48,
      trimX + trimW * 0.55, trimY + trimH * 0.72
    );
    ctx.bezierCurveTo(
      trimX + trimW * 0.49, trimY + trimH * 0.88,
      trimX + trimW * 0.58, fullH,
      trimX + trimW * 0.62, fullH
    );
    ctx.lineTo(fullW, fullH);
    ctx.closePath();
    ctx.clip();

    const pBoxX = trimX + trimW * 0.52;
    const pBoxW = fullW - pBoxX;
    ctx.fillStyle = project.photo.backdropColor || '#FEF9C3';
    ctx.fillRect(pBoxX, 0, pBoxW, fullH);
    const { zoom, panX, panY, rotation, flipX } = project.photo;
    const pcx = pBoxX + pBoxW * 0.55;
    const pcy = fullH * 0.5;
    const drawSz = Math.max(pBoxW, fullH);
    ctx.translate(pcx + (panX / 100) * (pBoxW * 0.5), pcy + (panY / 100) * (fullH * 0.5));
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipX ? -zoom : zoom, zoom);
    ctx.drawImage(portraitCanvas, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
    ctx.restore();
    addHit('photo', trimX + trimW * 0.56, trimY, trimW * 0.44, trimH);
  }

  // Cheerful pastel dots scattered on left card
  for (const [dx, dy, r, col] of [
    [0.06, 0.2, 2.1, '#E9D5FF'],
    [0.05, 0.34, 1.3, '#DCFCE7'],
    [0.08, 0.68, 1.8, '#EDE9FE'],
    [0.54, 0.55, 2.5, '#F3E8FF'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(trimX + trimW * dx, trimY + trimH * dy, mm * r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunny green grassy hill bottom-left
  ctx.fillStyle = '#B4D654';
  ctx.beginPath();
  ctx.moveTo(0, fullH);
  ctx.lineTo(0, trimY + trimH * 0.84);
  ctx.quadraticCurveTo(trimX + trimW * 0.28, trimY + trimH * 0.72, trimX + trimW * 0.62, fullH);
  ctx.lineTo(0, fullH);
  ctx.closePath();
  ctx.fill();

  // Left typography column
  const lx = trimX + mm * 7.5;
  const lw = hasPhoto ? trimW * 0.44 : trimW * 0.84;
  const lcx = lx + lw / 2;

  ctx.fillStyle = '#18181B';
  ctx.font = fontSpec('800', Math.max(mm * 1.9, mm * 2.25), bodyFont);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Hello My Name Is', lcx, trimY + mm * 3.8);

  // Playful sunny-yellow organic blob behind white name!
  const blobY = trimY + mm * 11.4;
  const blobW = Math.min(lw * 0.96, mm * 34);
  const blobH = mm * 8.8;
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.ellipse(lcx, blobY, blobW * 0.5, blobH * 0.5, -0.03, 0, Math.PI * 2);
  ctx.fill();
  // Splash droplets around blob
  ctx.beginPath();
  ctx.ellipse(lcx - blobW * 0.53, blobY - mm * 1.0, mm * 1.2, mm * 2.4, 0.35, 0, Math.PI * 2);
  ctx.ellipse(lcx + blobW * 0.53, blobY + mm * 0.8, mm * 1.1, mm * 2.2, -0.35, 0, Math.PI * 2);
  ctx.ellipse(lcx - blobW * 0.32, blobY - blobH * 0.62, mm * 2.6, mm * 0.9, -0.1, 0, Math.PI * 2);
  ctx.ellipse(lcx + blobW * 0.32, blobY + blobH * 0.62, mm * 2.4, mm * 0.85, 0.08, 0, Math.PI * 2);
  ctx.fill();

  const nameStr = (f.name.trim() || 'Your Child').toUpperCase();
  const namePx = fitText(ctx, nameStr, blobW * 0.84, mm * 6.0, mm * 2.6, '700', displayFont);
  ctx.font = fontSpec('700', namePx, displayFont);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nameStr, lcx, blobY + mm * 0.15);
  addHit('name', lcx - blobW / 2, blobY - blobH / 2, blobW, blobH);

  // Bold dark solid write-in lines
  const r0 = trimY + mm * 21.8;
  const rg = mm * 4.7;
  const lblPx = Math.max(mm * 1.9, mm * 2.2);
  const drawSolidRow = (x: number, endX: number, y: number, lbl: string, val: string) => {
    ctx.font = fontSpec('800', lblPx, bodyFont);
    ctx.fillStyle = '#18181B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const fullLbl = `${lbl} :`;
    ctx.fillText(fullLbl, x, y);
    const sx = x + ctx.measureText(fullLbl).width + mm * 1.0;
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = Math.max(0.65, mm * 0.3);
    ctx.beginPath(); ctx.moveTo(sx, y + mm * 0.35); ctx.lineTo(endX, y + mm * 0.35); ctx.stroke();
    if (val.trim()) {
      const vPx = fitText(ctx, val.trim(), Math.max(mm * 4, endX - sx - mm * 0.4), lblPx * 0.96, mm * 1.4, '700', bodyFont);
      ctx.font = fontSpec('700', vPx, bodyFont);
      ctx.fillStyle = '#0B4DA2';
      ctx.fillText(val.trim(), sx + mm * 0.5, y - mm * 0.15);
    }
  };

  drawSolidRow(lx, lx + lw, r0, f.classLabel || 'Std', f.showClass ? f.className : '');
  const mid = lx + lw * 0.44;
  drawSolidRow(lx, mid - mm * 1.6, r0 + rg, f.sectionLabel || 'Div', f.showSection ? f.section : '');
  drawSolidRow(mid, lx + lw, r0 + rg, f.rollLabel || 'Roll No', f.showRollNo ? f.rollNo : '');
  drawSolidRow(lx, lx + lw, r0 + rg * 2, f.subjectLabel || 'Subject', f.showSubject ? subjectText : '');
  drawSolidRow(lx, lx + lw, r0 + rg * 3, 'School', f.showSchool ? f.school : '');
  addHit('school', lx, r0 + rg * 3 - lblPx, lw, lblPx * 1.6);

  // Friendly silly monster trio!
  drawOrangeMonster(ctx, trimX + trimW * 0.25, trimY + trimH * 0.84, mm * 7.5);
  if (hasPhoto) {
    drawTealMonster(ctx, trimX + trimW * 0.595, trimY + trimH * 0.5, mm * 6.0);
    drawYellowCyclops(ctx, trimX + trimW * 0.88, trimY + trimH * 0.83, mm * 6.6);
  }

  if (f.showQr && qrCanvas) {
    const qrSize = Math.min(trimH * 0.22, mm * 10);
    const qx = trimX + trimW * 0.43 - qrSize;
    const qy = trimY + trimH - mm * 2.5 - qrSize;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(qx - mm * 0.5, qy - mm * 0.5, qrSize + mm, qrSize + mm, mm * 0.8); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, qx, qy, qrSize, qrSize);
    ctx.restore();
  }
  return hitBoxes;
}

function drawPrincessFairyLabel(
  ctx: CanvasRenderingContext2D,
  opts: Parameters<typeof drawSignatureLabel>[1]
): LabelHitBox[] {
  const { tpl, project, portraitCanvas, subjectText, fullW, fullH, trimX, trimY, trimW, trimH, mm, qrCanvas } = opts;
  const f = project.fields;
  const hitBoxes: LabelHitBox[] = [];
  const addHit = (region: LabelHitBox['region'], x: number, y: number, w: number, h: number) => {
    hitBoxes.push({ region, x: x / fullW, y: y / fullH, w: w / fullW, h: h / fullH });
  };
  const displayFont = project.fontOverride === 'template' ? tpl.defaultFontDisplay : project.fontOverride;
  const bodyFont = tpl.defaultFontBody;
  const hasPhoto = f.showPhoto && Boolean(portraitCanvas);

  // Pastel pink -> lilac -> sky cloud gradient
  const bg = ctx.createLinearGradient(0, 0, fullW, fullH);
  bg.addColorStop(0, '#E9D5FF');
  bg.addColorStop(0.45, '#FCE7F3');
  bg.addColorStop(1, '#BAE6FD');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, fullW, fullH);

  // Rainbow arc peeking behind top-left portrait
  drawRainbowArc(ctx, trimX + trimW * 0.14, trimY + trimH * 0.42, mm * 17);

  // Soft white puffy cloud floor bottom
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  for (const [cx, cy, r] of [[0.08, 0.94, 14], [0.24, 0.98, 12], [0.78, 0.98, 13], [0.92, 0.92, 16]] as const) {
    ctx.beginPath(); ctx.arc(trimX + trimW * cx, trimY + trimH * cy, mm * r, 0, Math.PI * 2); ctx.fill();
  }

  // Left scalloped pearl circular photo frame
  const pR = trimH * 0.275;
  const pCx = trimX + trimW * 0.21;
  const pCy = trimY + trimH * 0.49;
  if (hasPhoto && portraitCanvas) {
    // Scalloped outer lace ring
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = Math.max(0.6, mm * 0.28);
    ctx.beginPath();
    const lobes = 16;
    for (let i = 0; i <= lobes * 8; i++) {
      const a = (i / (lobes * 8)) * Math.PI * 2;
      const rad = pR + mm * 1.45 + Math.cos(a * lobes) * mm * 0.6;
      const px = pCx + Math.cos(a) * rad;
      const py = pCy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.arc(pCx, pCy, pR, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = project.photo.backdropColor || '#FDF2F8';
    ctx.fillRect(pCx - pR, pCy - pR, pR * 2, pR * 2);
    const { zoom, panX, panY, rotation, flipX } = project.photo;
    ctx.translate(pCx + (panX / 100) * pR, pCy + (panY / 100) * pR);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipX ? -zoom : zoom, zoom);
    ctx.drawImage(portraitCanvas, -pR, -pR, pR * 2, pR * 2);
    ctx.restore();
    addHit('photo', pCx - pR, pCy - pR, pR * 2, pR * 2);
  }

  // Greeting + bold fairytale name
  const tx = trimX + (hasPhoto ? trimW * 0.365 : trimW * 0.14);
  const tw = trimX + trimW * 0.81 - tx;
  const centerX = tx + tw / 2;

  ctx.fillStyle = '#6B21A8';
  ctx.font = fontSpec('700', Math.max(mm * 2.0, trimH * 0.064), displayFont);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Hello! My Name is', centerX, trimY + mm * 3.2);

  const nameStr = f.name.trim() || 'Your Child Name';
  const nameRtl = RTL_REGEX.test(nameStr);
  const namePx = fitText(ctx, nameStr, tw * 0.96, trimH * 0.165, mm * 3.0, '700', displayFont);
  ctx.font = fontSpec('700', namePx, displayFont);
  ctx.fillStyle = '#3B0764';
  ctx.textAlign = nameRtl ? 'right' : 'center';
  ctx.fillText(nameStr, nameRtl ? tx + tw : centerX, trimY + mm * 7.0);
  addHit('name', tx, trimY + mm * 6.8, tw, namePx * 1.15);

  // 4 stacked glossy white pill bars capped with colorful circular icon badges!
  const pillItems: { kind: 'class' | 'roll' | 'subject' | 'school'; bg: string; lbl: string; val: string }[] = [
    { kind: 'class', bg: '#7C3AED', lbl: `${f.classLabel || 'Class'} :`, val: f.showClass ? f.className : '' },
    { kind: 'roll', bg: '#EC4899', lbl: `${f.sectionLabel || 'Section'} :`, val: f.showSection ? f.section : '' },
    { kind: 'roll', bg: '#0EA5E9', lbl: `${f.rollLabel || 'Roll No'} :`, val: f.showRollNo ? f.rollNo : '' },
    { kind: 'subject', bg: '#8B5CF6', lbl: `${f.subjectLabel || 'Subject'} :`, val: f.showSubject ? subjectText : '' },
  ];

  const pillStartY = trimY + mm * 16.8;
  const pillH = mm * 4.4;
  const pillGap = mm * 5.2;
  const qrSize = f.showQr && qrCanvas ? Math.min(trimH * 0.21, mm * 10) : 0;
  const pillW = tw - (qrSize ? qrSize + mm * 1.6 : 0);

  pillItems.forEach((item, idx) => {
    const py = pillStartY + idx * pillGap;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.strokeStyle = 'rgba(192,132,252,0.55)';
    ctx.lineWidth = Math.max(0.5, mm * 0.2);
    ctx.beginPath();
    ctx.roundRect(tx, py, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawFieldIconBadge(ctx, item.kind, tx + pillH * 0.45, py + pillH / 2, pillH * 0.48, { bg: item.bg });

    ctx.font = fontSpec('700', mm * 2.05, bodyFont);
    ctx.fillStyle = '#6D28D9';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lx = tx + pillH * 1.15;
    ctx.fillText(item.lbl, lx, py + pillH / 2 + mm * 0.08);
    if (item.val.trim()) {
      const vx = lx + ctx.measureText(item.lbl).width + mm * 1.4;
      const vPx = fitText(ctx, item.val.trim(), Math.max(mm * 4, tx + pillW - vx - mm * 1.5), mm * 2.05, mm * 1.4, '700', bodyFont);
      ctx.font = fontSpec('700', vPx, bodyFont);
      ctx.fillStyle = '#1E1B4B';
      ctx.fillText(item.val.trim(), vx, py + pillH / 2 + mm * 0.08);
    }
  });

  // Sweeping bottom lavender School Ribbon Banner
  const ribW = trimW * 0.56;
  const ribH = mm * 6.0;
  const ribCx = trimX + trimW * 0.5;
  const ribY = trimY + trimH - mm * 5.6;
  ctx.save();
  ctx.fillStyle = '#DDD6FE';
  ctx.strokeStyle = '#9333EA';
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = Math.max(0.5, mm * 0.22);
  ctx.beginPath();
  ctx.roundRect(ribCx - ribW / 2, ribY - ribH / 2, ribW, ribH, mm * 1.8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (f.showSchool && f.school.trim()) {
    const schPx = fitText(ctx, f.school.trim(), ribW - mm * 6, mm * 2.75, mm * 1.5, '700', displayFont);
    ctx.font = fontSpec('700', schPx, displayFont);
    ctx.fillStyle = '#4C1D95';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.school.trim(), ribCx, ribY + mm * 0.1);
  }
  addHit('school', ribCx - ribW / 2, ribY - ribH / 2, ribW, ribH);

  // Foreground princess fairytale accents
  drawGoldCrown(ctx, trimX + trimW * 0.78, trimY + mm * 7.8, mm * 5.0, 0.2);
  drawButterfly(ctx, trimX + trimW * 0.24, trimY + mm * 9.8, mm * 4.4, -0.35);
  drawButterfly(ctx, trimX + trimW * 0.9, trimY + mm * 8.4, mm * 5.4, 0.28);
  drawCuteUnicorn(ctx, trimX + mm * 9.8, trimY + trimH - mm * 9.2, mm * 10.6, false);
  drawFairyCastle(ctx, trimX + trimW * 0.9, trimY + trimH - mm * 13.0, mm * 12.2);

  if (qrSize > 0 && qrCanvas) {
    const qx = tx + tw - qrSize;
    const qy = pillStartY + mm * 4;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(qx - mm * 0.5, qy - mm * 0.5, qrSize + mm, qrSize + mm, mm * 0.8); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, qx, qy, qrSize, qrSize);
    ctx.restore();
  }
  return hitBoxes;
}

export function drawSignatureLabel(
  ctx: CanvasRenderingContext2D,
  opts: {
    tpl: TemplateConfig;
    pal: PaletteOverride;
    project: ProjectState;
    portraitCanvas: HTMLCanvasElement | null;
    subjectText: string;
    fullW: number;
    fullH: number;
    trimX: number;
    trimY: number;
    trimW: number;
    trimH: number;
    mm: number;
    qrCanvas?: HTMLCanvasElement | null;
  }
): LabelHitBox[] {
  const { tpl, pal, project, portraitCanvas, subjectText, fullW, fullH, trimX, trimY, trimW, trimH, mm, qrCanvas } = opts;
  if (tpl.id === 'unicorn-castle') return drawUnicornCastleLabel(ctx, opts);
  if (tpl.id === 'monster-pop') return drawMonsterPopLabel(ctx, opts);
  if (tpl.id === 'princess-fairy') return drawPrincessFairyLabel(ctx, opts);
  const f = project.fields;
  const hitBoxes: LabelHitBox[] = [];
  const addHit = (region: LabelHitBox['region'], x: number, y: number, w: number, h: number) => {
    hitBoxes.push({ region, x: x / fullW, y: y / fullH, w: w / fullW, h: h / fullH });
  };

  const displayFont = project.fontOverride === 'template' ? tpl.defaultFontDisplay : project.fontOverride;
  const bodyFont = tpl.defaultFontBody;
  const hasPhoto = f.showPhoto && Boolean(portraitCanvas);
  const isCloudStyle = tpl.id === 'winter-frost' || tpl.id === 'unicorn-dream' || tpl.id === 'space-hero';

  // ==================== 1. FULL-BLEED BACKGROUND ====================
  if (tpl.id === 'blush-brush') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, fullW, fullH);
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = Math.max(1, mm * 0.36);
    ctx.strokeRect(trimX + mm * 0.4, trimY + mm * 0.4, trimW - mm * 0.8, trimH - mm * 0.8);
  } else if (tpl.id === 'study-doodle') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, fullW, fullH);
    // Soft pastel blue wavy bottom ground hill
    ctx.fillStyle = '#CBE7FA';
    ctx.beginPath();
    ctx.moveTo(0, fullH);
    ctx.lineTo(0, trimY + trimH * 0.88);
    ctx.bezierCurveTo(trimX + trimW * 0.25, trimY + trimH * 0.78, trimX + trimW * 0.65, trimY + trimH * 0.96, fullW, trimY + trimH * 0.8);
    ctx.lineTo(fullW, fullH);
    ctx.closePath();
    ctx.fill();
    // Dashed flight trail top right
    ctx.save();
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = Math.max(0.6, mm * 0.22);
    ctx.setLineDash([mm * 1.1, mm * 0.9]);
    ctx.beginPath();
    ctx.moveTo(trimX + trimW * 0.19, trimY + trimH * 0.9);
    ctx.quadraticCurveTo(trimX + trimW * 0.34, trimY + trimH * 0.75, trimX + trimW * 0.44, trimY + trimH * 0.82);
    ctx.stroke();
    ctx.restore();
    // Thin crisp royal blue border
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = Math.max(1, mm * 0.38);
    ctx.strokeRect(trimX + mm * 0.4, trimY + mm * 0.4, trimW - mm * 0.8, trimH - mm * 0.8);
  } else if (tpl.id === 'winter-frost') {
    const grad = ctx.createLinearGradient(0, 0, 0, fullH);
    grad.addColorStop(0, '#9AD0FA');
    grad.addColorStop(0.55, '#DCF1FF');
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);
    // Distant snow hill
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.moveTo(0, fullH);
    ctx.lineTo(0, trimY + trimH * 0.82);
    ctx.quadraticCurveTo(trimX + trimW * 0.3, trimY + trimH * 0.7, trimX + trimW * 0.62, trimY + trimH * 0.84);
    ctx.quadraticCurveTo(trimX + trimW * 0.84, trimY + trimH * 0.74, fullW, trimY + trimH * 0.85);
    ctx.lineTo(fullW, fullH);
    ctx.closePath();
    ctx.fill();
    // Soft falling snowflakes across sky
    const flakes = [[0.06, 0.14, 2.2], [0.22, 0.08, 2.8], [0.43, 0.12, 3.1], [0.76, 0.1, 2.1], [0.92, 0.12, 2.3], [0.18, 0.88, 2.2], [0.33, 0.86, 2.4]];
    for (const [fx, fy, fr] of flakes) {
      drawSnowflake(ctx, trimX + trimW * fx, trimY + trimH * fy, mm * fr * 0.75, 'rgba(255,255,255,0.92)');
    }
  } else if (tpl.id === 'unicorn-dream') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#FCE7F3');
    grad.addColorStop(0.5, '#E9D5FF');
    grad.addColorStop(1, '#DBEAFE');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);
    drawRainbowArc(ctx, trimX + trimW * 0.25, trimY + trimH * 0.88, trimH * 0.52);
    const spark = [[0.08, 0.16], [0.38, 0.12], [0.72, 0.08], [0.92, 0.22], [0.9, 0.84], [0.14, 0.88]];
    for (const [sx, sy] of spark) {
      drawOutlineStar(ctx, trimX + trimW * sx, trimY + trimH * sy, mm * 1.9, '#F59E0B', '#FEF08A', 0.25);
    }
  } else if (tpl.id === 'space-hero') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.55, '#1E3A8A');
    grad.addColorStop(1, '#312E81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);
    const stars = [[0.07, 0.18], [0.24, 0.09], [0.41, 0.15], [0.68, 0.09], [0.89, 0.14], [0.93, 0.86], [0.14, 0.88]];
    for (const [sx, sy] of stars) {
      drawOutlineStar(ctx, trimX + trimW * sx, trimY + trimH * sy, mm * 1.6, '#FDE047', '#FDE047', 0.2);
    }
    drawRingedPlanet(ctx, trimX + trimW * 0.08, trimY + trimH * 0.82, mm * 4.4);
  } else {
    // jungle-friends
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, fullW, fullH);
    ctx.fillStyle = '#DCFCE7';
    ctx.beginPath();
    ctx.moveTo(0, fullH);
    ctx.lineTo(0, trimY + trimH * 0.86);
    ctx.quadraticCurveTo(trimX + trimW * 0.35, trimY + trimH * 0.74, trimX + trimW * 0.7, trimY + trimH * 0.9);
    ctx.quadraticCurveTo(trimX + trimW * 0.9, trimY + trimH * 0.82, fullW, trimY + trimH * 0.86);
    ctx.lineTo(fullW, fullH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = Math.max(1, mm * 0.38);
    ctx.strokeRect(trimX + mm * 0.4, trimY + mm * 0.4, trimW - mm * 0.8, trimH - mm * 0.8);
  }

  // ==================== 2. PHOTO PANEL (LEFT) ====================
  const photoZoneW = hasPhoto ? trimW * 0.37 : 0;
  const photoBoxX = trimX + trimW * 0.04;
  const photoBoxY = trimY + trimH * (isCloudStyle ? 0.16 : 0.14);
  const photoBoxW = hasPhoto ? trimW * 0.325 : 0;
  const photoBoxH = trimH * (isCloudStyle ? 0.68 : 0.72);

  if (hasPhoto && portraitCanvas) {
    if (isCloudStyle) {
      // Stitched scalloped arch window frame (like Image 3!)
      const px = photoBoxX + photoBoxW / 2;
      const py = photoBoxY + photoBoxH / 2;
      const rx = photoBoxW * 0.5;
      const ry = photoBoxH * 0.5;

      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(photoBoxX - mm * 1.4, photoBoxY - mm * 1.4, photoBoxW + mm * 2.8, photoBoxH + mm * 2.8, mm * 8);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, mm * 7.2);
      ctx.clip();
      ctx.fillStyle = project.photo.backdropColor || '#E0F2FE';
      ctx.fillRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);

      const { zoom, panX, panY, rotation, flipX } = project.photo;
      const drawSize = Math.max(photoBoxW, photoBoxH);
      ctx.translate(px + (panX / 100) * rx, py + (panY / 100) * ry);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipX ? -zoom : zoom, zoom);
      ctx.drawImage(portraitCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();

      // Dashed stitch rim
      ctx.save();
      ctx.strokeStyle = tpl.id === 'space-hero' ? '#93C5FD' : tpl.id === 'unicorn-dream' ? '#C084FC' : '#334155';
      ctx.lineWidth = Math.max(0.6, mm * 0.24);
      ctx.setLineDash([mm * 1.1, mm * 0.8]);
      ctx.beginPath();
      ctx.roundRect(photoBoxX - mm * 0.9, photoBoxY - mm * 0.9, photoBoxW + mm * 1.8, photoBoxH + mm * 1.8, mm * 7.8);
      ctx.stroke();
      ctx.restore();
    } else {
      // Feathered dry-brush paint splash photo (like Images 1 & 2!)
      const splashCol =
        tpl.id === 'blush-brush' ? '#F8C6D2' : tpl.id === 'study-doodle' ? '#8EC8F5' : '#9FD4AB';
      const seed = tpl.id === 'blush-brush' ? 101 : tpl.id === 'study-doodle' ? 202 : 303;
      drawBrushSplashPhoto(ctx, portraitCanvas, project, splashCol, photoBoxX, photoBoxY, photoBoxW, photoBoxH, mm, seed);
    }
    addHit('photo', photoBoxX, photoBoxY, photoBoxW, photoBoxH);
  }

  // ==================== 3. RIGHT TEXT CARD / PANEL ====================
  const cardPadRight = isCloudStyle ? trimW * 0.088 : trimW * 0.045;
  const textAreaX = trimX + (hasPhoto ? photoZoneW + trimW * 0.032 : trimW * 0.075);
  const textAreaW = trimX + trimW - cardPadRight - textAreaX;
  const cardTop = trimY + trimH * (isCloudStyle ? 0.16 : 0.11);
  const cardBot = trimY + trimH * (isCloudStyle ? 0.92 : 0.9);
  const cardH = cardBot - cardTop;

  if (isCloudStyle) {
    // Cozy white cloud card with soft drop shadow & stitched dashed border (Image 3!)
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
    ctx.shadowBlur = mm * 2.8;
    ctx.shadowOffsetY = mm * 0.8;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(textAreaX - mm * 2.2, cardTop, textAreaW + mm * 4.4, cardH, mm * 6.5);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = tpl.id === 'space-hero' ? '#3B82F6' : tpl.id === 'unicorn-dream' ? '#C084FC' : '#334155';
    ctx.lineWidth = Math.max(0.6, mm * 0.24);
    ctx.setLineDash([mm * 1.1, mm * 0.85]);
    ctx.beginPath();
    ctx.roundRect(textAreaX - mm * 1.4, cardTop + mm * 0.8, textAreaW + mm * 2.8, cardH - mm * 1.6, mm * 5.8);
    ctx.stroke();
    ctx.restore();
  }

  // ==================== 4. GREETING + HERO NAME ====================
  const innerX = textAreaX + (isCloudStyle ? mm * 1.6 : mm * 0.6);
  const innerW = textAreaW - (isCloudStyle ? mm * 3.2 : mm * 1.2);
  const centerX = innerX + innerW / 2;

  let curY = cardTop + mm * (isCloudStyle ? 2.6 : 1.0);

  if (isCloudStyle) {
    const ribFill = tpl.id === 'unicorn-dream' ? '#9333EA' : tpl.id === 'space-hero' ? '#1E3A8A' : '#1D4ED8';
    const ribStar = tpl.id === 'space-hero' ? '#FDE047' : '#FFFFFF';
    drawCurvedRibbon(ctx, centerX, cardTop + mm * 0.2, Math.min(innerW * 0.78, mm * 38), mm * 5.6, 'Hello, My Name Is', ribFill, '#FFFFFF', ribStar, mm);
    curY = cardTop + mm * 4.8;
  } else {
    ctx.fillStyle = '#18181B';
    ctx.font = fontSpec('700', Math.max(mm * 2.1, trimH * 0.056), bodyFont);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Hello My Name is', centerX, curY);
    curY += trimH * 0.072;
  }

  // Hero Student Name
  const nameStr = f.name.trim() || 'Your Child Name';
  const nameRtl = RTL_REGEX.test(nameStr);
  const nameColor =
    tpl.id === 'blush-brush'
      ? '#D93B6B'
      : tpl.id === 'study-doodle'
        ? '#0B4DA2'
        : tpl.id === 'winter-frost'
          ? '#0F4DA8'
          : tpl.id === 'unicorn-dream'
            ? '#9333EA'
            : tpl.id === 'space-hero'
              ? '#1E3A8A'
              : '#166534';
  const idealNamePx = trimH * (isCloudStyle ? 0.165 : 0.155);
  const namePx = fitText(ctx, nameStr, innerW * 0.94, idealNamePx, mm * 3.0, '700', displayFont);
  ctx.font = fontSpec('700', namePx, displayFont);
  ctx.fillStyle = nameColor;
  ctx.textAlign = nameRtl ? 'right' : 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(nameStr, nameRtl ? innerX + innerW : centerX, curY);
  addHit('name', innerX, curY, innerW, namePx * 1.15);

  // Cute accent burst rays beside name (Images 1 & 2!)
  if (!isCloudStyle) {
    const nmW = Math.min(innerW * 0.9, ctx.measureText(nameStr).width);
    const rx = centerX + nmW / 2 + mm * 1.3;
    const ry = curY + namePx * 0.25;
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = Math.max(0.7, mm * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx, ry); ctx.lineTo(rx + mm * 0.8, ry - mm * 1.5);
    ctx.moveTo(rx + mm * 0.5, ry + mm * 0.7); ctx.lineTo(rx + mm * 1.9, ry - mm * 0.1);
    ctx.moveTo(rx + mm * 0.5, ry + mm * 1.4); ctx.lineTo(rx + mm * 1.8, ry + mm * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  curY += namePx + mm * 1.0;

  // Hand-drawn curved underline swash (Images 1 & 2) or snowflake divider (Image 3)
  if (isCloudStyle) {
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = Math.max(0.5, mm * 0.22);
    ctx.beginPath();
    ctx.moveTo(innerX + innerW * 0.14, curY + mm * 0.8);
    ctx.lineTo(centerX - mm * 2.5, curY + mm * 0.8);
    ctx.moveTo(centerX + mm * 2.5, curY + mm * 0.8);
    ctx.lineTo(innerX + innerW * 0.86, curY + mm * 0.8);
    ctx.stroke();
    ctx.restore();
    if (tpl.id === 'winter-frost') {
      drawSnowflake(ctx, centerX, curY + mm * 0.8, mm * 1.5, '#0F4DA8');
    } else {
      drawOutlineStar(ctx, centerX, curY + mm * 0.8, mm * 1.4, pal.accent, pal.accent);
    }
    curY += mm * 3.0;
  } else {
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = Math.max(0.85, mm * 0.42);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(centerX - innerW * 0.28, curY + mm * 0.5);
    ctx.quadraticCurveTo(centerX, curY - mm * 0.8, centerX + innerW * 0.28, curY + mm * 0.4);
    ctx.stroke();
    ctx.restore();
    curY += mm * 2.6;
  }

  // ==================== 5. DOTTED WRITE-IN SCHOOL ROWS ====================
  const qrSize = f.showQr && qrCanvas ? Math.min(trimH * 0.24, mm * 11) : 0;
  const rowsW = innerW - (qrSize > 0 ? qrSize + mm * 2.2 : 0);
  const rowsAvailH = cardBot - mm * 2.2 - curY;
  const rowCount = 4;
  const rowGap = Math.max(mm * 3.4, rowsAvailH / rowCount);
  const lblFontPx = Math.max(mm * 1.9, Math.min(mm * 2.75, rowGap * 0.48));
  const valFontPx = lblFontPx * 0.96;
  const iconR = isCloudStyle ? Math.min(mm * 2.2, rowGap * 0.36) : 0;
  const textStartX = innerX + (isCloudStyle ? iconR * 2 + mm * 1.8 : 0);

  const badgeColors =
    tpl.id === 'unicorn-dream'
      ? ['#EC4899', '#8B5CF6', '#38BDF8', '#F59E0B']
      : tpl.id === 'space-hero'
        ? ['#2563EB', '#EF4444', '#7C3AED', '#0F766E']
        : ['#1D4ED8', '#06B6D4', '#7C3AED', '#2563EB'];

  const drawSingleField = (
    x: number,
    endX: number,
    yBase: number,
    label: string,
    value: string
  ) => {
    ctx.font = fontSpec('700', lblFontPx, bodyFont);
    ctx.fillStyle = '#1E293B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x, yBase);
    const lw = ctx.measureText(label).width;
    const lineStart = x + lw + mm * 1.4;
    drawDottedLine(ctx, lineStart, endX, yBase + mm * 0.45, '#52525B', mm);
    if (value.trim()) {
      const vMaxW = Math.max(mm * 4, endX - lineStart - mm * 0.5);
      const vPx = fitText(ctx, value.trim(), vMaxW, valFontPx, mm * 1.5, '700', bodyFont);
      ctx.font = fontSpec('700', vPx, bodyFont);
      ctx.fillStyle = nameColor;
      ctx.fillText(value.trim(), lineStart + mm * 0.6, yBase - mm * 0.12);
    }
  };

  // Row 1: Class / Std + Div / Sec
  const r1y = curY + rowGap * 0.62;
  if (isCloudStyle) {
    drawFieldIconBadge(ctx, 'class', innerX + iconR, r1y - lblFontPx * 0.32, iconR, { bg: badgeColors[0] });
  }
  const cLbl = f.classLabel || 'Class';
  const sLbl = f.sectionLabel || 'Div.';
  if (f.showClass && f.showSection) {
    const splitX = textStartX + (innerX + rowsW - textStartX) * 0.56;
    drawSingleField(textStartX, splitX - mm * 1.8, r1y, cLbl, f.className);
    drawSingleField(splitX, innerX + rowsW, r1y, sLbl, f.section);
  } else if (f.showClass) {
    drawSingleField(textStartX, innerX + rowsW, r1y, cLbl, f.className);
  } else if (f.showSection) {
    drawSingleField(textStartX, innerX + rowsW, r1y, sLbl, f.section);
  }

  // Row 2: Roll No / ID (plus Phone if enabled!)
  const r2y = curY + rowGap * 1.62;
  if (isCloudStyle) {
    drawFieldIconBadge(ctx, 'roll', innerX + iconR, r2y - lblFontPx * 0.32, iconR, { bg: badgeColors[1] });
  }
  if (f.showPhone && f.phone.trim() && f.showRollNo) {
    const splitX = textStartX + (innerX + rowsW - textStartX) * 0.44;
    drawSingleField(textStartX, splitX - mm * 1.5, r2y, f.rollLabel || 'Roll No.', f.rollNo);
    drawSingleField(splitX, innerX + rowsW, r2y, f.phoneLabel || 'Tel', f.phone);
  } else if (f.showPhone && f.phone.trim()) {
    drawSingleField(textStartX, innerX + rowsW, r2y, f.phoneLabel || 'Tel', f.phone);
  } else {
    drawSingleField(textStartX, innerX + rowsW, r2y, f.rollLabel || 'Roll No.', f.showRollNo ? f.rollNo : '');
  }

  // Row 3: Subject (printed or clean dotted line for handwriting!)
  const r3y = curY + rowGap * 2.62;
  if (isCloudStyle) {
    drawFieldIconBadge(ctx, 'subject', innerX + iconR, r3y - lblFontPx * 0.32, iconR, { bg: badgeColors[2] });
  }
  drawSingleField(
    textStartX,
    innerX + rowsW,
    r3y,
    f.subjectLabel || 'Subject',
    f.showSubject ? subjectText : ''
  );

  // Row 4: School (tuck right edge clear of bottom-right backpack / leaf art)
  const r4RightPad = !qrSize && (tpl.id === 'study-doodle' || tpl.id === 'jungle-friends') ? mm * 7.8 : 0;
  const r4y = curY + rowGap * 3.62;
  if (isCloudStyle) {
    drawFieldIconBadge(ctx, 'school', innerX + iconR, r4y - lblFontPx * 0.32, iconR, { bg: badgeColors[3] });
  }
  drawSingleField(
    textStartX,
    innerX + rowsW - r4RightPad,
    r4y,
    'School',
    f.showSchool ? f.school : ''
  );
  addHit('school', textStartX, r4y - lblFontPx, innerX + rowsW - r4RightPad - textStartX, lblFontPx * 1.6);

  // ==================== 6. FOREGROUND CHARACTERS & DOODLES ====================
  if (tpl.id === 'blush-brush') {
    drawWireHeart(ctx, trimX + trimW * 0.08, trimY + trimH * 0.25, mm * 5.2, '#E11D48', -0.22);
    drawWireHeart(ctx, trimX + trimW * 0.34, trimY + trimH * 0.77, mm * 5.8, '#E11D48', 0.16);
    drawOutlineStar(ctx, trimX + trimW * 0.38, trimY + trimH * 0.2, mm * 1.7, '#27272A', undefined, 0.2);
    drawOutlineStar(ctx, trimX + trimW * 0.4, trimY + trimH * 0.26, mm * 1.3, '#27272A', undefined, -0.1);
    drawOutlineStar(ctx, trimX + trimW * 0.365, trimY + trimH * 0.27, mm * 1.0, '#27272A', undefined, 0.35);
  } else if (tpl.id === 'study-doodle') {
    drawLightbulb(ctx, trimX + trimW * 0.08, trimY + trimH * 0.2, mm * 5.4);
    drawBooksAndPencils(ctx, trimX + trimW * 0.095, trimY + trimH * 0.81, mm * 6.4);
    drawPaperPlane(ctx, trimX + trimW * 0.91, trimY + trimH * 0.17, mm * 5.2);
    drawBackpack(ctx, trimX + trimW * 0.91, trimY + trimH * 0.81, mm * 6.4);
    drawOutlineStar(ctx, trimX + trimW * 0.37, trimY + trimH * 0.21, mm * 1.5, '#0F172A', '#38BDF8', 0.15);
    drawOutlineStar(ctx, trimX + trimW * 0.39, trimY + trimH * 0.82, mm * 1.35, '#0F172A', '#38BDF8', -0.2);
  } else if (tpl.id === 'winter-frost') {
    drawSnowman(ctx, trimX + trimW * 0.91, trimY + trimH * 0.26, mm * 8.2);
    drawPenguin(ctx, trimX + trimW * 0.09, trimY + trimH * 0.78, mm * 8.2);
    drawSnowCabin(ctx, trimX + trimW * 0.91, trimY + trimH * 0.82, mm * 7.8);
  } else if (tpl.id === 'unicorn-dream') {
    drawMagicHeartBadge(ctx, trimX + trimW * 0.91, trimY + trimH * 0.22, mm * 5.2);
    drawRainbowArc(ctx, trimX + trimW * 0.91, trimY + trimH * 0.88, mm * 6.5);
    drawWireHeart(ctx, trimX + trimW * 0.075, trimY + trimH * 0.82, mm * 4.8, '#EC4899', -0.2);
  } else if (tpl.id === 'space-hero') {
    drawRocket(ctx, trimX + trimW * 0.91, trimY + trimH * 0.23, mm * 7.2);
    drawOutlineStar(ctx, trimX + trimW * 0.91, trimY + trimH * 0.8, mm * 2.4, '#FDE047', '#FDE047', 0.25);
    drawOutlineStar(ctx, trimX + trimW * 0.08, trimY + trimH * 0.18, mm * 1.8, '#FDE047', '#FFFFFF', 0.1);
  } else {
    // jungle-friends
    drawMonsteraLeaf(ctx, trimX + trimW * 0.08, trimY + trimH * 0.82, mm * 6.6, -0.5, '#16A34A');
    drawMonsteraLeaf(ctx, trimX + trimW * 0.92, trimY + trimH * 0.8, mm * 6.8, 0.55, '#15803D');
    ctx.save();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(trimX + trimW * 0.9, trimY + trimH * 0.18, mm * 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawOutlineStar(ctx, trimX + trimW * 0.37, trimY + trimH * 0.22, mm * 1.4, '#166534', '#FDE047', 0.2);
  }

  // Optional Lost-and-Found / Custom QR code bottom-right inside text area
  if (qrSize > 0 && qrCanvas) {
    const qx = innerX + innerW - qrSize;
    const qy = cardBot - mm * 2.2 - qrSize;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(24,24,27,0.12)';
    ctx.lineWidth = Math.max(0.5, mm * 0.2);
    ctx.beginPath();
    ctx.roundRect(qx - mm * 0.65, qy - mm * 0.65, qrSize + mm * 1.3, qrSize + mm * 1.3, mm * 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, qx, qy, qrSize, qrSize);
    ctx.restore();
  }

  return hitBoxes;
}
