import React, { useEffect, useRef, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import type { ProjectState, TemplateConfig } from '../types';
import { drawLabelToCanvas } from '../lib/labelCanvas';
import { FONT_OPTIONS, PALETTE_OVERRIDES, TEMPLATES } from '../lib/presets';

interface MiniCardProps {
  template: TemplateConfig;
  project: ProjectState;
  portraitCanvas: HTMLCanvasElement | null;
  noPhoto?: boolean;
  selected: boolean;
  onSelect: () => void;
}

const TemplateMiniCard: React.FC<MiniCardProps> = ({
  template,
  project,
  portraitCanvas,
  noPhoto,
  selected,
  onSelect,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const previewProject: ProjectState = {
      ...project,
      templateId: template.id,
      paletteId: 'template',
      photo: {
        ...project.photo,
        frame: template.defaultFrame,
      },
      fields: {
        ...project.fields,
        showPhoto: noPhoto ? false : project.fields.showPhoto,
        showQr: false,
      },
    };
    drawLabelToCanvas(c, {
      project: previewProject,
      portraitCanvas: noPhoto ? null : portraitCanvas,
      subjectText: project.fields.subject || '',
      labelWMm: 90,
      labelHMm: 50,
      bleedMm: 0,
      pxPerMm: 3.1,
      isRound: false,
      cornerRadiusMm: 4,
    });
  }, [template, project, portraitCanvas, noPhoto]);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`group relative flex flex-col overflow-hidden rounded-xl border p-1.5 text-left transition ${
        selected
          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-2 ring-[var(--brand-primary)]/25'
          : 'border-[var(--studio-border)] bg-white hover:border-[var(--studio-border-strong)] hover:shadow-sm'
      }`}
    >
      <div className="relative overflow-hidden rounded-lg bg-zinc-100">
        <canvas ref={ref} className="block aspect-[9/5] w-full" aria-hidden="true" />
        {template.category === 'Signature' && !selected && (
          <span className="absolute left-1.5 top-1.5 inline-flex items-center rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold leading-none tracking-wide text-zinc-950 shadow-xs">
            ★ NEW
          </span>
        )}
        {selected && (
          <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white shadow">
            <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-[var(--studio-ink)]">{template.name}</div>
        </div>
        <span className="flex shrink-0 -space-x-1" aria-hidden="true">
          {template.swatch.map((sw, idx) => (
            <span
              key={idx}
              className="h-3 w-3 rounded-full border border-white shadow-xs"
              style={{ backgroundColor: sw }}
            />
          ))}
        </span>
      </div>
    </button>
  );
};

const CATEGORIES = ['All', 'Signature', 'Classic', 'Playful', 'Adventure', 'Modern', 'Sports & Tech'] as const;

interface TemplateGalleryProps {
  project: ProjectState;
  portraitCanvas: HTMLCanvasElement | null;
  noPhoto?: boolean;
  defaultCategory?: (typeof CATEGORIES)[number];
  onSelectTemplate: (template: TemplateConfig) => void;
  onPaletteChange: (paletteId: string) => void;
  onPatternChange: (pattern: ProjectState['patternMode']) => void;
  onFontChange: (font: string) => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  project,
  portraitCanvas,
  noPhoto,
  defaultCategory = 'All',
  onSelectTemplate,
  onPaletteChange,
  onPatternChange,
  onFontChange,
}) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(defaultCategory);
  const visibleTemplates =
    category === 'All' ? TEMPLATES : TEMPLATES.filter((t) => t.category === category);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">
          Tap a design to see it live ({visibleTemplates.length} of {TEMPLATES.length})
        </p>

        {/* Simple Category Filter Pills */}
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                    : 'border-[var(--studio-border)] bg-white text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {visibleTemplates.map((tpl) => (
            <TemplateMiniCard
              key={tpl.id}
              template={tpl}
              project={project}
              portraitCanvas={portraitCanvas}
              noPhoto={noPhoto}
              selected={project.templateId === tpl.id}
              onSelect={() => onSelectTemplate(tpl)}
            />
          ))}
        </div>
      </div>

      {/* All colors, textures & fonts neatly tucked in Advanced */}
      <details className="rounded-xl border border-[var(--studio-border)] bg-white">
        <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-[var(--studio-ink)]">
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            Advanced Style Options
          </span>
          <span className="text-[10px] font-semibold text-[var(--studio-muted)]">
            Colors, Fonts
          </span>
        </summary>
        <div className="space-y-4 border-t border-[var(--studio-border)] p-3">
          <div>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
              Color Palette
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onPaletteChange('template')}
                aria-pressed={project.paletteId === 'template'}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  project.paletteId === 'template'
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                    : 'border-[var(--studio-border)] bg-white text-[var(--studio-ink)]'
                }`}
              >
                Default
              </button>
              {project.customPalette && (
                <button
                  type="button"
                  onClick={() => onPaletteChange('photo-match')}
                  aria-pressed={project.paletteId === 'photo-match'}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                    project.paletteId === 'photo-match'
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'border-[var(--studio-border)] bg-white text-[var(--studio-ink)]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${project.customPalette.secondary}, ${project.customPalette.accent})`,
                    }}
                    aria-hidden="true"
                  />
                  Photo Match
                </button>
              )}
              {PALETTE_OVERRIDES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPaletteChange(p.id)}
                  aria-pressed={project.paletteId === p.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                    project.paletteId === p.id
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'border-[var(--studio-border)] bg-white text-[var(--studio-ink)]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/10"
                    style={{ background: `linear-gradient(135deg, ${p.secondary}, ${p.accent})` }}
                    aria-hidden="true"
                  />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="pattern-select"
                className="mb-1 block text-[11px] font-bold text-[var(--studio-muted)]"
              >
                Background Pattern
              </label>
              <select
                id="pattern-select"
                value={project.patternMode}
                onChange={(e) => onPatternChange(e.target.value as ProjectState['patternMode'])}
                className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1.5 text-xs font-semibold"
              >
                <option value="auto">Theme Default</option>
                <option value="dots">Soft Dots</option>
                <option value="grid">Mini Grid</option>
                <option value="stars">Stars</option>
                <option value="none">None</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="font-select"
                className="mb-1 block text-[11px] font-bold text-[var(--studio-muted)]"
              >
                Name Font
              </label>
              <select
                id="font-select"
                value={project.fontOverride}
                onChange={(e) => onFontChange(e.target.value)}
                className="w-full rounded-lg border border-[var(--studio-border)] bg-white px-2 py-1.5 text-xs font-semibold"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};
