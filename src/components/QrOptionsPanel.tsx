import { useId } from 'react';
import { QrCode } from 'lucide-react';
import type { ProjectState } from '../types';
import { buildQrPayload } from '../lib/labelCanvas';

interface QrOptionsPanelProps {
  project: ProjectState;
  onUpdateFields: (patch: Partial<ProjectState['fields']>) => void;
  toggleLabel?: string;
  isBulk?: boolean;
}

const BARE_URL_REGEX = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i;

export function QrOptionsPanel({
  project,
  onUpdateFields,
  toggleLabel = 'Add Lost & Found QR Code',
  isBulk = false,
}: QrOptionsPanelProps) {
  const inputId = useId();
  const f = project.fields;
  const qrMode = f.qrMode ?? 'standard';
  const customValue = f.qrCustomValue ?? '';
  const trimmedCustom = customValue.trim();
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmedCustom);
  const looksLikeBareUrl =
    trimmedCustom.length > 0 &&
    !trimmedCustom.includes(' ') &&
    !hasScheme &&
    BARE_URL_REGEX.test(trimmedCustom);
  const standardPreview = buildQrPayload({
    ...project,
    fields: { ...f, qrMode: 'standard' },
  });

  const applyPrefix = (prefix: string) => {
    if (!trimmedCustom) {
      onUpdateFields({ qrCustomValue: prefix });
      return;
    }
    if (!hasScheme) {
      onUpdateFields({ qrCustomValue: `${prefix}${trimmedCustom}` });
    }
  };

  return (
    <div className="col-span-2 rounded-lg border border-[var(--studio-border)] bg-white p-2.5 space-y-2.5">
      <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[var(--studio-ink)]">
        <span className="inline-flex items-center gap-1.5">
          <QrCode className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          {toggleLabel}
        </span>
        <input
          type="checkbox"
          checked={f.showQr}
          onChange={(e) => onUpdateFields({ showQr: e.target.checked })}
        />
      </label>

      {f.showQr && (
        <div className="space-y-2 border-t border-[var(--studio-border)] pt-2">
          {/* Standard vs Custom Toggle */}
          <div
            role="group"
            aria-label="QR code content mode"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#f1efe9] p-0.5"
          >
            <button
              type="button"
              aria-pressed={qrMode === 'standard'}
              onClick={() => onUpdateFields({ qrMode: 'standard' })}
              className={`rounded-md py-1 text-[11px] font-extrabold transition ${
                qrMode === 'standard'
                  ? 'bg-white text-[var(--brand-primary)] shadow-2xs'
                  : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              aria-pressed={qrMode === 'custom'}
              onClick={() => onUpdateFields({ qrMode: 'custom' })}
              className={`rounded-md py-1 text-[11px] font-extrabold transition ${
                qrMode === 'custom'
                  ? 'bg-white text-[var(--brand-primary)] shadow-2xs'
                  : 'text-[var(--studio-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              Custom
            </button>
          </div>

          {qrMode === 'standard' ? (
            <p className="rounded-md bg-[var(--studio-surface-subtle)] px-2 py-1.5 text-[10px] leading-relaxed text-[var(--studio-muted)]">
              <strong className="text-[var(--studio-ink)]">Auto slip details:</strong>{' '}
              {isBulk
                ? 'Each student gets their own QR code with name, class, section, ID, school & phone.'
                : standardPreview || 'Fill in name or contact fields above to encode into the QR code.'}
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="text-[10px] font-bold uppercase tracking-wide text-[var(--studio-muted)]"
                >
                  Custom URL or text
                </label>
                {customValue && (
                  <button
                    type="button"
                    onClick={() => onUpdateFields({ qrCustomValue: '' })}
                    className="text-[10px] font-bold text-[var(--studio-muted)] hover:text-rose-600"
                  >
                    Clear
                  </button>
                )}
              </div>

              <textarea
                id={inputId}
                rows={3}
                value={customValue}
                onChange={(e) => onUpdateFields({ qrCustomValue: e.target.value })}
                placeholder="https://example.com or any phone, email, address, or custom note…"
                className="w-full resize-y rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--studio-ink)] placeholder:text-[var(--studio-muted)]/75 focus:border-[var(--brand-primary)] focus:bg-white"
              />

              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-0.5 text-[10px] font-semibold text-[var(--studio-muted)]">
                  Quick add:
                </span>
                {(
                  [
                    ['https://', 'URL'],
                    ['tel:', 'Phone'],
                    ['mailto:', 'Email'],
                  ] as const
                ).map(([prefix, lbl]) => (
                  <button
                    key={prefix}
                    type="button"
                    onClick={() => applyPrefix(prefix)}
                    className="rounded border border-[var(--studio-border)] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[var(--studio-ink)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {!trimmedCustom ? (
                <p className="text-[10px] font-semibold text-amber-700">
                  Enter a URL or any text to generate the QR code.
                </p>
              ) : looksLikeBareUrl ? (
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                  <span className="font-semibold text-[var(--studio-muted)]">
                    Tip: add <code>https://</code> so phones open it as a link.
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateFields({ qrCustomValue: `https://${trimmedCustom}` })}
                    className="font-extrabold text-[var(--brand-primary)] hover:underline"
                  >
                    Add https://
                  </button>
                </div>
              ) : (
                <p
                  className={`text-[10px] font-semibold ${
                    trimmedCustom.length > 220 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {trimmedCustom.length} chars •{' '}
                  {trimmedCustom.length > 220
                    ? 'Long text makes denser dots — test scan before printing bulk.'
                    : isBulk
                      ? 'Same custom QR will print on every student slip.'
                      : 'Live QR code updated.'}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
