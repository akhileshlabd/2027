import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileDown,
  ImageDown,
  Sticker,
  Printer,
  Save,
  FolderOpen,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Undo2,
  Redo2,
  Share2,
  SlidersHorizontal,
  Eye,
  User,
  Users,
  MoreHorizontal,
  ArrowRight,
} from 'lucide-react';
import type {
  AppMode,
  BulkSettings,
  LabelRegionKind,
  ProjectState,
  SiblingProfile,
  TemplateConfig,
} from './types';
import { DEFAULT_PROJECT, SHEET_SIZE_PRESETS } from './lib/presets';
import { fromMm } from './lib/sheetLayout';
import { DEFAULT_BULK_SETTINGS } from './lib/bulkCsv';
import { computeSheetLayout } from './lib/sheetLayout';
import { loadImage, renderStylizedPortrait } from './lib/photoEffects';
import { buildQrPayload, buildSiblingProject, getQrCanvas } from './lib/labelCanvas';
import { extractPaletteFromImage } from './lib/colorMatch';
import { removePhotoBackground } from './lib/bgRemove';
import {
  exportBulkPagePng,
  exportBulkSheetPdf,
  exportPrintSheetPdf,
  exportPrintSheetPng,
  exportSharePreviewCard,
  exportSingleStickerPng,
} from './lib/pdfExport';
import { ControlsSidebar, type StudioTab } from './components/ControlsSidebar';
import { LivePreview, type PreviewMode } from './components/LivePreview';
import { PrintGuideSection } from './components/PrintGuideSection';
import { PolicyModal, type PolicyPageId } from './components/PolicyModal';
import { ConsentBanner } from './components/ConsentBanner';

const BulkWorkspace = lazy(() =>
  import('./components/BulkWorkspace').then((m) => ({ default: m.BulkWorkspace }))
);

const STORAGE_KEY = 'slipcraft_project_v3';
const BULK_STORAGE_KEY = 'slipcraft_bulk_v1';

function loadInitialBulk(): BulkSettings {
  try {
    const raw = localStorage.getItem(BULK_STORAGE_KEY);
    if (!raw) return DEFAULT_BULK_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BulkSettings>;
    return {
      ...DEFAULT_BULK_SETTINGS,
      ...parsed,
      rows: Array.isArray(parsed.rows) && parsed.rows.length > 0 ? parsed.rows : DEFAULT_BULK_SETTINGS.rows,
    };
  } catch {
    return DEFAULT_BULK_SETTINGS;
  }
}
const VALID_STYLES = new Set(['original', 'cartoon', 'watercolor', 'sketch', 'sticker-pop']);
const MAX_HISTORY = 30;

function normalizeProject(parsed: Partial<ProjectState>): ProjectState {
  const rawStyle = parsed.photo?.style;
  return {
    ...DEFAULT_PROJECT,
    ...parsed,
    customPalette: parsed.customPalette ?? null,
    photo: {
      ...DEFAULT_PROJECT.photo,
      ...(parsed.photo ?? {}),
      style: rawStyle && VALID_STYLES.has(rawStyle) ? rawStyle : 'original',
      dataUrl: parsed.photo?.dataUrl || DEFAULT_PROJECT.photo.dataUrl,
    },
    fields: {
      ...DEFAULT_PROJECT.fields,
      ...(parsed.fields ?? {}),
      fieldStyle: {
        ...DEFAULT_PROJECT.fields.fieldStyle,
        ...(parsed.fields?.fieldStyle ?? {}),
        metaOrder:
          Array.isArray(parsed.fields?.fieldStyle?.metaOrder) &&
          parsed.fields.fieldStyle.metaOrder.length === 3
            ? parsed.fields.fieldStyle.metaOrder
            : DEFAULT_PROJECT.fields.fieldStyle.metaOrder,
      },
    },
    sibling: {
      ...DEFAULT_PROJECT.sibling,
      ...(parsed.sibling ?? {}),
      photoDataUrl: parsed.sibling?.photoDataUrl || DEFAULT_PROJECT.sibling.photoDataUrl,
    },
    sheet: { ...DEFAULT_PROJECT.sheet, ...(parsed.sheet ?? {}) },
  };
}

function loadInitialProject(): ProjectState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem('slipcraft_project_v2');
    if (!raw) return DEFAULT_PROJECT;
    return normalizeProject(JSON.parse(raw) as Partial<ProjectState>);
  } catch {
    return DEFAULT_PROJECT;
  }
}

