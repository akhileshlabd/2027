import type { BulkSettings, BulkStudentRow, ComputedLayout, ProjectState } from '../types';
import { buildQrPayload, buildSiblingProject, drawLabelToCanvas, getQrCanvas } from './labelCanvas';
import { loadImage, renderStylizedPortrait } from './photoEffects';
import { computeComboLayout } from './comboLayout';
import { expandBulkSlips } from './bulkCsv';
import { PT_PER_MM, formatMm, getRawSheetSizeMm, getSlotSubjectList } from './sheetLayout';

export function buildBulkSlipProject(
  base: ProjectState,
  bulk: BulkSettings,
  row: BulkStudentRow,
  subjectText: string
): ProjectState {
  const schoolVal =
    bulk.useGlobalSchool && bulk.globalSchool.trim()
      ? bulk.globalSchool.trim()
      : row.school || base.fields.school;
  const yearVal =
    bulk.useGlobalYear && bulk.globalYear.trim()
      ? bulk.globalYear.trim()
      : row.year || base.fields.year;

  return {
    ...base,
    fields: {
      ...base.fields,
      showPhoto: false, // School Bulk Mode is strictly photo-free
      name: row.name,
      className: row.className,
      section: row.section,
      rollNo: row.rollNo,
      school: schoolVal,
      phone: row.phone || '',
      showPhone: Boolean(base.fields.showPhone && row.phone.trim()),
      year: yearVal,
      extraValue: row.extra || '',
      showExtra: Boolean(base.fields.showExtra || row.extra.trim()),
      subject: subjectText,
      subjectMode: subjectText ? 'single' : 'blank',
    },
  };
}

async function yieldToMain(): Promise<void> {
  if ('scheduler' in window && typeof (window as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler?.yield === 'function') {
    await (window as unknown as { scheduler: { yield: () => Promise<void> } }).scheduler.yield();
    return;
  }
  await new Promise((r) => setTimeout(r, 0));
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeSlug(name: string): string {
  return (name || 'kid-name-slip')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'slip';
}

function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality = 0.96): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render image'))),
      type,
      quality
    );
  });
}

async function prepareAssets(project: ProjectState) {
  await document.fonts.ready;
  let portraitCanvas: HTMLCanvasElement | null = null;
  if (project.fields.showPhoto && project.photo.dataUrl) {
    const img = await loadImage(project.photo.dataUrl);
    portraitCanvas = await renderStylizedPortrait(img, project.photo, 520);
  }
  const qrCanvas = project.fields.showQr
    ? await getQrCanvas(buildQrPayload(project), '#18181B')
    : null;
  return { portraitCanvas, qrCanvas };
}

