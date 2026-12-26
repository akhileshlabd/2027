import QRCode from 'qrcode';
import type {
  FrameShape,
  LabelHitBox,
  PaletteOverride,
  PatternMode,
  ProjectState,
  TemplateConfig,
} from '../types';
import { resolvePalette, resolveTemplate } from './presets';
import { drawSignatureLabel, SIGNATURE_TEMPLATE_IDS } from './signatureThemes';

const MULTILINGUAL_FALLBACK =
  '"Noto Sans Devanagari", "Noto Sans Malayalam", "Noto Sans Tamil", "Noto Sans Arabic", "Noto Sans SC", system-ui, sans-serif';

const RTL_REGEX = /[\u0590-\u08FF]/;

function fontSpec(weight: string, px: number, family: string): string {
  return `${weight} ${px}px "${family}", ${MULTILINGUAL_FALLBACK}`;
}

function isRtlText(text: string): boolean {
  return RTL_REGEX.test(text);
}

export function buildSiblingProject(project: ProjectState): ProjectState {
  const sib = project.sibling;
  const tplId = sib.templateId === 'same' ? project.templateId : sib.templateId;
  return {
    ...project,
    templateId: tplId,
    paletteId: sib.templateId === 'same' ? project.paletteId : 'template',
    photo: {
      ...project.photo,
      dataUrl: sib.photoDataUrl || project.photo.dataUrl,
      panX: 0,
      panY: 0,
      zoom: 1.04,
      rotation: 0,
    },
    fields: {
      ...project.fields,
      name: sib.name || 'Sibling Name',
      className: sib.className || project.fields.className,
      section: sib.section || project.fields.section,
      rollNo: sib.rollNo || project.fields.rollNo,
      school: sib.school || project.fields.school,
    },
  };
}

const qrCache = new Map<string, HTMLCanvasElement>();

export async function getQrCanvas(text: string, darkColor: string): Promise<HTMLCanvasElement | null> {
  if (!text.trim()) return null;
  const key = `${text}|${darkColor}`;
  const hit = qrCache.get(key);
  if (hit) return hit;

  try {
    const c = document.createElement('canvas');
    await QRCode.toCanvas(c, text, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 360,
      color: { dark: darkColor, light: '#FFFFFF' },
    });
    if (qrCache.size > 20) qrCache.clear();
    qrCache.set(key, c);
    return c;
  } catch {
    return null;
  }
}

