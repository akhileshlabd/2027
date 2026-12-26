import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Grid,
  Maximize2,
  Move,
  Layers,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Smartphone,
  MousePointerClick,
} from 'lucide-react';
import type { ComputedLayout, LabelHitBox, LabelRegionKind, ProjectState } from '../types';
import { buildQrPayload, buildSiblingProject, drawLabelToCanvas, getQrCanvas } from '../lib/labelCanvas';
import { computeComboLayout } from '../lib/comboLayout';
import { formatMm, getRawSheetSizeMm, getSlotSubjectList } from '../lib/sheetLayout';
import { MockupPreview } from './MockupPreview';

export type PreviewMode = 'single' | 'mockup' | 'sheet';

interface LivePreviewProps {
  project: ProjectState;
  layout: ComputedLayout;
  portraitCanvas: HTMLCanvasElement | null;
  siblingPortraitCanvas: HTMLCanvasElement | null;
  originalPortraitCanvas: HTMLCanvasElement | null;
  qrCanvas: HTMLCanvasElement | null;
  viewMode: PreviewMode;
  onViewModeChange: (m: PreviewMode) => void;
  onPanChange: (dx: number, dy: number) => void;
  onZoomChange: (zoom: number) => void;
  onRegionClick: (region: LabelRegionKind) => void;
  onShareCard: () => void;
}