export function App() {
  const [appMode, setAppMode] = useState<AppMode>(() => {
    const m = new URLSearchParams(window.location.search).get('mode');
    return m === 'bulk' ? 'bulk' : 'individual';
  });
  const [project, setProject] = useState<ProjectState>(() => {
    const base = loadInitialProject();
    const qs = new URLSearchParams(window.location.search);
    const sheetParam = qs.get('sheet');
    const kitParam = qs.get('kit');
    let nextSheet = base.sheet;
    if (sheetParam) {
      const found = SHEET_SIZE_PRESETS.find((s) => s.id === sheetParam);
      if (found) {
        const unit = found.id === '12x18' || found.id === '13x19' || found.id === 'letter' || found.id === 'legal' || found.id === '4x6' || found.id === '5x7' ? 'in' : 'mm';
        const small = found.id === '4x6' || found.id === '5x7';
        nextSheet = {
          ...nextSheet,
          presetId: found.id,
          customWidth: fromMm(found.widthMm, unit),
          customHeight: fromMm(found.heightMm, unit),
          customUnit: unit,
          marginTopMm: small ? 3 : 5,
          marginBottomMm: small ? 5 : 7,
          marginLeftMm: small ? 3 : 5,
          marginRightMm: small ? 3 : 5,
        };
      }
    }
    if (kitParam === 'combo') {
      nextSheet = { ...nextSheet, comboMode: true };
    } else if (kitParam === 'bottle') {
      nextSheet = { ...nextSheet, comboMode: false, labelPresetId: 'round-badge', labelWidth: 55, labelHeight: 55, labelUnit: 'mm', cornerRadiusMm: 27.5, isRoundLabel: true };
    } else if (kitParam === 'pencil') {
      nextSheet = { ...nextSheet, comboMode: false, labelPresetId: 'mini-box', labelWidth: 65, labelHeight: 30, labelUnit: 'mm', cornerRadiusMm: 3, isRoundLabel: false };
    }
    return {
      ...base,
      templateId: qs.get('mode') === 'bulk' ? 'classic-crest' : base.templateId,
      sheet: nextSheet,
    };
  });
  const [bulk, setBulk] = useState<BulkSettings>(loadInitialBulk);
  const [prevPhotoBeforeBg, setPrevPhotoBeforeBg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('details');
  const [viewMode, setViewMode] = useState<PreviewMode>('single');
  const [portraitCanvas, setPortraitCanvas] = useState<HTMLCanvasElement | null>(null);
  const [siblingPortraitCanvas, setSiblingPortraitCanvas] = useState<HTMLCanvasElement | null>(null);
  const [originalPortraitCanvas, setOriginalPortraitCanvas] = useState<HTMLCanvasElement | null>(null);
  const [photoResolution, setPhotoResolution] = useState<{ w: number; h: number } | null>(null);
  const [qrCanvas, setQrCanvas] = useState<HTMLCanvasElement | null>(null);
  const [busyStatus, setBusyStatus] = useState<{ label: string; pct?: number } | null>(null);
  const [bgRemoveBusy, setBgRemoveBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [policyPage, setPolicyPage] = useState<PolicyPageId>(() => {
    const h = window.location.hash.replace('#', '');
    return h === 'about' || h === 'privacy' || h === 'terms' || h === 'contact' ? h : null;
  });
  const importJsonRef = useRef<HTMLInputElement | null>(null);

  const openPolicy = useCallback((p: PolicyPageId) => {
    setPolicyPage(p);
    if (p) {
      window.history.replaceState(null, '', `#${p}`);
    } else if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace('#', '');
      setPolicyPage(
        h === 'about' || h === 'privacy' || h === 'terms' || h === 'contact' ? h : null
      );
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Undo / Redo snapshot stack
  const historyRef = useRef<{ past: ProjectState[]; future: ProjectState[]; lastPush: number }>({
    past: [],
    future: [],
    lastPush: 0,
  });
  const [, setHistoryTick] = useState(0);

  const commitProject = useCallback((updater: (prev: ProjectState) => ProjectState) => {
    setProject((prev) => {
      const next = updater(prev);
      const now = Date.now();
      // Coalesce rapid slider scrubs (>450ms apart = distinct undo step)
      if (now - historyRef.current.lastPush > 450) {
        historyRef.current.past = [...historyRef.current.past.slice(-(MAX_HISTORY - 1)), prev];
        historyRef.current.lastPush = now;
      }
      historyRef.current.future = [];
      return next;
    });
    setHistoryTick((t) => t + 1);
  }, []);

  const canUndo = historyRef.current.past.length > 0;
  const canRedo = historyRef.current.future.length > 0;

  const handleUndo = useCallback(() => {
    if (historyRef.current.past.length === 0) return;
    setProject((curr) => {
      const prev = historyRef.current.past.pop()!;
      historyRef.current.future.push(curr);
      historyRef.current.lastPush = 0;
      return prev;
    });
    setHistoryTick((t) => t + 1);
  }, []);

  const handleRedo = useCallback(() => {
    if (historyRef.current.future.length === 0) return;
    setProject((curr) => {
      const next = historyRef.current.future.pop()!;
      historyRef.current.past.push(curr);
      historyRef.current.lastPush = 0;
      return next;
    });
    setHistoryTick((t) => t + 1);
  }, []);

  // Global keyboard shortcuts (Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z, Ctrl+Y) outside text inputs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  const layout = useMemo(() => computeSheetLayout(project.sheet), [project.sheet]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  // Persist lightweight project changes locally (skips huge data URLs if over quota)
  useEffect(() => {
    try {
      const copy: ProjectState = {
        ...project,
        photo: {
          ...project.photo,
          dataUrl:
            project.photo.dataUrl && project.photo.dataUrl.length < 350_000
              ? project.photo.dataUrl
              : DEFAULT_PROJECT.photo.dataUrl,
        },
        sibling: {
          ...project.sibling,
          photoDataUrl:
            project.sibling.photoDataUrl && project.sibling.photoDataUrl.length < 350_000
              ? project.sibling.photoDataUrl
              : DEFAULT_PROJECT.sibling.photoDataUrl,
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  // Persist school bulk roster locally so teachers never lose edits on refresh
  useEffect(() => {
    try {
      localStorage.setItem(BULK_STORAGE_KEY, JSON.stringify(bulk));
    } catch {
      // ignore storage quota errors
    }
  }, [bulk]);

  // Process primary photo + capture native resolution for low-res guardrail
  useEffect(() => {
    let cancelled = false;
    const src = project.photo.dataUrl;
    if (!src) {
      setPortraitCanvas(null);
      setOriginalPortraitCanvas(null);
      setPhotoResolution(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const img = await loadImage(src);
        if (cancelled) return;
        setPhotoResolution({
          w: img.naturalWidth || img.width,
          h: img.naturalHeight || img.height,
        });
        const [stylized, orig] = await Promise.all([
          renderStylizedPortrait(img, project.photo, 440),
          renderStylizedPortrait(
            img,
            { ...project.photo, style: 'original', brightness: 0, contrast: 0, saturation: 0, warmth: 0 },
            440
          ),
        ]);
        if (!cancelled) {
          setPortraitCanvas(stylized);
          setOriginalPortraitCanvas(orig);
        }
      } catch {
        // Keep previous valid canvas
      }
    }, 65);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    project.photo.dataUrl,
    project.photo.style,
    project.photo.outlineStrength,
    project.photo.brightness,
    project.photo.contrast,
    project.photo.saturation,
    project.photo.warmth,
    project.photo.backdropColor,
  ]);

  // Process sibling portrait when Sibling Mode is active
  useEffect(() => {
    if (!project.sibling.enabled || !project.sibling.photoDataUrl) {
      setSiblingPortraitCanvas(null);
      return;
    }
    let cancelled = false;
    const sibProj = buildSiblingProject(project);
    loadImage(project.sibling.photoDataUrl)
      .then((img) => renderStylizedPortrait(img, sibProj.photo, 400))
      .then((canvas) => {
        if (!cancelled) setSiblingPortraitCanvas(canvas);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    project.sibling.enabled,
    project.sibling.photoDataUrl,
    project.photo.style,
    project.photo.outlineStrength,
  ]);

  // Generate QR code only when enabled
  useEffect(() => {
    let cancelled = false;
    if (!project.fields.showQr) {
      setQrCanvas(null);
      return;
    }
    const payload = buildQrPayload(project);
    getQrCanvas(payload, '#18181B').then((c) => {
      if (!cancelled) setQrCanvas(c);
    });
    return () => {
      cancelled = true;
    };
  }, [
    project.fields.showQr,
    project.fields.qrMode,
    project.fields.qrCustomValue,
    project.fields.name,
    project.fields.className,
    project.fields.classLabel,
    project.fields.section,
    project.fields.sectionLabel,
    project.fields.rollNo,
    project.fields.rollLabel,
    project.fields.extraLabel,
    project.fields.extraValue,
    project.fields.showExtra,
    project.fields.school,
    project.fields.phone,
    project.fields.phoneLabel,
    project.fields.showClass,
    project.fields.showSection,
    project.fields.showRollNo,
    project.fields.showSchool,
  ]);

  const updatePhoto = (patch: Partial<ProjectState['photo']>) =>
    commitProject((prev) => ({ ...prev, photo: { ...prev.photo, ...patch } }));

  const updateFields = (patch: Partial<ProjectState['fields']>) =>
    commitProject((prev) => ({ ...prev, fields: { ...prev.fields, ...patch } }));

  const updateSibling = (patch: Partial<SiblingProfile>) =>
    commitProject((prev) => ({ ...prev, sibling: { ...prev.sibling, ...patch } }));

  const updateSheet = (patch: Partial<ProjectState['sheet']>) =>
    commitProject((prev) => ({ ...prev, sheet: { ...prev.sheet, ...patch } }));

  const updateBulk = (patch: Partial<BulkSettings>) =>
    setBulk((prev) => ({ ...prev, ...patch }));

  const handleModeSwitch = (nextMode: AppMode) => {
    setAppMode(nextMode);
    if (nextMode === 'bulk') {
      // Gently auto-pick a classic photo-free template when entering Bulk Mode if using a playful photo-heavy one
      const photoHeavy = new Set(['cosmic', 'pastel-rainbow', 'dino-meadow', 'ocean']);
      if (photoHeavy.has(project.templateId)) {
        commitProject((prev) => ({ ...prev, templateId: 'classic-crest', paletteId: 'template' }));
      }
      if (project.sheet.comboMode) {
        updateSheet({ comboMode: false });
      }
    }
  };

  const runExportBulkPdf = async (onlyPageIndex?: number) => {
    if (!layout.fits) {
      showToast('Adjust label or sheet size so slips fit inside margins first.');
      return;
    }
    try {
      setBusyStatus({
        label: onlyPageIndex !== undefined ? `Exporting page ${onlyPageIndex + 1}…` : 'Preparing bulk school PDF…',
        pct: 5,
      });
      await exportBulkSheetPdf(
        project,
        bulk,
        layout,
        (label, pct) => setBusyStatus({ label, pct }),
        onlyPageIndex
      );
      showToast(
        onlyPageIndex !== undefined
          ? `Downloaded Bulk Page ${onlyPageIndex + 1} PDF!`
          : `Bulk PDF ready for ${bulk.rows.length} students!`
      );
    } catch {
      showToast('Could not generate bulk PDF. Check that at least 1 student has a name.');
    } finally {
      setBusyStatus(null);
    }
  };

  const runExportBulkPagePng = async (pageIndex: number) => {
    try {
      setBusyStatus({ label: `Rendering page ${pageIndex + 1} PNG…`, pct: 40 });
      await exportBulkPagePng(project, bulk, layout, pageIndex);
      showToast(`Bulk Page ${pageIndex + 1} PNG downloaded!`);
    } catch {
      showToast('Could not export bulk page PNG.');
    } finally {
      setBusyStatus(null);
    }
  };

  const handleSelectTemplate = (tpl: TemplateConfig) => {
    commitProject((prev) => ({
      ...prev,
      templateId: tpl.id,
      paletteId: 'template',
      photo: { ...prev.photo, frame: tpl.defaultFrame },
    }));
  };

  const handlePhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        commitProject((prev) => ({
          ...prev,
          photo: {
            ...prev.photo,
            dataUrl,
            sourceName: file.name,
            panX: 0,
            panY: 0,
            zoom: 1.04,
            rotation: 0,
          },
          fields: {
            ...prev.fields,
            showPhoto: true,
          },
        }));
        showToast(`Loaded "${file.name}" — photo enabled on slip`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSiblingPhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSibling({ photoDataUrl: reader.result, photoSourceName: file.name });
        showToast(`Loaded sibling photo "${file.name}"`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMatchPhotoColors = async () => {
    if (!project.photo.dataUrl) return;
    try {
      const img = await loadImage(project.photo.dataUrl);
      const matched = extractPaletteFromImage(img);
      commitProject((prev) => ({
        ...prev,
        customPalette: matched,
        paletteId: 'photo-match',
      }));
      showToast('Matched theme palette to your child’s photo!');
    } catch {
      showToast('Could not read colors from this photo.');
    }
  };

  const handleRemoveBackground = async () => {
    if (!project.photo.dataUrl || bgRemoveBusy) return;
    const beforeUrl = project.photo.dataUrl;
    try {
      setBgRemoveBusy(true);
      setBusyStatus({ label: 'Preparing background remover…', pct: 8 });
      const cutoutUrl = await removePhotoBackground(beforeUrl, (label, pct) =>
        setBusyStatus({ label, pct })
      );
      setPrevPhotoBeforeBg(beforeUrl);
      updatePhoto({ dataUrl: cutoutUrl, sourceName: `${project.photo.sourceName} (Cutout)` });
      showToast('Background removed! You can undo it anytime in Advanced.');
    } catch {
      showToast('Background removal needs internet on 1st use to cache the model. Try again online.');
    } finally {
      setBgRemoveBusy(false);
      setBusyStatus(null);
    }
  };

  const handleRestoreOriginalBg = () => {
    if (!prevPhotoBeforeBg) return;
    updatePhoto({ dataUrl: prevPhotoBeforeBg });
    setPrevPhotoBeforeBg(null);
    showToast('Restored original photo!');
  };

  const handleClearPhoto = () => {
    setPrevPhotoBeforeBg(null);
    commitProject((prev) => ({
      ...prev,
      photo: { ...prev.photo, dataUrl: null, sourceName: '' },
      fields: { ...prev.fields, showPhoto: false },
    }));
    showToast('Photo cleared — ready for a clean text slip!');
  };

  const handleRegionClick = (region: LabelRegionKind) => {
    if (region === 'photo') {
      setActiveTab('photo');
      return;
    }
    setActiveTab('details');
    const targetId =
      region === 'name'
        ? 'child-name'
        : region === 'school'
          ? 'school-name'
          : region === 'phone'
            ? 'phone-tag'
            : null;
    if (targetId) {
      setTimeout(() => {
        const el = document.getElementById(targetId) as HTMLInputElement | null;
        el?.focus();
        el?.select();
      }, 60);
    }
  };

  const runExportPdf = async () => {
    if (!project.sheet.comboMode && !layout.fits) {
      showToast('Adjust sticker or sheet size so labels fit inside margins first.');
      return;
    }
    try {
      setBusyStatus({ label: 'Preparing PDF…', pct: 5 });
      await exportPrintSheetPdf(project, layout, (label, pct) => setBusyStatus({ label, pct }));
      showToast('Print-ready PDF downloaded with 50 mm ruler!');
    } catch {
      showToast('Could not generate PDF. Try a lower DPI or smaller custom sheet.');
    } finally {
      setBusyStatus(null);
    }
  };

  const runExportSheetPng = async () => {
    if (!project.sheet.comboMode && !layout.fits) {
      showToast('Adjust sticker or sheet size so labels fit inside margins first.');
      return;
    }
    try {
      setBusyStatus({ label: 'Preparing PNG sheet…', pct: 15 });
      await exportPrintSheetPng(project, layout, (label, pct) => setBusyStatus({ label, pct }));
      showToast('High-res PNG sticker sheet downloaded!');
    } catch {
      showToast('Could not export PNG sheet.');
    } finally {
      setBusyStatus(null);
    }
  };

  const runExportSinglePng = async () => {
    try {
      setBusyStatus({ label: 'Exporting 300 DPI sticker…', pct: 50 });
      await exportSingleStickerPng(project, layout, (label) => setBusyStatus({ label, pct: 70 }));
      showToast('Single die-cut sticker PNG downloaded!');
    } catch {
      showToast('Could not export single sticker PNG.');
    } finally {
      setBusyStatus(null);
    }
  };

  const runShareCard = async () => {
    try {
      setBusyStatus({ label: 'Creating share preview card…', pct: 60 });
      await exportSharePreviewCard(project, layout);
      showToast('Shareable preview card saved! Ready for WhatsApp.');
    } catch {
      showToast('Could not create share preview card.');
    } finally {
      setBusyStatus(null);
    }
  };

  const handleSaveJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.fields.name || 'nameslip').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.slipcraft.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Project backup saved!');
  };

  const handleLoadJson = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ProjectState>;
        if (parsed.photo && parsed.fields && parsed.sheet) {
          setProject(normalizeProject(parsed));
          showToast('Project restored!');
        }
      } catch {
        showToast('Invalid project JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleTabSelect = (tab: StudioTab) => {
    setActiveTab(tab);
    if (window.innerWidth < 1024) {
      setTimeout(() => scrollTo('controls-panel'), 40);
    }
  };

  const nextMobileStep: { tab: StudioTab; label: string } | null =
    activeTab === 'details'
      ? { tab: 'photo', label: 'Photo' }
      : activeTab === 'photo'
        ? { tab: 'theme', label: 'Design' }
        : activeTab === 'theme'
          ? { tab: 'sheet', label: 'Print' }
          : null;

  return (
    <div className="mobile-safe-pb min-h-screen flex flex-col">
      {/* Sticky Top Studio Header (compact 2-row layout on mobile, unchanged on desktop) */}
      <header className="sticky top-0 z-30 border-b border-[var(--studio-border)] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-2.5 sm:px-6 sm:py-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm sm:h-9 sm:w-9">
              <Sparkles className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-[15px] font-extrabold leading-tight tracking-tight text-[var(--studio-ink)] sm:text-lg">
                SlipCraft Studio
              </h1>
              <p className="hidden items-center gap-1.5 text-[11px] font-semibold text-[var(--studio-muted)] sm:flex">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                100% Local • Exact-Size Print Studio
              </p>
            </div>
          </div>

          {/* Clean Mode Switcher: full-width 2-col row on mobile, inline pill on desktop */}
          <div
            role="tablist"
            aria-label="Workspace mode"
            className="order-3 grid w-full grid-cols-2 rounded-xl border border-[var(--studio-border)] bg-[#f1efe9] p-0.5 lg:order-none lg:inline-flex lg:w-auto lg:p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'individual'}
              onClick={() => handleModeSwitch('individual')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition lg:min-h-0 lg:px-3.5 ${
                appMode === 'individual'
                  ? 'bg-white text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Individual
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'bulk'}
              onClick={() => handleModeSwitch('bulk')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition lg:min-h-0 lg:px-3.5 ${
                appMode === 'bulk'
                  ? 'bg-white text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">Schools (Bulk)</span>
              <span className="hidden sm:inline">Bulk (Schools)</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Undo / Redo */}
            <div className="inline-flex rounded-xl border border-[var(--studio-border)] bg-white p-0.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                className="rounded-lg p-1.5 text-[var(--studio-ink)] hover:bg-zinc-100 disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
                className="rounded-lg p-1.5 text-[var(--studio-ink)] hover:bg-zinc-100 disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <input
              ref={importJsonRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                handleLoadJson(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {/* Calm Native Popover Menu for secondary actions */}
            <button
              type="button"
              {...({ popovertarget: 'studio-more-menu' } as Record<string, string>)}
              aria-label="More export and file options"
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-white px-2.5 py-2 text-xs font-bold text-[var(--studio-ink)] transition hover:bg-zinc-50"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">More</span>
            </button>
            <div
              id="studio-more-menu"
              {...({ popover: 'auto' } as Record<string, string>)}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) {
                  (e.currentTarget as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
                }
              }}
              className="fixed inset-auto right-4 top-16 m-0 w-52 rounded-2xl border border-[var(--studio-border)] bg-white p-1.5 shadow-xl"
            >
              {appMode === 'individual' && (
                <>
                  <button
                    type="button"
                    onClick={runShareCard}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    Share Preview Card
                  </button>
                  <button
                    type="button"
                    onClick={runExportSinglePng}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
                  >
                    <Sticker className="h-3.5 w-3.5 text-[var(--studio-muted)]" aria-hidden="true" />
                    Download Single PNG
                  </button>
                  <button
                    type="button"
                    onClick={runExportSheetPng}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
                  >
                    <ImageDown className="h-3.5 w-3.5 text-[var(--studio-muted)]" aria-hidden="true" />
                    Download Sheet PNG
                  </button>
                  <hr className="my-1 border-[var(--studio-border)]" />
                </>
              )}
              <button
                type="button"
                onClick={handleSaveJson}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
              >
                <Save className="h-3.5 w-3.5 text-[var(--studio-muted)]" aria-hidden="true" />
                Save Project Backup
              </button>
              <button
                type="button"
                onClick={() => importJsonRef.current?.click()}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[var(--studio-muted)]" aria-hidden="true" />
                Open Saved Project
              </button>
            </div>

            <button
              type="button"
              onClick={() => (appMode === 'bulk' ? runExportBulkPdf() : runExportPdf())}
              disabled={Boolean(busyStatus)}
              className="hidden items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[var(--brand-primary-hover)] disabled:opacity-60 lg:inline-flex"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              {appMode === 'bulk' ? 'Download Bulk PDF' : 'Download PDF'}
            </button>
          </div>
        </div>

        {/* Live Export / BG-Removal Progress Strip */}
        {busyStatus && (
          <div className="border-t border-indigo-100 bg-indigo-50 px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-[1440px] items-center gap-3 text-xs font-bold text-indigo-900">
              <Printer className="h-4 w-4 animate-pulse shrink-0" aria-hidden="true" />
              <span>{busyStatus.label}</span>
              <progress
                max={100}
                value={busyStatus.pct ?? 40}
                className="ml-auto h-2 w-48 overflow-hidden rounded-full"
              />
            </div>
          </div>
        )}
      </header>

      {/* Main Studio Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 pt-3 sm:px-6 sm:pt-5">
        {appMode === 'bulk' ? (
          <Suspense
            fallback={
              <div className="studio-panel rounded-2xl p-10 text-center text-sm font-semibold text-[var(--studio-muted)]">
                Loading School Bulk Studio…
              </div>
            }
          >
            <BulkWorkspace
              project={project}
              bulk={bulk}
              layout={layout}
              busy={Boolean(busyStatus)}
              onUpdateBulk={updateBulk}
              onUpdateFields={updateFields}
              onUpdateSheet={updateSheet}
              onSelectTemplate={handleSelectTemplate}
              onPaletteChange={(paletteId) => commitProject((p) => ({ ...p, paletteId }))}
              onPatternChange={(patternMode) => commitProject((p) => ({ ...p, patternMode }))}
              onFontChange={(fontOverride) => commitProject((p) => ({ ...p, fontOverride }))}
              onExportBulkPdf={() => runExportBulkPdf()}
              onExportBulkSinglePagePdf={(idx) => runExportBulkPdf(idx)}
              onExportBulkPagePng={runExportBulkPagePng}
              onToast={showToast}
            />
          </Suspense>
        ) : (
        <div className="grid gap-3 sm:gap-5 lg:grid-cols-[376px_minmax(0,1fr)] lg:items-start">
          <div id="controls-panel" className="order-2 lg:order-1">
            <ControlsSidebar
              activeTab={activeTab}
              onTabChange={handleTabSelect}
              project={project}
              layout={layout}
              portraitCanvas={portraitCanvas}
              photoResolution={photoResolution}
              bgRemoveBusy={bgRemoveBusy}
              canRestoreBg={Boolean(prevPhotoBeforeBg)}
              onUpdatePhoto={updatePhoto}
              onUpdateFields={updateFields}
              onUpdateSibling={updateSibling}
              onUpdateSheet={updateSheet}
              onSelectTemplate={handleSelectTemplate}
              onPaletteChange={(paletteId) => commitProject((p) => ({ ...p, paletteId }))}
              onPatternChange={(patternMode) => commitProject((p) => ({ ...p, patternMode }))}
              onFontChange={(fontOverride) => commitProject((p) => ({ ...p, fontOverride }))}
              onPhotoUpload={handlePhotoUpload}
              onClearPhoto={handleClearPhoto}
              onSiblingPhotoUpload={handleSiblingPhotoUpload}
              onMatchPhotoColors={handleMatchPhotoColors}
              onRemoveBackground={handleRemoveBackground}
              onRestoreOriginalBg={handleRestoreOriginalBg}
              onExportPdf={runExportPdf}
            />
          </div>

          <div className="order-1 space-y-3 lg:order-2 lg:space-y-4">
            <LivePreview
              project={project}
              layout={layout}
              portraitCanvas={portraitCanvas}
              siblingPortraitCanvas={siblingPortraitCanvas}
              originalPortraitCanvas={originalPortraitCanvas}
              qrCanvas={qrCanvas}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onPanChange={(panX, panY) => updatePhoto({ panX, panY })}
              onZoomChange={(zoom) => updatePhoto({ zoom })}
              onRegionClick={handleRegionClick}
              onShareCard={runShareCard}
            />

            {/* Quick action pills under stage (desktop only so mobile Name step stays above the fold) */}
            <div className="hidden flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--studio-border)] bg-white px-4 py-3 text-xs lg:flex">
              <div className="text-[var(--studio-muted)]">
                <strong className="text-[var(--studio-ink)]">Ready for the sticker shop?</strong>{' '}
                Tell the studio: <em>“Print at 100% / Actual Size”</em> &amp; verify with the <strong>50 mm ruler</strong>.
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setViewMode(
                      viewMode === 'single' ? 'mockup' : viewMode === 'mockup' ? 'sheet' : 'single'
                    )
                  }
                  className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-3 py-1.5 font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
                >
                  {viewMode === 'single'
                    ? 'See on Notebook →'
                    : viewMode === 'mockup'
                      ? 'Full Print Sheet →'
                      : '← Close-Up'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('theme')}
                  className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-3 py-1.5 font-bold text-[var(--studio-ink)] hover:bg-zinc-100"
                >
                  Switch Template
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Below-the-fold International Print Studio Guide & FAQ */}
        <PrintGuideSection sheet={project.sheet} />
      </main>

      {/* Mobile Sticky Thumb Action Bar (< lg) with safe-area padding */}
      <nav
        aria-label="Mobile quick actions"
        className="mobile-bottom-bar no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-2 border-t border-[var(--studio-border)] bg-white/95 pt-2.5 shadow-[0_-8px_24px_-12px_rgba(24,24,27,0.16)] backdrop-blur-md lg:hidden"
      >
        {appMode === 'individual' && nextMobileStep ? (
          <>
            <button
              type="button"
              onClick={() => scrollTo('preview-stage')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-xs font-bold text-[var(--studio-ink)] active:scale-[0.98]"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => handleTabSelect(nextMobileStep.tab)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-indigo-200 bg-[var(--brand-soft)] text-xs font-extrabold text-[var(--brand-primary)] active:scale-[0.98]"
            >
              {nextMobileStep.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => scrollTo('controls-panel')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-xs font-bold text-[var(--studio-ink)] active:scale-[0.98]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => scrollTo('preview-stage')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] text-xs font-bold text-[var(--studio-ink)] active:scale-[0.98]"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => (appMode === 'bulk' ? runExportBulkPdf() : runExportPdf())}
          disabled={Boolean(busyStatus)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary)] text-xs font-extrabold text-white shadow-sm active:scale-[0.98] disabled:opacity-50"
        >
          <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
          {appMode === 'bulk' ? 'Bulk PDF' : 'PDF'}
        </button>
      </nav>

      {/* Clean Footer with Real Crawlable Multi-Page AdSense & SEO Links */}
      <footer className="border-t border-[var(--studio-border)] bg-white py-8 text-center text-xs text-[var(--studio-muted)]">
        <div className="mx-auto max-w-6xl space-y-4 px-4">
          <nav aria-label="Printing guides" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-semibold">
            <a href="/bulk-school-name-slips/" className="hover:text-[var(--brand-primary)] hover:underline">School Bulk Slips</a>
            <a href="/guides/12x18-sticker-sheet-guide/" className="hover:text-[var(--brand-primary)] hover:underline">12×18″ Studio Guide</a>
            <a href="/guides/a4-name-slips-home-printer/" className="hover:text-[var(--brand-primary)] hover:underline">A4 Home Printing</a>
            <a href="/guides/us-letter-avery-name-labels/" className="hover:text-[var(--brand-primary)] hover:underline">US Letter &amp; Avery</a>
            <a href="/guides/waterproof-bottle-and-lunchbox-labels/" className="hover:text-[var(--brand-primary)] hover:underline">Waterproof Bottle Tags</a>
            <a href="/guides/combo-pack-school-label-kit/" className="hover:text-[var(--brand-primary)] hover:underline">Combo Pack Guide</a>
          </nav>
          <nav aria-label="Site information and policies" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-bold text-[var(--studio-ink)]">
            <a href="/about/" className="hover:text-[var(--brand-primary)] hover:underline">About Us</a>
            <a href="/privacy/" className="hover:text-[var(--brand-primary)] hover:underline">Privacy Policy</a>
            <a href="/terms/" className="hover:text-[var(--brand-primary)] hover:underline">Terms of Service</a>
            <a href="/contact/" className="hover:text-[var(--brand-primary)] hover:underline">Contact Us</a>
          </nav>
          <p className="font-semibold text-[var(--studio-ink)]">
            SlipCraft Studio — Kids Name Slip &amp; Exact-Size Sticker Sheet Maker
          </p>
          <p>
            29 international themes • Individual &amp; School Bulk CSV modes • 100% client-side processing • Zero server uploads.
          </p>
        </div>
      </footer>

      <PolicyModal page={policyPage} onClose={() => openPolicy(null)} />
      <ConsentBanner onOpenPrivacy={() => openPolicy('privacy')} />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-4 z-50 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl lg:bottom-5 lg:right-5"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
