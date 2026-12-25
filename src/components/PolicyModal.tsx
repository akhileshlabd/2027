import React, { useEffect, useRef } from 'react';
import { X, Mail, ShieldCheck } from 'lucide-react';
import { SITE_CONFIG } from '../lib/siteConfig';

export type PolicyPageId = 'about' | 'privacy' | 'terms' | 'contact' | null;

interface PolicyModalProps {
  page: PolicyPageId;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({ page, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (page && !d.open) {
      d.showModal();
    } else if (!page && d.open) {
      d.close();
    }
  }, [page]);

  if (!page) return null;

  const titles: Record<Exclude<PolicyPageId, null>, string> = {
    about: `About ${SITE_CONFIG.siteName}`,
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    contact: 'Contact Us',
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="policy-modal-title"
      className="m-auto w-[min(92vw,720px)] max-h-[85vh] overflow-hidden rounded-2xl border border-[var(--studio-border)] bg-white p-0 shadow-2xl backdrop:bg-zinc-950/45 backdrop:backdrop-blur-xs"
    >
      <div className="flex items-center justify-between border-b border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-5 py-3.5">
        <h2 id="policy-modal-title" className="text-base font-extrabold text-[var(--studio-ink)]">
          {titles[page]}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-1.5 text-[var(--studio-muted)] hover:bg-zinc-200/70 hover:text-[var(--studio-ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="thin-scroll max-h-[calc(85vh-64px)] space-y-4 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[var(--studio-muted)]">
        {page === 'about' && (
          <>
            <p className="text-[var(--studio-ink)] font-semibold">
              {SITE_CONFIG.siteName} is a free, privacy-first browser studio built for parents, teachers, and print shops who want crisp, exact-size kids name slips without sign-ups, watermarks, or uploading family photos to unknown servers.
            </p>
            <p>
              Most online label makers force accounts, distort printed sizes with “Fit to Page” exports, or upload children’s photos to remote cloud servers. We built {SITE_CONFIG.siteName} around three principles:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Zero-upload privacy:</strong> Photo framing, optional background removal, QR codes, and 300 DPI PDF exports execute inside your own browser memory.
              </li>
              <li>
                <strong>Commercial press accuracy:</strong> Every sheet uses exact millimeter boxes, customizable bleed, non-overlapping crop marks, dashed cut outlines, and a printed <code>0–50 mm</code> verification ruler.
              </li>
              <li>
                <strong>Built for every country:</strong> Supports A4, A3, SRA3, 12×18 in, 13×19 in, US Letter, US Legal, 4×6 in, custom dimensions, school-label presets (US/UK/India/International), and multilingual/RTL scripts.
              </li>
            </ul>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
              <div className="mb-1 inline-flex items-center gap-1.5 font-bold">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Independent Publishing Note
              </div>
              <p>
                Our printing guides and size yield tables are verified against standard ISO 216 (A4/A3/SRA3) and ANSI (Letter/Legal) paper measurements and tested against digital press margins.
              </p>
            </div>
          </>
        )}

        {page === 'privacy' && (
          <>
            <p className="text-xs font-semibold text-zinc-500">
              Last updated: {SITE_CONFIG.lastPolicyUpdate}
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">1. Children’s Photos &amp; Local Processing</h3>
            <p>
              {SITE_CONFIG.siteName} is designed for <strong>parents, guardians, and educators</strong>. Uploaded photographs, children’s names, school names, roll numbers, phone numbers, and generated QR codes are processed <strong>exclusively inside your local web browser</strong>. We do not receive, upload, store, sell, or share any photos or student details on any server.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">2. Local Storage &amp; Optional Backup Files</h3>
            <p>
              To preserve your design progress between visits, your browser’s <code>localStorage</code> stores lightweight studio settings locally on your device. You can clear this anytime via your browser settings. Optional <code>.slipcraft.json</code> backup files are saved directly to your device.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">3. Optional On-Device Background Removal</h3>
            <p>
              If you click “Remove BG,” your browser downloads an open-source client-side segmentation model once and executes cutout processing locally inside your browser without uploading your child’s photo.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">4. Third-Party Advertising &amp; Google AdSense Cookies</h3>
            <p>
              To keep this studio free, we may display ads served by <strong>Google AdSense</strong> and third-party vendors. Google and its partners use cookies (including the DoubleClick/advertising cookie) to serve ads based on a user’s prior visits to this website or other websites.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Users may opt out of personalized advertising by visiting{' '}
                <a
                  href="https://adssettings.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--brand-primary)] underline"
                >
                  Google Ads Settings
                </a>
                .
              </li>
              <li>
                Learn how Google uses data from partner sites at{' '}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--brand-primary)] underline"
                >
                  Google Advertising Policies
                </a>
                .
              </li>
            </ul>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">5. GDPR (EEA/UK) &amp; CCPA/CPRA Rights</h3>
            <p>
              Visitors in the EEA, UK, or California can manage consent choices anytime through our Cookie Consent banner (when ads are active) or browser cookie controls. Because we store zero user accounts or photos on our servers, we hold no personal records to sell or disclose.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">6. Contact</h3>
            <p>
              Questions about privacy? Email us at{' '}
              <a
                href={`mailto:${SITE_CONFIG.contactEmail}`}
                className="font-semibold text-[var(--brand-primary)] underline"
              >
                {SITE_CONFIG.contactEmail}
              </a>
              .
            </p>
          </>
        )}

        {page === 'terms' && (
          <>
            <p className="text-xs font-semibold text-zinc-500">
              Last updated: {SITE_CONFIG.lastPolicyUpdate}
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">1. Free Personal &amp; Print-Studio Use</h3>
            <p>
              You may use {SITE_CONFIG.siteName} free of charge to create, export, and print name slips for personal, family, classroom, or local print-shop fulfillment on behalf of a parent or school.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">2. Uploaded Content Responsibility</h3>
            <p>
              You retain full ownership of any photos and text you place onto a label. Please only upload photos you have legal permission to use (such as your own child’s photo).
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">3. Print Scaling &amp; Accuracy Disclaimer</h3>
            <p>
              PDF files are exported at exact millimeter dimensions with a <code>0–50 mm</code> verification ruler. Because consumer printers and print-shop RIP software vary, <strong>always print a single plain-paper test sheet at 100% / Actual Size</strong> and measure the check ruler before printing onto adhesive vinyl or pre-cut sticker packs.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">4. No Warranty</h3>
            <p>
              The service is provided “as is” without warranties of any kind. {SITE_CONFIG.siteName} is not liable for wasted sticker paper, printer mis-feeds, or minor color shifts between RGB screens and CMYK inks.
            </p>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">5. Acceptable Use</h3>
            <p>
              Do not scrape, redistribute, or republish the studio source code or templates as a competing tool without written permission.
            </p>
          </>
        )}

        {page === 'contact' && (
          <>
            <p>
              We love hearing from parents, teachers, and sticker print studios around the world! Reach out for template requests, custom sheet preset suggestions, bug reports, or partnership inquiries.
            </p>
            <div className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] p-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                    Support Email
                  </div>
                  <a
                    href={`mailto:${SITE_CONFIG.contactEmail}`}
                    className="text-sm font-extrabold text-[var(--brand-primary)] underline"
                  >
                    {SITE_CONFIG.contactEmail}
                  </a>
                </div>
              </div>
              <p className="mt-3 text-xs text-[var(--studio-muted)]">
                Typical response time: 1–2 business days. Please do <strong>not</strong> email children’s photos — include only your sheet size, printer model, or browser name for technical help.
              </p>
            </div>
            <h3 className="text-sm font-bold text-[var(--studio-ink)]">Helpful Info to Include</h3>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              <li>Country &amp; preferred sheet size (e.g., A4, 12×18 in, SRA3, US Letter)</li>
              <li>New theme or school field label you would love to see added</li>
              <li>Device &amp; browser if reporting a PDF export or display quirk</li>
            </ul>
          </>
        )}
      </div>
    </dialog>
  );
};