export function traceFramePath(
  ctx: CanvasRenderingContext2D,
  shape: FrameShape,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.beginPath();
  if (shape === 'circle') {
    const r = Math.min(rx, ry);
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'rounded' || shape === 'polaroid') {
    const rad = Math.min(rx, ry) * (shape === 'polaroid' ? 0.08 : 0.24);
    ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, rad);
  } else if (shape === 'squircle') {
    const r = Math.min(rx, ry);
    ctx.moveTo(cx, cy - r);
    ctx.bezierCurveTo(cx + r * 0.92, cy - r, cx + r, cy - r * 0.92, cx + r, cy);
    ctx.bezierCurveTo(cx + r, cy + r * 0.92, cx + r * 0.92, cy + r, cx, cy + r);
    ctx.bezierCurveTo(cx - r * 0.92, cy + r, cx - r, cy + r * 0.92, cx - r, cy);
    ctx.bezierCurveTo(cx - r, cy - r * 0.92, cx - r * 0.92, cy - r, cx, cy - r);
  } else if (shape === 'arch') {
    const w = rx * 2;
    const h = ry * 2;
    const topR = rx;
    const botR = Math.min(rx, ry) * 0.2;
    ctx.moveTo(cx - rx, cy + ry - botR);
    ctx.lineTo(cx - rx, cy - ry + topR);
    ctx.arc(cx, cy - ry + topR, topR, Math.PI, 0, false);
    ctx.lineTo(cx + rx, cy + ry - botR);
    ctx.quadraticCurveTo(cx + rx, cy + ry, cx + rx - botR, cy + ry);
    ctx.lineTo(cx - rx + botR, cy + ry);
    ctx.quadraticCurveTo(cx - rx, cy + ry, cx - rx, cy + ry - botR);
    void w;
    void h;
  } else if (shape === 'badge') {
    const w = rx;
    const h = ry;
    ctx.moveTo(cx, cy - h);
    ctx.quadraticCurveTo(cx + w * 0.95, cy - h * 0.92, cx + w * 0.95, cy - h * 0.35);
    ctx.quadraticCurveTo(cx + w * 0.95, cy + h * 0.56, cx, cy + h);
    ctx.quadraticCurveTo(cx - w * 0.95, cy + h * 0.56, cx - w * 0.95, cy - h * 0.35);
    ctx.quadraticCurveTo(cx - w * 0.95, cy - h * 0.92, cx, cy - h);
  } else if (shape === 'scallop') {
    const lobes = 12;
    const baseR = Math.min(rx, ry) * 0.92;
    const amp = Math.min(rx, ry) * 0.085;
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = baseR + Math.cos(a * lobes) * amp;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else if (shape === 'hexagon') {
    const r = Math.min(rx, ry);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else if (shape === 'heart') {
    const s = Math.min(rx, ry) * 0.98;
    ctx.moveTo(cx, cy + s * 0.88);
    ctx.bezierCurveTo(cx - s * 1.18, cy + s * 0.16, cx - s * 1.05, cy - s * 0.92, cx, cy - s * 0.34);
    ctx.bezierCurveTo(cx + s * 1.05, cy - s * 0.92, cx + s * 1.18, cy + s * 0.16, cx, cy + s * 0.88);
  }
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

function drawLeafSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  color: string,
  alpha = 0.85
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(10, -24, 30, -34);
  ctx.stroke();

  const leaves = [
    { lx: 8, ly: -12, a: -0.75, rw: 6, rh: 12 },
    { lx: 15, ly: -19, a: 0.45, rw: 6, rh: 13 },
    { lx: 22, ly: -26, a: -0.65, rw: 5.5, rh: 11 },
    { lx: 30, ly: -34, a: 0.15, rw: 5, rh: 11 },
  ];
  for (const lf of leaves) {
    ctx.save();
    ctx.translate(lf.lx, lf.ly);
    ctx.rotate(lf.a);
    ctx.beginPath();
    ctx.ellipse(0, -lf.rh * 0.5, lf.rw, lf.rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawPatternOverlay(
  ctx: CanvasRenderingContext2D,
  mode: PatternMode,
  isDark: boolean,
  w: number,
  h: number,
  mm: number
): void {
  if (mode === 'none' || mode === 'auto') return;
  ctx.save();
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(24,24,27,0.065)';
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(24,24,27,0.055)';
  ctx.lineWidth = Math.max(0.5, mm * 0.16);

  const step = mm * 4.2;
  if (mode === 'dots') {
    for (let y = step * 0.5; y < h; y += step) {
      for (let x = step * 0.5; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, mm * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (mode === 'grid') {
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (mode === 'stars') {
    for (let y = step; y < h; y += step * 1.9) {
      for (let x = step; x < w; x += step * 2.1) {
        drawFourPointStar(
          ctx,
          x + ((Math.round(y / step) % 2) * step),
          y,
          mm * 1.15,
          isDark ? '#FFFFFF' : '#6366F1',
          isDark ? 0.16 : 0.11
        );
      }
    }
  }
  ctx.restore();
}

function drawTemplateBackdrop(
  ctx: CanvasRenderingContext2D,
  tpl: TemplateConfig,
  pal: PaletteOverride,
  fullW: number,
  fullH: number,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  mm: number
): void {
  const cx = trimX + trimW / 2;
  const cy = trimY + trimH / 2;

  if (tpl.id === 'cosmic') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, pal.primary);
    grad.addColorStop(0.58, pal.secondary);
    grad.addColorStop(1, '#121033');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Nebula glows
    const g1 = ctx.createRadialGradient(trimX + trimW * 0.22, trimY + trimH * 0.25, 0, trimX + trimW * 0.22, trimY + trimH * 0.25, trimW * 0.5);
    g1.addColorStop(0, 'rgba(129,140,248,0.34)');
    g1.addColorStop(1, 'rgba(129,140,248,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, fullW, fullH);

    const g2 = ctx.createRadialGradient(trimX + trimW * 0.9, trimY + trimH * 0.85, 0, trimX + trimW * 0.9, trimY + trimH * 0.85, trimW * 0.42);
    g2.addColorStop(0, 'rgba(244,114,182,0.22)');
    g2.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, fullW, fullH);

    // Constellations & stars
    const stars = [
      [0.08, 0.14, 1.3], [0.16, 0.84, 0.9], [0.32, 0.09, 1.0],
      [0.54, 0.08, 0.8], [0.76, 0.14, 1.4], [0.92, 0.24, 1.0],
      [0.88, 0.72, 1.2], [0.94, 0.88, 0.8], [0.06, 0.52, 0.75],
      [0.42, 0.9, 1.0], [0.68, 0.89, 0.8],
    ];
    for (const [sx, sy, sr] of stars) {
      drawFourPointStar(ctx, trimX + trimW * sx, trimY + trimH * sy, mm * sr * 1.15, pal.accent, 0.85);
    }

    // Ringed planet top right
    const px = trimX + trimW * 0.89;
    const py = trimY + trimH * 0.18;
    const pr = Math.min(trimW, trimH) * 0.085;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.34);
    ctx.strokeStyle = 'rgba(251,191,36,0.65)';
    ctx.lineWidth = mm * 0.65;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.9, pr * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    const pg = ctx.createRadialGradient(-pr * 0.3, -pr * 0.3, pr * 0.1, 0, 0, pr);
    pg.addColorStop(0, '#FDE68A');
    pg.addColorStop(1, '#F97316');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Inner hairline accent frame
    ctx.strokeStyle = 'rgba(251,191,36,0.38)';
    ctx.lineWidth = mm * 0.38;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 1.8, trimW - mm * 3.6, trimH - mm * 3.6, mm * 2.8);
    ctx.stroke();
  } else if (tpl.id === 'pastel-rainbow') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, pal.primary);
    grad.addColorStop(0.55, '#FFFFFF');
    grad.addColorStop(1, pal.secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Rainbow arch bottom right corner
    const rx = trimX + trimW * 0.94;
    const ry = trimY + trimH * 0.98;
    const rBands = ['#F472B6', '#FDBA74', '#FDE047', '#86EFAC', '#7DD3FC'];
    rBands.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = mm * 1.35;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.min(trimW, trimH) * (0.44 - i * 0.045), Math.PI, Math.PI * 1.6);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Fluffy clouds
    const drawCloud = (x: number, y: number, sc: number) => {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(x, y, mm * 3.2 * sc, 0, Math.PI * 2);
      ctx.arc(x + mm * 2.8 * sc, y - mm * 1.2 * sc, mm * 2.6 * sc, 0, Math.PI * 2);
      ctx.arc(x + mm * 5.6 * sc, y, mm * 2.9 * sc, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(trimX + trimW * 0.08, trimY + trimH * 0.9, 1.0);
    drawCloud(trimX + trimW * 0.78, trimY + trimH * 0.11, 0.72);

    drawFourPointStar(ctx, trimX + trimW * 0.9, trimY + trimH * 0.18, mm * 1.5, pal.accent, 0.7);
    drawFourPointStar(ctx, trimX + trimW * 0.08, trimY + trimH * 0.14, mm * 1.2, '#FBBF24', 0.85);

    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = mm * 0.45;
    ctx.setLineDash([mm * 1.4, mm * 1.2]);
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 1.8, trimW - mm * 3.6, trimH - mm * 3.6, mm * 3);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  } else if (tpl.id === 'bauhaus') {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Bold left/top geometric blocks extending to bleed
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(0, 0, trimX + trimW * 0.24, trimY + trimH * 0.22);

    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(trimX + trimW * 0.96, trimY + trimH * 0.06, Math.min(trimW, trimH) * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(fullW, fullH);
    ctx.lineTo(trimX + trimW * 0.78, fullH);
    ctx.lineTo(fullW, trimY + trimH * 0.56);
    ctx.closePath();
    ctx.fill();

    // Crisp bottom ink stripe
    ctx.fillStyle = pal.ink;
    ctx.fillRect(0, trimY + trimH - mm * 2.1, fullW, fullH - (trimY + trimH - mm * 2.1));

    // Tiny geometric dots
    ctx.fillStyle = '#18181B';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(trimX + trimW * 0.87 + i * mm * 2.1, trimY + trimH * 0.14, mm * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tpl.id === 'safari') {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle organic top tint band
    ctx.fillStyle = pal.surfaceAlt;
    ctx.beginPath();
    ctx.ellipse(cx, 0, fullW * 0.72, trimY + trimH * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    drawLeafSprig(ctx, trimX + mm * 0.5, trimY + trimH - mm * 0.5, mm * 0.25, -0.15, pal.secondary, 0.28);
    drawLeafSprig(ctx, trimX + trimW - mm * 0.5, trimY + mm * 8, mm * 0.28, 2.35, pal.secondary, 0.24);
    drawLeafSprig(ctx, trimX + trimW - mm * 2, trimY + trimH - mm * 1, mm * 0.22, -1.35, pal.accent, 0.32);

    ctx.strokeStyle = pal.secondary;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = mm * 0.42;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.6, trimY + mm * 1.6, trimW - mm * 3.2, trimH - mm * 3.2, mm * 2.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (tpl.id === 'ocean') {
    const grad = ctx.createLinearGradient(0, 0, 0, fullH);
    grad.addColorStop(0, '#E0F7FF');
    grad.addColorStop(0.65, pal.primary);
    grad.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Layered rolling ocean waves along bottom extending into bleed
    const drawWave = (yRatio: number, amp: number, freq: number, phase: number, color: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      const baseY = trimY + trimH * yRatio;
      ctx.moveTo(0, fullH);
      for (let x = 0; x <= fullW; x += mm * 1.5) {
        const y = baseY + Math.sin((x / fullW) * Math.PI * 2 * freq + phase) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(fullW, fullH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawWave(0.84, mm * 1.9, 2.2, 0.4, '#38BDF8', 0.35);
    drawWave(0.91, mm * 1.5, 2.8, 1.9, pal.secondary, 0.55);

    // Rising bubbles
    const bubbles = [
      [0.9, 0.22, 1.8], [0.94, 0.32, 1.0], [0.85, 0.14, 0.9],
      [0.07, 0.16, 1.4], [0.12, 0.27, 0.8], [0.3, 0.88, 1.1],
    ];
    for (const [bx, by, br] of bubbles) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.strokeStyle = 'rgba(2,132,199,0.28)';
      ctx.lineWidth = mm * 0.28;
      ctx.beginPath();
      ctx.arc(trimX + trimW * bx, trimY + trimH * by, mm * br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Top nautical corner stripe
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, 0, fullW, trimY + mm * 1.4);
  } else if (tpl.id === 'dino-meadow') {
    const sky = ctx.createLinearGradient(0, 0, 0, fullH);
    sky.addColorStop(0, '#FEF9C3');
    sky.addColorStop(0.5, pal.primary);
    sky.addColorStop(1, '#DCFCE7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, fullW, fullH);

    // Rolling hills
    ctx.fillStyle = 'rgba(16,185,129,0.18)';
    ctx.beginPath();
    ctx.ellipse(trimX + trimW * 0.2, trimY + trimH * 1.08, trimW * 0.58, trimH * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(5,150,105,0.2)';
    ctx.beginPath();
    ctx.ellipse(trimX + trimW * 0.86, trimY + trimH * 1.05, trimW * 0.48, trimH * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute sun corner
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(trimX + trimW * 0.94, trimY + trimH * 0.1, mm * 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Minimalist geometric dino icon bottom-right
    ctx.save();
    ctx.translate(trimX + trimW * 0.91, trimY + trimH * 0.84);
    ctx.scale(mm * 0.18, mm * 0.18);
    ctx.fillStyle = pal.secondary;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2); // body
    ctx.fill();
    ctx.fillRect(8, -16, 6, 16); // neck
    ctx.beginPath();
    ctx.ellipse(14, -17, 7, 5, 0, 0, Math.PI * 2); // head
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-26, -4);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-7, 6, 4.5, 8);
    ctx.fillRect(4, 6, 4.5, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(16.5, -18, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tiny leaf confetti
    ctx.fillStyle = pal.secondary;
    ctx.globalAlpha = 0.25;
    const conf = [[0.08, 0.12], [0.82, 0.28], [0.68, 0.08], [0.46, 0.92]];
    for (const [fx, fy] of conf) {
      ctx.beginPath();
      ctx.ellipse(trimX + trimW * fx, trimY + trimH * fy, mm * 1.1, mm * 0.55, fx * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (tpl.id === 'royal-botanical') {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle ivory vignette
    const vg = ctx.createRadialGradient(cx, cy, trimW * 0.12, cx, cy, trimW * 0.72);
    vg.addColorStop(0, 'rgba(255,255,255,0.65)');
    vg.addColorStop(1, 'rgba(249,235,240,0.4)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, fullW, fullH);

    // Double gold-foil hairline frame
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = mm * 0.42;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 1.8, trimW - mm * 3.6, trimH - mm * 3.6, mm * 2.2);
    ctx.stroke();

    ctx.lineWidth = mm * 0.18;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 2.8, trimY + mm * 2.8, trimW - mm * 5.6, trimH - mm * 5.6, mm * 1.6);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Corner botanical sprigs
    drawLeafSprig(ctx, trimX + mm * 1.5, trimY + trimH - mm * 1.5, mm * 0.22, -0.2, pal.secondary, 0.45);
    drawLeafSprig(ctx, trimX + trimW - mm * 1.5, trimY + mm * 6, mm * 0.22, 2.3, pal.accent, 0.34);

    // Tiny corner diamonds
    const corners = [
      [trimX + mm * 1.8, trimY + mm * 1.8],
      [trimX + trimW - mm * 1.8, trimY + mm * 1.8],
      [trimX + mm * 1.8, trimY + trimH - mm * 1.8],
      [trimX + trimW - mm * 1.8, trimY + trimH - mm * 1.8],
    ];
    for (const [dx, dy] of corners) {
      drawFourPointStar(ctx, dx, dy, mm * 1.1, pal.secondary, 0.9);
    }
  } else if (tpl.id === 'sakura-bloom') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#FFF6F4');
    grad.addColorStop(0.55, pal.primary);
    grad.addColorStop(1, '#FCE7F3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle delicate branch sweeping from top-right
    ctx.save();
    ctx.strokeStyle = '#8D5B66';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = mm * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fullW, trimY + mm * 2);
    ctx.quadraticCurveTo(trimX + trimW * 0.78, trimY + mm * 10, trimX + trimW * 0.56, trimY + mm * 7.5);
    ctx.stroke();
    ctx.restore();

    // 5-petal sakura blossoms
    const drawBlossom = (bx: number, by: number, br: number, rot: number, alpha = 0.85) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.fillStyle = i % 2 === 0 ? '#F9A8D4' : '#FBCFE8';
        ctx.beginPath();
        ctx.ellipse(0, -br * 0.65, br * 0.38, br * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#BE4D72';
      ctx.beginPath();
      ctx.arc(0, 0, br * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawBlossom(trimX + trimW * 0.86, trimY + trimH * 0.14, mm * 3.1, 0.2, 0.85);
    drawBlossom(trimX + trimW * 0.72, trimY + trimH * 0.11, mm * 2.1, 0.8, 0.72);
    drawBlossom(trimX + trimW * 0.92, trimY + trimH * 0.82, mm * 2.8, 1.1, 0.65);
    drawBlossom(trimX + trimW * 0.08, trimY + trimH * 0.88, mm * 2.2, 0.4, 0.6);

    // Floating single petals
    ctx.fillStyle = '#F9A8D4';
    ctx.globalAlpha = 0.5;
    for (const [px, py, rot] of [[0.14, 0.12, 0.5], [0.5, 0.92, -0.7], [0.94, 0.46, 0.9]]) {
      ctx.save();
      ctx.translate(trimX + trimW * px, trimY + trimH * py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, mm * 1.15, mm * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = pal.secondary;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = mm * 0.35;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 1.8, trimW - mm * 3.6, trimH - mm * 3.6, mm * 2.8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (tpl.id === 'comic-boom') {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Soft pop-art sunburst rays from behind portrait
    ctx.save();
    const rx = trimX + trimW * 0.24;
    const ry = trimY + trimH * 0.5;
    const rayLen = Math.max(fullW, fullH) * 1.25;
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    for (let i = 0; i < 12; i++) {
      const a0 = (i * Math.PI * 2) / 12;
      const a1 = a0 + Math.PI / 12;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a0) * rayLen, ry + Math.sin(a0) * rayLen);
      ctx.lineTo(rx + Math.cos(a1) * rayLen, ry + Math.sin(a1) * rayLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ben-Day halftone dots corner
    ctx.fillStyle = 'rgba(239,68,68,0.22)';
    for (let y = trimY; y < fullH; y += mm * 3.2) {
      for (let x = trimX + trimW * 0.65; x < fullW; x += mm * 3.2) {
        const d = ((x - trimX) / trimW + (y - trimY) / trimH) * 0.45;
        ctx.beginPath();
        ctx.arc(x, y, mm * Math.min(0.95, 0.25 + d * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bold comic panel ink border
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = mm * 0.8;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.3, trimY + mm * 1.3, trimW - mm * 2.6, trimH - mm * 2.6, mm * 2.2);
    ctx.stroke();

    // Pop cyan triangle accent
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(fullW, 0);
    ctx.lineTo(trimX + trimW * 0.84, 0);
    ctx.lineTo(fullW, trimY + trimH * 0.34);
    ctx.closePath();
    ctx.fill();
  } else if (tpl.id === 'pixel-arcade') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#0B1120');
    grad.addColorStop(0.6, pal.primary);
    grad.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle crisp pixel grid
    ctx.strokeStyle = 'rgba(34,211,238,0.09)';
    ctx.lineWidth = Math.max(0.5, mm * 0.16);
    for (let x = 0; x < fullW; x += mm * 4.5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, fullH);
      ctx.stroke();
    }
    for (let y = 0; y < fullH; y += mm * 4.5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(fullW, y);
      ctx.stroke();
    }

    // Corner pixel staircase blocks
    const pxS = mm * 2.0;
    const drawBlocks = (bx: number, by: number, dirX: number, dirY: number) => {
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(bx, by, pxS, pxS);
      ctx.fillStyle = '#A3E635';
      ctx.fillRect(bx + dirX * pxS, by, pxS, pxS);
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(bx, by + dirY * pxS, pxS, pxS);
    };
    drawBlocks(trimX + mm * 1.4, trimY + mm * 1.4, 1, 1);
    drawBlocks(trimX + trimW - mm * 3.4, trimY + trimH - mm * 3.4, -1, -1);

    // Neon accent top/bottom bars
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(0, 0, fullW, trimY + mm * 1.0);
    ctx.fillStyle = '#A3E635';
    ctx.fillRect(0, trimY + trimH - mm * 1.0, fullW, fullH);
  } else if (tpl.id === 'all-star') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#091E33');
    grad.addColorStop(0.55, pal.primary);
    grad.addColorStop(1, '#173A63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Bold diagonal varsity stripes extending into bleed
    ctx.save();
    ctx.translate(trimX + trimW * 0.88, 0);
    ctx.rotate(0.42);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-mm * 1.5, -fullH * 0.3, mm * 4.5, fullH * 1.8);
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(mm * 3.8, -fullH * 0.3, mm * 2.0, fullH * 1.8);
    ctx.restore();

    // Crisp bottom stadium rule
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(0, trimY + trimH - mm * 2.2, fullW, mm * 0.9);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, trimY + trimH - mm * 1.1, fullW, fullH);

    // Gold stars
    drawFourPointStar(ctx, trimX + trimW * 0.08, trimY + trimH * 0.14, mm * 1.6, '#FBBF24', 0.9);
    drawFourPointStar(ctx, trimX + trimW * 0.14, trimY + trimH * 0.87, mm * 1.15, '#FBBF24', 0.7);
    drawFourPointStar(ctx, trimX + trimW * 0.82, trimY + trimH * 0.15, mm * 1.25, '#FFFFFF', 0.65);
  } else if (tpl.id === 'mermaid-pearl') {
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#E0F2FE');
    grad.addColorStop(0.5, '#F0FDFA');
    grad.addColorStop(1, '#EDE9FE');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Shimmering scalloped mermaid scales bottom band
    ctx.save();
    const r = mm * 4.2;
    for (let row = 0; row < 2; row++) {
      const y = trimY + trimH - mm * (1.2 + row * 3.1);
      const offset = row % 2 === 1 ? r : 0;
      for (let x = -r; x < fullW + r; x += r * 2) {
        ctx.fillStyle = row === 0 ? 'rgba(45,212,191,0.28)' : 'rgba(167,139,250,0.24)';
        ctx.beginPath();
        ctx.arc(x + offset, y, r, Math.PI, 0, false);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = mm * 0.35;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Iridescent pearls / bubbles
    for (const [bx, by, br] of [[0.92, 0.16, 2.2], [0.85, 0.25, 1.3], [0.08, 0.14, 1.6], [0.14, 0.84, 1.4]]) {
      const pg = ctx.createRadialGradient(
        trimX + trimW * bx - mm * br * 0.3,
        trimY + trimH * by - mm * br * 0.3,
        0,
        trimX + trimW * bx,
        trimY + trimH * by,
        mm * br
      );
      pg.addColorStop(0, '#FFFFFF');
      pg.addColorStop(0.65, 'rgba(251,207,232,0.85)');
      pg.addColorStop(1, 'rgba(167,139,250,0.45)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(trimX + trimW * bx, trimY + trimH * by, mm * br, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFourPointStar(ctx, trimX + trimW * 0.89, trimY + trimH * 0.13, mm * 1.4, '#FB7185', 0.72);
  } else if (tpl.id === 'builder-zone') {
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(30,41,59,0.065)';
    ctx.lineWidth = Math.max(0.5, mm * 0.16);
    for (let x = 0; x < fullW; x += mm * 5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, fullH);
      ctx.stroke();
    }
    for (let y = 0; y < fullH; y += mm * 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(fullW, y);
      ctx.stroke();
    }

    // Crisp diagonal hazard stripe along bottom edge
    ctx.save();
    const stripeH = mm * 3.0;
    const stripeY = trimY + trimH - stripeH;
    ctx.beginPath();
    ctx.rect(0, stripeY, fullW, fullH - stripeY);
    ctx.clip();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, stripeY, fullW, fullH - stripeY);
    ctx.fillStyle = '#1E293B';
    for (let x = -fullH; x < fullW + fullH; x += mm * 5.2) {
      ctx.beginPath();
      ctx.moveTo(x, fullH);
      ctx.lineTo(x + mm * 2.4, fullH);
      ctx.lineTo(x + mm * 4.4, stripeY);
      ctx.lineTo(x + mm * 2.0, stripeY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Minimalist geometric gear top-right
    const gx = trimX + trimW * 0.91;
    const gy = trimY + trimH * 0.16;
    const gr = mm * 2.8;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.fillStyle = 'rgba(30,41,59,0.16)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-gr * 0.25, -gr * 1.25, gr * 0.5, gr * 0.45);
    }
    ctx.beginPath();
    ctx.arc(0, 0, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(0, 0, gr * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clean top navy stripe
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, fullW, trimY + mm * 1.3);
  } else if (tpl.id === 'picnic-gingham') {
    // Charming Korean/European butter-cream gingham check border!
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, fullW, fullH);
    const cell = mm * 3.8;
    for (let y = 0; y < fullH; y += cell) {
      for (let x = 0; x < fullW; x += cell) {
        const rEven = Math.floor(y / cell) % 2 === 0;
        const cEven = Math.floor(x / cell) % 2 === 0;
        if (rEven && cEven) ctx.fillStyle = '#FEF3C7';
        else if (rEven || cEven) ctx.fillStyle = '#FDE68A';
        else ctx.fillStyle = '#F59E0B';
        ctx.globalAlpha = rEven || cEven ? 0.65 : 0.28;
        ctx.fillRect(x, y, cell, cell);
      }
    }
    ctx.globalAlpha = 1;

    // Crisp scalloped/rounded inner cream card
    ctx.save();
    ctx.shadowColor = 'rgba(120,53,15,0.12)';
    ctx.shadowBlur = mm * 1.8;
    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 3.2, trimY + mm * 3.2, trimW - mm * 6.4, trimH - mm * 6.4, mm * 3.0);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(217,119,6,0.35)';
    ctx.lineWidth = mm * 0.4;
    ctx.stroke();
    ctx.restore();
  } else if (tpl.id === 'holo-prism') {
    // Iridescent holographic pastel pearl sheen
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, '#E0E7FF');
    grad.addColorStop(0.32, '#FCE7F3');
    grad.addColorStop(0.66, '#CCFBF1');
    grad.addColorStop(1, '#FEF3C7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle geometric prism triangles
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.44)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(trimX + trimW * 0.42, 0);
    ctx.lineTo(0, trimY + trimH * 0.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(99,102,241,0.12)';
    ctx.beginPath();
    ctx.moveTo(fullW, fullH);
    ctx.lineTo(trimX + trimW * 0.56, fullH);
    ctx.lineTo(fullW, trimY + trimH * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Crisp translucent white glass inner frame
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = mm * 0.7;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 1.8, trimW - mm * 3.6, trimH - mm * 3.6, mm * 2.8);
    ctx.stroke();

    drawFourPointStar(ctx, trimX + trimW * 0.9, trimY + trimH * 0.15, mm * 1.6, '#FFFFFF', 0.92);
    drawFourPointStar(ctx, trimX + trimW * 0.09, trimY + trimH * 0.88, mm * 1.25, '#EC4899', 0.55);
  } else if (tpl.id === 'classic-crest') {
    // Formal Academic Crest — crisp ivory, double navy & gold border, corner flourishes
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle cream corner vignette
    const vig = ctx.createRadialGradient(cx, cy, trimW * 0.1, cx, cy, trimW * 0.72);
    vig.addColorStop(0, '#FFFFFF');
    vig.addColorStop(1, 'rgba(243,239,228,0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, fullW, fullH);

    // Top formal navy band
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(0, 0, fullW, trimY + mm * 2.1);

    // Outer navy hairline + inner gold hairline frame
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = mm * 0.45;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 2.8, trimW - mm * 3.6, trimH - mm * 4.6, mm * 1.6);
    ctx.stroke();

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = mm * 0.25;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 2.9, trimY + mm * 3.9, trimW - mm * 5.8, trimH - mm * 6.8, mm * 1.1);
    ctx.stroke();

    // Subtle shield watermark bottom-right
    ctx.save();
    ctx.translate(trimX + trimW * 0.91, trimY + trimH * 0.82);
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = pal.secondary;
    const sr = Math.min(trimW, trimH) * 0.12;
    ctx.beginPath();
    ctx.moveTo(0, -sr);
    ctx.quadraticCurveTo(sr, -sr * 0.9, sr, -sr * 0.25);
    ctx.quadraticCurveTo(sr, sr * 0.55, 0, sr);
    ctx.quadraticCurveTo(-sr, sr * 0.55, -sr, -sr * 0.25);
    ctx.quadraticCurveTo(-sr, -sr * 0.9, 0, -sr);
    ctx.fill();
    ctx.restore();

    // Corner gold diamonds
    for (const [dx, dy] of [
      [trimX + mm * 2.9, trimY + mm * 3.9],
      [trimX + trimW - mm * 2.9, trimY + mm * 3.9],
      [trimX + mm * 2.9, trimY + trimH - mm * 2.9],
      [trimX + trimW - mm * 2.9, trimY + trimH - mm * 2.9],
    ]) {
      drawFourPointStar(ctx, dx, dy, mm * 0.95, pal.accent, 0.95);
    }
  } else if (tpl.id === 'scholar-ledger') {
    // Classic ruled index-card school slip (prints super crisp on laser & inkjet!)
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Subtle blue ledger horizontal lines
    ctx.strokeStyle = 'rgba(37,99,235,0.12)';
    ctx.lineWidth = Math.max(0.5, mm * 0.18);
    for (let y = trimY + mm * 11; y < trimY + trimH - mm * 2; y += mm * 5.2) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(fullW, y);
      ctx.stroke();
    }

    // Classic crimson top margin rule (double)
    ctx.strokeStyle = pal.secondary;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = mm * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, trimY + mm * 2.0);
    ctx.lineTo(fullW, trimY + mm * 2.0);
    ctx.stroke();
    ctx.lineWidth = mm * 0.22;
    ctx.beginPath();
    ctx.moveTo(0, trimY + mm * 2.9);
    ctx.lineTo(fullW, trimY + mm * 2.9);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Outer thin slate border
    ctx.strokeStyle = 'rgba(30,41,59,0.2)';
    ctx.lineWidth = mm * 0.3;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 0.9, trimY + mm * 0.9, trimW - mm * 1.8, trimH - mm * 1.8, mm * 1.6);
    ctx.stroke();
  } else if (tpl.id === 'ribbon-banner') {
    // Heritage Ribbon — rich header bar + stitched vintage cream card
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Rich top band extending into bleed
    const bandH = trimY + mm * 2.6;
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(0, 0, fullW, bandH);

    // Warm gold hairline under banner
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, bandH, fullW, mm * 0.8);

    // Stitched dashed inner border
    ctx.strokeStyle = pal.secondary;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = mm * 0.34;
    ctx.setLineDash([mm * 1.8, mm * 1.2]);
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 1.8, trimY + mm * 4.4, trimW - mm * 3.6, trimH - mm * 6.2, mm * 2.0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Small bottom ribbon tail accent
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(0, trimY + trimH - mm * 1.6, fullW, fullH);
  } else if (tpl.id === 'clean-typo') {
    // Ultra-crisp Swiss Label (ideal for high-contrast bulk laser/inkjet!)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, fullW, fullH);

    // Thick architectural top-left rule
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(0, 0, trimX + mm * 2.2, fullH);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(trimX + mm * 2.2, 0, mm * 0.9, fullH);

    // Crisp hairline border
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = mm * 0.25;
    ctx.strokeRect(trimX + mm * 0.15, trimY + mm * 0.15, trimW - mm * 0.3, trimH - mm * 0.3);

    // Minimal corner register tick
    ctx.fillStyle = pal.accent;
    ctx.fillRect(trimX + trimW - mm * 5, trimY + mm * 1.8, mm * 3.2, mm * 0.7);
  } else if (SIGNATURE_TEMPLATE_IDS.has(tpl.id)) {
    // Clean color-matched fallback backdrop for mini tags & round bottle badges
    const grad = ctx.createLinearGradient(0, 0, fullW, fullH);
    grad.addColorStop(0, pal.surfaceAlt);
    grad.addColorStop(1, pal.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fullW, fullH);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = Math.max(0.8, mm * 0.45);
    ctx.strokeRect(trimX + mm * 0.6, trimY + mm * 0.6, trimW - mm * 1.2, trimH - mm * 1.2);
  } else {
    // Minimal Nordic Editorial
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, 0, fullW, fullH);

    // Crisp side accent bar extending into bleed
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, 0, trimX + mm * 2.8, fullH);

    // Subtle soft grid dots background on right half
    ctx.fillStyle = 'rgba(24,24,27,0.06)';
    for (let y = trimY + mm * 3.5; y < trimY + trimH - mm * 2; y += mm * 4) {
      for (let x = trimX + trimW * 0.56; x < trimX + trimW - mm * 2; x += mm * 4) {
        ctx.beginPath();
        ctx.arc(x, y, mm * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fine border
    ctx.strokeStyle = 'rgba(24,24,27,0.12)';
    ctx.lineWidth = mm * 0.26;
    ctx.beginPath();
    ctx.roundRect(trimX + mm * 0.2, trimY + mm * 0.2, trimW - mm * 0.4, trimH - mm * 0.4, mm * 1.8);
    ctx.stroke();
  }
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  initialPx: number,
  minPx: number,
  weight: string,
  family: string
): number {
  let size = initialPx;
  while (size > minPx) {
    ctx.font = fontSpec(weight, size, family);
    if (ctx.measureText(text).width <= maxW) break;
    size -= 0.7;
  }
  return Math.max(minPx, size);
}

function drawPortraitInFrame(
  ctx: CanvasRenderingContext2D,
  portraitCanvas: HTMLCanvasElement,
  project: ProjectState,
  pal: PaletteOverride,
  cx: number,
  cy: number,
  size: number,
  mm: number
): void {
  const { frame, stickerBorder, zoom, panX, panY, rotation, backdropColor, flipX } = project.photo;
  const rx = size * 0.5;
  const ry = frame === 'polaroid' ? size * 0.56 : size * 0.5;
  const borderPx = (stickerBorder / 10) * mm * 1.5;

  ctx.save();

  // Soft studio sticker drop shadow
  ctx.shadowColor = 'rgba(15,23,42,0.22)';
  ctx.shadowBlur = mm * 2.2;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = mm * 0.65;

  if (frame === 'polaroid') {
    const pad = mm * 1.3;
    const botPad = mm * 3.8;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(cx - rx - pad, cy - ry - pad, (rx + pad) * 2, ry * 2 + pad + botPad, mm * 1.4);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(24,24,27,0.1)';
    ctx.lineWidth = mm * 0.25;
    ctx.stroke();

    // Inner photo window
    const ix = cx - rx;
    const iy = cy - ry;
    const iw = rx * 2;
    const ih = ry * 1.78;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ix, iy, iw, ih, mm * 0.5);
    ctx.clip();
    ctx.fillStyle = backdropColor || '#F4F4F5';
    ctx.fillRect(ix, iy, iw, ih);

    ctx.translate(cx + (panX / 100) * rx, iy + ih / 2 + (panY / 100) * ry);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipX ? -zoom : zoom, zoom);
    ctx.drawImage(portraitCanvas, -rx, -rx, size, size);
    ctx.restore();

    // Cute tiny caption dot inside polaroid chin
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(cx, cy + ry + botPad * 0.22, mm * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Outer die-cut white vinyl ring / border
  if (borderPx > 0.1) {
    traceFramePath(ctx, frame, cx, cy, rx + borderPx, ry + borderPx);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }

  // Clip portrait
  ctx.save();
  traceFramePath(ctx, frame, cx, cy, rx, ry);
  ctx.fillStyle = backdropColor || '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();

  ctx.translate(cx + (panX / 100) * rx, cy + (panY / 100) * ry);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(flipX ? -zoom : zoom, zoom);
  ctx.drawImage(portraitCanvas, -rx, -ry, size, size);
  ctx.restore();

  // Crisp subtle accent hairline rim
  ctx.shadowColor = 'transparent';
  traceFramePath(ctx, frame, cx, cy, rx, ry);
  ctx.strokeStyle = pal.accent;
  ctx.globalAlpha = borderPx > 0 ? 0.55 : 0.78;
  ctx.lineWidth = Math.max(0.75, mm * 0.34);
  ctx.stroke();

  ctx.restore();
}

export interface DrawLabelOptions {
  project: ProjectState;
  portraitCanvas: HTMLCanvasElement | null;
  subjectText: string;
  labelWMm: number;
  labelHMm: number;
  bleedMm: number;
  pxPerMm: number;
  isRound?: boolean;
  cornerRadiusMm?: number;
  qrCanvas?: HTMLCanvasElement | null;
}

export function drawLabelToCanvas(
  canvas: HTMLCanvasElement,
  opts: DrawLabelOptions
): LabelHitBox[] {
  const hitBoxes: LabelHitBox[] = [];
  const { project, portraitCanvas, subjectText, labelWMm, labelHMm, bleedMm, pxPerMm, isRound, qrCanvas } = opts;
  const fullWMm = labelWMm + bleedMm * 2;
  const fullHMm = labelHMm + bleedMm * 2;
  const fullW = Math.max(1, Math.round(fullWMm * pxPerMm));
  const fullH = Math.max(1, Math.round(fullHMm * pxPerMm));

  if (canvas.width !== fullW) canvas.width = fullW;
  if (canvas.height !== fullH) canvas.height = fullH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return hitBoxes;

  const addHit = (region: LabelHitBox['region'], x: number, y: number, w: number, h: number) => {
    hitBoxes.push({ region, x: x / fullW, y: y / fullH, w: w / fullW, h: h / fullH });
  };

  ctx.clearRect(0, 0, fullW, fullH);
  const mm = pxPerMm;
  const trimX = bleedMm * mm;
  const trimY = bleedMm * mm;
  const trimW = labelWMm * mm;
  const trimH = labelHMm * mm;

  const tpl = resolveTemplate(project.templateId);
  const pal = resolvePalette(tpl, project.paletteId, project.customPalette);
  const displayFont = project.fontOverride === 'template' ? tpl.defaultFontDisplay : project.fontOverride;
  const bodyFont = project.fontOverride === 'template' ? tpl.defaultFontBody : project.fontOverride;
  const f = project.fields;
  const fs = f.fieldStyle;
  const fmtCap = (raw: string) => (fs.uppercaseCaptions ? raw.trim().toUpperCase() : raw.trim());
  const capColor =
    fs.captionColor === 'accent' ? pal.accent : fs.captionColor === 'ink' ? pal.ink : pal.muted;
  const chipRad = (h: number) =>
    fs.chipCorners === 'sharp' ? mm * 0.45 : fs.chipCorners === 'pill' ? h / 2 : mm * 1.4;
  const vScale = Math.max(0.8, Math.min(1.3, (fs.valueScale || 100) / 100));

  // Auto RTL direction support on Canvas for Arabic/Hebrew names
  const nameRtl = isRtlText(f.name);
  if ('direction' in ctx) {
    (ctx as CanvasRenderingContext2D & { direction?: string }).direction = nameRtl ? 'rtl' : 'ltr';
  }

  // Premium Signature themes (brush-splash & stitched cloud doodle layouts) on wide notebook slips
  if (SIGNATURE_TEMPLATE_IDS.has(tpl.id) && !isRound && labelHMm > 36 && labelWMm / labelHMm >= 1.35) {
    return drawSignatureLabel(ctx, {
      tpl,
      pal,
      project,
      portraitCanvas,
      subjectText,
      fullW,
      fullH,
      trimX,
      trimY,
      trimW,
      trimH,
      mm,
      qrCanvas,
    });
  }

  // Build ordered meta items from user's custom labels & order
  const rawMetaMap = {
    class: f.showClass && f.className.trim() ? { key: fmtCap(f.classLabel || 'Class'), val: f.className.trim() } : null,
    section: f.showSection && f.section.trim() ? { key: fmtCap(f.sectionLabel || 'Sec'), val: f.section.trim() } : null,
    roll: f.showRollNo && f.rollNo.trim() ? { key: fmtCap(f.rollLabel || 'ID'), val: f.rollNo.trim() } : null,
  };
  const metaItems: { key: string; val: string }[] = [];
  for (const k of fs.metaOrder) {
    const item = rawMetaMap[k];
    if (item) metaItems.push(item);
  }
  if (f.showExtra && f.extraValue.trim()) {
    metaItems.push({ key: fmtCap(f.extraLabel || 'Info'), val: f.extraValue.trim() });
  }

  // 1. Full bleed background artwork
  drawTemplateBackdrop(ctx, tpl, pal, fullW, fullH, trimX, trimY, trimW, trimH, mm);
  drawPatternOverlay(ctx, project.patternMode, tpl.isDark, fullW, fullH, mm);

  // Detect layout geometry: circular / square centered vs wide horizontal slip
  const aspect = labelWMm / labelHMm;
  const centeredMode = Boolean(isRound) || aspect < 1.25;

  if (centeredMode) {
    // Square / Round Badge Layout (perfect for lunchboxes, water bottles, circular die-cuts!)
    const pad = Math.min(trimW, trimH) * (isRound ? 0.13 : 0.09);
    const innerW = trimW - pad * 2;
    const cx = trimX + trimW / 2;
    let curY = trimY + pad * 0.9;

    // Optional year pill top
    if (f.showYear && f.year.trim()) {
      ctx.font = `800 ${Math.max(5, mm * 2.1)}px "${bodyFont}", sans-serif`;
      const yTxt = f.year.trim();
      const tw = ctx.measureText(yTxt).width + mm * 3.8;
      const ph = mm * 3.5;
      ctx.fillStyle = pal.badgeBg;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, curY, tw, ph, ph / 2);
      ctx.fill();
      ctx.fillStyle = pal.badgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(yTxt, cx, curY + ph / 2 + mm * 0.1);
      curY += ph + mm * 1.4;
    }

    // Portrait center
    if (f.showPhoto && portraitCanvas) {
      const pSize = Math.min(innerW * 0.62, trimH * 0.44);
      drawPortraitInFrame(ctx, portraitCanvas, project, pal, cx, curY + pSize / 2, pSize, mm);
      addHit('photo', cx - pSize / 2, curY, pSize, pSize);
      curY += pSize + mm * 2.1;
    }

    // Big Name
    const nameStr = f.name.trim() || 'Your Child Name';
    const namePx = fitText(ctx, nameStr, innerW, mm * 5.2, mm * 2.6, '700', displayFont);
    ctx.font = fontSpec('700', namePx, displayFont);
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(nameStr, cx, curY);
    addHit('name', cx - innerW / 2, curY, innerW, namePx * 1.15);
    curY += namePx * 1.15;

    // Meta line (uses user's custom captions, order, captions toggle & color!)
    const infoStartY = curY;
    if (metaItems.length > 0) {
      const metaParts = metaItems.map((m) => (fs.showCaptions && m.key ? `${m.key} ${m.val}` : m.val));
      const meta = metaParts.join(' • ');
      const mPx = fitText(ctx, meta, innerW, mm * 2.7 * vScale, mm * 1.55, '700', bodyFont);
      ctx.font = fontSpec('700', mPx, bodyFont);
      if (fs.chipStyle === 'solid') {
        const mw = Math.min(innerW, ctx.measureText(meta).width + mm * 4);
        const mh = mPx + mm * 1.8;
        ctx.fillStyle = pal.badgeBg;
        ctx.beginPath();
        ctx.roundRect(cx - mw / 2, curY, mw, mh, chipRad(mh));
        ctx.fill();
        ctx.fillStyle = pal.badgeText;
        ctx.textBaseline = 'middle';
        ctx.fillText(meta, cx, curY + mh / 2);
        curY += mh + mm * 1.2;
      } else if (fs.chipStyle === 'outline') {
        const mw = Math.min(innerW, ctx.measureText(meta).width + mm * 4);
        const mh = mPx + mm * 1.8;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = Math.max(0.6, mm * 0.28);
        ctx.beginPath();
        ctx.roundRect(cx - mw / 2, curY, mw, mh, chipRad(mh));
        ctx.stroke();
        ctx.fillStyle = fs.captionColor === 'ink' ? pal.ink : pal.accent;
        ctx.textBaseline = 'middle';
        ctx.fillText(meta, cx, curY + mh / 2);
        curY += mh + mm * 1.2;
      } else {
        ctx.fillStyle = fs.captionColor === 'ink' ? pal.ink : fs.captionColor === 'muted' ? pal.muted : pal.accent;
        ctx.fillText(meta, cx, curY);
        curY += mPx * 1.28;
      }
      addHit('meta', cx - innerW / 2, infoStartY, innerW, curY - infoStartY);
    }

    // Subject pill or school
    if (f.showSubject && subjectText.trim()) {
      const sPx = fitText(ctx, subjectText.trim(), innerW * 0.9, mm * 2.5, mm * 1.6, '800', bodyFont);
      ctx.font = `800 ${sPx}px "${bodyFont}", sans-serif`;
      const sw = ctx.measureText(subjectText.trim()).width + mm * 4;
      const sh = sPx + mm * 1.6;
      ctx.fillStyle = pal.surface;
      ctx.beginPath();
      ctx.roundRect(cx - sw / 2, curY, sw, sh, sh / 2);
      ctx.fill();
      ctx.fillStyle = pal.ink;
      ctx.textBaseline = 'middle';
      ctx.fillText(subjectText.trim(), cx, curY + sh / 2);
      curY += sh + mm * 1.2;
    }

    if (f.showSchool && f.school.trim() && curY + mm * 2.5 < trimY + trimH - pad * 0.5) {
      const sPx = fitText(ctx, f.school.trim(), innerW, mm * 2.1, mm * 1.4, '600', bodyFont);
      ctx.font = fontSpec('600', sPx, bodyFont);
      ctx.fillStyle = pal.muted;
      ctx.textBaseline = 'top';
      ctx.fillText(f.school.trim(), cx, curY);
      addHit('school', cx - innerW / 2, curY, innerW, sPx * 1.3);
    }
    return hitBoxes;
  }

  // Standard Wide Notebook / Binder / Pencil-Box Slip Layout
  const padX = Math.max(mm * 3.4, trimW * 0.048);
  const padY = Math.max(mm * 2.6, trimH * 0.075);
  const compact = labelHMm <= 36;
  const hasPhoto = f.showPhoto && Boolean(portraitCanvas);

  // Left portrait zone
  const portraitAreaW = hasPhoto ? Math.min(trimH * 0.72, trimW * 0.34) : 0;
  if (hasPhoto && portraitCanvas) {
    const pCx = trimX + padX + portraitAreaW / 2;
    const pCy = trimY + trimH * 0.5;
    const pSz = portraitAreaW * 0.94;
    drawPortraitInFrame(ctx, portraitCanvas, project, pal, pCx, pCy, pSz, mm);
    addHit('photo', pCx - pSz / 2, pCy - pSz / 2, pSz, pSz);
  }

  // Right typography & structured info panel
  const textX = trimX + padX + (hasPhoto ? portraitAreaW + Math.max(mm * 2.8, trimW * 0.042) : 0);
  const qrSize = f.showQr && qrCanvas && !compact ? Math.min(trimH * 0.27, mm * 12) : 0;
  const textW = trimX + trimW - padX - textX;

  let curY = trimY + padY;

  // Top header row: School badge / label + Year pill
  const topH = Math.max(mm * 3.4, trimH * 0.095);
  if (f.showYear && f.year.trim()) {
    const yStr = f.year.trim();
    const yFontPx = Math.max(mm * 1.7, topH * 0.58);
    ctx.font = fontSpec('800', yFontPx, bodyFont);
    const pillW = ctx.measureText(yStr).width + mm * 3.2;
    const pillX = textX + textW - pillW;
    ctx.fillStyle = pal.badgeBg;
    ctx.beginPath();
    ctx.roundRect(pillX, curY, pillW, topH, topH / 2);
    ctx.fill();
    ctx.fillStyle = pal.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(yStr, pillX + pillW / 2, curY + topH / 2 + mm * 0.08);

    if (f.showSchool && f.school.trim()) {
      const sMaxW = Math.max(mm * 10, pillX - textX - mm * 2);
      const schPx = fitText(ctx, f.school.trim().toUpperCase(), sMaxW, Math.max(mm * 1.7, topH * 0.52), mm * 1.35, '800', bodyFont);
      ctx.font = fontSpec('800', schPx, bodyFont);
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.school.trim().toUpperCase(), textX, curY + topH / 2);
      addHit('school', textX, curY, sMaxW, topH);
    }
    curY += topH + mm * (compact ? 0.8 : 1.5);
  } else if (f.showSchool && f.school.trim()) {
    const schPx = fitText(ctx, f.school.trim().toUpperCase(), textW, Math.max(mm * 1.8, topH * 0.55), mm * 1.4, '800', bodyFont);
    ctx.font = fontSpec('800', schPx, bodyFont);
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(f.school.trim().toUpperCase(), textX, curY);
    addHit('school', textX, curY, textW, schPx * 1.2);
    curY += schPx + mm * (compact ? 0.9 : 1.6);
  }

  // Hero Student Name
  const nameStr = f.name.trim() || 'Your Child Name';
  const targetNamePx = compact ? trimH * 0.24 : trimH * 0.17;
  const namePx = fitText(ctx, nameStr, textW, targetNamePx, mm * 2.8, '700', displayFont);
  ctx.font = fontSpec('700', namePx, displayFont);
  ctx.fillStyle = pal.ink;
  ctx.textAlign = nameRtl ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(nameStr, nameRtl ? textX + textW : textX, curY);
  addHit('name', textX, curY, textW, namePx * 1.15);
  curY += namePx + mm * (compact ? 1.1 : 1.8);

  // Subtle decorative divider bar under name
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.roundRect(textX, curY, Math.min(textW * 0.34, mm * 18), Math.max(0.8, mm * 0.65), mm * 0.4);
  ctx.fill();
  curY += Math.max(mm * 1.6, trimH * 0.045);

  // Helper to paint a single customizable field chip
  const drawChipSurface = (x: number, y: number, w: number, h: number) => {
    const r = chipRad(h);
    if (fs.chipStyle === 'card') {
      ctx.fillStyle = pal.surface;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
      ctx.strokeStyle = tpl.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(24,24,27,0.1)';
      ctx.lineWidth = Math.max(0.5, mm * 0.22);
      ctx.stroke();
    } else if (fs.chipStyle === 'outline') {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = Math.max(0.6, mm * 0.3);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.stroke();
    } else if (fs.chipStyle === 'solid') {
      ctx.fillStyle = pal.badgeBg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    } else if (fs.chipStyle === 'underline') {
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = Math.max(0.6, mm * 0.32);
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  };

  const chipTextInk = fs.chipStyle === 'solid' ? pal.badgeText : pal.ink;
  const chipCapInk = fs.chipStyle === 'solid' ? pal.badgeText : capColor;

  // Structured Info Fields (custom captions, order, style, layout, captions toggle)
  const infoAvailW = textW - (qrSize > 0 ? qrSize + mm * 2.2 : 0);

  const infoStartY = curY;
  if (metaItems.length > 0) {
    if (fs.chipLayout === 'inline') {
      const stripH = compact ? mm * 4.8 : Math.min(mm * 6.8, trimH * 0.14);
      const inlineStr = metaItems
        .map((it) => (fs.showCaptions && it.key ? `${it.key}: ${it.val}` : it.val))
        .join('   •   ');
      ctx.save();
      drawChipSurface(textX, curY, infoAvailW, stripH);
      const padIn = fs.chipStyle === 'minimal' || fs.chipStyle === 'underline' ? 0 : mm * 1.8;
      const iPx = fitText(ctx, inlineStr, infoAvailW - padIn * 2, Math.max(mm * 1.8, stripH * 0.45 * vScale), mm * 1.35, '800', bodyFont);
      ctx.font = `800 ${iPx}px "${bodyFont}", sans-serif`;
      ctx.fillStyle = chipTextInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(inlineStr, textX + padIn, curY + stripH / 2 + mm * 0.05);
      ctx.restore();
      curY += stripH + mm * (compact ? 1.0 : 1.7);
    } else if (fs.chipLayout === 'stacked' && metaItems.length >= 2) {
      const cols = 2;
      const rows = Math.ceil(metaItems.length / cols);
      const gapX = mm * 1.6;
      const gapY = mm * 1.2;
      const chipW = (infoAvailW - gapX) / cols;
      const chipH = compact ? mm * 4.2 : Math.min(mm * 5.6, (trimH * 0.25) / rows);
      metaItems.forEach((item, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = textX + c * (chipW + gapX);
        const y = curY + r * (chipH + gapY);
        ctx.save();
        drawChipSurface(x, y, chipW, chipH);
        const padL = fs.chipStyle === 'minimal' || fs.chipStyle === 'underline' ? 0 : mm * 1.4;
        const displayStr = fs.showCaptions && item.key ? `${item.key}: ${item.val}` : item.val;
        const vPx = fitText(ctx, displayStr, chipW - padL * 2, Math.max(mm * 1.7, chipH * 0.48 * vScale), mm * 1.3, '800', bodyFont);
        ctx.font = `800 ${vPx}px "${bodyFont}", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        if (fs.showCaptions && item.key) {
          ctx.fillStyle = chipCapInk;
          if (fs.chipStyle === 'solid') ctx.globalAlpha = 0.85;
          const capText = `${item.key} `;
          ctx.fillText(capText, x + padL, y + chipH / 2);
          const kw = ctx.measureText(capText).width;
          ctx.globalAlpha = 1;
          ctx.fillStyle = chipTextInk;
          ctx.fillText(item.val, x + padL + kw, y + chipH / 2);
        } else {
          ctx.fillStyle = chipTextInk;
          ctx.fillText(item.val, x + padL, y + chipH / 2);
        }
        ctx.restore();
      });
      curY += rows * chipH + (rows - 1) * gapY + mm * (compact ? 1.0 : 1.5);
    } else {
      // Side-by-side row cards (classic studio layout)
      const gap = mm * 1.5;
      const chipH = compact
        ? mm * 5.0
        : fs.showCaptions
          ? Math.min(mm * 8.4, trimH * 0.175)
          : Math.min(mm * 6.8, trimH * 0.14);
      const chipW = (infoAvailW - gap * (metaItems.length - 1)) / metaItems.length;

      metaItems.forEach((item, i) => {
        const x = textX + i * (chipW + gap);
        ctx.save();
        drawChipSurface(x, curY, chipW, chipH);
        const padL = fs.chipStyle === 'minimal' || fs.chipStyle === 'underline' ? 0 : mm * 1.45;
        const innerChipW = Math.max(mm * 4, chipW - padL * 2);

        if (fs.showCaptions && item.key) {
          const kPx = fitText(ctx, item.key, innerChipW, Math.max(mm * 1.25, chipH * 0.25), mm * 1.05, '800', bodyFont);
          ctx.font = `800 ${kPx}px "${bodyFont}", sans-serif`;
          ctx.fillStyle = chipCapInk;
          if (fs.chipStyle === 'solid') ctx.globalAlpha = 0.85;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(item.key, x + padL, curY + chipH * 0.13);
          ctx.globalAlpha = 1;

          const vPx = fitText(ctx, item.val, innerChipW, Math.max(mm * 1.9, chipH * 0.42 * vScale), mm * 1.4, '800', bodyFont);
          ctx.font = `800 ${vPx}px "${bodyFont}", sans-serif`;
          ctx.fillStyle = chipTextInk;
          ctx.textBaseline = 'bottom';
          ctx.fillText(item.val, x + padL, curY + chipH - chipH * 0.11);
        } else {
          const vPx = fitText(ctx, item.val, innerChipW, Math.max(mm * 2.1, chipH * 0.5 * vScale), mm * 1.45, '800', bodyFont);
          ctx.font = `800 ${vPx}px "${bodyFont}", sans-serif`;
          ctx.fillStyle = chipTextInk;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.val, x + padL, curY + chipH / 2);
        }
        ctx.restore();
      });
      curY += chipH + mm * (compact ? 1.1 : 1.7);
    }
    addHit('meta', textX, infoStartY, infoAvailW, curY - infoStartY);
  }

  // Subject Row (either filled with single/list subject OR crisp ruled write-in box!)
  if (f.showSubject && curY + mm * 4.5 <= trimY + trimH - padY * 0.45) {
    const subH = compact ? mm * 5.2 : Math.min(mm * 8.4, Math.max(mm * 5.8, trimY + trimH - padY - curY - (f.showPhone && f.phone.trim() ? mm * 4.2 : 0)));
    ctx.save();
    if (fs.chipStyle === 'outline') {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = Math.max(0.55, mm * 0.28);
      ctx.beginPath();
      ctx.roundRect(textX, curY, infoAvailW, subH, chipRad(subH));
      ctx.stroke();
    } else if (fs.chipStyle === 'underline') {
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = Math.max(0.55, mm * 0.3);
      ctx.beginPath();
      ctx.moveTo(textX, curY + subH);
      ctx.lineTo(textX + infoAvailW, curY + subH);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fs.chipStyle !== 'minimal') {
      ctx.fillStyle = pal.surface;
      ctx.beginPath();
      ctx.roundRect(textX, curY, infoAvailW, subH, chipRad(subH));
      ctx.fill();
      ctx.strokeStyle = tpl.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(24,24,27,0.1)';
      ctx.lineWidth = Math.max(0.5, mm * 0.22);
      ctx.stroke();
    }

    const padS = fs.chipStyle === 'minimal' || fs.chipStyle === 'underline' ? 0 : mm * 1.7;
    const lblText = fs.showCaptions ? fmtCap(f.subjectLabel || 'Subject') : '';
    let lblW = 0;
    if (lblText) {
      const lblPx = Math.max(mm * 1.35, subH * 0.28);
      ctx.font = `800 ${lblPx}px "${bodyFont}", sans-serif`;
      ctx.fillStyle = capColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(lblText, textX + padS, curY + subH / 2);
      lblW = ctx.measureText(lblText).width + mm * 2.4;
    }

    const valStartX = textX + padS + lblW;
    const valMaxW = infoAvailW - padS * 2 - lblW;

    if (subjectText.trim()) {
      const sPx = fitText(ctx, subjectText.trim(), valMaxW, Math.max(mm * 2.1, subH * 0.46 * vScale), mm * 1.5, '700', bodyFont);
      ctx.font = `700 ${sPx}px "${bodyFont}", sans-serif`;
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(subjectText.trim(), valStartX, curY + subH / 2);
    } else if (fs.chipStyle !== 'underline') {
      // Crisp dotted handwriting line for parents/kids to write any subject with pen!
      ctx.strokeStyle = tpl.isDark ? 'rgba(255,255,255,0.45)' : 'rgba(24,24,27,0.28)';
      ctx.lineWidth = Math.max(0.5, mm * 0.26);
      ctx.setLineDash([mm * 0.8, mm * 0.85]);
      ctx.beginPath();
      ctx.moveTo(valStartX, curY + subH * 0.68);
      ctx.lineTo(textX + infoAvailW - padS, curY + subH * 0.68);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    addHit('subject', textX, curY, infoAvailW, subH);
    ctx.restore();
    curY += subH + mm * 1.4;
  }

  // Optional parent phone line at bottom
  if (f.showPhone && f.phone.trim() && curY + mm * 2.4 <= trimY + trimH - padY * 0.35) {
    const phonePrefix = fs.showCaptions && f.phoneLabel.trim() ? `${fmtCap(f.phoneLabel)}: ` : '';
    const pTxt = `${phonePrefix}${f.phone.trim()}`;
    const pPx = fitText(ctx, pTxt, infoAvailW, mm * 2.25 * Math.min(1.15, vScale), mm * 1.35, '700', bodyFont);
    ctx.font = fontSpec('700', pPx, bodyFont);
    ctx.fillStyle = capColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(pTxt, textX, curY);
    addHit('phone', textX, curY, infoAvailW, pPx * 1.25);
  }

  // Optional Lost-and-Found QR code on bottom right
  if (qrSize > 0 && qrCanvas) {
    const qx = textX + textW - qrSize;
    const qy = trimY + trimH - padY - qrSize;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(qx - mm * 0.7, qy - mm * 0.7, qrSize + mm * 1.4, qrSize + mm * 1.4, mm * 1.2);
    ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, qx, qy, qrSize, qrSize);
    ctx.restore();
  }
  return hitBoxes;
}

export function buildQrPayload(project: ProjectState): string {
  const f = project.fields;
  if (f.qrMode === 'custom') {
    return (f.qrCustomValue || '').trim();
  }
  const parts = [
    f.name.trim(),
    f.showClass && f.className.trim() ? `${f.classLabel || 'Class'}: ${f.className.trim()}` : '',
    f.showSection && f.section.trim() ? `${f.sectionLabel || 'Sec'}: ${f.section.trim()}` : '',
    f.showRollNo && f.rollNo.trim() ? `${f.rollLabel || 'ID'}: ${f.rollNo.trim()}` : '',
    f.showExtra && f.extraValue.trim() ? `${f.extraLabel || 'Info'}: ${f.extraValue.trim()}` : '',
    f.showSchool && f.school.trim() ? f.school.trim() : '',
    f.phone.trim() ? `${f.phoneLabel || 'Tel'}: ${f.phone.trim()}` : '',
  ].filter(Boolean);
  return parts.join(' | ');
}
