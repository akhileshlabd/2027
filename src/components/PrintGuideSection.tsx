import React from 'react';
import { Printer, Scissors, Droplets, ShieldCheck, CheckCircle2, Globe2 } from 'lucide-react';
import type { SheetSettings } from '../types';
import { computeSheetLayout, formatMm } from '../lib/sheetLayout';
import { SITE_CONFIG } from '../lib/siteConfig';
import { AdSlot } from './AdSlot';

interface PrintGuideSectionProps {
  sheet: SheetSettings;
}

const REFERENCE_SHEETS = [
  { id: '12x18', name: '12 × 18 in', exact: '304.8 × 457.2 mm', use: 'Digital sticker printing studios worldwide' },
  { id: 'sra3', name: 'SRA3', exact: '320 × 450 mm', use: 'Commercial EU/UK/Asia press bleed sheet' },
  { id: 'a3', name: 'A3', exact: '297 × 420 mm', use: 'Copy shops & school stationery stores' },
  { id: 'a4', name: 'A4', exact: '210 × 297 mm', use: 'Home inkjet/laser & Avery A4 packs' },
  { id: 'letter', name: 'US Letter', exact: '215.9 × 279.4 mm', use: 'North America home & office printers' },
  { id: '4x6', name: '4 × 6 in', exact: '101.6 × 152.4 mm', use: 'Photo kiosk & compact glossy stickers' },
];

