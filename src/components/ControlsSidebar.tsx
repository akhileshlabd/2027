import React, { useRef, useState } from 'react';
import {
  Camera,
  Palette,
  Type,
  Printer,
  Upload,
  FlipHorizontal2,
  RotateCcw,
  Check,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  SlidersHorizontal,
  AlertTriangle,
  Wand2,
  Scissors,
  Users,
  Package,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ComputedLayout, MetaFieldKey, ProjectState, SiblingProfile, TemplateConfig, Unit } from '../types';
import {
  FRAME_SHAPES,
  LABEL_SIZE_PRESETS,
  LOCALE_LABELS,
  PHOTO_STYLES,
  SAMPLE_AVATARS,
  SHEET_SIZE_PRESETS,
  TEMPLATES,
} from '../lib/presets';
import { fromMm, toMm } from '../lib/sheetLayout';
import { computeComboLayout } from '../lib/comboLayout';
import { TemplateGallery } from './TemplateGallery';
import { QrOptionsPanel } from './QrOptionsPanel';

export type StudioTab = 'photo' | 'theme' | 'details' | 'sheet';

interface ControlsSidebarProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  project: ProjectState;
  layout: ComputedLayout;
  portraitCanvas: HTMLCanvasElement | null;
  photoResolution: { w: number; h: number } | null;
  bgRemoveBusy: boolean;
  canRestoreBg: boolean;
  onUpdatePhoto: (patch: Partial<ProjectState['photo']>) => void;
  onUpdateFields: (patch: Partial<ProjectState['fields']>) => void;
  onUpdateSibling: (patch: Partial<SiblingProfile>) => void;
  onUpdateSheet: (patch: Partial<ProjectState['sheet']>) => void;
  onSelectTemplate: (tpl: TemplateConfig) => void;
  onPaletteChange: (id: string) => void;
  onPatternChange: (m: ProjectState['patternMode']) => void;
  onFontChange: (f: string) => void;
  onPhotoUpload: (file: File) => void;
  onClearPhoto: () => void;
  onSiblingPhotoUpload: (file: File) => void;
  onMatchPhotoColors: () => void;
  onRemoveBackground: () => void;
  onRestoreOriginalBg: () => void;
  onExportPdf: () => void;
}

const TABS: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'details', label: 'Name', icon: Type },
  { id: 'photo', label: 'Photo', icon: Camera },
  { id: 'theme', label: 'Design', icon: Palette },
  { id: 'sheet', label: 'Print', icon: Printer },
];

