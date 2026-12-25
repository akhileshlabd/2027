import type { ComputedLayout, SheetSettings } from '../types';
import { computeSheetLayout } from './sheetLayout';

export interface ComboItemSlot {
  kind: 'notebook' | 'mini' | 'round';
  labelW: number; // mm trim
  labelH: number; // mm trim
  bleedMm: number;
  cornerRadiusMm: number;
  isRound: boolean;
  trimX: number; // mm from sheet left
  trimY: number; // mm from sheet top
  siblingIndex: 0 | 1;
}

export interface ComboLayout {
  sheetW: number;
  sheetH: number;
  orientationUsed: 'portrait' | 'landscape';
  slots: ComboItemSlot[];
  notebookCount: number;
  miniCount: number;
  roundCount: number;
  efficiencyPct: number;
  fits: boolean;
}

// Packs a mixed-size school kit onto ONE print sheet:
// Row strip(s) of Large Notebook Slips (90x50) + Slim Pencil/Bottle Tags (65x30) + Round Badges (50mm)
export function computeComboLayout(sheet: SheetSettings, hasSibling: boolean): ComboLayout {
  const base: ComputedLayout = computeSheetLayout(sheet);
  const sheetW = base.sheetW;
  const sheetH = base.sheetH;
  const mTop = Math.max(3, sheet.marginTopMm);
  const mBot = Math.max(6, sheet.marginBottomMm);
  const mLeft = Math.max(3, sheet.marginLeftMm);
  const mRight = Math.max(3, sheet.marginRightMm);
  const bleed = Math.max(0, Math.min(3, sheet.bleedMm));
  const gap = Math.max(1.5, Math.min(10, sheet.gapXMm));

  const usableW = Math.max(0, sheetW - mLeft - mRight);
  const usableH = Math.max(0, sheetH - mTop - mBot);

  const slots: ComboItemSlot[] = [];
  let cursorY = mTop;

  const packRow = (
    kind: 'notebook' | 'mini' | 'round',
    w: number,
    h: number,
    cornerRadiusMm: number,
    isRound: boolean
  ): boolean => {
    const cellW = w + bleed * 2;
    const cellH = h + bleed * 2;
    if (cursorY + cellH > mTop + usableH + 0.01) return false;
    const cols = Math.floor((usableW + gap) / (cellW + gap));
    if (cols < 1) return false;

    const totalW = cols * cellW + (cols - 1) * gap;
    const startX = mLeft + (usableW - totalW) / 2 + bleed;

    for (let c = 0; c < cols; c++) {
      slots.push({
        kind,
        labelW: w,
        labelH: h,
        bleedMm: bleed,
        cornerRadiusMm,
        isRound,
        trimX: startX + c * (cellW + gap),
        trimY: cursorY + bleed,
        siblingIndex: 0,
      });
    }
    cursorY += cellH + gap;
    return true;
  };

  // Small kiosk sheets (e.g. 4x6 / 5x7): compact mix
  if (Math.min(sheetW, sheetH) < 140) {
    packRow('notebook', 80, 45, 3.5, false);
    packRow('mini', 65, 30, 3, false);
    packRow('round', 45, 45, 22.5, true);
  } else {
    // Full school kit ratio: ~45% notebooks, ~30% mini tags, ~25% round badges
    const nbTargetRows = Math.max(1, Math.round((usableH * 0.45) / (50 + bleed * 2 + gap)));
    for (let i = 0; i < nbTargetRows; i++) {
      if (!packRow('notebook', 90, 50, 4, false)) break;
    }
    const miniTargetRows = Math.max(1, Math.round((usableH * 0.28) / (30 + bleed * 2 + gap)));
    for (let i = 0; i < miniTargetRows; i++) {
      if (!packRow('mini', 65, 30, 3, false)) break;
    }
    // Fill remaining vertical room with round lunchbox badges, then mini tags if tight
    while (packRow('round', 50, 50, 25, true)) {
      // keep packing round rows
    }
    while (packRow('mini', 65, 30, 3, false)) {
      // top up any leftover thin strip with pencil/bottle tags
    }
  }

  // Assign alternating 50/50 split per type when Sibling Mode is active
  if (hasSibling) {
    const typeCounters = { notebook: 0, mini: 0, round: 0 };
    const typeTotals = {
      notebook: slots.filter((s) => s.kind === 'notebook').length,
      mini: slots.filter((s) => s.kind === 'mini').length,
      round: slots.filter((s) => s.kind === 'round').length,
    };
    for (const sl of slots) {
      const idx = typeCounters[sl.kind]++;
      sl.siblingIndex = idx < Math.ceil(typeTotals[sl.kind] / 2) ? 0 : 1;
    }
  }

  const areaUsed = slots.reduce((acc, s) => acc + s.labelW * s.labelH, 0);
  const sheetArea = sheetW * sheetH;

  return {
    sheetW,
    sheetH,
    orientationUsed: base.orientationUsed,
    slots,
    notebookCount: slots.filter((s) => s.kind === 'notebook').length,
    miniCount: slots.filter((s) => s.kind === 'mini').length,
    roundCount: slots.filter((s) => s.kind === 'round').length,
    efficiencyPct: sheetArea > 0 ? Math.min(100, (areaUsed / sheetArea) * 100) : 0,
    fits: slots.length > 0,
  };
}