export const PrintGuideSection: React.FC<PrintGuideSectionProps> = ({ sheet }) => {
  const current = computeSheetLayout(sheet);

  return (
    <section
      aria-labelledby="print-guide-heading"
      className="guide-section mx-auto mt-10 max-w-6xl space-y-8 pb-12"
    >
      <AdSlot slotId={SITE_CONFIG.adSlots.belowWorkspace} format="horizontal" minHeight={100} />

      <div className="text-center">
        <span className="inline-flex items-center rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold text-[var(--brand-primary)]">
          Complete Parent &amp; Print Studio Handbook
        </span>
        <h2
          id="print-guide-heading"
          className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--studio-ink)] sm:text-3xl"
        >
          How to print durable, exact-size name slips anywhere in the world
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-[var(--studio-muted)]">
          Whether you print at home on an A4 inkjet or send a file to a commercial sticker studio running 12×18 in or SRA3 presses, every SlipCraft PDF locks exact millimeter page boxes, 300 DPI artwork, bleed, vector crop marks, and a physical 0–50 mm check ruler.
        </p>
      </div>

      {/* 4 Core Studio Principles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Printer,
            title: 'Set Scale to 100%',
            body: 'Always select “Actual Size” or “100%” in your print dialog — never “Fit to Page,” which shrinks stickers by 3–5% and breaks die-cut alignment.',
          },
          {
            icon: Scissors,
            title: 'Kiss-Cut & Bleed Ready',
            body: 'Keep 1.5–2 mm bleed ON when sending to a sticker shop so colored backgrounds wrap past the cut line with zero white slivers.',
          },
          {
            icon: Droplets,
            title: 'Best Waterproof Stock',
            body: 'Choose matte or glossy waterproof vinyl (120–180 GSM) for water bottles & lunchboxes; matte paper adhesive for paper notebooks.',
          },
          {
            icon: ShieldCheck,
            title: '100% Private Photos',
            body: 'Your child’s photo and phone number never leave your browser. All photo framing, color matching, and PDF export happen locally.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="studio-panel rounded-2xl p-5">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold text-[var(--studio-ink)]">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--studio-muted)]">{item.body}</p>
            </div>
          );
        })}
      </div>

      {/* Live Sticker Sheet Yield Reference Table */}
      <div className="studio-panel overflow-hidden rounded-2xl">
        <div className="border-b border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[var(--studio-ink)]">
            Live Sticker Studio Sheet Yield ({formatMm(current.labelW)} × {formatMm(current.labelH)} • {formatMm(sheet.bleedMm)} bleed)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--studio-border)] text-[11px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                <th className="px-5 py-3">Sheet Format</th>
                <th className="px-5 py-3">Exact Size</th>
                <th className="px-5 py-3">Common Use</th>
                <th className="px-5 py-3 text-right">Slips / Sheet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--studio-border)] tabular-nums">
              {REFERENCE_SHEETS.map((rs) => {
                const isSmall = rs.id === '4x6';
                const calc = computeSheetLayout({
                  ...sheet,
                  presetId: rs.id,
                  orientation: 'auto',
                  autoPack: true,
                  marginTopMm: isSmall ? 3 : 5,
                  marginBottomMm: isSmall ? 5 : 7,
                  marginLeftMm: isSmall ? 3 : 5,
                  marginRightMm: isSmall ? 3 : 5,
                });
                return (
                  <tr key={rs.id} className={sheet.presetId === rs.id ? 'bg-[var(--brand-soft)]/50' : undefined}>
                    <td className="px-5 py-3 font-bold">{rs.name}</td>
                    <td className="px-5 py-3">{rs.exact}</td>
                    <td className="px-5 py-3 text-[var(--studio-muted)]">{rs.use}</td>
                    <td className="px-5 py-3 text-right font-bold text-[var(--brand-primary)]">
                      {calc.count} {calc.count === 1 ? 'slip' : 'slips'} ({calc.cols}×{calc.rows})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticker Paper & Vinyl Material Comparison (High-Value Original Editorial Content) */}
      <div className="studio-panel overflow-hidden rounded-2xl">
        <div className="border-b border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[var(--studio-ink)]">
            Choosing the Right Sticker Paper &amp; Vinyl Stock
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--studio-border)] text-[11px] font-bold uppercase tracking-wider text-[var(--studio-muted)]">
                <th className="px-5 py-3">Material</th>
                <th className="px-5 py-3">Best For</th>
                <th className="px-5 py-3">Write Subject with Pen?</th>
                <th className="px-5 py-3">Waterproof?</th>
                <th className="px-5 py-3">Printer Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--studio-border)]">
              <tr>
                <td className="px-5 py-3 font-bold">Matte Paper Adhesive (90–120 GSM)</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Notebooks, textbooks, folders</td>
                <td className="px-5 py-3 font-semibold text-emerald-700">Yes — ballpoint &amp; gel</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Splash only</td>
                <td className="px-5 py-3">Inkjet &amp; Laser</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-bold">Glossy Photo Sticker (130–160 GSM)</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Vibrant portrait name slips</td>
                <td className="px-5 py-3 text-amber-700">Permanent marker only</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Splash resistant</td>
                <td className="px-5 py-3">Inkjet photo mode</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-bold">Waterproof Matte Vinyl / PVC</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Water bottles, lunchboxes, gear</td>
                <td className="px-5 py-3 font-semibold text-emerald-700">Fine permanent marker</td>
                <td className="px-5 py-3 font-bold text-emerald-700">Yes (add laminate for dishwasher)</td>
                <td className="px-5 py-3">Digital Press / Inkjet Vinyl</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-bold">Laminated Glossy Vinyl (180+ GSM)</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Year-round heavy school use</td>
                <td className="px-5 py-3 text-amber-700">Print subject directly</td>
                <td className="px-5 py-3 font-bold text-emerald-700">Fully waterproof &amp; scratch-proof</td>
                <td className="px-5 py-3">Commercial Sticker Studio</td>
              </tr>
              <tr>
                <td className="px-5 py-3 font-bold">Recycled Kraft Sticker</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">Eco stationery &amp; minimalist themes</td>
                <td className="px-5 py-3 font-semibold text-emerald-700">Yes — any pen</td>
                <td className="px-5 py-3 text-[var(--studio-muted)]">No (indoor books)</td>
                <td className="px-5 py-3">Inkjet &amp; Laser</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <AdSlot slotId={SITE_CONFIG.adSlots.midGuide} format="auto" minHeight={120} />

      {/* 5-Step Sticker Studio Checklist + International Size Standards */}
      <div className="grid gap-5 lg:grid-cols-2">
        <article className="studio-panel rounded-2xl p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--studio-ink)]">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            5-Step Print Studio Checklist
          </h3>
          <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--studio-muted)]">
            <li>
              <strong className="text-[var(--studio-ink)]">1. Match the shop’s sheet size first:</strong> Most digital sticker studios run <strong>12 × 18 in</strong> or <strong>SRA3</strong> presses. Ask which stock they load before exporting so you squeeze the maximum slips onto one sheet.
            </li>
            <li>
              <strong className="text-[var(--studio-ink)]">2. Use an original camera photo:</strong> Avoid forwarded chat photos below 420 px wide — they appear soft once printed at 300 DPI. Bright, front-facing daylight photos print crisply on both matte and glossy stocks.
            </li>
            <li>
              <strong className="text-[var(--studio-ink)]">3. Leave bleed ON for edge-to-edge themes:</strong> Colored backgrounds like Cosmic Explorer, Comic Boom, or All-Star Arena look sharpest with 1.5–2 mm bleed so trimmers never leave thin white borders.
            </li>
            <li>
              <strong className="text-[var(--studio-ink)]">4. Run a plain-paper proof test:</strong> Print page 1 on ordinary paper at <strong>100% / Actual Size</strong> and lay a ruler against the bottom <code>0–50 mm</code> check ruler. If it measures exactly 50 mm, your sticker pack will align perfectly.
            </li>
            <li>
              <strong className="text-[var(--studio-ink)]">5. Save a Combo Pack for the whole year:</strong> Put 12 Notebook Slips, 16 Slim Pencil/Bottle Tags, and 5 Round Badges on one 12×18 in sheet — or toggle Sibling Split Sheet for two kids on one press run.
            </li>
          </ol>
        </article>

        <article className="studio-panel rounded-2xl p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--studio-ink)]">
            <Globe2 className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
            International School Label Size Guide
          </h3>
          <div className="mt-3 space-y-3 text-xs leading-relaxed text-[var(--studio-muted)]">
            <p>
              <strong className="text-[var(--studio-ink)]">United States &amp; Canada:</strong> Choose <strong>US Letter</strong> (8.5×11 in) for home printers. Standard name badges measure <code>3×2 in</code> (76.2×50.8 mm), while classic address-label sheets follow <strong>Avery 5160</strong> (2.625×1 in). Use <strong>Grade / Room / ID #</strong> captions in Details.
            </p>
            <p>
              <strong className="text-[var(--studio-ink)]">United Kingdom, Europe &amp; Australia:</strong> Most schools use <strong>A4</strong> or commercial <strong>SRA3</strong> sticker sheets. Standard exercise book labels range between <code>80×45 mm</code> and <code>90×50 mm</code>. Switch field presets to <strong>Year / House / No.</strong> with one click.
            </p>
            <p>
              <strong className="text-[var(--studio-ink)]">India, Middle East &amp; Asia:</strong> Print studios almost universally cut from <strong>12×18 in</strong> glossy/matte vinyl or <strong>A3</strong> sheets. Classic notebook name slips measure <code>90×50 mm</code> or <code>100×60 mm</code>, often using <strong>Class / Sec / Roll No.</strong> or <strong>Adm No.</strong> — all editable in one click.
            </p>
            <p>
              <strong className="text-[var(--studio-ink)]">Multilingual Names &amp; RTL Scripts:</strong> Built-in Noto Sans fallbacks render Hindi (Devanagari), Malayalam, Tamil, Arabic (auto right-to-left alignment), and Simplified Chinese alongside 16 display fonts.
            </p>
          </div>
        </article>
      </div>

      {/* Native exclusive FAQ accordion */}
      <div className="studio-panel divide-y divide-[var(--studio-border)] overflow-hidden rounded-2xl">
        <details name="faq" className="studio-faq" open>
          <summary>How will my child’s photo look on the printed name slips?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Your uploaded photo appears crisp and untouched by default (<strong>Original Photo</strong>) inside your chosen frame shape and white vinyl border. You can also try <strong>Remove BG</strong> for a clean cutout, <strong>Match Photo Colors</strong> to harmonize the theme with your child’s outfit, or optional art styles like <strong>Vinyl Pop</strong>, <strong>Pop Cartoon</strong>, <strong>Storybook</strong>, and <strong>Pencil Sketch</strong>.
          </div>
        </details>
        <details name="faq" className="studio-faq">
          <summary>Will the PDF match my local print shop’s custom sticker sheet?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Yes. Open <strong>4. Sheet</strong> and choose any standard format (12×18 in, SRA3, A3, 13×19 in, A4, US Letter, 4×6 in) or enter a <strong>Custom Sheet Size</strong> in mm, cm, or inches. Fine-tune margins, gaps, bleed, and crop marks inside <strong>Advanced Press Settings</strong> to match any kiss-cut sticker template or paper trimmer.
          </div>
        </details>
        <details name="faq" className="studio-faq">
          <summary>Can I print a whole notebook set with different subjects on one sheet?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Yes! Under <strong>3. Details → Subject Line</strong>, choose <strong>Subject Set</strong> and enter comma-separated subjects (such as Math, English, Science, History, Art). SlipCraft fills a different subject onto every slip — and generates a multi-page PDF automatically if your list exceeds one sheet.
          </div>
        </details>
        <details name="faq" className="studio-faq">
          <summary>How do Combo Pack and Sibling Split Sheet save money at print shops?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Print studios usually charge per sheet. <strong>Combo Pack</strong> packs large notebook slips (90×50 mm), slim pencil-box tags (65×30 mm), and round lunchbox badges (50 mm) onto a single sheet. <strong>Sibling Split Sheet</strong> divides any standard or combo sheet 50/50 between two children so families pay for one sheet instead of two.
          </div>
        </details>
        <details name="faq" className="studio-faq">
          <summary>Can I rename “Class” or “ID” to “Std”, “Grade”, “Adm No.”, or “Roll No.”?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Yes. Under <strong>3. Details</strong>, every single caption is editable directly — rename labels, tap quick suggestion chips, reorder fields with <code>↑ / ↓</code>, add a 4th custom field (like <code>HOUSE</code>, <code>BUS</code>, or <code>TEACHER</code>), and switch chip styles between Card, Outline, Solid, Rule, and Minimal.
          </div>
        </details>
        <details name="faq" className="studio-faq">
          <summary>Why is there a 0–50 mm ruler on my exported sticker sheet?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Home and shop printers sometimes default to “Fit to Page,” which shrinks artwork slightly. Lay a physical ruler against the bottom-right <strong>0–50 mm</strong> check ruler on a plain-paper proof — if it measures exactly 50 mm (5 cm), every sticker will cut and fit to exact millimeter spec.
          </div>
        </details>
        <details name="faq" className="studio-faq">
          <summary>Is it safe to upload my child’s photo and phone number here?</summary>
          <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--studio-muted)]">
            Completely safe. SlipCraft has <strong>no backend server</strong> — your child’s photo, name, school details, phone number, and optional QR code stay exclusively in your browser memory and are never uploaded anywhere.
          </div>
        </details>
      </div>

      <AdSlot slotId={SITE_CONFIG.adSlots.bottomGuide} format="horizontal" minHeight={100} />
    </section>
  );
};