// Crisp WhatsApp / Pinterest shareable studio preview card (1200x900)
export async function exportSharePreviewCard(
  project: ProjectState,
  layout: ComputedLayout
): Promise<void> {
  const { portraitCanvas, qrCanvas } = await prepareAssets(project);
  const W = 1200;
  const H = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Soft studio backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#F6F4EF');
  bg.addColorStop(1, '#E8E4DB');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Header caption
  ctx.fillStyle = '#4F46E5';
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NAME SLIP PREVIEW — CHECK BEFORE PRINTING', W / 2, 74);

  ctx.fillStyle = '#18181B';
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(project.fields.name || 'Student Name Slip', W / 2, 130);

  // Hero sticker with realistic studio shadow
  const stickerCanvas = document.createElement('canvas');
  const firstSub =
    project.fields.subjectMode === 'single'
      ? project.fields.subject
      : project.fields.subjectMode === 'list'
        ? project.fields.subjectList.split(/[\n,;]+/)[0]?.trim() || ''
        : '';

  drawLabelToCanvas(stickerCanvas, {
    project,
    portraitCanvas,
    subjectText: firstSub,
    labelWMm: layout.labelW,
    labelHMm: layout.labelH,
    bleedMm: 0,
    pxPerMm: 10,
    isRound: project.sheet.isRoundLabel,
    cornerRadiusMm: project.sheet.cornerRadiusMm,
    qrCanvas,
  });

  const maxW = 860;
  const maxH = 500;
  const scale = Math.min(maxW / stickerCanvas.width, maxH / stickerCanvas.height);
  const dw = stickerCanvas.width * scale;
  const dh = stickerCanvas.height * scale;
  const dx = (W - dw) / 2;
  const dy = 185 + (maxH - dh) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(24,24,27,0.24)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 22;
  ctx.beginPath();
  if (project.sheet.isRoundLabel) {
    ctx.ellipse(dx + dw / 2, dy + dh / 2, dw / 2, dh / 2, 0, 0, Math.PI * 2);
  } else {
    ctx.roundRect(dx, dy, dw, dh, project.sheet.cornerRadiusMm * (dw / layout.labelW));
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  ctx.drawImage(stickerCanvas, dx, dy, dw, dh);
  ctx.restore();

  // Bottom studio metadata strip
  const rawSheet = getRawSheetSizeMm(project.sheet);
  ctx.fillStyle = '#52525B';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const comboNote = project.sheet.comboMode
    ? 'Mixed Combo Pack'
    : `${formatMm(layout.labelW)} × ${formatMm(layout.labelH)} • ${layout.count} slips/sheet`;
  ctx.fillText(`${comboNote}  •  ${rawSheet.name}  •  300 DPI Ready`, W / 2, 785);

  ctx.fillStyle = '#71717A';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Created with SlipCraft Studio', W / 2, 830);

  const blob = await canvasToBlob(c, 'image/png');
  downloadBlob(blob, `${safeSlug(project.fields.name)}-preview-card.png`);
}

export async function exportSingleStickerPng(
  project: ProjectState,
  layout: ComputedLayout,
  onProgress?: (label: string) => void
): Promise<void> {
  onProgress?.('Preparing 300 DPI sticker…');
  const { portraitCanvas, qrCanvas } = await prepareAssets(project);
  const pxPerMm = 300 / 25.4;

  // Render full trim-only crisp sticker masked cleanly to rounded rect or circle!
  const rawCanvas = document.createElement('canvas');
  const firstSubject =
    project.fields.subjectMode === 'single'
      ? project.fields.subject
      : project.fields.subjectMode === 'list'
        ? project.fields.subjectList.split(/[\n,;]+/)[0]?.trim() || ''
        : '';

  drawLabelToCanvas(rawCanvas, {
    project,
    portraitCanvas,
    subjectText: firstSubject,
    labelWMm: layout.labelW,
    labelHMm: layout.labelH,
    bleedMm: 0,
    pxPerMm,
    isRound: project.sheet.isRoundLabel,
    cornerRadiusMm: project.sheet.cornerRadiusMm,
    qrCanvas,
  });

  const masked = document.createElement('canvas');
  masked.width = rawCanvas.width;
  masked.height = rawCanvas.height;
  const mctx = masked.getContext('2d')!;
  mctx.beginPath();
  if (project.sheet.isRoundLabel) {
    mctx.ellipse(
      masked.width / 2,
      masked.height / 2,
      masked.width / 2,
      masked.height / 2,
      0,
      0,
      Math.PI * 2
    );
  } else {
    mctx.roundRect(0, 0, masked.width, masked.height, project.sheet.cornerRadiusMm * pxPerMm);
  }
  mctx.clip();
  mctx.drawImage(rawCanvas, 0, 0);

  const blob = await canvasToBlob(masked, 'image/png');
  downloadBlob(
    blob,
    `${safeSlug(project.fields.name)}-${Math.round(layout.labelW)}x${Math.round(layout.labelH)}mm-300dpi.png`
  );
}

export async function exportPrintSheetPdf(
  project: ProjectState,
  layout: ComputedLayout,
  onProgress?: (label: string, pct: number) => void
): Promise<void> {
  onProgress?.('Loading PDF press engine…', 10);
  const sibProject = project.sibling.enabled ? buildSiblingProject(project) : null;
  const [{ PDFDocument, StandardFonts, rgb }, assets1, assets2] = await Promise.all([
    import('pdf-lib'),
    prepareAssets(project),
    sibProject ? prepareAssets(sibProject) : Promise.resolve(null),
  ]);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`${project.fields.name || 'Kids'} Name Slips — Print Ready Sheet`);
  pdf.setCreator('SlipCraft Studio (300 DPI Client-Side Press)');
  pdf.setProducer('SlipCraft Studio');

  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const pxPerMm = project.sheet.dpi / 25.4;
  const rawSheet = getRawSheetSizeMm(project.sheet);
  const workCanvas = document.createElement('canvas');

  const drawVerificationRuler = (
    page: ReturnType<typeof pdf.addPage>,
    sheetWMm: number
  ) => {
    if (!project.sheet.showRuler || sheetWMm < 95) return;
    const rLenMm = 50;
    const startXMm = sheetWMm - 6 - rLenMm;
    const baseYMm = 2.4;
    const c = rgb(0.32, 0.32, 0.36);

    page.drawLine({
      start: { x: startXMm * PT_PER_MM, y: baseYMm * PT_PER_MM },
      end: { x: (startXMm + rLenMm) * PT_PER_MM, y: baseYMm * PT_PER_MM },
      color: c,
      thickness: 0.45,
    });
    for (let m = 0; m <= rLenMm; m += 1) {
      const tickH = m % 10 === 0 ? 2.4 : m % 5 === 0 ? 1.6 : 0.9;
      page.drawLine({
        start: { x: (startXMm + m) * PT_PER_MM, y: baseYMm * PT_PER_MM },
        end: { x: (startXMm + m) * PT_PER_MM, y: (baseYMm + tickH) * PT_PER_MM },
        color: c,
        thickness: m % 10 === 0 ? 0.55 : 0.35,
      });
      if (m === 0 || m === 50) {
        page.drawText(m === 0 ? '0' : '50mm', {
          x: (startXMm + m - (m === 50 ? 4.5 : 0.6)) * PT_PER_MM,
          y: (baseYMm + 2.8) * PT_PER_MM,
          size: 4.6,
          font: helv,
          color: c,
        });
      }
    }
  };

  // === COMBO PACK MIXED-SIZE EXPORT ===
  if (project.sheet.comboMode) {
    const combo = computeComboLayout(project.sheet, Boolean(sibProject));
    const pageWPt = combo.sheetW * PT_PER_MM;
    const pageHPt = combo.sheetH * PT_PER_MM;
    const page = pdf.addPage([pageWPt, pageHPt]);
    page.setMediaBox(0, 0, pageWPt, pageHPt);
    page.setTrimBox(0, 0, pageWPt, pageHPt);

    if (project.sheet.whiteSheetBg) {
      page.drawRectangle({ x: 0, y: 0, width: pageWPt, height: pageHPt, color: rgb(1, 1, 1) });
    }

    const imgCache = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();
    for (let i = 0; i < combo.slots.length; i++) {
      const slot = combo.slots[i];
      const activeProj = slot.siblingIndex === 1 && sibProject ? sibProject : project;
      const activeAssets = slot.siblingIndex === 1 && assets2 ? assets2 : assets1;
      const subText =
        slot.kind === 'notebook' && activeProj.fields.subjectMode === 'single'
          ? activeProj.fields.subject
          : '';
      const key = `${slot.siblingIndex}|${slot.kind}|${slot.labelW}x${slot.labelH}`;
      let embedded = imgCache.get(key);
      if (!embedded) {
        onProgress?.(`Rendering combo pack (${i + 1}/${combo.slots.length})…`, 20 + Math.round((i / combo.slots.length) * 65));
        drawLabelToCanvas(workCanvas, {
          project: activeProj,
          portraitCanvas: activeAssets.portraitCanvas,
          subjectText: subText,
          labelWMm: slot.labelW,
          labelHMm: slot.labelH,
          bleedMm: slot.bleedMm,
          pxPerMm,
          isRound: slot.isRound,
          cornerRadiusMm: slot.cornerRadiusMm,
          qrCanvas: slot.kind === 'notebook' ? activeAssets.qrCanvas : null,
        });
        const blob = await canvasToBlob(workCanvas, 'image/png');
        embedded = await pdf.embedPng(new Uint8Array(await blob.arrayBuffer()));
        imgCache.set(key, embedded);
        await yieldToMain();
      }

      const bleedLeftMm = slot.trimX - slot.bleedMm;
      const bleedBottomMm = combo.sheetH - (slot.trimY + slot.labelH + slot.bleedMm);
      const cellWPt = (slot.labelW + slot.bleedMm * 2) * PT_PER_MM;
      const cellHPt = (slot.labelH + slot.bleedMm * 2) * PT_PER_MM;

      page.drawImage(embedded, {
        x: bleedLeftMm * PT_PER_MM,
        y: bleedBottomMm * PT_PER_MM,
        width: cellWPt,
        height: cellHPt,
      });

      if (project.sheet.showCutLine) {
        const tx = slot.trimX * PT_PER_MM;
        const ty = (combo.sheetH - slot.trimY - slot.labelH) * PT_PER_MM;
        const tw = slot.labelW * PT_PER_MM;
        const th = slot.labelH * PT_PER_MM;
        if (slot.isRound) {
          page.drawEllipse({
            x: tx + tw / 2,
            y: ty + th / 2,
            xScale: tw / 2,
            yScale: th / 2,
            borderColor: rgb(0.42, 0.45, 0.5),
            borderWidth: 0.4,
            borderDashArray: [2.5, 2],
            opacity: 0.72,
          });
        } else {
          page.drawRectangle({
            x: tx,
            y: ty,
            width: tw,
            height: th,
            borderColor: rgb(0.42, 0.45, 0.5),
            borderWidth: 0.35,
            borderDashArray: [2.5, 2],
            opacity: 0.65,
          });
        }
      }

      // Subtle hairline outer trim ticks on rectangular Combo Pack slots for manual cutters
      if (project.sheet.showCropMarks && !slot.isRound) {
        const tx = slot.trimX * PT_PER_MM;
        const ty = (combo.sheetH - slot.trimY - slot.labelH) * PT_PER_MM;
        const tw = slot.labelW * PT_PER_MM;
        const th = slot.labelH * PT_PER_MM;
        const tick = 1.6 * PT_PER_MM;
        const off = Math.max(0.4, slot.bleedMm + 0.3) * PT_PER_MM;
        const cc = rgb(0.18, 0.18, 0.22);
        const cw = 0.35;
        page.drawLine({ start: { x: tx - off - tick, y: ty + th }, end: { x: tx - off, y: ty + th }, color: cc, thickness: cw });
        page.drawLine({ start: { x: tx + tw + off, y: ty + th }, end: { x: tx + tw + off + tick, y: ty + th }, color: cc, thickness: cw });
        page.drawLine({ start: { x: tx - off - tick, y: ty }, end: { x: tx - off, y: ty }, color: cc, thickness: cw });
        page.drawLine({ start: { x: tx + tw + off, y: ty }, end: { x: tx + tw + off + tick, y: ty }, color: cc, thickness: cw });
      }
    }

    if (project.sheet.showStudioFooter) {
      const footer = `SlipCraft Combo Pack  •  ${rawSheet.name} (${formatMm(combo.sheetW)}×${formatMm(combo.sheetH)})  •  ${combo.notebookCount} Notebook + ${combo.miniCount} Mini + ${combo.roundCount} Round  •  ${project.sheet.dpi} DPI  •  PRINT 100%`;
      page.drawText(footer, {
        x: 6 * PT_PER_MM,
        y: 3.1 * PT_PER_MM,
        size: 5.8,
        font: helv,
        color: rgb(0.45, 0.45, 0.49),
      });
    }
    drawVerificationRuler(page, combo.sheetW);

    onProgress?.('Finalizing combo PDF…', 92);
    const pdfBytes = await pdf.save();
    downloadBlob(
      new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }),
      `${safeSlug(project.fields.name)}-combo-pack-${safeSlug(project.sheet.presetId)}.pdf`
    );
    onProgress?.('Done!', 100);
    return;
  }

  // === STANDARD UNIFORM SHEET (supports optional 50/50 Sibling Split!) ===
  const pagesData = getSlotSubjectList(
    project.fields.subjectMode,
    project.fields.subject,
    project.fields.subjectList,
    project.sheet.copiesMode,
    Math.max(1, layout.count)
  );

  const labelImageCache = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();
  const pageWPt = layout.sheetW * PT_PER_MM;
  const pageHPt = layout.sheetH * PT_PER_MM;

  const totalUnique = new Set(pagesData.flat()).size * (sibProject ? 2 : 1) || 1;
  let renderedUnique = 0;

  for (let pIdx = 0; pIdx < pagesData.length; pIdx++) {
    const slotSubjects = pagesData[pIdx];
    const page = pdf.addPage([pageWPt, pageHPt]);

    page.setMediaBox(0, 0, pageWPt, pageHPt);
    page.setTrimBox(0, 0, pageWPt, pageHPt);

    if (project.sheet.whiteSheetBg) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: pageWPt,
        height: pageHPt,
        color: rgb(1, 1, 1),
      });
    }

    const halfCut = Math.ceil(slotSubjects.length / 2);

    for (let i = 0; i < slotSubjects.length; i++) {
      const col = i % layout.cols;
      const row = Math.floor(i / layout.cols);
      if (row >= layout.rows) break;

      const isSib = Boolean(sibProject) && i >= halfCut;
      const activeProj = isSib && sibProject ? sibProject : project;
      const activeAssets = isSib && assets2 ? assets2 : assets1;
      const subText = slotSubjects[i] ?? '';
      const cacheKey = `${isSib ? '1' : '0'}|${subText}`;

      let embedded = labelImageCache.get(cacheKey);
      if (!embedded) {
        renderedUnique++;
        onProgress?.(
          `Rendering 300 DPI artwork (${renderedUnique}/${totalUnique})…`,
          20 + Math.round((renderedUnique / totalUnique) * 55)
        );
        drawLabelToCanvas(workCanvas, {
          project: activeProj,
          portraitCanvas: activeAssets.portraitCanvas,
          subjectText: subText,
          labelWMm: layout.labelW,
          labelHMm: layout.labelH,
          bleedMm: layout.bleedMm,
          pxPerMm,
          isRound: project.sheet.isRoundLabel,
          cornerRadiusMm: project.sheet.cornerRadiusMm,
          qrCanvas: activeAssets.qrCanvas,
        });
        const blob = await canvasToBlob(workCanvas, 'image/png');
        const bytes = new Uint8Array(await blob.arrayBuffer());
        embedded = await pdf.embedPng(bytes);
        labelImageCache.set(cacheKey, embedded);
        await yieldToMain();
      }

      // PDF coordinates origin is bottom-left!
      const trimLeftMm = layout.startX + col * (layout.cellW + layout.gapX);
      const trimTopMm = layout.startY + row * (layout.cellH + layout.gapY);
      const bleedLeftMm = trimLeftMm - layout.bleedMm;
      const bleedBottomMm = layout.sheetH - (trimTopMm + layout.labelH + layout.bleedMm);
      const trimBottomMm = layout.sheetH - (trimTopMm + layout.labelH);

      const cellWPt = layout.cellW * PT_PER_MM;
      const cellHPt = layout.cellH * PT_PER_MM;

      // Clip artwork to rounded die-cut ONLY when bleed is 0 and round/die-cut
      page.drawImage(embedded, {
        x: bleedLeftMm * PT_PER_MM,
        y: bleedBottomMm * PT_PER_MM,
        width: cellWPt,
        height: cellHPt,
      });

      const tx = trimLeftMm * PT_PER_MM;
      const ty = trimBottomMm * PT_PER_MM;
      const tw = layout.labelW * PT_PER_MM;
      const th = layout.labelH * PT_PER_MM;

      // Vector hairline cut guide (dashed plotter / scissor guide)
      if (project.sheet.showCutLine) {
        if (project.sheet.isRoundLabel) {
          page.drawEllipse({
            x: tx + tw / 2,
            y: ty + th / 2,
            xScale: tw / 2,
            yScale: th / 2,
            borderColor: rgb(0.42, 0.45, 0.5),
            borderWidth: 0.4,
            borderDashArray: [2.5, 2],
            opacity: 0.72,
          });
        } else {
          page.drawRectangle({
            x: tx,
            y: ty,
            width: tw,
            height: th,
            borderColor: rgb(0.42, 0.45, 0.5),
            borderWidth: 0.35,
            borderDashArray: [2.5, 2],
            opacity: 0.65,
          });
        }
      }

      // Commercial press vector corner crop / trim marks outside the bleed edge
      if (project.sheet.showCropMarks) {
        const isLeftEdge = col === 0;
        const isRightEdge = col === layout.cols - 1;
        const isTopEdge = row === 0;
        const isBottomEdge = row === layout.rows - 1;
        const outerLen = 2.8 * PT_PER_MM;
        const innerLenX = Math.min(2.0, Math.max(0.7, layout.gapX * 0.45)) * PT_PER_MM;
        const innerLenY = Math.min(2.0, Math.max(0.7, layout.gapY * 0.45)) * PT_PER_MM;
        const offset = Math.max(0.45, layout.bleedMm + 0.35) * PT_PER_MM;
        const lx = isLeftEdge ? outerLen : innerLenX;
        const rx = isRightEdge ? outerLen : innerLenX;
        const tyLen = isTopEdge ? outerLen : innerLenY;
        const byLen = isBottomEdge ? outerLen : innerLenY;
        const cColor = rgb(0.15, 0.15, 0.18);
        const cW = 0.45;

        // Top-left
        if (isLeftEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx - offset - lx, y: ty + th }, end: { x: tx - offset, y: ty + th }, color: cColor, thickness: cW });
        if (isTopEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx, y: ty + th + offset }, end: { x: tx, y: ty + th + offset + tyLen }, color: cColor, thickness: cW });
        // Top-right
        if (isRightEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx + tw + offset, y: ty + th }, end: { x: tx + tw + offset + rx, y: ty + th }, color: cColor, thickness: cW });
        if (isTopEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx + tw, y: ty + th + offset }, end: { x: tx + tw, y: ty + th + offset + tyLen }, color: cColor, thickness: cW });
        // Bottom-left
        if (isLeftEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx - offset - lx, y: ty }, end: { x: tx - offset, y: ty }, color: cColor, thickness: cW });
        if (isBottomEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx, y: ty - offset }, end: { x: tx, y: ty - offset - byLen }, color: cColor, thickness: cW });
        // Bottom-right
        if (isRightEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx + tw + offset, y: ty }, end: { x: tx + tw + offset + rx, y: ty }, color: cColor, thickness: cW });
        if (isBottomEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx + tw, y: ty - offset }, end: { x: tx + tw, y: ty - offset - byLen }, color: cColor, thickness: cW });
      }
    }

    // Studio specification strip along bottom margin
    if (project.sheet.showStudioFooter) {
      const footer = [
        `SlipCraft Studio`,
        `Page ${pIdx + 1}/${pagesData.length}`,
        `Sheet: ${rawSheet.name} (${formatMm(layout.sheetW)} × ${formatMm(layout.sheetH)})`,
        `Trim: ${formatMm(layout.labelW)} × ${formatMm(layout.labelH)}`,
        `Bleed: ${formatMm(layout.bleedMm)}`,
        `${project.sheet.dpi} DPI`,
        `PRINT AT 100% / ACTUAL SIZE`,
      ].join('  •  ');

      page.drawText(footer, {
        x: 6 * PT_PER_MM,
        y: 3.1 * PT_PER_MM,
        size: 5.8,
        font: helv,
        color: rgb(0.45, 0.45, 0.49),
      });
    }
    drawVerificationRuler(page, layout.sheetW);
  }

  onProgress?.('Finalizing press-ready PDF…', 92);
  const pdfBytes = await pdf.save();
  const blob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  const sheetSlug = safeSlug(project.sheet.presetId);
  downloadBlob(
    blob,
    `${safeSlug(project.fields.name)}-nameslips-${sheetSlug}-${project.sheet.dpi}dpi.pdf`
  );
  onProgress?.('Done!', 100);
}