export const ControlsSidebar: React.FC<ControlsSidebarProps> = ({
  activeTab,
  onTabChange,
  project,
  layout,
  portraitCanvas,
  photoResolution,
  bgRemoveBusy,
  canRestoreBg,
  onUpdatePhoto,
  onUpdateFields,
  onUpdateSibling,
  onUpdateSheet,
  onSelectTemplate,
  onPaletteChange,
  onPatternChange,
  onFontChange,
  onPhotoUpload,
  onClearPhoto,
  onSiblingPhotoUpload,
  onMatchPhotoColors,
  onRemoveBackground,
  onRestoreOriginalBg,
  onExportPdf,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sibFileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const isLowRes =
    Boolean(photoResolution) &&
    !project.photo.dataUrl?.startsWith('data:image/svg') &&
    Math.min(photoResolution!.w, photoResolution!.h) < 420;
  const comboPreview = project.sheet.comboMode
    ? computeComboLayout(project.sheet, project.sibling.enabled)
    : null;

  const handleFilePick = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (file && file.type.startsWith('image/')) onPhotoUpload(file);
  };

  const applyLabelPreset = (presetId: string) => {
    const p = LABEL_SIZE_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    if (presetId === 'custom') {
      onUpdateSheet({ labelPresetId: 'custom' });
      return;
    }
    onUpdateSheet({
      labelPresetId: p.id,
      labelWidth: fromMm(p.widthMm, project.sheet.labelUnit),
      labelHeight: fromMm(p.heightMm, project.sheet.labelUnit),
      cornerRadiusMm: p.cornerRadiusMm,
      isRoundLabel: Boolean(p.isRound),
    });
  };

  const changeLabelUnit = (unit: Unit) => {
    const wMm = toMm(project.sheet.labelWidth, project.sheet.labelUnit);
    const hMm = toMm(project.sheet.labelHeight, project.sheet.labelUnit);
    onUpdateSheet({
      labelUnit: unit,
      labelWidth: fromMm(wMm, unit),
      labelHeight: fromMm(hMm, unit),
    });
  };

  const applySheetPreset = (presetId: string) => {
    const s = SHEET_SIZE_PRESETS.find((x) => x.id === presetId);
    if (!s) return;
    const targetUnit: Unit =
      presetId === '12x18' || presetId === '13x19' || presetId === 'letter' || presetId === 'legal' || presetId === '4x6' || presetId === '5x7'
        ? 'in'
        : 'mm';
    const isSmallKiosk = presetId === '4x6' || presetId === '5x7';
    onUpdateSheet({
      presetId: s.id,
      customWidth: fromMm(s.widthMm, targetUnit),
      customHeight: fromMm(s.heightMm, targetUnit),
      customUnit: targetUnit,
      marginTopMm: isSmallKiosk ? 3 : 5,
      marginBottomMm: isSmallKiosk ? 5 : 7,
      marginLeftMm: isSmallKiosk ? 3 : 5,
      marginRightMm: isSmallKiosk ? 3 : 5,
    });
  };

  const changeCustomSheetUnit = (unit: Unit) => {
    const wMm = toMm(project.sheet.customWidth, project.sheet.customUnit);
    const hMm = toMm(project.sheet.customHeight, project.sheet.customUnit);
    onUpdateSheet({
      customUnit: unit,
      customWidth: fromMm(wMm, unit),
      customHeight: fromMm(hMm, unit),
    });
  };

  return (
    <aside
      aria-label="Design steps"
      className="studio-panel isolate-layout flex flex-col overflow-hidden rounded-2xl lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-108px)]"
    >
      {/* Super Simple 1-2-3-4 Stepper Tabs */}
      <nav
        aria-label="Name slip steps"
        className="grid grid-cols-4 border-b border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-1.5"
      >
        {TABS.map((t, idx) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              aria-current={active ? 'step' : undefined}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-[11px] font-bold transition sm:gap-1 sm:py-2.5 sm:text-xs ${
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

      {/* Clean Simple Body (Every complex option tucked inside closed Advanced!) */}
      <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-4">
        {/* ================= STEP 2: PHOTO (OPTIONAL) ================= */}
        {activeTab === 'photo' && (
          <>
            <p className="text-xs font-semibold text-[var(--studio-muted)]">
              Add a smiling photo — or skip straight to Step 3 for a clean text label!
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                handleFilePick(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFilePick(e.dataTransfer.files);
              }}
              className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
                dragging
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]'
                  : 'border-[var(--studio-border-strong)] bg-[var(--studio-surface-subtle)] hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/50'
              }`}
            >
              <span className="mb-2.5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[var(--brand-primary)] shadow-sm">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="text-sm font-extrabold text-[var(--studio-ink)]">
                Upload Photo
              </span>
              <span className="mt-1 text-xs text-[var(--studio-muted)]">
                Tap to pick a photo from your phone or computer
              </span>
              <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Stays on your device (private)
              </span>
            </button>

            {/* Sample Avatars */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-bold text-[var(--studio-muted)]">Or try:</span>
              {SAMPLE_AVATARS.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => {
                    onUpdatePhoto({
                      dataUrl: av.dataUrl,
                      sourceName: `Sample — ${av.label}`,
                      panX: 0,
                      panY: 0,
                      zoom: 1.04,
                      rotation: 0,
                    });
                    if (!project.fields.showPhoto) {
                      onUpdateFields({ showPhoto: true });
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs font-bold transition ${
                    project.photo.dataUrl === av.dataUrl
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'border-[var(--studio-border)] bg-white text-[var(--studio-ink)] hover:border-zinc-400'
                  }`}
                >
                  <img src={av.dataUrl} alt="" className="h-5 w-5 rounded-full object-cover" />
                  {av.label}
                </button>
              ))}
            </div>

            {/* Clean Show / Hide photo switch */}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--studio-border)] bg-white px-3.5 py-2.5 text-xs">
              <span>
                <span className="block font-bold text-[var(--studio-ink)]">Show photo on slip</span>
                <span className="block text-[10px] font-medium text-[var(--studio-muted)]">
                  Auto-checked on upload • uncheck to hide
                </span>
              </span>
              <input
                type="checkbox"
                checked={project.fields.showPhoto}
                onChange={(e) => onUpdateFields({ showPhoto: e.target.checked })}
                className="h-4.5 w-4.5 shrink-0"
              />
            </label>

            {/* Visible Fit & Zoom Photo control (works right after upload!) */}
            {project.fields.showPhoto && project.photo.dataUrl && (
              <div className="space-y-2 rounded-xl border border-[var(--studio-border)] bg-white px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="photo-zoom" className="font-bold text-[var(--studio-ink)]">
                    Zoom &amp; Fit Photo
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--brand-primary)] tabular-nums">
                      {Math.round(project.photo.zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdatePhoto({ zoom: 1, panX: 0, panY: 0 })}
                      className="rounded-md border border-[var(--studio-border)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--studio-muted)] hover:bg-zinc-50 hover:text-[var(--studio-ink)]"
                    >
                      Fit
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Zoom out photo"
                    onClick={() =>
                      onUpdatePhoto({
                        zoom: Math.max(0.65, Number((project.photo.zoom - 0.1).toFixed(2))),
                      })
                    }
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink)] hover:bg-zinc-100"
                  >
                    <ZoomOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="photo-zoom"
                    type="range"
                    min={0.65}
                    max={2.8}
                    step={0.02}
                    value={project.photo.zoom}
                    onChange={(e) => onUpdatePhoto({ zoom: Number(e.target.value) })}
                    className="studio-range flex-1"
                  />
                  <button
                    type="button"
                    aria-label="Zoom in photo"
                    onClick={() =>
                      onUpdatePhoto({
                        zoom: Math.min(2.8, Number((project.photo.zoom + 0.1).toFixed(2))),
                      })
                    }
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-[var(--studio-ink)] hover:bg-zinc-100"
                  >
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="text-[10px] font-medium text-[var(--studio-muted)]">
                  Drag photo on preview to center • Pinch with 2 fingers on mobile
                </p>
              </div>
            )}

            {/* Low-res photo warning (only visible if blurry!) */}
            {isLowRes && photoResolution && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  This photo is small (<strong>{photoResolution.w}×{photoResolution.h}px</strong>). For sharpest stickers, use an original camera photo.
                </span>
              </div>
            )}

            {/* Simple Photo Look selector */}
            <div>
              <span className="mb-2 block text-xs font-bold text-[var(--studio-ink)]">
                Photo Look
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PHOTO_STYLES.map((st) => {
                  const active = project.photo.style === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdatePhoto({ style: st.id })}
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-xs'
                          : 'border-[var(--studio-border)] bg-white text-[var(--studio-ink)] hover:border-zinc-400'
                      }`}
                    >
                      {st.label === 'Original Photo' ? 'Original' : st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Everything else tucked cleanly inside Advanced */}
            <details className="rounded-xl border border-[var(--studio-border)] bg-white">
              <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-[var(--studio-ink)]">
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Advanced Photo Options
                </span>
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                  BG, Frame, Color
                </span>
              </summary>
              <div className="space-y-4 border-t border-[var(--studio-border)] p-3">
                {/* Smart Photo Tools */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onMatchPhotoColors}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 py-2 text-[11px] font-bold hover:border-[var(--brand-primary)]"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                    Match Colors
                  </button>
                  <button
                    type="button"
                    disabled={bgRemoveBusy || !project.photo.dataUrl}
                    onClick={onRemoveBackground}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 py-2 text-[11px] font-bold hover:border-[var(--brand-primary)] disabled:opacity-50"
                  >
                    <Scissors className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    {bgRemoveBusy ? 'Cutting…' : 'Remove BG'}
                  </button>
                </div>

                {(canRestoreBg || project.photo.dataUrl) && (
                  <div className="flex gap-2">
                    {canRestoreBg && (
                      <button
                        type="button"
                        onClick={onRestoreOriginalBg}
                        className="flex-1 rounded-lg border border-amber-200 bg-amber-50 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                      >
                        Undo Remove BG
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClearPhoto}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--studio-border)] py-1.5 text-[11px] font-bold text-[var(--studio-muted)] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Clear Photo
                    </button>
                  </div>
                )}

                {/* Frame Shape */}
                <div>
                  <span className="mb-1.5 block text-[11px] font-bold text-[var(--studio-muted)]">
                    Frame Shape
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {FRAME_SHAPES.map((fr) => (
                      <button
                        key={fr.id}
                        type="button"
                        aria-pressed={project.photo.frame === fr.id}
                        onClick={() => onUpdatePhoto({ frame: fr.id })}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          project.photo.frame === fr.id
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                            : 'border-[var(--studio-border)] bg-white'
                        }`}
                      >
                        {fr.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Border & Art Slider */}
                <div className="space-y-2.5">
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <label htmlFor="sticker-border">White Border</label>
                      <span className="tabular-nums text-[var(--studio-muted)]">{project.photo.stickerBorder}</span>
                    </div>
                    <input
                      id="sticker-border"
                      type="range"
                      min={0}
                      max={14}
                      value={project.photo.stickerBorder}
                      onChange={(e) => onUpdatePhoto({ stickerBorder: Number(e.target.value) })}
                      className="studio-range"
                    />
                  </div>
                  {project.photo.style !== 'original' && (
                    <div>
                      <div className="flex justify-between text-xs font-semibold">
                        <label htmlFor="outline-strength">
                          {project.photo.style === 'sketch' ? 'Pencil Depth' : 'Line Strength'}
                        </label>
                        <span className="tabular-nums text-[var(--studio-muted)]">{project.photo.outlineStrength}%</span>
                      </div>
                      <input
                        id="outline-strength"
                        type="range"
                        min={0}
                        max={100}
                        value={project.photo.outlineStrength}
                        onChange={(e) => onUpdatePhoto({ outlineStrength: Number(e.target.value) })}
                        className="studio-range"
                      />
                    </div>
                  )}
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <label htmlFor="photo-rot">Tilt</label>
                      <span className="tabular-nums">{project.photo.rotation}°</span>
                    </div>
                    <input
                      id="photo-rot"
                      type="range"
                      min={-25}
                      max={25}
                      value={project.photo.rotation}
                      onChange={(e) => onUpdatePhoto({ rotation: Number(e.target.value) })}
                      className="studio-range"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <label htmlFor="photo-bright">Brightness</label>
                      <span className="tabular-nums">{project.photo.brightness}</span>
                    </div>
                    <input
                      id="photo-bright"
                      type="range"
                      min={-35}
                      max={35}
                      value={project.photo.brightness}
                      onChange={(e) => onUpdatePhoto({ brightness: Number(e.target.value) })}
                      className="studio-range"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <label htmlFor="photo-warmth">Warmth</label>
                      <span className="tabular-nums">{project.photo.warmth}</span>
                    </div>
                    <input
                      id="photo-warmth"
                      type="range"
                      min={-25}
                      max={35}
                      value={project.photo.warmth}
                      onChange={(e) => onUpdatePhoto({ warmth: Number(e.target.value) })}
                      className="studio-range"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdatePhoto({ flipX: !project.photo.flipX })}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--studio-border)] py-1.5 text-xs font-semibold hover:bg-zinc-50"
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Flip
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePhoto({
                        zoom: 1.04,
                        panX: 0,
                        panY: 0,
                        rotation: 0,
                        brightness: 0,
                        contrast: 0,
                        saturation: 0,
                        warmth: 0,
                        flipX: false,
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--studio-border)] py-1.5 text-xs font-semibold hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </button>
                </div>
              </div>
            </details>

            <button
              type="button"
              onClick={() => onTabChange('theme')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[var(--brand-primary-hover)]"
            >
              Next: Pick a Design
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}

        {/* ================= STEP 3: DESIGN (TEMPLATES) ================= */}
        {activeTab === 'theme' && (
          <>
            <TemplateGallery
              project={project}
              portraitCanvas={portraitCanvas}
              onSelectTemplate={onSelectTemplate}
              onPaletteChange={onPaletteChange}
              onPatternChange={onPatternChange}
              onFontChange={onFontChange}
            />
            <button
              type="button"
              onClick={() => onTabChange('sheet')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[var(--brand-primary-hover)]"
            >
              Next: Choose Print Size
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}

        {/* ================= STEP 1: NAME & DETAILS ================= */}
        {activeTab === 'details' && (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[var(--studio-muted)]">
              Type your details — the sticker updates right away!
            </p>

            {/* 4 Big Kid-Friendly Core Inputs */}
            <div>
              <label htmlFor="child-name" className="mb-1 block text-xs font-bold text-[var(--studio-ink)]">
                Your Name
              </label>
              <input
                id="child-name"
                type="text"
                value={project.fields.name}
                onChange={(e) => onUpdateFields({ name: e.target.value })}
                placeholder="e.g. Dhwani"
                className="w-full rounded-xl border border-[var(--studio-border)] bg-white px-3.5 py-2.5 text-sm font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="class-name" className="mb-1 block text-xs font-bold text-[var(--studio-ink)]">
                  {project.fields.classLabel || 'Class'}
                </label>
                <input
                  id="class-name"
                  type="text"
                  value={project.fields.className}
                  onChange={(e) => onUpdateFields({ className: e.target.value })}
                  placeholder="Grade 3"
                  className="w-full rounded-xl border border-[var(--studio-border)] bg-white px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label htmlFor="roll-no" className="mb-1 block text-xs font-bold text-[var(--studio-ink)]">
                  {project.fields.rollLabel || 'ID'}
                </label>
                <input
                  id="roll-no"
                  type="text"
                  value={project.fields.rollNo}
                  onChange={(e) => onUpdateFields({ rollNo: e.target.value })}
                  placeholder="14"
                  className="w-full rounded-xl border border-[var(--studio-border)] bg-white px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label htmlFor="school-name" className="mb-1 block text-xs font-bold text-[var(--studio-ink)]">
                School Name
              </label>
              <input
                id="school-name"
                type="text"
                value={project.fields.school}
                onChange={(e) => onUpdateFields({ school: e.target.value })}
                placeholder="Greenfield International School"
                className="w-full rounded-xl border border-[var(--studio-border)] bg-white px-3 py-2 text-xs font-bold"
              />
            </div>

            {/* Simple Subject Choice */}
            <div className="space-y-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-3">
              <span className="block text-xs font-bold text-[var(--studio-ink)]">
                {project.fields.subjectLabel || 'Subject'} Line
              </span>
              <div className="grid grid-cols-3 gap-1">
                {([
                  ['blank', 'Write by hand'],
                  ['single', 'One subject'],
                  ['list', 'Subject list'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={project.fields.subjectMode === mode}
                    onClick={() => onUpdateFields({ subjectMode: mode, showSubject: true })}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                      project.fields.subjectMode === mode
                        ? 'border-[var(--brand-primary)] bg-white text-[var(--brand-primary)] shadow-xs'
                        : 'border-transparent text-[var(--studio-muted)] hover:bg-white/60'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {project.fields.subjectMode === 'single' && (
                <input
                  type="text"
                  aria-label="Subject name"
                  value={project.fields.subject}
                  onChange={(e) => onUpdateFields({ subject: e.target.value })}
                  placeholder="e.g. Mathematics"
                  className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2.5 py-1.5 text-xs font-semibold"
                />
              )}
              {project.fields.subjectMode === 'list' && (
                <textarea
                  rows={2}
                  aria-label="Subject list"
                  value={project.fields.subjectList}
                  onChange={(e) => onUpdateFields({ subjectList: e.target.value })}
                  placeholder="Math, English, Science, Art..."
                  className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2.5 py-1.5 text-xs font-medium"
                />
              )}
            </div>

            {/* Everything else cleanly tucked in Advanced */}
            <details className="rounded-xl border border-[var(--studio-border)] bg-white">
              <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-[var(--studio-ink)]">
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Advanced Name &amp; Label Options
                </span>
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                  Rename, Sibling, QR
                </span>
              </summary>
              <div className="space-y-4 border-t border-[var(--studio-border)] p-3">
                {/* Quick Country Label Presets */}
                <div>
                  <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                    Country Label Preset
                  </span>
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
                        className={`rounded-lg border py-1 text-xs font-bold ${
                          project.fields.labelLocale === id
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                            : 'border-[var(--studio-border)] bg-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Rename & Reorder Core Fields */}
                <div className="space-y-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                    Rename, Show/Hide &amp; Reorder Labels
                  </span>
                  {project.fields.fieldStyle.metaOrder.map((key: MetaFieldKey, idx: number) => {
                    const cfg =
                      key === 'class'
                        ? {
                            labelVal: project.fields.classLabel,
                            onLabel: (v: string) => onUpdateFields({ classLabel: v }),
                            val: project.fields.className,
                            onVal: (v: string) => onUpdateFields({ className: v }),
                            shown: project.fields.showClass,
                            onShow: (b: boolean) => onUpdateFields({ showClass: b }),
                            suggestions: ['CLASS', 'GRADE', 'YEAR', 'STD', 'FORM'],
                          }
                        : key === 'section'
                          ? {
                              labelVal: project.fields.sectionLabel,
                              onLabel: (v: string) => onUpdateFields({ sectionLabel: v }),
                              val: project.fields.section,
                              onVal: (v: string) => onUpdateFields({ section: v }),
                              shown: project.fields.showSection,
                              onShow: (b: boolean) => onUpdateFields({ showSection: b }),
                              suggestions: ['SEC', 'DIV', 'HOUSE', 'ROOM', 'BATCH'],
                            }
                          : {
                              labelVal: project.fields.rollLabel,
                              onLabel: (v: string) => onUpdateFields({ rollLabel: v }),
                              val: project.fields.rollNo,
                              onVal: (v: string) => onUpdateFields({ rollNo: v }),
                              shown: project.fields.showRollNo,
                              onShow: (b: boolean) => onUpdateFields({ showRollNo: b }),
                              suggestions: ['ID', 'ID #', 'ROLL', 'ROLL NO.', 'ADM NO.'],
                            };
                    const move = (dir: -1 | 1) => {
                      const next = [...project.fields.fieldStyle.metaOrder];
                      const target = idx + dir;
                      if (target < 0 || target >= next.length) return;
                      [next[idx], next[target]] = [next[target], next[idx]];
                      onUpdateFields({
                        fieldStyle: { ...project.fields.fieldStyle, metaOrder: next },
                      });
                    };

                    return (
                      <div key={key} className="space-y-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Show ${cfg.labelVal}`}
                            checked={cfg.shown}
                            onChange={(e) => cfg.onShow(e.target.checked)}
                          />
                          <input
                            type="text"
                            aria-label={`Rename ${key} caption`}
                            maxLength={14}
                            value={cfg.labelVal}
                            onChange={(e) => cfg.onLabel(e.target.value)}
                            className="w-20 rounded border border-[var(--studio-border)] bg-white px-1.5 py-1 text-[11px] font-extrabold text-[var(--brand-primary)]"
                          />
                          <input
                            type="text"
                            aria-label={`Value for ${cfg.labelVal}`}
                            value={cfg.val}
                            onChange={(e) => cfg.onVal(e.target.value)}
                            className="min-w-0 flex-1 rounded border border-[var(--studio-border)] bg-white px-1.5 py-1 text-xs font-semibold"
                          />
                          <div className="flex flex-col gap-0.5">
                            <button type="button" disabled={idx === 0} onClick={() => move(-1)} aria-label="Move earlier" className="rounded border border-[var(--studio-border)] bg-white p-0.5 disabled:opacity-30">
                              <ArrowUp className="h-2.5 w-2.5" aria-hidden="true" />
                            </button>
                            <button type="button" disabled={idx === 2} onClick={() => move(1)} aria-label="Move later" className="rounded border border-[var(--studio-border)] bg-white p-0.5 disabled:opacity-30">
                              <ArrowDown className="h-2.5 w-2.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1 pl-4">
                          {cfg.suggestions.map((sg) => (
                            <button
                              key={sg}
                              type="button"
                              onClick={() => cfg.onLabel(sg)}
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                cfg.labelVal.toUpperCase() === sg
                                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                                  : 'border-[var(--studio-border)] bg-white text-[var(--studio-muted)]'
                              }`}
                            >
                              {sg}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {/* Optional 4th Field */}
                  <div className="flex items-center gap-1.5 rounded-lg border border-dashed border-[var(--studio-border-strong)] p-2">
                    <input
                      type="checkbox"
                      aria-label="Show extra field"
                      checked={project.fields.showExtra}
                      onChange={(e) => onUpdateFields({ showExtra: e.target.checked })}
                    />
                    <input
                      type="text"
                      aria-label="Extra label"
                      maxLength={14}
                      value={project.fields.extraLabel}
                      onChange={(e) => onUpdateFields({ extraLabel: e.target.value })}
                      placeholder="HOUSE"
                      className="w-20 rounded border border-[var(--studio-border)] px-1.5 py-1 text-[11px] font-extrabold text-[var(--brand-primary)]"
                    />
                    <input
                      type="text"
                      aria-label="Extra value"
                      value={project.fields.extraValue}
                      onChange={(e) => onUpdateFields({ extraValue: e.target.value, showExtra: true })}
                      placeholder="4th field (optional)"
                      className="min-w-0 flex-1 rounded border border-[var(--studio-border)] px-1.5 py-1 text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* Year, Phone, School & Subject Toggles */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="year-tag" className="mb-1 flex items-center justify-between text-[11px] font-bold">
                      <span>Year Badge</span>
                      <input type="checkbox" checked={project.fields.showYear} onChange={(e) => onUpdateFields({ showYear: e.target.checked })} />
                    </label>
                    <input id="year-tag" type="text" value={project.fields.year} onChange={(e) => onUpdateFields({ year: e.target.value })} className="w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-semibold" />
                  </div>
                  <div>
                    <label htmlFor="phone-tag" className="mb-1 flex items-center justify-between text-[11px] font-bold">
                      <span>Parent Phone</span>
                      <input type="checkbox" checked={project.fields.showPhone} onChange={(e) => onUpdateFields({ showPhone: e.target.checked })} />
                    </label>
                    <input id="phone-tag" type="tel" value={project.fields.phone} onChange={(e) => onUpdateFields({ phone: e.target.value })} className="w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-semibold" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="sub-lbl" className="mb-0.5 block text-[10px] font-bold text-[var(--studio-muted)]">Subject Caption</label>
                    <input id="sub-lbl" type="text" maxLength={14} value={project.fields.subjectLabel} onChange={(e) => onUpdateFields({ subjectLabel: e.target.value })} className="w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                  </div>
                  <div>
                    <label htmlFor="ph-lbl" className="mb-0.5 block text-[10px] font-bold text-[var(--studio-muted)]">Phone Caption</label>
                    <input id="ph-lbl" type="text" maxLength={14} value={project.fields.phoneLabel} onChange={(e) => onUpdateFields({ phoneLabel: e.target.value })} className="w-full rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                  <label className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] px-2 py-1.5">
                    <span>Show School</span>
                    <input type="checkbox" checked={project.fields.showSchool} onChange={(e) => onUpdateFields({ showSchool: e.target.checked })} />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] px-2 py-1.5">
                    <span>Show Subject</span>
                    <input type="checkbox" checked={project.fields.showSubject} onChange={(e) => onUpdateFields({ showSubject: e.target.checked })} />
                  </label>
                  <QrOptionsPanel project={project} onUpdateFields={onUpdateFields} />
                </div>

                {/* Badge Style & Layout */}
                <div className="space-y-2.5 border-t border-[var(--studio-border)] pt-3">
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase text-[var(--studio-muted)]">Badge Style</span>
                    <div className="grid grid-cols-5 gap-1">
                      {([['card', 'Card'], ['outline', 'Line'], ['solid', 'Solid'], ['underline', 'Rule'], ['minimal', 'Clean']] as const).map(([id, lbl]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, chipStyle: id } })}
                          className={`rounded border py-1 text-[10px] font-bold ${project.fields.fieldStyle.chipStyle === id ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--studio-border)]'}`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="grid grid-cols-3 gap-1">
                      {([['row', 'Row'], ['inline', '1-Ln'], ['stacked', '2-Col']] as const).map(([id, lbl]) => (
                        <button key={id} type="button" onClick={() => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, chipLayout: id } })} className={`rounded border py-1 text-[10px] font-bold ${project.fields.fieldStyle.chipLayout === id ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--studio-border)]'}`}>
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {([['sharp', 'Sharp'], ['rounded', 'Soft'], ['pill', 'Pill']] as const).map(([id, lbl]) => (
                        <button key={id} type="button" onClick={() => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, chipCorners: id } })} className={`rounded border py-1 text-[10px] font-bold ${project.fields.fieldStyle.chipCorners === id ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--studio-border)]'}`}>
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                    <label className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] px-2 py-1.5">
                      <span>Show Captions</span>
                      <input type="checkbox" checked={project.fields.fieldStyle.showCaptions} onChange={(e) => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, showCaptions: e.target.checked } })} />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-[var(--studio-border)] px-2 py-1.5">
                      <span>UPPERCASE</span>
                      <input type="checkbox" checked={project.fields.fieldStyle.uppercaseCaptions} onChange={(e) => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, uppercaseCaptions: e.target.checked } })} />
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {([['muted', 'Soft'], ['accent', 'Accent'], ['ink', 'Bold Ink']] as const).map(([id, lbl]) => (
                      <button key={id} type="button" onClick={() => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, captionColor: id } })} className={`rounded border py-1 text-[10px] font-bold ${project.fields.fieldStyle.captionColor === id ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--studio-border)]'}`}>
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <label htmlFor="field-vscale">Field Text Size</label>
                      <span className="tabular-nums text-[var(--brand-primary)]">{project.fields.fieldStyle.valueScale}%</span>
                    </div>
                    <input id="field-vscale" type="range" min={80} max={130} value={project.fields.fieldStyle.valueScale} onChange={(e) => onUpdateFields({ fieldStyle: { ...project.fields.fieldStyle, valueScale: Number(e.target.value) } })} className="studio-range" />
                  </div>
                </div>

                {/* Sibling Split Sheet */}
                <div className="space-y-2 border-t border-[var(--studio-border)] pt-3">
                  <label className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                      Sibling Split Sheet (2 Kids)
                    </span>
                    <input type="checkbox" checked={project.sibling.enabled} onChange={(e) => onUpdateSibling({ enabled: e.target.checked })} />
                  </label>
                  {project.sibling.enabled && (
                    <div className="space-y-2 rounded-lg bg-[var(--studio-surface-subtle)] p-2.5">
                      <input ref={sibFileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onSiblingPhotoUpload(f); e.target.value = ''; }} />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => sibFileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-[11px] font-bold">
                          {project.sibling.photoDataUrl && <img src={project.sibling.photoDataUrl} alt="" className="h-4 w-4 rounded-full object-cover" />}
                          Photo
                        </button>
                        <select value={project.sibling.templateId} onChange={(e) => onUpdateSibling({ templateId: e.target.value as SiblingProfile['templateId'] })} className="flex-1 rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-[11px] font-bold">
                          <option value="same">Same Theme</option>
                          {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </div>
                      <input type="text" value={project.sibling.name} onChange={(e) => onUpdateSibling({ name: e.target.value })} placeholder="2nd child name" className="w-full rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-semibold" />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input type="text" value={project.sibling.className} onChange={(e) => onUpdateSibling({ className: e.target.value })} placeholder="Grade" className="rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs" />
                        <input type="text" value={project.sibling.section} onChange={(e) => onUpdateSibling({ section: e.target.value })} placeholder="Sec" className="rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs" />
                        <input type="text" value={project.sibling.rollNo} onChange={(e) => onUpdateSibling({ rollNo: e.target.value })} placeholder="ID" className="rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </details>

            <button
              type="button"
              onClick={() => onTabChange('photo')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[var(--brand-primary-hover)]"
            >
              Next: Add Photo (Optional)
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* ================= STEP 4: PRINT & SHEET ================= */}
        {activeTab === 'sheet' && (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[var(--studio-muted)]">
              Pick where you’ll print — everything is sized automatically!
            </p>

            {/* 4 Big Friendly Studio Cards */}
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: '12x18', title: 'Sticker Shop', sub: '12 × 18 in' },
                { id: 'a4', title: 'Home Printer', sub: 'A4 paper' },
                { id: 'letter', title: 'US / Canada', sub: 'Letter paper' },
                { id: 'sra3', title: 'Big Press', sub: 'SRA3 sheet' },
              ] as const).map((card) => {
                const active = project.sheet.presetId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applySheetPreset(card.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]/20'
                        : 'border-[var(--studio-border)] bg-white hover:border-[var(--studio-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[var(--studio-ink)]">{card.title}</span>
                      {active && <Check className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--studio-muted)]">{card.sub}</div>
                  </button>
                );
              })}
            </div>

            {/* 4 Friendly Sticker Kit Choices */}
            <div>
              <span className="mb-2 block text-xs font-bold text-[var(--studio-ink)]">
                What are you sticking them on?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!project.sheet.comboMode && project.sheet.labelPresetId === 'notebook-std'}
                  onClick={() => { onUpdateSheet({ comboMode: false }); applyLabelPreset('notebook-std'); }}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${!project.sheet.comboMode && project.sheet.labelPresetId === 'notebook-std' ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] font-extrabold text-[var(--brand-primary)]' : 'border-[var(--studio-border)] bg-white font-bold'}`}
                >
                  <div>Notebooks</div>
                  <div className="text-[10px] font-medium opacity-75">90 × 50 mm</div>
                </button>
                <button
                  type="button"
                  aria-pressed={!project.sheet.comboMode && project.sheet.labelPresetId === 'round-badge'}
                  onClick={() => { onUpdateSheet({ comboMode: false }); applyLabelPreset('round-badge'); }}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${!project.sheet.comboMode && project.sheet.labelPresetId === 'round-badge' ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] font-extrabold text-[var(--brand-primary)]' : 'border-[var(--studio-border)] bg-white font-bold'}`}
                >
                  <div>Water Bottle</div>
                  <div className="text-[10px] font-medium opacity-75">55 mm round</div>
                </button>
                <button
                  type="button"
                  aria-pressed={!project.sheet.comboMode && project.sheet.labelPresetId === 'mini-box'}
                  onClick={() => { onUpdateSheet({ comboMode: false }); applyLabelPreset('mini-box'); }}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${!project.sheet.comboMode && project.sheet.labelPresetId === 'mini-box' ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] font-extrabold text-[var(--brand-primary)]' : 'border-[var(--studio-border)] bg-white font-bold'}`}
                >
                  <div>Pencil Box</div>
                  <div className="text-[10px] font-medium opacity-75">65 × 30 mm</div>
                </button>
                <button
                  type="button"
                  aria-pressed={project.sheet.comboMode}
                  onClick={() => onUpdateSheet({ comboMode: !project.sheet.comboMode })}
                  className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${project.sheet.comboMode ? 'border-[var(--brand-accent)] bg-orange-50 font-extrabold text-orange-800 ring-1 ring-orange-300' : 'border-[var(--studio-border)] bg-white font-bold'}`}
                >
                  <div className="inline-flex items-center gap-1">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                    Combo Pack
                  </div>
                  <div className="text-[10px] font-medium opacity-80">Mix all 3 sizes!</div>
                </button>
              </div>
            </div>

            {/* Cheerful Ready Pill */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 tabular-nums">
              {comboPreview ? (
                <>
                  <strong>{comboPreview.slots.length} mixed stickers</strong> fit on 1 sheet ({comboPreview.notebookCount} Notebook + {comboPreview.miniCount} Mini + {comboPreview.roundCount} Round)!
                </>
              ) : (
                <>
                  <strong>{layout.count} stickers</strong> fit neatly on 1 sheet at crisp <strong>{project.sheet.dpi} DPI</strong>!
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onExportPdf}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--brand-primary-hover)]"
            >
              Download Ready-to-Print PDF
            </button>

            {/* All pro print calibration tucked cleanly inside Advanced */}
            <details className="rounded-xl border border-[var(--studio-border)] bg-white">
              <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-[var(--studio-ink)]">
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Advanced Print Settings
                </span>
                <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
                  Custom size, Bleed, DPI
                </span>
              </summary>
              <div className="space-y-3.5 border-t border-[var(--studio-border)] p-3">
                <div>
                  <label htmlFor="sheet-preset" className="mb-1 block text-[11px] font-bold text-[var(--studio-muted)]">All / Custom Sheet Sizes</label>
                  <select id="sheet-preset" value={project.sheet.presetId} onChange={(e) => applySheetPreset(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1.5 text-xs font-bold">
                    {(['Print Studio', 'Home / Office', 'Photo Kiosk', 'Custom'] as const).map((group) => (
                      <optgroup key={group} label={group}>
                        {SHEET_SIZE_PRESETS.filter((s) => s.group === group).map((s) => (
                          <option key={s.id} value={s.id}>{s.name} — {s.subtitle}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {project.sheet.presetId === 'custom' && (
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <input type="number" aria-label="Sheet width" min={1} step={0.1} value={project.sheet.customWidth} onChange={(e) => onUpdateSheet({ customWidth: Number(e.target.value) })} className="rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold tabular-nums" />
                      <input type="number" aria-label="Sheet height" min={1} step={0.1} value={project.sheet.customHeight} onChange={(e) => onUpdateSheet({ customHeight: Number(e.target.value) })} className="rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold tabular-nums" />
                      <select aria-label="Sheet unit" value={project.sheet.customUnit} onChange={(e) => changeCustomSheetUnit(e.target.value as Unit)} className="rounded border border-[var(--studio-border)] px-1.5 py-1 text-xs font-bold">
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {([['auto', 'Auto Fit'], ['portrait', 'Portrait'], ['landscape', 'Landscape']] as const).map(([ori, label]) => (
                    <button key={ori} type="button" onClick={() => onUpdateSheet({ orientation: ori })} className={`rounded border py-1 text-[11px] font-bold ${project.sheet.orientation === ori ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--studio-border)]'}`}>
                      {label}
                    </button>
                  ))}
                </div>

                {!project.sheet.comboMode && (
                  <div className="space-y-2">
                    <select aria-label="All label sizes" value={project.sheet.labelPresetId} onChange={(e) => applyLabelPreset(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1.5 text-xs font-bold">
                      {LABEL_SIZE_PRESETS.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.subtitle}</option>)}
                    </select>
                    <div className="grid grid-cols-3 gap-2">
                      <input type="number" aria-label="Sticker width" min={1} step={0.5} value={project.sheet.labelWidth} onChange={(e) => onUpdateSheet({ labelPresetId: 'custom', labelWidth: Number(e.target.value) })} className="rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold tabular-nums" />
                      <input type="number" aria-label="Sticker height" min={1} step={0.5} value={project.sheet.labelHeight} onChange={(e) => onUpdateSheet({ labelPresetId: 'custom', labelHeight: Number(e.target.value) })} className="rounded border border-[var(--studio-border)] px-2 py-1 text-xs font-bold tabular-nums" />
                      <select aria-label="Sticker unit" value={project.sheet.labelUnit} onChange={(e) => changeLabelUnit(e.target.value as Unit)} className="rounded border border-[var(--studio-border)] px-1.5 py-1 text-xs font-bold">
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={project.sheet.isRoundLabel} onChange={(e) => onUpdateSheet({ isRoundLabel: e.target.checked })} />
                        Round
                      </label>
                      {!project.sheet.isRoundLabel && (
                        <label className="flex flex-1 items-center gap-2">
                          <span className="text-[var(--studio-muted)]">Radius</span>
                          <input type="range" min={0} max={14} step={0.5} value={project.sheet.cornerRadiusMm} onChange={(e) => onUpdateSheet({ cornerRadiusMm: Number(e.target.value) })} className="studio-range" />
                          <span className="w-9 text-right tabular-nums">{project.sheet.cornerRadiusMm}mm</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2 rounded-lg bg-[var(--studio-surface-subtle)] p-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label htmlFor="bleed-mm" className="block text-[10px] font-bold text-[var(--studio-muted)]">Bleed</label>
                      <input id="bleed-mm" type="number" min={0} max={5} step={0.5} value={project.sheet.bleedMm} onChange={(e) => onUpdateSheet({ bleedMm: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-bold tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="gap-x" className="block text-[10px] font-bold text-[var(--studio-muted)]">Gap X</label>
                      <input id="gap-x" type="number" min={0} max={25} step={0.5} value={project.sheet.gapXMm} onChange={(e) => onUpdateSheet({ gapXMm: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-bold tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="gap-y" className="block text-[10px] font-bold text-[var(--studio-muted)]">Gap Y</label>
                      <input id="gap-y" type="number" min={0} max={25} step={0.5} value={project.sheet.gapYMm} onChange={(e) => onUpdateSheet({ gapYMm: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] bg-white px-2 py-1 text-xs font-bold tabular-nums" />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([['marginTopMm', 'Top'], ['marginBottomMm', 'Bot'], ['marginLeftMm', 'Left'], ['marginRightMm', 'Right']] as const).map(([key, label]) => (
                      <div key={key}>
                        <label htmlFor={key} className="block text-[10px] font-bold text-[var(--studio-muted)]">{label}</label>
                        <input id={key} type="number" min={0} max={40} step={0.5} value={project.sheet[key]} onChange={(e) => onUpdateSheet({ [key]: Number(e.target.value) })} className="mt-0.5 w-full rounded border border-[var(--studio-border)] bg-white px-1.5 py-1 text-xs font-bold tabular-nums" />
                      </div>
                    ))}
                  </div>
                  {!project.sheet.comboMode && (
                    <div className="flex items-center justify-between pt-1 text-xs font-semibold">
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={project.sheet.autoPack} onChange={(e) => onUpdateSheet({ autoPack: e.target.checked })} />
                        Auto-pack
                      </label>
                      {!project.sheet.autoPack && (
                        <div className="flex items-center gap-1">
                          <input type="number" min={1} max={20} aria-label="Columns" value={project.sheet.manualCols} onChange={(e) => onUpdateSheet({ manualCols: Number(e.target.value) })} className="w-11 rounded border border-[var(--studio-border)] bg-white px-1 text-center tabular-nums" />
                          <span>×</span>
                          <input type="number" min={1} max={30} aria-label="Rows" value={project.sheet.manualRows} onChange={(e) => onUpdateSheet({ manualRows: Number(e.target.value) })} className="w-11 rounded border border-[var(--studio-border)] bg-white px-1 text-center tabular-nums" />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                  <label className="flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5"><span>Crop Marks</span><input type="checkbox" checked={project.sheet.showCropMarks} onChange={(e) => onUpdateSheet({ showCropMarks: e.target.checked })} /></label>
                  <label className="flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5"><span>Cut Outline</span><input type="checkbox" checked={project.sheet.showCutLine} onChange={(e) => onUpdateSheet({ showCutLine: e.target.checked })} /></label>
                  <label className="flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5"><span>50 mm Ruler</span><input type="checkbox" checked={project.sheet.showRuler} onChange={(e) => onUpdateSheet({ showRuler: e.target.checked })} /></label>
                  <label className="flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5"><span>Studio Footer</span><input type="checkbox" checked={project.sheet.showStudioFooter} onChange={(e) => onUpdateSheet({ showStudioFooter: e.target.checked })} /></label>
                  <label className="col-span-2 flex items-center justify-between rounded border border-[var(--studio-border)] px-2 py-1.5"><span>White Sheet Background</span><input type="checkbox" checked={project.sheet.whiteSheetBg} onChange={(e) => onUpdateSheet({ whiteSheetBg: e.target.checked })} /></label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select aria-label="Print DPI" value={project.sheet.dpi} onChange={(e) => onUpdateSheet({ dpi: Number(e.target.value) as 300 | 200 | 150 })} className="rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1.5 text-xs font-bold">
                    <option value={300}>300 DPI (Press)</option>
                    <option value={200}>200 DPI (Home)</option>
                    <option value={150}>150 DPI (Draft)</option>
                  </select>
                  <select aria-label="Subject Pagination" value={project.sheet.copiesMode} onChange={(e) => onUpdateSheet({ copiesMode: e.target.value as 'fill-sheet' | 'subject-list' })} className="rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1.5 text-xs font-bold">
                    <option value="fill-sheet">Fill 1 sheet</option>
                    <option value="subject-list">Multi-page list</option>
                  </select>
                </div>
              </div>
            </details>
          </div>
        )}
      </div>
    </aside>
  );
};
