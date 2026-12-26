import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  Palette,
  Tag,
  Printer,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Grid,
  Check,
  AlertTriangle,
  SlidersHorizontal,
  RotateCcw,
  FileDown,
  ArrowRight,
  Search,
  ImageDown,
} from 'lucide-react';
import type {
  BulkSettings,
  BulkStudentRow,
  ComputedLayout,
  MetaFieldKey,
  ProjectState,
  TemplateConfig,
  Unit,
} from '../types';
import {
  downloadBulkTemplateCsv,
  expandBulkSlips,
  exportBulkRosterCsv,
  parseRosterText,
  SAMPLE_BULK_ROWS,
} from '../lib/bulkCsv';
import { buildBulkSlipProject } from '../lib/pdfExport';
import { buildQrPayload, drawLabelToCanvas, getQrCanvas } from '../lib/labelCanvas';
import { fromMm, formatMm, getRawSheetSizeMm, toMm } from '../lib/sheetLayout';
import { LABEL_SIZE_PRESETS, LOCALE_LABELS, SHEET_SIZE_PRESETS } from '../lib/presets';
import { TemplateGallery } from './TemplateGallery';
import { QrOptionsPanel } from './QrOptionsPanel';

type BulkTab = 'roster' | 'templates' | 'labels' | 'sheet';

interface BulkWorkspaceProps {
  project: ProjectState;
  bulk: BulkSettings;
  layout: ComputedLayout;
  busy: boolean;
  onUpdateBulk: (patch: Partial<BulkSettings>) => void;
  onUpdateFields: (patch: Partial<ProjectState['fields']>) => void;
  onUpdateSheet: (patch: Partial<ProjectState['sheet']>) => void;
  onSelectTemplate: (tpl: TemplateConfig) => void;
  onPaletteChange: (id: string) => void;
  onPatternChange: (m: ProjectState['patternMode']) => void;
  onFontChange: (f: string) => void;
  onExportBulkPdf: () => void;
  onExportBulkSinglePagePdf: (pageIndex: number) => void;
  onExportBulkPagePng: (pageIndex: number) => void;
  onToast: (msg: string) => void;
}

const BULK_TABS: { id: BulkTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'roster', label: 'Roster', icon: FileSpreadsheet },
  { id: 'templates', label: 'Templates', icon: Palette },
  { id: 'labels', label: 'Labels', icon: Tag },
  { id: 'sheet', label: 'Sheet', icon: Printer },
];