export async function exportPrintSheetPng(
  project: ProjectState,
  layout: ComputedLayout,
  onProgress?: (label: string, pct: number) => void
): Promise<void> {
  onProgress?.('Rendering high-res PNG sheet…', 20);
  const sibProject = project.sibling.enabled ? buildSiblingProject(project) : null;
  const [assets1, assets2] = await Promise.all([
    prepareAssets(project),
    sibProject ? prepareAssets(sibProject) : Promise.resolve(null),
  ]);

  const combo = project.sheet.comboMode
    ? computeComboLayout(project.sheet, Boolean(sibProject))
    : null;
  const sheetW = combo ? combo.sheetW : layout.sheetW;
  const sheetH = combo ? combo.sheetH : layout.sheetH;

  // Guard maximum browser canvas dimension (~7200px safely under Safari/Chrome limits)
  const desiredPxPerMm = project.sheet.dpi / 25.4;
  const maxDimPx = Math.max(sheetW, sheetH) * desiredPxPerMm;
  const clampRatio = maxDimPx > 7200 ? 7200 / maxDimPx : 1;
  const pxPerMm = desiredPxPerMm * clampRatio;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = Math.round(sheetW * pxPerMm);
  sheetCanvas.height = Math.round(sheetH * pxPerMm);
  const ctx = sheetCanvas.getContext('2d')!;

  if (project.sheet.whiteSheetBg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);
  }

  const labelCache = new Map<string, HTMLCanvasElement>();

  if (combo) {
    for (let i = 0; i < combo.slots.length; i++) {
      const slot = combo.slots[i];
      const activeProj = slot.siblingIndex === 1 && sibProject ? sibProject : project;
      const activeAssets = slot.siblingIndex === 1 && assets2 ? assets2 : assets1;
      const sub =
        slot.kind === 'notebook' && activeProj.fields.subjectMode === 'single'
          ? activeProj.fields.subject
          : '';
      const key = `${slot.siblingIndex}|${slot.kind}|${slot.labelW}x${slot.labelH}`;
      let lc = labelCache.get(key);
      if (!lc) {
        lc = document.createElement('canvas');
        drawLabelToCanvas(lc, {
          project: activeProj,
          portraitCanvas: activeAssets.portraitCanvas,
          subjectText: sub,
          labelWMm: slot.labelW,
          labelHMm: slot.labelH,
          bleedMm: slot.bleedMm,
          pxPerMm,
          isRound: slot.isRound,
          cornerRadiusMm: slot.cornerRadiusMm,
          qrCanvas: slot.kind === 'notebook' ? activeAssets.qrCanvas : null,
        });
        labelCache.set(key, lc);
        await yieldToMain();
      }
      const trimX = slot.trimX * pxPerMm;
      const trimY = slot.trimY * pxPerMm;
      const bleedPx = slot.bleedMm * pxPerMm;
      ctx.drawImage(lc, trimX - bleedPx, trimY - bleedPx);
    }
  } else {
    const pagesData = getSlotSubjectList(
      project.fields.subjectMode,
      project.fields.subject,
      project.fields.subjectList,
      project.sheet.copiesMode,
      Math.max(1, layout.count)
    );
    const slotSubjects = pagesData[0] ?? [];
    const halfCut = Math.ceil(slotSubjects.length / 2);

    for (let i = 0; i < slotSubjects.length; i++) {
      const col = i % layout.cols;
      const row = Math.floor(i / layout.cols);
      if (row >= layout.rows) break;

      const isSib = Boolean(sibProject) && i >= halfCut;
      const activeProj = isSib && sibProject ? sibProject : project;
      const activeAssets = isSib && assets2 ? assets2 : assets1;
      const sub = slotSubjects[i] ?? '';
      const key = `${isSib ? '1' : '0'}|${sub}`;
      let lc = labelCache.get(key);
      if (!lc) {
        lc = document.createElement('canvas');
        drawLabelToCanvas(lc, {
          project: activeProj,
          portraitCanvas: activeAssets.portraitCanvas,
          subjectText: sub,
          labelWMm: layout.labelW,
          labelHMm: layout.labelH,
          bleedMm: layout.bleedMm,
          pxPerMm,
          isRound: project.sheet.isRoundLabel,
          cornerRadiusMm: project.sheet.cornerRadiusMm,
          qrCanvas: activeAssets.qrCanvas,
        });
        labelCache.set(key, lc);
        await yieldToMain();
      }

      const trimX = (layout.startX + col * (layout.cellW + layout.gapX)) * pxPerMm;
      const trimY = (layout.startY + row * (layout.cellH + layout.gapY)) * pxPerMm;
      const bleedPx = layout.bleedMm * pxPerMm;
      ctx.drawImage(lc, trimX - bleedPx, trimY - bleedPx);

      if (project.sheet.showCutLine) {
        ctx.save();
        ctx.strokeStyle = 'rgba(100,116,139,0.65)';
        ctx.lineWidth = Math.max(1, pxPerMm * 0.14);
        ctx.setLineDash([pxPerMm * 1.1, pxPerMm * 0.9]);
        ctx.beginPath();
        if (project.sheet.isRoundLabel) {
          ctx.ellipse(
            trimX + (layout.labelW * pxPerMm) / 2,
            trimY + (layout.labelH * pxPerMm) / 2,
            (layout.labelW * pxPerMm) / 2,
            (layout.labelH * pxPerMm) / 2,
            0,
            0,
            Math.PI * 2
          );
        } else {
          ctx.roundRect(
            trimX,
            trimY,
            layout.labelW * pxPerMm,
            layout.labelH * pxPerMm,
            project.sheet.cornerRadiusMm * pxPerMm
          );
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Optional 50 mm verification ruler along bottom-right margin
  if (project.sheet.showRuler && sheetW >= 95) {
    const rLen = 50;
    const startX = (sheetW - 6 - rLen) * pxPerMm;
    const baseY = sheetCanvas.height - 2.3 * pxPerMm;
    ctx.save();
    ctx.strokeStyle = '#52525B';
    ctx.fillStyle = '#52525B';
    ctx.lineWidth = Math.max(1, pxPerMm * 0.16);
    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    ctx.lineTo(startX + rLen * pxPerMm, baseY);
    for (let m = 0; m <= rLen; m++) {
      const th = (m % 10 === 0 ? 2.4 : m % 5 === 0 ? 1.5 : 0.85) * pxPerMm;
      ctx.moveTo(startX + m * pxPerMm, baseY);
      ctx.lineTo(startX + m * pxPerMm, baseY - th);
    }
    ctx.stroke();
    ctx.font = `700 ${Math.max(10, 1.8 * pxPerMm)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('0', startX, baseY - 2.6 * pxPerMm);
    ctx.textAlign = 'right';
    ctx.fillText('50mm', startX + rLen * pxPerMm, baseY - 2.6 * pxPerMm);
    ctx.restore();
  }

  onProgress?.('Compressing PNG sheet…', 85);
  const blob = await canvasToBlob(sheetCanvas, 'image/png');
  downloadBlob(
    blob,
    `${safeSlug(project.fields.name)}-${combo ? 'combo-' : ''}sheet-${safeSlug(project.sheet.presetId)}.png`
  );
  onProgress?.('Done!', 100);
}

// Commercial multi-page School Bulk PDF exporter (100% photo-free, cached per unique student+subject!)
export async function exportBulkSheetPdf(
  project: ProjectState,
  bulk: BulkSettings,
  layout: ComputedLayout,
  onProgress?: (label: string, pct: number) => void,
  onlyPageIndex?: number
): Promise<void> {
  const slips = expandBulkSlips(bulk);
  if (slips.length === 0) {
    throw new Error('No students found in roster.');
  }
  const perSheet = Math.max(1, layout.count);
  const totalPages = Math.ceil(slips.length / perSheet);
  const pageIndices =
    onlyPageIndex !== undefined
      ? [Math.max(0, Math.min(totalPages - 1, onlyPageIndex))]
      : Array.from({ length: totalPages }, (_, i) => i);

  onProgress?.('Loading PDF press engine…', 8);
  await document.fonts.ready;
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const pdf = await PDFDocument.create();
  pdf.setTitle(
    onlyPageIndex !== undefined
      ? `School Bulk Page ${pageIndices[0] + 1}/${totalPages}`
      : `School Bulk Name Slips (${bulk.rows.length} students, ${slips.length} slips)`
  );
  pdf.setCreator('SlipCraft Studio — School Bulk Press');
  pdf.setProducer('SlipCraft Studio');

  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const pxPerMm = project.sheet.dpi / 25.4;
  const rawSheet = getRawSheetSizeMm(project.sheet);
  const pageWPt = layout.sheetW * PT_PER_MM;
  const pageHPt = layout.sheetH * PT_PER_MM;
  const workCanvas = document.createElement('canvas');

  // Cache embedded PNGs per unique student+subject combination so 300 copies of 30 students renders in ~1s!
  const embeddedCache = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();
  const targetSlips = pageIndices.flatMap((idx) => slips.slice(idx * perSheet, (idx + 1) * perSheet));
  const uniqueKeys =
    new Set(
      targetSlips.map(
        (s) =>
          `${s.row.id}|${s.row.name}|${s.row.className}|${s.row.section}|${s.row.rollNo}|${s.row.extra}|${s.subjectText}`
      )
    ).size || 1;
  let rendered = 0;

  for (const pIdx of pageIndices) {
    const pageSlips = slips.slice(pIdx * perSheet, (pIdx + 1) * perSheet);
    const page = pdf.addPage([pageWPt, pageHPt]);
    page.setMediaBox(0, 0, pageWPt, pageHPt);
    page.setTrimBox(0, 0, pageWPt, pageHPt);

    if (project.sheet.whiteSheetBg) {
      page.drawRectangle({ x: 0, y: 0, width: pageWPt, height: pageHPt, color: rgb(1, 1, 1) });
    }

    for (let i = 0; i < pageSlips.length; i++) {
      const col = i % layout.cols;
      const row = Math.floor(i / layout.cols);
      if (row >= layout.rows) break;

      const entry = pageSlips[i];
      const key = `${entry.row.id}|${entry.row.name}|${entry.row.className}|${entry.row.section}|${entry.row.rollNo}|${entry.row.extra}|${entry.subjectText}`;
      let embedded = embeddedCache.get(key);
      if (!embedded) {
        rendered++;
        onProgress?.(
          `Rendering student slips (${rendered}/${uniqueKeys})…`,
          12 + Math.round((rendered / uniqueKeys) * 70)
        );
        const slipProj = buildBulkSlipProject(project, bulk, entry.row, entry.subjectText);
        const qr = slipProj.fields.showQr
          ? await getQrCanvas(buildQrPayload(slipProj), '#18181B')
          : null;
        drawLabelToCanvas(workCanvas, {
          project: slipProj,
          portraitCanvas: null,
          subjectText: entry.subjectText,
          labelWMm: layout.labelW,
          labelHMm: layout.labelH,
          bleedMm: layout.bleedMm,
          pxPerMm,
          isRound: project.sheet.isRoundLabel,
          cornerRadiusMm: project.sheet.cornerRadiusMm,
          qrCanvas: qr,
        });
        const blob = await canvasToBlob(workCanvas, 'image/png');
        embedded = await pdf.embedPng(new Uint8Array(await blob.arrayBuffer()));
        embeddedCache.set(key, embedded);
        await yieldToMain();
      }

      const trimLeftMm = layout.startX + col * (layout.cellW + layout.gapX);
      const trimTopMm = layout.startY + row * (layout.cellH + layout.gapY);
      const bleedLeftMm = trimLeftMm - layout.bleedMm;
      const bleedBottomMm = layout.sheetH - (trimTopMm + layout.labelH + layout.bleedMm);
      const trimBottomMm = layout.sheetH - (trimTopMm + layout.labelH);

      page.drawImage(embedded, {
        x: bleedLeftMm * PT_PER_MM,
        y: bleedBottomMm * PT_PER_MM,
        width: layout.cellW * PT_PER_MM,
        height: layout.cellH * PT_PER_MM,
      });

      const tx = trimLeftMm * PT_PER_MM;
      const ty = trimBottomMm * PT_PER_MM;
      const tw = layout.labelW * PT_PER_MM;
      const th = layout.labelH * PT_PER_MM;

      if (project.sheet.showCutLine) {
        if (project.sheet.isRoundLabel) {
          page.drawEllipse({
            x: tx + tw / 2,
            y: ty + th / 2,
            xScale: tw / 2,
            yScale: th / 2,
            borderColor: rgb(0.42, 0.45, 0.5),
            borderWidth: 0.4,
            borderDashArray: [2.5, 2],
            opacity: 0.72,
          });
        } else {
          page.drawRectangle({
            x: tx,
            y: ty,
            width: tw,
            height: th,
            borderColor: rgb(0.42, 0.45, 0.5),
            borderWidth: 0.35,
            borderDashArray: [2.5, 2],
            opacity: 0.65,
          });
        }
      }

      if (project.sheet.showCropMarks) {
        const isLeftEdge = col === 0;
        const isRightEdge = col === layout.cols - 1;
        const isTopEdge = row === 0;
        const isBottomEdge = row === layout.rows - 1;
        const outerLen = 2.8 * PT_PER_MM;
        const innerLenX = Math.min(2.0, Math.max(0.7, layout.gapX * 0.45)) * PT_PER_MM;
        const innerLenY = Math.min(2.0, Math.max(0.7, layout.gapY * 0.45)) * PT_PER_MM;
        const offset = Math.max(0.45, layout.bleedMm + 0.35) * PT_PER_MM;
        const lx = isLeftEdge ? outerLen : innerLenX;
        const rx = isRightEdge ? outerLen : innerLenX;
        const tyLen = isTopEdge ? outerLen : innerLenY;
        const byLen = isBottomEdge ? outerLen : innerLenY;
        const cColor = rgb(0.15, 0.15, 0.18);
        const cW = 0.45;
        if (isLeftEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx - offset - lx, y: ty + th }, end: { x: tx - offset, y: ty + th }, color: cColor, thickness: cW });
        if (isTopEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx, y: ty + th + offset }, end: { x: tx, y: ty + th + offset + tyLen }, color: cColor, thickness: cW });
        if (isRightEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx + tw + offset, y: ty + th }, end: { x: tx + tw + offset + rx, y: ty + th }, color: cColor, thickness: cW });
        if (isTopEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx + tw, y: ty + th + offset }, end: { x: tx + tw, y: ty + th + offset + tyLen }, color: cColor, thickness: cW });
        if (isLeftEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx - offset - lx, y: ty }, end: { x: tx - offset, y: ty }, color: cColor, thickness: cW });
        if (isBottomEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx, y: ty - offset }, end: { x: tx, y: ty - offset - byLen }, color: cColor, thickness: cW });
        if (isRightEdge || layout.gapX >= 1.5) page.drawLine({ start: { x: tx + tw + offset, y: ty }, end: { x: tx + tw + offset + rx, y: ty }, color: cColor, thickness: cW });
        if (isBottomEdge || layout.gapY >= 1.5) page.drawLine({ start: { x: tx + tw, y: ty - offset }, end: { x: tx + tw, y: ty - offset - byLen }, color: cColor, thickness: cW });
      }
    }

    if (project.sheet.showStudioFooter) {
      const footer = `SlipCraft Bulk Batch  •  Page ${pIdx + 1}/${totalPages}  •  ${rawSheet.name} (${formatMm(layout.sheetW)}×${formatMm(layout.sheetH)})  •  ${bulk.rows.length} Students / ${slips.length} Slips  •  ${project.sheet.dpi} DPI  •  PRINT 100%`;
      page.drawText(footer, {
        x: 6 * PT_PER_MM,
        y: 3.1 * PT_PER_MM,
        size: 5.7,
        font: helv,
        color: rgb(0.45, 0.45, 0.49),
      });
    }

    if (project.sheet.showRuler && layout.sheetW >= 95) {
      const rLenMm = 50;
      const startXMm = layout.sheetW - 6 - rLenMm;
      const baseYMm = 2.4;
      const c = rgb(0.32, 0.32, 0.36);
      page.drawLine({
        start: { x: startXMm * PT_PER_MM, y: baseYMm * PT_PER_MM },
        end: { x: (startXMm + rLenMm) * PT_PER_MM, y: baseYMm * PT_PER_MM },
        color: c,
        thickness: 0.45,
      });
      for (let m = 0; m <= rLenMm; m++) {
        const tickH = m % 10 === 0 ? 2.4 : m % 5 === 0 ? 1.6 : 0.9;
        page.drawLine({
          start: { x: (startXMm + m) * PT_PER_MM, y: baseYMm * PT_PER_MM },
          end: { x: (startXMm + m) * PT_PER_MM, y: (baseYMm + tickH) * PT_PER_MM },
          color: c,
          thickness: m % 10 === 0 ? 0.55 : 0.35,
        });
        if (m === 0 || m === 50) {
          page.drawText(m === 0 ? '0' : '50mm', {
            x: (startXMm + m - (m === 50 ? 4.5 : 0.6)) * PT_PER_MM,
            y: (baseYMm + 2.8) * PT_PER_MM,
            size: 4.6,
            font: helv,
            color: c,
          });
        }
      }
    }
  }

  onProgress?.('Finalizing bulk PDF…', 92);
  const pdfBytes = await pdf.save();
  const pageSuffix = onlyPageIndex !== undefined ? `-page${pageIndices[0] + 1}` : '';
  downloadBlob(
    new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }),
    `slipcraft-school-bulk-${bulk.rows.length}students-${slips.length}slips${pageSuffix}-${safeSlug(project.sheet.presetId)}.pdf`
  );
  onProgress?.('Done!', 100);
}

export async function exportBulkPagePng(
  project: ProjectState,
  bulk: BulkSettings,
  layout: ComputedLayout,
  pageIndex: number
): Promise<void> {
  const slips = expandBulkSlips(bulk);
  const perSheet = Math.max(1, layout.count);
  const totalPages = Math.max(1, Math.ceil(slips.length / perSheet));
  const safeIdx = Math.max(0, Math.min(totalPages - 1, pageIndex));
  const pageSlips = slips.slice(safeIdx * perSheet, (safeIdx + 1) * perSheet);
  await document.fonts.ready;

  const desiredPxPerMm = project.sheet.dpi / 25.4;
  const maxDimPx = Math.max(layout.sheetW, layout.sheetH) * desiredPxPerMm;
  const pxPerMm = desiredPxPerMm * (maxDimPx > 7200 ? 7200 / maxDimPx : 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.sheetW * pxPerMm);
  canvas.height = Math.round(layout.sheetH * pxPerMm);
  const ctx = canvas.getContext('2d')!;
  if (project.sheet.whiteSheetBg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const cache = new Map<string, HTMLCanvasElement>();
  for (let i = 0; i < pageSlips.length; i++) {
    const col = i % layout.cols;
    const row = Math.floor(i / layout.cols);
    if (row >= layout.rows) break;
    const entry = pageSlips[i];
    const key = `${entry.row.id}|${entry.row.name}|${entry.row.className}|${entry.row.section}|${entry.row.rollNo}|${entry.row.extra}|${entry.subjectText}`;
    let lc = cache.get(key);
    if (!lc) {
      lc = document.createElement('canvas');
      const sp = buildBulkSlipProject(project, bulk, entry.row, entry.subjectText);
      const qr = sp.fields.showQr ? await getQrCanvas(buildQrPayload(sp), '#18181B') : null;
      drawLabelToCanvas(lc, {
        project: sp,
        portraitCanvas: null,
        subjectText: entry.subjectText,
        labelWMm: layout.labelW,
        labelHMm: layout.labelH,
        bleedMm: layout.bleedMm,
        pxPerMm,
        isRound: project.sheet.isRoundLabel,
        cornerRadiusMm: project.sheet.cornerRadiusMm,
        qrCanvas: qr,
      });
      cache.set(key, lc);
      await yieldToMain();
    }
    const tx = (layout.startX + col * (layout.cellW + layout.gapX)) * pxPerMm;
    const ty = (layout.startY + row * (layout.cellH + layout.gapY)) * pxPerMm;
    ctx.drawImage(lc, tx - layout.bleedMm * pxPerMm, ty - layout.bleedMm * pxPerMm);
  }

  const blob = await canvasToBlob(canvas, 'image/png');
  downloadBlob(blob, `slipcraft-bulk-page${safeIdx + 1}-${safeSlug(project.sheet.presetId)}.png`);
}
