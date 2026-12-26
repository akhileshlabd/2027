import type { LabelHitBox, PaletteOverride, ProjectState, TemplateConfig, TemplateId } from '../types';

export const SIGNATURE_TEMPLATE_IDS = new Set<TemplateId>([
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