export const BulkWorkspace: React.FC<BulkWorkspaceProps> = ({
  project,
  bulk,
  layout,
  busy,
  onUpdateBulk,
  onUpdateFields,
  onUpdateSheet,
  onSelectTemplate,
  onPaletteChange,
  onPatternChange,
  onFontChange,
  onExportBulkPdf,
  onExportBulkSinglePagePdf,
  onExportBulkPagePng,
  onToast,
}) => {
  const [tab, setTab] = useState<BulkTab>('roster');
  const [viewMode, setViewMode] = useState<'sheet' | 'single'>('sheet');
  const [pageIdx, setPageIdx] = useState(0);
  const [sampleIdx, setSampleIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const singleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const expanded = useMemo(() => expandBulkSlips(bulk), [bulk]);
  const perSheet = Math.max(1, layout.count);
  const totalPages = Math.max(1, Math.ceil(expanded.length / perSheet));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const safeSampleIdx = Math.min(sampleIdx, Math.max(0, bulk.rows.length - 1));
  const rawSheet = getRawSheetSizeMm(project.sheet);

  useEffect(() => {
    if (pageIdx >= totalPages) setPageIdx(0);
  }, [totalPages, pageIdx]);

  // Render live single student preview (photo-free!)
  useEffect(() => {
    if (viewMode !== 'single') return;
    const canvas = singleCanvasRef.current;
    if (!canvas) return;
    const row = bulk.rows[safeSampleIdx];
    if (!row) return;
    const sub = bulk.multiplyBySubjects
      ? bulk.subjectList.split(/[\n,;]+/)[0]?.trim() || ''
      : row.subject || '';
    const slipProj = buildBulkSlipProject(project, bulk, row, sub);
    const fullW = layout.labelW + layout.bleedMm * 2;
    const fullH = layout.labelH + layout.bleedMm * 2;
    const pxPerMm = 900 / Math.max(fullW, fullH);

    let cancelled = false;
    const draw = (qrCanvas: HTMLCanvasElement | null) => {
      if (cancelled) return;
      drawLabelToCanvas(canvas, {
        project: slipProj,
        portraitCanvas: null,
        subjectText: sub,
        labelWMm: layout.labelW,
        labelHMm: layout.labelH,
        bleedMm: layout.bleedMm,
        pxPerMm,
        isRound: project.sheet.isRoundLabel,
        cornerRadiusMm: project.sheet.cornerRadiusMm,
        qrCanvas,
      });
    };

    const drawWithQr = async () => {
      const qr = slipProj.fields.showQr
        ? await getQrCanvas(buildQrPayload(slipProj), '#18181B')
        : null;
      draw(qr);
    };
    drawWithQr();
    document.fonts?.ready.then(drawWithQr);
    return () => {
      cancelled = true;
    };
  }, [viewMode, project, bulk, layout, safeSampleIdx]);

  // Render live paginated bulk print sheet preview!
  useEffect(() => {
    if (viewMode !== 'sheet') return;
    const canvas = sheetCanvasRef.current;
    if (!canvas) return;
    const maxPx = 1120;
    const pxPerMm = maxPx / Math.max(layout.sheetW, layout.sheetH);
    const sw = Math.max(100, Math.round(layout.sheetW * pxPerMm));
    const sh = Math.max(100, Math.round(layout.sheetH * pxPerMm));
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const render = async () => {
      const pageSlips = expanded.slice(safePageIdx * perSheet, (safePageIdx + 1) * perSheet);
      const qrMap = new Map<string, HTMLCanvasElement | null>();
      if (project.fields.showQr) {
        const uniquePayloads = new Map<string, string>();
        for (const entry of pageSlips) {
          const slipProj = buildBulkSlipProject(project, bulk, entry.row, entry.subjectText);
          const payload = buildQrPayload(slipProj);
          if (payload && !uniquePayloads.has(payload)) {
            uniquePayloads.set(payload, payload);
          }
        }
        await Promise.all(
          Array.from(uniquePayloads.keys()).map(async (payload) => {
            qrMap.set(payload, await getQrCanvas(payload, '#18181B'));
          })
        );
      }
      if (cancelled) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sw, sh);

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
          const slipProj = buildBulkSlipProject(project, bulk, entry.row, entry.subjectText);
          const payload = slipProj.fields.showQr ? buildQrPayload(slipProj) : '';
          drawLabelToCanvas(lc, {
            project: slipProj,
            portraitCanvas: null,
            subjectText: entry.subjectText,
            labelWMm: layout.labelW,
            labelHMm: layout.labelH,
            bleedMm: layout.bleedMm,
            pxPerMm: Math.max(2.6, pxPerMm * 1.15),
            isRound: project.sheet.isRoundLabel,
            cornerRadiusMm: project.sheet.cornerRadiusMm,
            qrCanvas: payload ? qrMap.get(payload) ?? null : null,
          });
          cache.set(key, lc);
        }

        const trimX = (layout.startX + col * (layout.cellW + layout.gapX)) * pxPerMm;
        const trimY = (layout.startY + row * (layout.cellH + layout.gapY)) * pxPerMm;
        const bp = layout.bleedMm * pxPerMm;
        ctx.drawImage(lc, trimX - bp, trimY - bp, layout.cellW * pxPerMm, layout.cellH * pxPerMm);

        const tw = layout.labelW * pxPerMm;
        const th = layout.labelH * pxPerMm;
        if (project.sheet.showCutLine) {
          ctx.save();
          ctx.strokeStyle = 'rgba(100,116,139,0.72)';
          ctx.lineWidth = 0.85;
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
          const isL = col === 0;
          const isR = col === layout.cols - 1;
          const isT = row === 0;
          const isB = row === layout.rows - 1;
          const outL = 2.8 * pxPerMm;
          const inX = Math.min(2.0, Math.max(0.7, layout.gapX * 0.45)) * pxPerMm;
          const inY = Math.min(2.0, Math.max(0.7, layout.gapY * 0.45)) * pxPerMm;
          const off = Math.max(0.45, layout.bleedMm + 0.35) * pxPerMm;
          ctx.save();
          ctx.strokeStyle = '#27272A';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          if (isL || layout.gapX >= 1.5) { ctx.moveTo(trimX - off - (isL ? outL : inX), trimY); ctx.lineTo(trimX - off, trimY); }
          if (isT || layout.gapY >= 1.5) { ctx.moveTo(trimX, trimY - off - (isT ? outL : inY)); ctx.lineTo(trimX, trimY - off); }
          if (isR || layout.gapX >= 1.5) { ctx.moveTo(trimX + tw + off, trimY); ctx.lineTo(trimX + tw + off + (isR ? outL : inX), trimY); }
          if (isT || layout.gapY >= 1.5) { ctx.moveTo(trimX + tw, trimY - off - (isT ? outL : inY)); ctx.lineTo(trimX + tw, trimY - off); }
          if (isL || layout.gapX >= 1.5) { ctx.moveTo(trimX - off - (isL ? outL : inX), trimY + th); ctx.lineTo(trimX - off, trimY + th); }
          if (isB || layout.gapY >= 1.5) { ctx.moveTo(trimX, trimY + th + off); ctx.lineTo(trimX, trimY + th + off + (isB ? outL : inY)); }
          if (isR || layout.gapX >= 1.5) { ctx.moveTo(trimX + tw + off, trimY + th); ctx.lineTo(trimX + tw + off + (isR ? outL : inX), trimY + th); }
          if (isB || layout.gapY >= 1.5) { ctx.moveTo(trimX + tw, trimY + th + off); ctx.lineTo(trimX + tw, trimY + th + off + (isB ? outL : inY)); }
          ctx.stroke();
          ctx.restore();
        }
      }

      if (project.sheet.showStudioFooter) {
        const footer = `SlipCraft Bulk Batch  •  Page ${safePageIdx + 1}/${totalPages}  •  ${rawSheet.name}  •  ${bulk.rows.length} Students / ${expanded.length} Slips  •  ${project.sheet.dpi} DPI  •  PRINT 100%`;
        ctx.fillStyle = '#71717A';
        ctx.font = `600 ${Math.max(7.5, 2.0 * pxPerMm)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(footer, 6 * pxPerMm, sh - 2.3 * pxPerMm, sw - 64 * pxPerMm);
      }

      if (project.sheet.showRuler && layout.sheetW >= 95) {
        const rLen = 50;
        const startX = (layout.sheetW - 6 - rLen) * pxPerMm;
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
        ctx.font = `700 ${Math.max(7, 1.8 * pxPerMm)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('0', startX - 1, baseY - 2.6 * pxPerMm);
        ctx.textAlign = 'right';
        ctx.fillText('50mm', startX + rLen * pxPerMm + 2, baseY - 2.6 * pxPerMm);
        ctx.restore();
      }
    };

    render();
    document.fonts?.ready.then(render);
    return () => {
      cancelled = true;
    };
  }, [viewMode, project, bulk, layout, expanded, safePageIdx, perSheet, totalPages, rawSheet.name]);

  const handleCsvFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = parseRosterText(String(reader.result || ''), bulk.defaultCopies);
      setWarnings(res.warnings);
      if (res.rows.length > 0) {
        onUpdateBulk({ rows: res.rows });
        setPageIdx(0);
        setSampleIdx(0);
        onToast(`Loaded ${res.rows.length} students from "${file.name}"`);
      }
    };
    reader.readAsText(file);
  };

  const handlePasteImport = () => {
    const res = parseRosterText(pasteText, bulk.defaultCopies);
    setWarnings(res.warnings);
    if (res.rows.length > 0) {
      onUpdateBulk({ rows: res.rows });
      setPasteText('');
      setPageIdx(0);
      setSampleIdx(0);
      onToast(`Imported ${res.rows.length} students from spreadsheet text!`);
    }
  };

  const updateRow = (id: string, patch: Partial<BulkStudentRow>) => {
    onUpdateBulk({
      rows: bulk.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const deleteRow = (id: string) => {
    onUpdateBulk({ rows: bulk.rows.filter((r) => r.id !== id) });
  };

  const addRow = () => {
    onUpdateBulk({
      rows: [
        ...bulk.rows,
        {
          id: `bulk-${Date.now()}`,
          name: 'New Student',
          className: bulk.rows[0]?.className || 'Grade 3',
          section: bulk.rows[0]?.section || 'A',
          rollNo: String(bulk.rows.length + 1),
          school: bulk.globalSchool,
          subject: '',
          phone: '',
          year: bulk.globalYear,
          extra: '',
          copies: bulk.defaultCopies,
        },
      ],
    });
  };

  const applyCopiesAll = (copies: number) => {
    onUpdateBulk({
      defaultCopies: copies,
      rows: bulk.rows.map((r) => ({ ...r, copies })),
    });
  };

  const sortRosterAlpha = () => {
    onUpdateBulk({
      rows: [...bulk.rows].sort((a, b) => a.name.localeCompare(b.name)),
    });
    onToast('Sorted students A–Z');
  };

  const sortRosterByClass = () => {
    onUpdateBulk({
      rows: [...bulk.rows].sort((a, b) => {
        const cls = a.className.localeCompare(b.className, undefined, { numeric: true });
        if (cls !== 0) return cls;
        const sec = a.section.localeCompare(b.section);
        if (sec !== 0) return sec;
        return a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true });
      }),
    });
    onToast('Sorted by Class → Section → ID');
  };

  const filteredRows = searchQuery.trim()
    ? bulk.rows
        .map((r, originalIndex) => ({ r, originalIndex }))
        .filter(({ r }) => {
          const q = searchQuery.toLowerCase();
          return (
            r.name.toLowerCase().includes(q) ||
            r.className.toLowerCase().includes(q) ||
            r.section.toLowerCase().includes(q) ||
            r.rollNo.toLowerCase().includes(q)
          );
        })
    : bulk.rows.map((r, originalIndex) => ({ r, originalIndex }));

  const applySheetPreset = (presetId: string) => {
    const s = SHEET_SIZE_PRESETS.find((x) => x.id === presetId);
    if (!s) return;
    const unit: Unit =
      presetId === '12x18' || presetId === '13x19' || presetId === 'letter' || presetId === 'legal' || presetId === '4x6' || presetId === '5x7'
        ? 'in'
        : 'mm';
    const small = presetId === '4x6' || presetId === '5x7';
    onUpdateSheet({
      presetId: s.id,
      customWidth: fromMm(s.widthMm, unit),
      customHeight: fromMm(s.heightMm, unit),
      customUnit: unit,
      marginTopMm: small ? 3 : 5,
      marginBottomMm: small ? 5 : 7,
      marginLeftMm: small ? 3 : 5,
      marginRightMm: small ? 3 : 5,
      comboMode: false,
    });
  };

  const applyLabelPreset = (presetId: string) => {
    const l = LABEL_SIZE_PRESETS.find((x) => x.id === presetId);
    if (!l || presetId === 'custom') {
      onUpdateSheet({ labelPresetId: 'custom' });
      return;
    }
    onUpdateSheet({
      labelPresetId: l.id,
      labelWidth: fromMm(l.widthMm, project.sheet.labelUnit),
      labelHeight: fromMm(l.heightMm, project.sheet.labelUnit),
      cornerRadiusMm: l.cornerRadiusMm,
      isRoundLabel: Boolean(l.isRound),
      comboMode: false,
    });
  };

  return (
    <div className="grid gap-3 sm:gap-5 lg:grid-cols-[384px_minmax(0,1fr)] lg:items-start">
      {/* Left Bulk Control Rail (below preview on mobile) */}
      <aside
        aria-label="School bulk controls"
        className="studio-panel isolate-layout order-2 flex flex-col overflow-hidden rounded-2xl lg:order-1 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-108px)]"
      >
        <nav
          aria-label="Bulk workflow sections"
          className="grid grid-cols-4 border-b border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-1.5"
        >
          {BULK_TABS.map((t, idx) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => setTab(t.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-[11px] font-bold transition sm:gap-1 sm:text-xs ${
                  active
                    ? 'bg-white text-[var(--brand-primary)] shadow-sm ring-1 ring-[var(--studio-border)]'
                    : 'text-[var(--studio-muted)] hover:bg-white/60 hover:text-[var(--studio-ink)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>
                  {idx + 1}. {t.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-4">
          {/* TAB 1: ROSTER CSV */}
          {tab === 'roster' && (
            <>
              <p className="text-xs font-semibold text-[var(--studio-muted)]">
                Download the template, add student names in Excel or Sheets, and upload it back.
              </p>

              {/* 1-Click Template Download + Upload */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={downloadBulkTemplateCsv}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-white px-3 py-3 text-xs font-bold text-[var(--studio-ink)] shadow-xs hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
                >
                  <Download className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  Template CSV
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-3 py-3 text-xs font-bold text-white shadow-xs hover:bg-[var(--brand-primary-hover)]"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Upload CSV
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.tsv,text/csv,text/tab-separated-values"
                  className="sr-only"
                  onChange={(e) => {
                    handleCsvFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {warnings.length > 0 && (
                <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                  {warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Simple Copies per Student */}
              <div className="space-y-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--studio-ink)]">Slips per Student</span>
                  <span className="text-[11px] font-bold text-[var(--brand-primary)] tabular-nums">
                    {expanded.length} total slips
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {[1, 2, 4, 6, 10, 20].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => applyCopiesAll(n)}
                      className={`rounded-lg border py-1.5 text-xs font-bold tabular-nums transition ${
                        bulk.defaultCopies === n
                          ? 'border-[var(--brand-primary)] bg-white text-[var(--brand-primary)] shadow-xs'
                          : 'border-[var(--studio-border)] bg-white/70 text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
                      }`}
                    >
                      {n}×
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean Student List */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--studio-ink)]">
                    Students ({bulk.rows.length})
                  </span>
                  <button
                    type="button"
                    onClick={addRow}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--brand-primary)]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add Student
                  </button>
                </div>

                {bulk.rows.length > 5 && (
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                    <input
                      type="search"
                      aria-label="Search students"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Find student by name, class, or ID…"
                      className="w-full rounded-lg border border-[var(--studio-border)] bg-white py-1.5 pl-8 pr-2.5 text-xs"
                    />
                  </div>
                )}

                <div className="thin-scroll max-h-56 divide-y divide-[var(--studio-border)] overflow-y-auto rounded-xl border border-[var(--studio-border)] bg-white">
                  {filteredRows.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-[var(--studio-muted)]">
                      No students match “{searchQuery}”.
                    </div>
                  ) : (
                  filteredRows.map(({ r, originalIndex: i }) => (
                    <div key={r.id} className="flex items-center gap-1.5 px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSampleIdx(i);
                          setViewMode('single');
                        }}
                        title="Preview this student"
                        className="w-5 shrink-0 text-center text-[10px] font-bold text-[var(--studio-muted)] hover:text-[var(--brand-primary)] tabular-nums"
                      >
                        {i + 1}
                      </button>
                      <input
                        type="text"
                        aria-label={`Student ${i + 1} name`}
                        value={r.name}
                        onChange={(e) => updateRow(r.id, { name: e.target.value })}
                        className="min-w-0 flex-1 rounded border border-transparent px-1.5 py-0.5 text-xs font-bold hover:border-[var(--studio-border)] focus:border-[var(--brand-primary)]"
                      />
                      <input
                        type="text"
                        aria-label={`Student ${i + 1} class`}
                        value={r.className}
                        onChange={(e) => updateRow(r.id, { className: e.target.value })}
                        className="w-16 rounded border border-transparent px-1 py-0.5 text-[11px] text-[var(--studio-muted)] hover:border-[var(--studio-border)]"
                      />
                      <input
                        type="number"
                        min={1}
                        max={200}
                        aria-label={`Student ${i + 1} copies`}
                        value={r.copies}
                        onChange={(e) =>
                          updateRow(r.id, { copies: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-10 rounded border border-[var(--studio-border)] px-1 py-0.5 text-center text-[11px] font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        aria-label={`Delete ${r.name}`}
                        onClick={() => deleteRow(r.id)}
                        className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                  )}
                </div>
              </div>

              {/* Advanced Roster Options (Hidden by Default) */}
              <details className="rounded-xl border border-[var(--studio-border)] bg-white">
                <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-[var(--studio-ink)]">
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    Advanced Roster Options
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                    Paste, Subjects, Sort
                  </span>
                </summary>
                <div className="space-y-3 border-t border-[var(--studio-border)] p-3">
                  <div>
                    <label htmlFor="bulk-paste" className="mb-1 block text-[11px] font-bold text-[var(--studio-muted)]">
                      Paste directly from Excel / Sheets
                    </label>
                    <textarea
                      id="bulk-paste"
                      rows={3}
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      placeholder={'Name,Class,Section,ID\nDhwani,Grade 3,A,14'}
                      className="w-full rounded-lg border border-[var(--studio-border)] px-2 py-1.5 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handlePasteImport}
                      disabled={!pasteText.trim()}
                      className="mt-1.5 w-full rounded-lg bg-zinc-900 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                    >
                      Import Pasted Rows
                    </button>
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--studio-border)] pt-2.5">
                    <label className="flex items-center justify-between text-xs font-semibold">
                      <span>Repeat for each subject</span>
                      <input
                        type="checkbox"
                        checked={bulk.multiplyBySubjects}
                        onChange={(e) => onUpdateBulk({ multiplyBySubjects: e.target.checked })}
                      />
                    </label>
                    {bulk.multiplyBySubjects && (
                      <textarea
                        rows={2}
                        aria-label="Bulk subject list"
                        value={bulk.subjectList}
                        onChange={(e) => onUpdateBulk({ subjectList: e.target.value })}
                        className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1 text-xs"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-[var(--studio-border)] pt-2.5">
                    <div>
                      <label className="mb-1 flex items-center justify-between text-[11px] font-bold">
                        <span>School Override</span>
                        <input type="checkbox" checked={bulk.useGlobalSchool} onChange={(e) => onUpdateBulk({ useGlobalSchool: e.target.checked })} />
                      </label>
                      <input type="text" value={bulk.globalSchool} onChange={(e) => onUpdateBulk({ globalSchool: e.target.value })} className="w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs" />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center justify-between text-[11px] font-bold">
                        <span>Year Override</span>
                        <input type="checkbox" checked={bulk.useGlobalYear} onChange={(e) => onUpdateBulk({ useGlobalYear: e.target.checked })} />
                      </label>
                      <input type="text" value={bulk.globalYear} onChange={(e) => onUpdateBulk({ globalYear: e.target.value })} className="w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={sortRosterAlpha}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] py-1.5 text-[11px] font-bold hover:bg-zinc-100"
                    >
                      Sort A–Z
                    </button>
                    <button
                      type="button"
                      onClick={sortRosterByClass}
                      className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] py-1.5 text-[11px] font-bold hover:bg-zinc-100"
                    >
                      Sort Class/ID
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportBulkRosterCsv(bulk.rows);
                        onToast(`Exported ${bulk.rows.length} students to CSV`);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] py-1.5 text-[11px] font-bold hover:bg-zinc-100"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateBulk({ rows: SAMPLE_BULK_ROWS })}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] py-1.5 text-[11px] font-bold hover:bg-zinc-100"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Reset Sample
                    </button>
                  </div>
                </div>
              </details>

              <button
                type="button"
                onClick={() => setTab('templates')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-[var(--brand-primary-hover)]"
              >
                Next: Pick a Design
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}

          {/* TAB 2: CLASSIC NO-PHOTO TEMPLATES */}
          {tab === 'templates' && (
            <>
              <TemplateGallery
                project={{
                  ...project,
                  fields: {
                    ...project.fields,
                    name: bulk.rows[safeSampleIdx]?.name || 'Dhwani',
                    className: bulk.rows[safeSampleIdx]?.className || 'Grade 3',
                    section: bulk.rows[safeSampleIdx]?.section || 'A',
                    rollNo: bulk.rows[safeSampleIdx]?.rollNo || '14',
                  },
                }}
                portraitCanvas={null}
                noPhoto
                defaultCategory="Classic"
                onSelectTemplate={onSelectTemplate}
                onPaletteChange={onPaletteChange}
                onPatternChange={onPatternChange}
                onFontChange={onFontChange}
              />
              <button
                type="button"
                onClick={() => setTab('labels')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-[var(--brand-primary-hover)]"
              >
                Next: Choose Labels
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}

          {/* TAB 3: SIMPLE LABELS & ADVANCED STYLE */}
          {tab === 'labels' && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[var(--studio-muted)]">
                Pick your country’s school label words or toggle fields below.
              </p>

              <div className="grid grid-cols-4 gap-1.5">
                {([
                  ['intl', 'Intl'],
                  ['us', 'US'],
                  ['uk', 'UK'],
                  ['in', 'India'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={project.fields.labelLocale === id}
                    onClick={() => onUpdateFields({ labelLocale: id, ...LOCALE_LABELS[id] })}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      project.fields.labelLocale === id
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                        : 'border-[var(--studio-border)] bg-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <label className="flex items-center justify-between rounded-xl border border-[var(--studio-border)] bg-white px-3 py-2.5">
                  <span>School name</span>
                  <input type="checkbox" checked={project.fields.showSchool} onChange={(e) => onUpdateFields({ showSchool: e.target.checked })} />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-[var(--studio-border)] bg-white px-3 py-2.5">
                  <span>Subject line</span>
                  <input type="checkbox" checked={project.fields.showSubject} onChange={(e) => onUpdateFields({ showSubject: e.target.checked })} />
                </label>
              </div>

              <details className="rounded-xl border border-[var(--studio-border)] bg-white">
                <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-[var(--studio-ink)]">
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    Advanced Label Options
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                    Rename, Style, QR
                  </span>
                </summary>
                <div className="space-y-3 border-t border-[var(--studio-border)] p-3">
                  <div className="space-y-1.5">
                    {project.fields.fieldStyle.metaOrder.map((key: MetaFieldKey) => {
                      const lblVal = key === 'class' ? project.fields.classLabel : key === 'section' ? project.fields.sectionLabel : project.fields.rollLabel;
                      const shown = key === 'class' ? project.fields.showClass : key === 'section' ? project.fields.showSection : project.fields.showRollNo;
                      return (
                        <div key={key} className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2.5 py-1.5">
                          <input type="checkbox" checked={shown} onChange={(e) => onUpdateFields(key === 'class' ? { showClass: e.target.checked } : key === 'section' ? { showSection: e.target.checked } : { showRollNo: e.target.checked })} />
                          <span className="w-16 text-[11px] font-semibold capitalize text-[var(--studio-muted)]">{key === 'roll' ? 'ID / Roll' : key}</span>
                          <input type="text" maxLength={14} value={lblVal} onChange={(e) => onUpdateFields(key === 'class' ? { classLabel: e.target.value } : key === 'section' ? { sectionLabel: e.target.value } : { rollLabel: e.target.value })} className="flex-1 rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-extrabold text-[var(--brand-primary)]" />
                        </div>
                      );
                    })}
                    <div className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2.5 py-1.5">
                      <input type="checkbox" checked={project.fields.showExtra} onChange={(e) => onUpdateFields({ showExtra: e.target.checked })} />
                      <span className="w-16 text-[11px] font-semibold text-[var(--studio-muted)]">Extra</span>
                      <input type="text" maxLength={14} value={project.fields.extraLabel} onChange={(e) => onUpdateFields({ extraLabel: e.target.value })} className="flex-1 rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-extrabold text-[var(--brand-primary)]" />
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {([['card', 'Card'], ['outline', 'Line'], ['solid', 'Solid'], ['underline', 'Rule'], ['minimal', 'Clean']] as const).map(([id, lbl]) => (
                      <button key={id} type="button" onClick={() => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, chipStyle: id } })} className={`rounded border py-1 text-[10px] font-bold ${project.fields.fieldStyle.chipStyle === id ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--studio-border)]'}`}>
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                    <label className="col-span-2 flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5">
                      <span>Year badge</span>
                      <input type="checkbox" checked={project.fields.showYear} onChange={(e) => onUpdateFields({ showYear: e.target.checked })} />
                    </label>
                    <QrOptionsPanel
                      project={project}
                      onUpdateFields={onUpdateFields}
                      toggleLabel="QR code"
                      isBulk
                    />
                  </div>
                </div>
              </details>

              <button
                type="button"
                onClick={() => setTab('sheet')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-[var(--brand-primary-hover)]"
              >
                Next: Choose Print Size
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* TAB 4: SHEET & PRINT */}
          {tab === 'sheet' && (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[var(--studio-muted)]">
                Pick where you’ll print — ready for any home printer or sticker shop.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: '12x18', title: 'Sticker Shop', sub: '12 × 18 in' },
                  { id: 'a4', title: 'Home / Office', sub: 'A4 paper' },
                  { id: 'letter', title: 'US / Canada', sub: 'Letter paper' },
                  { id: 'sra3', title: 'Big Press', sub: 'SRA3 sheet' },
                ] as const).map((card) => {
                  const active = project.sheet.presetId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => applySheetPreset(card.id)}
                      className={`rounded-xl border p-3 text-left transition ${active ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]' : 'border-[var(--studio-border)] bg-white'}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold">{card.title}</span>
                        {active && <Check className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />}
                      </div>
                      <div className="text-[11px] text-[var(--studio-muted)]">{card.sub}</div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 tabular-nums">
                Ready! <strong>{expanded.length} slips</strong> for <strong>{bulk.rows.length} students</strong> across <strong>{totalPages} {totalPages === 1 ? 'page' : 'pages'}</strong>.
              </div>

              <button
                type="button"
                disabled={busy || expanded.length === 0}
                onClick={onExportBulkPdf}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                Download Bulk PDF
              </button>

              <details className="rounded-xl border border-[var(--studio-border)] bg-white">
                <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold">
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    Advanced Print Settings
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                    Sizes, Bleed, DPI
                  </span>
                </summary>
                <div className="space-y-2.5 border-t border-[var(--studio-border)] p-3">
                  <select aria-label="All sheet sizes" value={project.sheet.presetId} onChange={(e) => applySheetPreset(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2.5 py-1.5 text-xs font-bold">
                    {SHEET_SIZE_PRESETS.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} — {s.subtitle}</option>
                    ))}
                  </select>
                  {project.sheet.presetId === 'custom' && (
                    <div className="grid grid-cols-3 gap-2">
                      <input type="number" aria-label="Custom sheet width" value={project.sheet.customWidth} onChange={(e) => onUpdateSheet({ customWidth: Number(e.target.value) })} className="rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                      <input type="number" aria-label="Custom sheet height" value={project.sheet.customHeight} onChange={(e) => onUpdateSheet({ customHeight: Number(e.target.value) })} className="rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                      <select
                        aria-label="Custom sheet unit"
                        value={project.sheet.customUnit}
                        onChange={(e) => {
                          const unit = e.target.value as Unit;
                          onUpdateSheet({
                            customUnit: unit,
                            customWidth: fromMm(toMm(project.sheet.customWidth, project.sheet.customUnit), unit),
                            customHeight: fromMm(toMm(project.sheet.customHeight, project.sheet.customUnit), unit),
                          });
                        }}
                        className="rounded border border-[var(--studio-border)] px-1.5 py-1 text-xs font-bold"
                      >
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  )}
                  <select id="bulk-label-preset" aria-label="Slip size" value={project.sheet.labelPresetId} onChange={(e) => applyLabelPreset(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2.5 py-1.5 text-xs font-bold">
                    {LABEL_SIZE_PRESETS.map((l) => (
                      <option key={l.id} value={l.id}>{l.name} — {l.subtitle}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label htmlFor="b-bleed" className="block text-[10px] font-bold text-[var(--studio-muted)]">Bleed</label>
                      <input id="b-bleed" type="number" step={0.5} min={0} max={5} value={project.sheet.bleedMm} onChange={(e) => onUpdateSheet({ bleedMm: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                    </div>
                    <div>
                      <label htmlFor="b-gx" className="block text-[10px] font-bold text-[var(--studio-muted)]">Gap X</label>
                      <input id="b-gx" type="number" step={0.5} min={0} max={25} value={project.sheet.gapXMm} onChange={(e) => onUpdateSheet({ gapXMm: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                    </div>
                    <div>
                      <label htmlFor="b-gy" className="block text-[10px] font-bold text-[var(--studio-muted)]">Gap Y</label>
                      <input id="b-gy" type="number" step={0.5} min={0} max={25} value={project.sheet.gapYMm} onChange={(e) => onUpdateSheet({ gapYMm: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                    <label className="flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5">
                      <span>Crop Marks</span>
                      <input type="checkbox" checked={project.sheet.showCropMarks} onChange={(e) => onUpdateSheet({ showCropMarks: e.target.checked })} />
                    </label>
                    <label className="flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5">
                      <span>50 mm Ruler</span>
                      <input type="checkbox" checked={project.sheet.showRuler} onChange={(e) => onUpdateSheet({ showRuler: e.target.checked })} />
                    </label>
                  </div>
                  <select aria-label="Bulk print DPI" value={project.sheet.dpi} onChange={(e) => onUpdateSheet({ dpi: Number(e.target.value) as 300 | 200 | 150 })} className="w-full rounded-lg border border-[var(--studio-border)] px-2.5 py-1.5 text-xs font-bold">
                    <option value={300}>300 DPI (Studio Press)</option>
                    <option value={200}>200 DPI (Fast Laser/Inkjet)</option>
                    <option value={150}>150 DPI (Draft Proof)</option>
                  </select>
                </div>
              </details>
            </div>
          )}
        </div>
      </aside>

      {/* Right Bulk Live Preview Stage (above controls on mobile) */}
      <div className="order-1 space-y-3 lg:order-2 lg:space-y-4">
        <section
          id="preview-stage"
          aria-label="Bulk print sheet preview"
          className="studio-panel isolate-layout flex flex-col overflow-hidden rounded-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--studio-border)] bg-white px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
            <div role="tablist" aria-label="Bulk preview view" className="grid w-full grid-cols-2 rounded-xl bg-[#f1efe9] p-0.5 sm:inline-flex sm:w-auto sm:p-1">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'sheet'}
                onClick={() => setViewMode('sheet')}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-sm ${
                  viewMode === 'sheet' ? 'bg-white text-[var(--studio-ink)] shadow-sm' : 'text-[var(--studio-muted)]'
                }`}
              >
                <Grid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">Sheet ({totalPages}p)</span>
                <span className="hidden sm:inline">Bulk Sheet ({totalPages} {totalPages === 1 ? 'page' : 'pages'})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'single'}
                onClick={() => setViewMode('single')}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-sm ${
                  viewMode === 'single' ? 'bg-white text-[var(--studio-ink)] shadow-sm' : 'text-[var(--studio-muted)]'
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">Slip</span>
                <span className="hidden sm:inline">Single Slip</span>
              </button>
            </div>

            {viewMode === 'sheet' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-bold tabular-nums">
                  <button
                    type="button"
                    aria-label="Previous bulk page"
                    disabled={safePageIdx === 0}
                    onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                    className="rounded p-0.5 hover:bg-zinc-100 disabled:opacity-35"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span>
                    Page {safePageIdx + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    aria-label="Next bulk page"
                    disabled={safePageIdx >= totalPages - 1}
                    onClick={() => setPageIdx((i) => Math.min(totalPages - 1, i + 1))}
                    className="rounded p-0.5 hover:bg-zinc-100 disabled:opacity-35"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onExportBulkSinglePagePdf(safePageIdx)}
                  title="Download just this page as PDF (great for reprinting 1 missing student!)"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-white px-2.5 py-1 text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-50 disabled:opacity-50"
                >
                  <FileDown className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Page PDF
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onExportBulkPagePng(safePageIdx)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-white px-2.5 py-1 text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-50 disabled:opacity-50"
                >
                  <ImageDown className="h-3.5 w-3.5 text-[var(--studio-muted)]" aria-hidden="true" />
                  PNG
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <span className="text-[var(--studio-muted)]">Previewing:</span>
                <select
                  aria-label="Preview student"
                  value={safeSampleIdx}
                  onChange={(e) => setSampleIdx(Number(e.target.value))}
                  className="rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-bold"
                >
                  {bulk.rows.map((r, i) => (
                    <option key={r.id} value={i}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="studio-grid-bg flex min-h-0 flex-1 flex-col items-center justify-center p-3 sm:p-6 lg:min-h-[540px] lg:p-8">
            {viewMode === 'sheet' ? (
              <canvas
                ref={sheetCanvasRef}
                aria-label={`Bulk print sheet page ${safePageIdx + 1}`}
                className="max-h-[250px] w-auto max-w-full border border-zinc-300 bg-white shadow-[0_20px_48px_-20px_rgba(24,24,27,0.42)] sm:max-h-[420px] lg:max-h-[540px]"
              />
            ) : (
              <canvas
                ref={singleCanvasRef}
                aria-label="Single student slip preview"
                className="max-h-[210px] w-auto max-w-full rounded-lg shadow-[0_18px_38px_-18px_rgba(24,24,27,0.38)] sm:max-h-[340px] lg:max-h-[420px]"
              />
            )}
          </div>

          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--studio-border)] border-t border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-xs sm:grid-cols-5 sm:divide-y-0">
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-[var(--studio-muted)]">Students</div>
              <div className="font-bold tabular-nums">{bulk.rows.length}</div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-[var(--studio-muted)]">Total Slips</div>
              <div className="font-bold text-[var(--brand-primary)] tabular-nums">{expanded.length}</div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-[var(--studio-muted)]">Slips / Sheet</div>
              <div className="font-bold tabular-nums">
                {layout.count} ({layout.cols}×{layout.rows})
              </div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-[var(--studio-muted)]">PDF Pages</div>
              <div className="font-bold tabular-nums">{totalPages}</div>
            </div>
            <div className="col-span-2 px-3.5 py-2.5 sm:col-span-1">
              <div className="text-[11px] font-medium text-[var(--studio-muted)]">Sheet Size</div>
              <div className="font-bold text-emerald-700 tabular-nums">
                {formatMm(layout.sheetW)}×{formatMm(layout.sheetH)}
              </div>
            </div>
          </div>
        </section>

        {/* Bottom quick export bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--studio-border)] bg-white px-4 py-3 text-xs">
          <span className="text-[var(--studio-muted)]">
            <strong className="text-[var(--studio-ink)]">Ready to print for your school?</strong>{' '}
            Text-only batch • zero uploads • cached for fast multi-page PDF export.
          </span>
          <button
            type="button"
            disabled={busy || expanded.length === 0}
            onClick={onExportBulkPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2 font-bold text-white shadow-sm hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Export Bulk PDF ({totalPages} {totalPages === 1 ? 'page' : 'pages'})
          </button>
        </div>
      </div>
    </div>
  );
};