export const LivePreview: React.FC<LivePreviewProps> = ({
  project,
  layout,
  portraitCanvas,
  siblingPortraitCanvas,
  originalPortraitCanvas,
  qrCanvas,
  viewMode,
  onViewModeChange,
  onPanChange,
  onZoomChange,
  onRegionClick,
  onShareCard,
}) => {
  const singleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitBoxesRef = useRef<LabelHitBox[]>([]);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [sheetPageIdx, setSheetPageIdx] = useState(0);
  const [previewKid, setPreviewKid] = useState<0 | 1>(0);
  const [siblingQrCanvas, setSiblingQrCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!project.sibling.enabled || !project.fields.showQr) {
      setSiblingQrCanvas(null);
      return;
    }
    const sibProj = buildSiblingProject(project);
    getQrCanvas(buildQrPayload(sibProj), '#18181B').then((c) => {
      if (!cancelled) setSiblingQrCanvas(c);
    });
    return () => {
      cancelled = true;
    };
  }, [
    project.sibling.enabled,
    project.sibling.name,
    project.sibling.className,
    project.sibling.section,
    project.sibling.rollNo,
    project.sibling.school,
    project.fields.showQr,
    project.fields.qrMode,
    project.fields.qrCustomValue,
    project.fields.classLabel,
    project.fields.sectionLabel,
    project.fields.rollLabel,
    project.fields.extraLabel,
    project.fields.extraValue,
    project.fields.showExtra,
    project.fields.phone,
    project.fields.phoneLabel,
    project.fields.showClass,
    project.fields.showSection,
    project.fields.showRollNo,
    project.fields.showSchool,
  ]);

  const pages = getSlotSubjectList(
    project.fields.subjectMode,
    project.fields.subject,
    project.fields.subjectList,
    project.sheet.copiesMode,
    Math.max(1, layout.count)
  );
  const safePageIdx = Math.min(sheetPageIdx, Math.max(0, pages.length - 1));
  const rawSheet = getRawSheetSizeMm(project.sheet);
  const combo = project.sheet.comboMode
    ? computeComboLayout(project.sheet, project.sibling.enabled)
    : null;

  useEffect(() => {
    if (sheetPageIdx >= pages.length) setSheetPageIdx(0);
  }, [pages.length, sheetPageIdx]);

  useEffect(() => {
    if (project.photo.style === 'original' && compareOriginal) {
      setCompareOriginal(false);
    }
  }, [project.photo.style, compareOriginal]);

  // Render crisp Single Slip close-up canvas
  useEffect(() => {
    if (viewMode !== 'single') return;
    const canvas = singleCanvasRef.current;
    if (!canvas) return;

    const targetMaxPx = 920;
    const fullW = layout.labelW + layout.bleedMm * 2;
    const fullH = layout.labelH + layout.bleedMm * 2;
    const pxPerMm = targetMaxPx / Math.max(fullW, fullH);

    const sibProject = project.sibling.enabled ? buildSiblingProject(project) : null;
    const activeProject = previewKid === 1 && sibProject ? sibProject : project;
    const activePortrait =
      previewKid === 1 && sibProject
        ? siblingPortraitCanvas
        : compareOriginal
          ? originalPortraitCanvas
          : portraitCanvas;
    const sampleSubject =
      activeProject.fields.subjectMode === 'single'
        ? activeProject.fields.subject
        : activeProject.fields.subjectMode === 'list'
          ? pages[0]?.[0] || ''
          : '';

    let cancelled = false;
    const render = () => {
      if (cancelled) return;
      hitBoxesRef.current = drawLabelToCanvas(canvas, {
        project: activeProject,
        portraitCanvas: activePortrait,
        subjectText: sampleSubject,
        labelWMm: layout.labelW,
        labelHMm: layout.labelH,
        bleedMm: layout.bleedMm,
        pxPerMm,
        isRound: project.sheet.isRoundLabel,
        cornerRadiusMm: project.sheet.cornerRadiusMm,
        qrCanvas: previewKid === 1 && sibProject ? siblingQrCanvas : qrCanvas,
      });

      if (showGuides) {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const tx = layout.bleedMm * pxPerMm;
        const ty = layout.bleedMm * pxPerMm;
        const tw = layout.labelW * pxPerMm;
        const th = layout.labelH * pxPerMm;

        if (layout.bleedMm > 0) {
          ctx.save();
          ctx.fillStyle = 'rgba(244,63,94,0.12)';
          ctx.beginPath();
          ctx.rect(0, 0, canvas.width, canvas.height);
          if (project.sheet.isRoundLabel) {
            ctx.ellipse(tx + tw / 2, ty + th / 2, tw / 2, th / 2, 0, 0, Math.PI * 2, true);
          } else {
            ctx.roundRect(tx, ty, tw, th, project.sheet.cornerRadiusMm * pxPerMm);
          }
          ctx.fill('evenodd');
          ctx.restore();
        }

        ctx.save();
        ctx.strokeStyle = '#E11D48';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        if (project.sheet.isRoundLabel) {
          ctx.ellipse(tx + tw / 2, ty + th / 2, tw / 2, th / 2, 0, 0, Math.PI * 2);
        } else {
          ctx.roundRect(tx, ty, tw, th, project.sheet.cornerRadiusMm * pxPerMm);
        }
        ctx.stroke();
        ctx.restore();
      }
    };

    render();
    document.fonts?.ready.then(render);
    return () => {
      cancelled = true;
    };
  }, [
    viewMode,
    project,
    layout,
    portraitCanvas,
    originalPortraitCanvas,
    qrCanvas,
    siblingQrCanvas,
    compareOriginal,
    showGuides,
    pages,
    previewKid,
    siblingPortraitCanvas,
  ]);

  // Render exact proportional Full Print Sheet canvas (Standard, Sibling Split, or Combo Pack!)
  useEffect(() => {
    if (viewMode !== 'sheet') return;
    const canvas = sheetCanvasRef.current;
    if (!canvas) return;

    const sheetW = combo ? combo.sheetW : layout.sheetW;
    const sheetH = combo ? combo.sheetH : layout.sheetH;
    const maxPreviewPx = 1120;
    const pxPerMm = maxPreviewPx / Math.max(sheetW, sheetH);
    const sw = Math.max(100, Math.round(sheetW * pxPerMm));
    const sh = Math.max(100, Math.round(sheetH * pxPerMm));
    canvas.width = sw;
    canvas.height = sh;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sibProject = project.sibling.enabled ? buildSiblingProject(project) : null;

    let cancelled = false;
    const renderSheet = () => {
      if (cancelled) return;
      if (project.sheet.whiteSheetBg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, sw, sh);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, sw, sh);
        const sq = 8;
        ctx.fillStyle = '#ECEAE3';
        for (let y = 0; y < sh; y += sq) {
          for (let x = ((y / sq) % 2) * sq; x < sw; x += sq * 2) {
            ctx.fillRect(x, y, sq, sq);
          }
        }
      }

      // Sheet printable margin frame hint
      ctx.save();
      ctx.strokeStyle = 'rgba(79,70,229,0.18)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        project.sheet.marginLeftMm * pxPerMm,
        project.sheet.marginTopMm * pxPerMm,
        (sheetW - project.sheet.marginLeftMm - project.sheet.marginRightMm) * pxPerMm,
        (sheetH - project.sheet.marginTopMm - project.sheet.marginBottomMm) * pxPerMm
      );
      ctx.restore();

      const drawRuler = () => {
        if (!project.sheet.showRuler || sheetW < 95) return;
        const rLen = 50;
        const startX = (sheetW - 6 - rLen) * pxPerMm;
        const baseY = sh - 2.3 * pxPerMm;
        ctx.save();
        ctx.strokeStyle = '#52525B';
        ctx.fillStyle = '#52525B';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(startX, baseY);
        ctx.lineTo(startX + rLen * pxPerMm, baseY);
        for (let m = 0; m <= rLen; m++) {
          const th = (m % 10 === 0 ? 2.4 : m % 5 === 0 ? 1.5 : 0.85) * pxPerMm;
          ctx.moveTo(startX + m * pxPerMm, baseY);
          ctx.lineTo(startX + m * pxPerMm, baseY - th);
        }
        ctx.stroke();
        ctx.font = `700 ${Math.max(7, 1.85 * pxPerMm)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('0', startX - 1, baseY - 2.6 * pxPerMm);
        ctx.textAlign = 'right';
        ctx.fillText('50mm', startX + rLen * pxPerMm + 2, baseY - 2.6 * pxPerMm);
        ctx.restore();
      };

      const cache = new Map<string, HTMLCanvasElement>();

      if (combo) {
        // Mixed-size Combo Pack rendering
        for (const slot of combo.slots) {
          const activeProj = slot.siblingIndex === 1 && sibProject ? sibProject : project;
          const activePortrait = slot.siblingIndex === 1 && siblingPortraitCanvas ? siblingPortraitCanvas : portraitCanvas;
          const sub =
            slot.kind === 'notebook' && activeProj.fields.subjectMode === 'single'
              ? activeProj.fields.subject
              : '';
          const key = `${slot.siblingIndex}|${slot.kind}|${slot.labelW}x${slot.labelH}`;
          let lc = cache.get(key);
          if (!lc) {
            lc = document.createElement('canvas');
            drawLabelToCanvas(lc, {
              project: activeProj,
              portraitCanvas: activePortrait,
              subjectText: sub,
              labelWMm: slot.labelW,
              labelHMm: slot.labelH,
              bleedMm: slot.bleedMm,
              pxPerMm: Math.max(2.6, pxPerMm * 1.15),
              isRound: slot.isRound,
              cornerRadiusMm: slot.cornerRadiusMm,
              qrCanvas:
                slot.kind === 'notebook'
                  ? slot.siblingIndex === 1 && sibProject
                    ? siblingQrCanvas
                    : qrCanvas
                  : null,
            });
            cache.set(key, lc);
          }

          const tx = slot.trimX * pxPerMm;
          const ty = slot.trimY * pxPerMm;
          const bp = slot.bleedMm * pxPerMm;
          const cw = (slot.labelW + slot.bleedMm * 2) * pxPerMm;
          const ch = (slot.labelH + slot.bleedMm * 2) * pxPerMm;
          ctx.drawImage(lc, tx - bp, ty - bp, cw, ch);

          if (project.sheet.showCutLine) {
            ctx.save();
            ctx.strokeStyle = 'rgba(100,116,139,0.72)';
            ctx.lineWidth = 0.85;
            ctx.setLineDash([3, 2.5]);
            ctx.beginPath();
            if (slot.isRound) {
              ctx.ellipse(
                tx + (slot.labelW * pxPerMm) / 2,
                ty + (slot.labelH * pxPerMm) / 2,
                (slot.labelW * pxPerMm) / 2,
                (slot.labelH * pxPerMm) / 2,
                0,
                0,
                Math.PI * 2
              );
            } else {
              ctx.roundRect(
                tx,
                ty,
                slot.labelW * pxPerMm,
                slot.labelH * pxPerMm,
                slot.cornerRadiusMm * pxPerMm
              );
            }
            ctx.stroke();
            ctx.restore();
          }
          if (project.sheet.showCropMarks && !slot.isRound) {
            const tw = slot.labelW * pxPerMm;
            const th = slot.labelH * pxPerMm;
            const tick = 1.6 * pxPerMm;
            const off = Math.max(0.4, slot.bleedMm + 0.3) * pxPerMm;
            ctx.save();
            ctx.strokeStyle = '#3F3F46';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(tx - off - tick, ty); ctx.lineTo(tx - off, ty);
            ctx.moveTo(tx + tw + off, ty); ctx.lineTo(tx + tw + off + tick, ty);
            ctx.moveTo(tx - off - tick, ty + th); ctx.lineTo(tx - off, ty + th);
            ctx.moveTo(tx + tw + off, ty + th); ctx.lineTo(tx + tw + off + tick, ty + th);
            ctx.stroke();
            ctx.restore();
          }
        }

        if (project.sheet.showStudioFooter) {
          const footer = `SlipCraft Combo Pack  •  ${rawSheet.name}  •  ${combo.notebookCount} Notebook + ${combo.miniCount} Mini + ${combo.roundCount} Round  •  ${project.sheet.dpi} DPI  •  PRINT 100%`;
          ctx.fillStyle = '#71717A';
          ctx.font = `600 ${Math.max(7.5, 2.1 * pxPerMm)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(footer, 6 * pxPerMm, sh - 2.3 * pxPerMm, sw - 64 * pxPerMm);
        }
        drawRuler();
        return;
      }

      // Uniform sheet (with optional 50/50 Sibling Split)
      const slots = pages[safePageIdx] ?? [];
      const halfCut = Math.ceil(slots.length / 2);

      for (let i = 0; i < slots.length; i++) {
        const col = i % layout.cols;
        const row = Math.floor(i / layout.cols);
        if (row >= layout.rows) break;

        const isSib = Boolean(sibProject) && i >= halfCut;
        const activeProj = isSib && sibProject ? sibProject : project;
        const activePortrait = isSib && siblingPortraitCanvas ? siblingPortraitCanvas : portraitCanvas;
        const sub = slots[i] ?? '';
        const cacheKey = `${isSib ? '1' : '0'}|${sub}`;
        let lc = cache.get(cacheKey);
        if (!lc) {
          lc = document.createElement('canvas');
          drawLabelToCanvas(lc, {
            project: activeProj,
            portraitCanvas: activePortrait,
            subjectText: sub,
            labelWMm: layout.labelW,
            labelHMm: layout.labelH,
            bleedMm: layout.bleedMm,
            pxPerMm: Math.max(2.6, pxPerMm * 1.15),
            isRound: project.sheet.isRoundLabel,
            cornerRadiusMm: project.sheet.cornerRadiusMm,
            qrCanvas: isSib && sibProject ? siblingQrCanvas : qrCanvas,
          });
          cache.set(cacheKey, lc);
        }

        const trimX = (layout.startX + col * (layout.cellW + layout.gapX)) * pxPerMm;
        const trimY = (layout.startY + row * (layout.cellH + layout.gapY)) * pxPerMm;
        const bleedPx = layout.bleedMm * pxPerMm;
        const drawW = layout.cellW * pxPerMm;
        const drawH = layout.cellH * pxPerMm;
        ctx.drawImage(lc, trimX - bleedPx, trimY - bleedPx, drawW, drawH);

        const tw = layout.labelW * pxPerMm;
        const th = layout.labelH * pxPerMm;

        if (project.sheet.showBleedGuide && layout.bleedMm > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(244,63,94,0.65)';
          ctx.lineWidth = 0.9;
          ctx.strokeRect(trimX - bleedPx, trimY - bleedPx, drawW, drawH);
          ctx.restore();
        }

        if (project.sheet.showCutLine) {
          ctx.save();
          ctx.strokeStyle = 'rgba(100,116,139,0.72)';
          ctx.lineWidth = 0.9;
          ctx.setLineDash([3, 2.5]);
          ctx.beginPath();
          if (project.sheet.isRoundLabel) {
            ctx.ellipse(trimX + tw / 2, trimY + th / 2, tw / 2, th / 2, 0, 0, Math.PI * 2);
          } else {
            ctx.roundRect(trimX, trimY, tw, th, project.sheet.cornerRadiusMm * pxPerMm);
          }
          ctx.stroke();
          ctx.restore();
        }

        if (project.sheet.showCropMarks) {
          const isLeftEdge = col === 0;
          const isRightEdge = col === layout.cols - 1;
          const isTopEdge = row === 0;
          const isBottomEdge = row === layout.rows - 1;
          const outerLen = 2.8 * pxPerMm;
          const innerLen = Math.min(2.0, Math.max(0.7, layout.gapX * 0.45)) * pxPerMm;
          const innerLenY = Math.min(2.0, Math.max(0.7, layout.gapY * 0.45)) * pxPerMm;
          const off = Math.max(0.45, layout.bleedMm + 0.35) * pxPerMm;
          const lx = isLeftEdge ? outerLen : innerLen;
          const rx = isRightEdge ? outerLen : innerLen;
          const tyLen = isTopEdge ? outerLen : innerLenY;
          const byLen = isBottomEdge ? outerLen : innerLenY;

          ctx.save();
          ctx.strokeStyle = '#27272A';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          if (isLeftEdge || layout.gapX >= 1.5) { ctx.moveTo(trimX - off - lx, trimY); ctx.lineTo(trimX - off, trimY); }
          if (isTopEdge || layout.gapY >= 1.5) { ctx.moveTo(trimX, trimY - off - tyLen); ctx.lineTo(trimX, trimY - off); }
          if (isRightEdge || layout.gapX >= 1.5) { ctx.moveTo(trimX + tw + off, trimY); ctx.lineTo(trimX + tw + off + rx, trimY); }
          if (isTopEdge || layout.gapY >= 1.5) { ctx.moveTo(trimX + tw, trimY - off - tyLen); ctx.lineTo(trimX + tw, trimY - off); }
          if (isLeftEdge || layout.gapX >= 1.5) { ctx.moveTo(trimX - off - lx, trimY + th); ctx.lineTo(trimX - off, trimY + th); }
          if (isBottomEdge || layout.gapY >= 1.5) { ctx.moveTo(trimX, trimY + th + off); ctx.lineTo(trimX, trimY + th + off + byLen); }
          if (isRightEdge || layout.gapX >= 1.5) { ctx.moveTo(trimX + tw + off, trimY + th); ctx.lineTo(trimX + tw + off + rx, trimY + th); }
          if (isBottomEdge || layout.gapY >= 1.5) { ctx.moveTo(trimX + tw, trimY + th + off); ctx.lineTo(trimX + tw, trimY + th + off + byLen); }
          ctx.stroke();
          ctx.restore();
        }
      }

      if (project.sheet.showStudioFooter) {
        const footer = `SlipCraft Studio  •  Page ${safePageIdx + 1}/${pages.length}  •  ${rawSheet.name}  •  Trim ${formatMm(layout.labelW)}×${formatMm(layout.labelH)}  •  ${project.sheet.dpi} DPI  •  PRINT 100%`;
        ctx.fillStyle = '#71717A';
        ctx.font = `600 ${Math.max(7.5, 2.1 * pxPerMm)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(footer, 6 * pxPerMm, sh - 2.3 * pxPerMm, sw - 64 * pxPerMm);
      }
      drawRuler();
    };

    renderSheet();
    document.fonts?.ready.then(renderSheet);
    return () => {
      cancelled = true;
    };
  }, [viewMode, project, layout, combo, portraitCanvas, siblingPortraitCanvas, qrCanvas, siblingQrCanvas, pages, safePageIdx, rawSheet.name]);

  // Trackpad/Ctrl+wheel zoom without React passive-listener warning
  useEffect(() => {
    const el = singleCanvasRef.current;
    if (!el || viewMode !== 'single') return;
    const onWheel = (e: WheelEvent) => {
      if (!project.fields.showPhoto || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const nextZoom = Math.max(
        0.65,
        Math.min(2.8, Number((project.photo.zoom - e.deltaY * 0.004).toFixed(2)))
      );
      onZoomChange(nextZoom);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [viewMode, project.fields.showPhoto, project.photo.zoom, onZoomChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (viewMode !== 'single') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchRef.current = { startDist: Math.max(1, dist), startZoom: project.photo.zoom };
      dragRef.current = null;
      return;
    }
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: project.photo.panX,
      panY: project.photo.panY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pointersRef.current.size === 2 && pinchRef.current && project.fields.showPhoto) {
      const pts = Array.from(pointersRef.current.values());
      const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = Math.max(
        0.65,
        Math.min(2.8, Number((pinchRef.current.startZoom * (curDist / pinchRef.current.startDist)).toFixed(2)))
      );
      onZoomChange(nextZoom);
      return;
    }
    if (!dragRef.current) return;
    const rawDx = e.clientX - dragRef.current.startX;
    const rawDy = e.clientY - dragRef.current.startY;
    if (Math.hypot(rawDx, rawDy) > 4) dragRef.current.moved = true;
    if (dragRef.current.moved && project.fields.showPhoto) {
      onPanChange(
        Math.max(-100, Math.min(100, Math.round(dragRef.current.panX + rawDx / 2.6))),
        Math.max(-100, Math.min(100, Math.round(dragRef.current.panY + rawDy / 2.6)))
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    const drag = dragRef.current;
    dragRef.current = null;
    if (pointersRef.current.size > 0 || !drag || drag.moved) return;

    // Click-to-jump: map pointer to normalized hitbox on slip
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const hit = hitBoxesRef.current.find(
      (b) => nx >= b.x && nx <= b.x + b.w && ny >= b.y && ny <= b.y + b.h
    );
    if (hit) onRegionClick(hit.region);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    dragRef.current = null;
  };

  const sheetCountLabel = combo ? combo.slots.length : layout.count;

  return (
    <section
      id="preview-stage"
      aria-label="Live sticker preview stage"
      className="studio-panel isolate-layout flex flex-col rounded-2xl overflow-hidden"
    >
      {/* Stage Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--studio-border)] bg-white px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <div role="tablist" aria-label="Preview view" className="grid w-full grid-cols-3 rounded-xl bg-[#f1efe9] p-0.5 sm:inline-flex sm:w-auto sm:p-1">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'single'}
            onClick={() => onViewModeChange('single')}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition sm:min-h-0 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm ${
              viewMode === 'single'
                ? 'bg-white text-[var(--studio-ink)] shadow-sm'
                : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Slip</span>
            <span className="hidden sm:inline">Single Slip</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'mockup'}
            onClick={() => onViewModeChange('mockup')}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition sm:min-h-0 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm ${
              viewMode === 'mockup'
                ? 'bg-white text-[var(--studio-ink)] shadow-sm'
                : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Mockup</span>
            <span className="hidden sm:inline">In Real Life</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'sheet'}
            onClick={() => onViewModeChange('sheet')}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition sm:min-h-0 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm ${
              viewMode === 'sheet'
                ? 'bg-white text-[var(--studio-ink)] shadow-sm'
                : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
            }`}
          >
            <Grid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Sheet ({sheetCountLabel})</span>
            <span className="hidden sm:inline">Print Sheet ({sheetCountLabel})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'single' && (
            <>
              {project.sibling.enabled && (
                <div className="inline-flex rounded-lg border border-[var(--studio-border)] bg-[#f1efe9] p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    aria-pressed={previewKid === 0}
                    onClick={() => setPreviewKid(0)}
                    className={`rounded-md px-2 py-1 ${previewKid === 0 ? 'bg-white text-[var(--brand-primary)] shadow-xs' : 'text-[var(--studio-muted)]'}`}
                  >
                    Kid 1
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewKid === 1}
                    onClick={() => setPreviewKid(1)}
                    className={`rounded-md px-2 py-1 ${previewKid === 1 ? 'bg-white text-[var(--brand-primary)] shadow-xs' : 'text-[var(--studio-muted)]'}`}
                  >
                    Kid 2
                  </button>
                </div>
              )}
              {project.photo.style !== 'original' && (
                <button
                  type="button"
                  onClick={() => setCompareOriginal((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    compareOriginal
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'border-[var(--studio-border)] bg-white text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  {compareOriginal ? 'Showing Original' : 'Compare Original'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuides((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  showGuides
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-[var(--studio-border)] bg-white text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Bleed &amp; Trim
              </button>
            </>
          )}
          {viewMode === 'sheet' && !combo && pages.length > 1 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-semibold tabular-nums">
              <button
                type="button"
                aria-label="Previous sheet page"
                disabled={safePageIdx === 0}
                onClick={() => setSheetPageIdx((i) => Math.max(0, i - 1))}
                className="rounded p-0.5 disabled:opacity-35 hover:bg-zinc-100"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span>
                Page {safePageIdx + 1} / {pages.length}
              </span>
              <button
                type="button"
                aria-label="Next sheet page"
                disabled={safePageIdx >= pages.length - 1}
                onClick={() => setSheetPageIdx((i) => Math.min(pages.length - 1, i + 1))}
                className="rounded p-0.5 disabled:opacity-35 hover:bg-zinc-100"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Warning banner if custom size doesn't fit sheet */}
      {!(combo ? combo.fits : layout.fits) && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          The chosen sticker size + bleed doesn’t fit cleanly inside this sheet’s margins. Try switching to a larger sheet (e.g. A3 / 12×18 in) or reducing margins/bleed.
        </div>
      )}

      {/* Main Canvas Stage (compact on mobile so Step 1 sits right below it) */}
      <div className="studio-grid-bg relative flex min-h-0 flex-1 flex-col items-center justify-center p-3 sm:p-6 lg:min-h-[540px] lg:p-8">
        {viewMode === 'single' ? (
          <div className="flex flex-col items-center gap-2 w-full sm:gap-3">
            <div className="relative flex max-w-full items-center justify-center rounded-xl p-1 sm:p-2">
              <canvas
                ref={singleCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                aria-label={`Live preview of ${project.fields.name || 'child'} name slip`}
                className="max-h-[210px] w-auto max-w-full rounded-lg shadow-[0_18px_38px_-18px_rgba(24,24,27,0.38)] touch-none cursor-grab active:cursor-grabbing sm:max-h-[340px] lg:max-h-[440px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--studio-muted)] sm:gap-x-4 sm:text-xs">
              <span className="inline-flex items-center gap-1 font-medium">
                <MousePointerClick className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                <span className="sm:hidden">Tap text to edit</span>
                <span className="hidden sm:inline">Click any text to edit</span>
              </span>
              <span className="inline-flex items-center gap-1 font-medium">
                <Move className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Drag photo to move</span>
                <span className="hidden sm:inline">Drag slip to pan photo</span>
              </span>
              {showGuides && layout.bleedMm > 0 && (
                <span className="hidden items-center gap-1.5 font-medium text-rose-700 sm:inline-flex">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-rose-500 bg-rose-100" />
                  Pink = {layout.bleedMm} mm bleed
                </span>
              )}
            </div>
          </div>
        ) : viewMode === 'mockup' ? (
          <MockupPreview
            project={project}
            layout={layout}
            portraitCanvas={portraitCanvas}
            qrCanvas={qrCanvas}
            onShareCard={onShareCard}
          />
        ) : (
          <div className="flex flex-col items-center gap-3 w-full">
            <div className="mb-0.5 text-center text-xs font-semibold text-[var(--studio-muted)] tabular-nums">
              {rawSheet.name} — {formatMm(combo ? combo.sheetW : layout.sheetW, project.sheet.customUnit === 'in' ? 'in' : 'mm')} ×{' '}
              {formatMm(combo ? combo.sheetH : layout.sheetH, project.sheet.customUnit === 'in' ? 'in' : 'mm')} ({combo ? combo.orientationUsed : layout.orientationUsed})
              {project.sibling.enabled ? ' • 50/50 Sibling Split' : ''}
              {combo ? ` • ${combo.notebookCount} Notebook + ${combo.miniCount} Mini + ${combo.roundCount} Round` : ''}
            </div>
            <canvas
              ref={sheetCanvasRef}
              aria-label={`Full print sheet preview with ${sheetCountLabel} stickers`}
              className="max-h-[260px] w-auto max-w-full border border-zinc-300 bg-white shadow-[0_20px_48px_-20px_rgba(24,24,27,0.42)] sm:max-h-[420px] lg:max-h-[540px]"
            />
            {project.sheet.showRuler && (
              <p className="text-[11px] font-medium text-[var(--studio-muted)]">
                Includes an exact <strong>0–50 mm check ruler</strong> in the bottom margin to verify 100% print scale.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Studio Metrics Footer */}
      <div className="grid grid-cols-2 divide-x divide-y divide-[var(--studio-border)] border-t border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-xs sm:grid-cols-5 sm:divide-y-0">
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[var(--studio-muted)]">Sticker Mode</div>
          <div className="font-bold text-[var(--studio-ink)] tabular-nums">
            {combo ? 'Combo Pack' : `${formatMm(layout.labelW)} × ${formatMm(layout.labelH)}`}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[var(--studio-muted)]">Sheet Size</div>
          <div className="font-bold text-[var(--studio-ink)] tabular-nums">
            {formatMm(combo ? combo.sheetW : layout.sheetW)} × {formatMm(combo ? combo.sheetH : layout.sheetH)}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[var(--studio-muted)]">Slips / Sheet</div>
          <div className="font-bold text-[var(--brand-primary)] tabular-nums">
            {combo ? `${combo.slots.length} mixed` : `${layout.count} (${layout.cols}×${layout.rows})`}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-[var(--studio-muted)]">Sheet Yield</div>
          <div className="font-bold text-[var(--studio-ink)] tabular-nums">
            {(combo ? combo.efficiencyPct : layout.efficiencyPct).toFixed(1)}%
          </div>
        </div>
        <div className="col-span-2 px-3.5 py-2.5 sm:col-span-1">
          <div className="text-[11px] font-medium text-[var(--studio-muted)]">Export Quality</div>
          <div className="font-bold text-emerald-700 tabular-nums">
            {project.sheet.dpi} DPI • {combo ? '1 page' : `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`}
          </div>
        </div>
      </div>
    </section>
  );
};
