import type { ComputedLayout, SheetSettings, Unit } from '../types';
import { SHEET_SIZE_PRESETS } from './presets';

export const MM_PER_INCH = 25.4;
export const PT_PER_MM = 72 / MM_PER_INCH;

export function toMm(value: number, unit: Unit): number {
  if (!Number.isFinite(value)) return 0;
  if (unit === 'cm') return value * 10;
  if (unit === 'in') return value * MM_PER_INCH;
  return value;
}

export function fromMm(mm: number, unit: Unit): number {
  if (unit === 'cm') return Number((mm / 10).toFixed(2));
  if (unit === 'in') return Number((mm / MM_PER_INCH).toFixed(3));
  return Number(mm.toFixed(1));
}

export function formatMm(mm: number, unit: Unit = 'mm'): string {
  if (unit === 'in') return `${(mm / MM_PER_INCH).toFixed(2)} in`;
  if (unit === 'cm') return `${(mm / 10).toFixed(1)} cm`;
  return `${Number.isInteger(mm) ? mm : mm.toFixed(1)} mm`;
}

export function parseSubjectList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function solveGrid(
  sheetW: number,
  sheetH: number,
  orientationUsed: 'portrait' | 'landscape',
  s: SheetSettings
): ComputedLayout {
  const labelW = Math.max(15, Math.min(280, toMm(s.labelWidth, s.labelUnit)));
  const labelH = Math.max(12, Math.min(280, toMm(s.labelHeight, s.labelUnit)));
  const bleedMm = Math.max(0, Math.min(5, s.bleedMm));
  const gapX = Math.max(0, Math.min(30, s.gapXMm));
  const gapY = Math.max(0, Math.min(30, s.gapYMm));

  const mTop = Math.max(0, s.marginTopMm);
  const mBottom = Math.max(0, s.marginBottomMm);
  const mLeft = Math.max(0, s.marginLeftMm);
  const mRight = Math.max(0, s.marginRightMm);

  const cellW = labelW + bleedMm * 2;
  const cellH = labelH + bleedMm * 2;

  const usableW = Math.max(0, sheetW - mLeft - mRight);
  const usableH = Math.max(0, sheetH - mTop - mBottom);

  let cols = s.autoPack
    ? Math.floor((usableW + gapX) / (cellW + gapX))
    : Math.max(1, Math.floor(s.manualCols));
  let rows = s.autoPack
    ? Math.floor((usableH + gapY) / (cellH + gapY))
    : Math.max(1, Math.floor(s.manualRows));

  // If autoPack finds 0 because gap exceeds margin subtly, check exact single fit
  if (s.autoPack && cols < 1 && usableW >= cellW) cols = 1;
  if (s.autoPack && rows < 1 && usableH >= cellH) rows = 1;

  const totalUsedW = cols > 0 ? cols * cellW + (cols - 1) * gapX : 0;
  const totalUsedH = rows > 0 ? rows * cellH + (rows - 1) * gapY : 0;

  const fits = cols >= 1 && rows >= 1 && totalUsedW <= sheetW && totalUsedH <= sheetH;

  const safeCols = Math.max(0, cols);
  const safeRows = Math.max(0, rows);

  // Origin of the first cell's TRIM box (offset inside bleed)
  const gridLeft = s.centerGrid
    ? mLeft + (usableW - totalUsedW) / 2
    : mLeft;
  const gridTop = s.centerGrid
    ? mTop + (usableH - totalUsedH) / 2
    : mTop;

  const startX = gridLeft + bleedMm;
  const startY = gridTop + bleedMm;

  const sheetArea = sheetW * sheetH;
  const labelsArea = safeCols * safeRows * labelW * labelH;
  const efficiencyPct = sheetArea > 0 ? Math.min(100, (labelsArea / sheetArea) * 100) : 0;

  return {
    sheetW,
    sheetH,
    orientationUsed,
    labelW,
    labelH,
    bleedMm,
    cellW,
    cellH,
    cols: safeCols,
    rows: safeRows,
    count: safeCols * safeRows,
    gapX,
    gapY,
    startX,
    startY,
    efficiencyPct,
    fits,
  };
}

export function getRawSheetSizeMm(s: SheetSettings): { w: number; h: number; name: string } {
  if (s.presetId === 'custom') {
    const w = Math.max(40, Math.min(1200, toMm(s.customWidth, s.customUnit)));
    const h = Math.max(40, Math.min(1600, toMm(s.customHeight, s.customUnit)));
    return { w, h, name: 'Custom Sheet' };
  }
  const preset = SHEET_SIZE_PRESETS.find((p) => p.id === s.presetId) ?? SHEET_SIZE_PRESETS[0];
  return { w: preset.widthMm, h: preset.heightMm, name: preset.name };
}

export function computeSheetLayout(s: SheetSettings): ComputedLayout {
  const raw = getRawSheetSizeMm(s);
  const shortSide = Math.min(raw.w, raw.h);
  const longSide = Math.max(raw.w, raw.h);

  if (s.orientation === 'portrait') {
    return solveGrid(shortSide, longSide, 'portrait', s);
  }
  if (s.orientation === 'landscape') {
    return solveGrid(longSide, shortSide, 'landscape', s);
  }

  const portrait = solveGrid(shortSide, longSide, 'portrait', s);
  const landscape = solveGrid(longSide, shortSide, 'landscape', s);

  if (landscape.count > portrait.count) return landscape;
  if (portrait.count > landscape.count) return portrait;
  // Tie-break: prefer landscape if label is wider than tall, else portrait
  return landscape.efficiencyPct >= portrait.efficiencyPct ? portrait : landscape;
}

export function getSlotSubjectList(
  subjectMode: 'blank' | 'single' | 'list',
  singleSubject: string,
  subjectListRaw: string,
  copiesMode: 'fill-sheet' | 'subject-list',
  perSheetCount: number
): string[][] {
  const safeCount = Math.max(1, perSheetCount);

  if (copiesMode === 'subject-list' && subjectMode === 'list') {
    const items = parseSubjectList(subjectListRaw);
    if (items.length === 0) return [Array.from({ length: safeCount }, () => '')];
    const pages: string[][] = [];
    for (let i = 0; i < items.length; i += safeCount) {
      const slice = items.slice(i, i + safeCount);
      pages.push(slice);
    }
    return pages;
  }

  if (subjectMode === 'list') {
    const items = parseSubjectList(subjectListRaw);
    if (items.length > 0) {
      return [Array.from({ length: safeCount }, (_, i) => items[i % items.length])];
    }
  }

  if (subjectMode === 'single') {
    return [Array.from({ length: safeCount }, () => singleSubject)];
  }

  return [Array.from({ length: safeCount }, () => '')];
}
