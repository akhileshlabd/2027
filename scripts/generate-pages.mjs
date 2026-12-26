import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PUBLIC_DIR = join(ROOT, 'public');

// Single source of truth: edit /site.config.json before launching on your .com domain.
const rawConfig = JSON.parse(await readFile(join(ROOT, 'site.config.json'), 'utf8'));
const SITE = {
  name: rawConfig.siteName,
  shortName: rawConfig.shortName || rawConfig.siteName,
  tagline: rawConfig.tagline,
  domain: rawConfig.domain.replace(/\/+$/, ''),
  email: rawConfig.contactEmail,
  adsenseEnabled: Boolean(rawConfig.adsenseEnabled),
  adsenseClientId: rawConfig.adsenseClientId,
  adSlots: rawConfig.adSlots || {},
  themeColor: rawConfig.themeColor || '#4f46e5',
  backgroundColor: rawConfig.backgroundColor || '#f6f4ef',
  lastUpdated: rawConfig.lastUpdatedIso,
  lastUpdatedLabel: rawConfig.lastPolicyUpdate,
};

const GUIDE_LINKS = [
  { href: '/bulk-school-name-slips/', label: 'School Bulk Slips', short: 'CSV roster → multi-page PDF without photos' },
  { href: '/guides/12x18-sticker-sheet-guide/', label: '12×18″ Studio Guide', short: '24 slips per sheet with bleed & crop marks' },
  { href: '/guides/a4-name-slips-home-printer/', label: 'A4 Home Printing', short: '10 slips per sheet at exact 100% scale' },
  { href: '/guides/us-letter-avery-name-labels/', label: 'US Letter & Avery', short: 'Compatible dimensions, margins & 50 mm check' },
  { href: '/guides/waterproof-bottle-and-lunchbox-labels/', label: 'Waterproof Bottle Tags', short: 'Material, laminate & dishwasher care guide' },
  { href: '/guides/combo-pack-school-label-kit/', label: 'Combo Pack Guide', short: 'Mix notebook, pencil-box & round bottle labels' },
];

const POLICY_LINKS = [
  { href: '/about/', label: 'About Us' },
  { href: '/privacy/', label: 'Privacy Policy' },
  { href: '/terms/', label: 'Terms of Service' },
  { href: '/contact/', label: 'Contact Us' },
];

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildTable({ id, caption, columns, rows }) {
  const colVars = columns
    .slice(1)
    .map((label, idx) => `--col-${idx + 2}: '${label.replace(/'/g, "\\'")}'`)
    .join('; ');
  const headHtml = columns.map((c) => `<th scope="col">${c}</th>`).join('');
  const bodyHtml = rows
    .map((cells) => {
      const first = `<th scope="row">${cells[0]}</th>`;
      const rest = cells.slice(1).map((cell) => `<td>${cell}</td>`).join('');
      return `<tr>${first}${rest}</tr>`;
    })
    .join('\n          ');

  return `<div tabindex="0" role="region" aria-labelledby="${id}" class="table-wrapper">
        <table style="${colVars}">
          <caption id="${id}">${caption}</caption>
          <thead>
            <tr>${headHtml}</tr>
          </thead>
          <tbody>
          ${bodyHtml}
          </tbody>
        </table>
      </div>`;
}

function renderPage(page) {
  const canonical = `${SITE.domain}${page.path}`;
  const isPolicy = POLICY_LINKS.some((p) => p.href === page.path);
  const currentPath = page.path;

  const headerNav = [
    { href: '/', label: 'Studio' },
    { href: '/bulk-school-name-slips/', label: 'Bulk Schools' },
    { href: '/guides/12x18-sticker-sheet-guide/', label: '12×18″ Guide' },
    { href: '/guides/a4-name-slips-home-printer/', label: 'A4 Guide' },
    { href: '/about/', label: 'About' },
  ]
    .map(
      (link) =>
        `<a href="${link.href}"${currentPath === link.href ? ' aria-current="page"' : ''}>${link.label}</a>`
    )
    .join('\n          ');

  const breadcrumbsHtml = page.breadcrumbs
    .map((item, i) => {
      if (i === page.breadcrumbs.length - 1) {
        return `<span aria-current="page">${item.label}</span>`;
      }
      return `<a href="${item.href}">${item.label}</a><span aria-hidden="true">/</span>`;
    })
    .join('\n        ');

  const relatedList = (page.related ?? GUIDE_LINKS.filter((g) => g.href !== currentPath).slice(0, 3));
  const relatedHtml = relatedList.length
    ? `<section class="related-section" aria-label="More printing guides">
        <h2>Explore more guides</h2>
        <div class="related-grid">
          ${relatedList
            .map(
              (item) => `<a class="related-card" href="${item.href}">
            <strong>${item.label}</strong>
            <span>${item.short}</span>
          </a>`
            )
            .join('\n          ')}
        </div>
      </section>`
    : '';

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: page.breadcrumbs.map((b, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: b.label,
      item: `${SITE.domain}${b.href}`,
    })),
  };

  const mainJsonLd = isPolicy
    ? {
        '@context': 'https://schema.org',
        '@type': page.schemaType || 'WebPage',
        name: page.title,
        url: canonical,
        description: page.description,
        isPartOf: { '@type': 'WebSite', name: SITE.name, url: `${SITE.domain}/` },
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: page.h1,
        description: page.description,
        dateModified: SITE.lastUpdated,
        datePublished: SITE.lastUpdated,
        mainEntityOfPage: canonical,
        author: { '@type': 'Organization', name: SITE.name, url: `${SITE.domain}/` },
        publisher: { '@type': 'Organization', name: SITE.name, url: `${SITE.domain}/` },
      };

  const footerGuides = GUIDE_LINKS.map((g) => `<a href="${g.href}">${g.label}</a>`).join('\n        ');
  const footerPolicies = POLICY_LINKS.map((p) => `<a href="${p.href}">${p.label}</a>`).join('\n        ');
  const ogImage = `${SITE.domain}/og-image.png`;
  const adsenseHead = SITE.adsenseEnabled
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE.adsenseClientId}" crossorigin="anonymous"></script>`
    : `<!-- Google AdSense disabled in site.config.json (set adsenseEnabled: true after approval) -->`;

  const renderAdSlot = (slotId, format = 'auto', minHeight = 110) => {
    if (!SITE.adsenseEnabled || !slotId) return '';
    return `<aside aria-label="Advertisement" class="ad-slot" style="min-height:${minHeight}px">
        <span class="ad-slot-label">Advertisement</span>
        <ins
          class="adsbygoogle"
          style="display:block;width:100%"
          data-ad-client="${SITE.adsenseClientId}"
          data-ad-slot="${slotId}"
          data-ad-format="${format}"
          data-full-width-responsive="true"
        ></ins>
        <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
      </aside>`;
  };

  const topAdHtml = !isPolicy ? renderAdSlot(SITE.adSlots.guideTop, 'horizontal', 100) : '';
  const bottomAdHtml = !isPolicy ? renderAdSlot(SITE.adSlots.guideBottom, 'auto', 120) : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${adsenseHead}
    <title>${escapeAttr(page.title)}</title>
    <meta name="description" content="${escapeAttr(page.description)}" />
    <link rel="canonical" href="${escapeAttr(canonical)}" />
    <meta property="og:title" content="${escapeAttr(page.title)}" />
    <meta property="og:description" content="${escapeAttr(page.description)}" />
    <meta property="og:type" content="${isPolicy ? 'website' : 'article'}" />
    <meta property="og:url" content="${escapeAttr(canonical)}" />
    <meta property="og:image" content="${escapeAttr(ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${escapeAttr(ogImage)}" />
    <meta name="theme-color" content="${SITE.themeColor}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/pages.css" />
    <script type="application/ld+json">${JSON.stringify(breadcrumbJsonLd)}</script>
    <script type="application/ld+json">${JSON.stringify(mainJsonLd)}</script>
  </head>
  <body>
    <header class="site-header">
      <div class="container header-inner">
        <a href="/" class="brand-link">
          <span class="brand-mark" aria-hidden="true">S</span>
          <span>
            <span class="brand-title">${SITE.name}</span>
            <span class="brand-sub">100% Local • Exact-Size Print Studio</span>
          </span>
        </a>
        <nav class="header-nav" aria-label="Primary navigation">
          ${headerNav}
          <a href="${page.ctaHref || '/'}" class="btn btn-primary btn-sm">${page.ctaLabel || 'Open Studio'}</a>
        </nav>
      </div>
    </header>

    <main class="container page-main">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        ${breadcrumbsHtml}
      </nav>

      <section class="hero-card">
        <p class="eyebrow">${page.eyebrow}</p>
        <h1>${page.h1}</h1>
        <p class="lead">${page.lead}</p>
        <div class="hero-actions">
          <a href="${page.ctaHref || '/'}" class="btn btn-primary">${page.ctaLabel || 'Open SlipCraft Studio →'}</a>
          ${
            page.secondaryCtaHref
              ? `<a href="${page.secondaryCtaHref}" class="btn btn-secondary">${page.secondaryCtaLabel}</a>`
              : `<a href="/bulk-school-name-slips/" class="btn btn-secondary">School Bulk CSV Mode</a>`
          }
        </div>
        <div class="meta-row">
          <span>Updated ${SITE.lastUpdatedLabel}</span>
          <span>${page.readTime || 'Privacy-first static tool'}</span>
          <span>No sign-up • Zero photo uploads</span>
        </div>
      </section>

      ${topAdHtml}

      <article class="article-card">
        ${page.bodyHtml}
      </article>

      ${bottomAdHtml}

      ${relatedHtml}
    </main>

    <footer class="site-footer">
      <div class="container">
        <nav class="footer-nav" aria-label="Printing guides">
        ${footerGuides}
        </nav>
        <nav class="footer-nav footer-policies" aria-label="Site information and policies">
        ${footerPolicies}
        </nav>
        <p class="footer-brand">${SITE.name} — Kids Name Slip &amp; Exact-Size Sticker Sheet Maker</p>
        <p class="footer-note">29 international themes • Individual &amp; School Bulk CSV modes • 100% client-side processing • Zero server uploads.</p>
      </div>
    </footer>
  </body>
</html>
`;
}

const PAGES = [
  {
    path: '/about/',
    priority: '0.6',
    changefreq: 'monthly',
    schemaType: 'AboutPage',
    title: `About ${SITE.name} — Free, Private Kids Name Slip & Sticker Sheet Studio`,
    description:
      'Learn how SlipCraft Studio builds exact-millimeter kids name slips and school bulk sticker sheets directly in your browser with zero server uploads.',
    eyebrow: 'About SlipCraft',
    h1: 'Built to take the guesswork out of printing kids name slips',
    lead: 'SlipCraft Studio is a free, browser-based label studio for parents, teachers, and small print shops who want crisp 300 DPI stickers at exact physical dimensions—without uploading children’s photos to a remote server.',
    ctaHref: '/',
    ctaLabel: 'Open the Free Studio →',
    secondaryCtaHref: '/contact/',
    secondaryCtaLabel: 'Contact Us',
    readTime: 'About our studio',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'About Us', href: '/about/' },
    ],
    bodyHtml: `
      <h2>Why we built it</h2>
      <p>Every school year, millions of families wrestle with blurry templates, clipped margins, and printer dialogs that quietly shrink stickers by 5%. Meanwhile, schools and stationery vendors often spend hours typing student names one box at a time inside heavyweight graphic design software.</p>
      <p>${SITE.name} combines an approachable 4-step workflow for parents and kids with commercial-press precision—millimeter bleed, gutter-clamped crop marks, a built-in 0–50 mm verification ruler, and a bulk CSV mode built specifically for schools.</p>

      <div class="card-grid">
        <div class="info-card">
          <span class="stat-value">100%</span>
          <h3>On-device privacy</h3>
          <p>Photos, background cutouts, QR codes, student rosters, and PDF generation run inside your browser tab.</p>
        </div>
        <div class="info-card">
          <span class="stat-value">29</span>
          <h3>Art-directed themes</h3>
          <p>Playful illustrated themes plus 4 classic text-only crest templates tailored for schools and bulk printing.</p>
        </div>
        <div class="info-card">
          <span class="stat-value">300 DPI</span>
          <h3>Exact-size print sheets</h3>
          <p>Supports A4, A3, SRA3, 12×18″, 13×19″, US Letter, US Legal, A5, 4×6″, 5×7″, and custom mm/cm/in sizes.</p>
        </div>
      </div>

      <h2>What makes our print engine reliable</h2>
      <ul>
        <li><strong>True physical scaling:</strong> Every PDF uses millimeter-accurate page boxes so printing at <code>100% / Actual Size</code> matches your ruler.</li>
        <li><strong>50 mm check ruler:</strong> Every exported sheet includes a vector 0–50 mm calibration bar inside the bottom margin so you catch wrong print scaling before wasting vinyl stock.</li>
        <li><strong>Multilingual text support:</strong> Built-in Noto Sans font fallbacks cover Latin, Arabic (auto RTL), Devanagari, Malayalam, Tamil, and Simplified Chinese scripts.</li>
        <li><strong>Optional background removal:</strong> Portrait cutouts run locally in WebAssembly on your device rather than uploading photos to a third-party cloud API.</li>
      </ul>

      <h2>How the site stays free</h2>
      <p>${SITE.name} is designed to remain free to use without accounts, paywalls, or watermarks on your exported PDFs. We run zero backend servers for image rendering and keep the project lightweight as a static web app. Optional, clearly separated display advertising (when enabled) helps cover domain and ongoing maintenance costs.</p>

      <h2>Regional label terminology</h2>
      <p>Families around the world label school books differently. Whether your school says <em>Class / Sec / Roll</em>, <em>Grade / Room / ID</em>, <em>Year / Form / Student #</em>, or custom labels in your own language, every field caption can be renamed, reordered, or hidden inside the Details step.</p>
    `,
  },
  {
    path: '/privacy/',
    priority: '0.4',
    changefreq: 'monthly',
    schemaType: 'WebPage',
    title: `Privacy Policy — ${SITE.name}`,
    description:
      'Read how SlipCraft Studio protects children’s photos and student rosters with 100% client-side browser processing, plus our cookie and Google AdSense disclosures.',
    eyebrow: 'Privacy & Children’s Safety',
    h1: 'Privacy Policy',
    lead: 'Your child’s photo, school details, and CSV class rosters are processed entirely inside your browser. SlipCraft Studio has no backend database and never uploads your design files to our servers.',
    ctaHref: '/',
    ctaLabel: 'Back to Studio',
    secondaryCtaHref: '/terms/',
    secondaryCtaLabel: 'Terms of Service',
    readTime: `Effective ${SITE.lastUpdatedLabel}`,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Privacy Policy', href: '/privacy/' },
    ],
    bodyHtml: `
      <div class="callout callout-tip">
        <strong>Short version: zero design uploads</strong>
        Photos, student names, phone numbers, QR code payloads, and exported PDF/PNG sheets stay on your own device. Closing or clearing your browser data removes saved drafts permanently.
      </div>

      <h2>1. Data processed locally on your device</h2>
      <ul>
        <li><strong>Photos &amp; portraits:</strong> Rendered strictly via HTML5 Canvas and client-side JavaScript. If you choose the optional <em>Remove BG</em> tool, the background-removal model downloads static weights to your browser and runs inference locally—your photo bytes are never sent out.</li>
        <li><strong>School bulk CSV rosters:</strong> Parsed locally in memory and optionally cached in your browser’s <code>localStorage</code> under <code>slipcraft_bulk_v1</code> so you do not lose work on refresh.</li>
        <li><strong>Individual project drafts:</strong> Saved locally in your browser under <code>slipcraft_project_v3</code>. You can export a JSON backup file or clear drafts anytime via your browser’s site-data settings.</li>
        <li><strong>Lost &amp; Found QR codes:</strong> Generated locally in JavaScript using plain text/contact payloads you type in. We do not route QR scans through a tracking server.</li>
      </ul>

      <h2>2. Children’s privacy (COPPA &amp; global standards)</h2>
      <p>${SITE.name} is designed to be used by parents, guardians, teachers, and print-shop staff preparing school labels. Because we do not operate user accounts, forms, or upload servers, we do not knowingly collect, store, or transmit children’s names, photographs, phone numbers, or school identifiers to our servers.</p>

      <h2>3. Hosting logs &amp; third-party static resources</h2>
      <p>Like any static website, our hosting provider processes standard transient network metadata (such as IP address, requested URL, timestamp, and browser user agent) to serve pages reliably and prevent abuse. Google Fonts may be requested from Google’s CDN to render selected label typography.</p>

      <h2>4. Cookies &amp; Google AdSense (when active)</h2>
      <p>When advertising is enabled on this site, third-party vendors including Google may use cookies or similar local storage identifiers to serve ads based on your prior visits to this website or other websites.</p>
      <ul>
        <li>Google’s use of advertising cookies enables it and its partners to serve ads to users based on their visit to ${SITE.name} and/or other sites on the Internet.</li>
        <li>Where required by law (such as the EEA, UK, or Switzerland), a consent prompt allows you to accept or decline personalized advertising cookies before ad scripts personalize ads.</li>
        <li>You can opt out of personalized advertising anytime through <a href="https://adssettings.google.com/" rel="noopener noreferrer">Google Ad Settings</a> or by visiting <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer">aboutads.info</a>.</li>
        <li>For details on how Google manages data in ads products, review <a href="https://policies.google.com/technologies/ads" rel="noopener noreferrer">Google’s Advertising Privacy &amp; Terms</a>.</li>
      </ul>

      <h2>5. Your rights (GDPR, UK GDPR &amp; CCPA/CPRA)</h2>
      <p>Because we do not store personal design data on a server, you directly control all project data stored in your browser. You may clear local storage and cookies at any time from your browser settings. For privacy inquiries regarding hosting or advertising preferences, contact us at <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>

      <h2>6. Changes to this policy</h2>
      <p>If our product capabilities, hosting, or advertising setup changes, we will update this page and revise the date above. Last updated: <strong>${SITE.lastUpdatedLabel}</strong>.</p>
    `,
    related: [
      { href: '/terms/', label: 'Terms of Service', short: 'Usage rights, commercial printing & disclaimers' },
      { href: '/about/', label: 'About SlipCraft', short: 'How our local 300 DPI print engine works' },
      { href: '/contact/', label: 'Contact Us', short: 'Support, bug reports & domain inquiries' },
    ],
  },
  {
    path: '/terms/',
    priority: '0.4',
    changefreq: 'monthly',
    schemaType: 'WebPage',
    title: `Terms of Service — ${SITE.name}`,
    description:
      'Terms of service for using SlipCraft Studio to design and print personal or school sticker sheets, including print verification responsibility and acceptable use.',
    eyebrow: 'Legal',
    h1: 'Terms of Service',
    lead: 'Simple, plain-English terms covering personal, classroom, and print-shop usage of SlipCraft Studio.',
    ctaHref: '/',
    ctaLabel: 'Open Studio',
    secondaryCtaHref: '/privacy/',
    secondaryCtaLabel: 'Privacy Policy',
    readTime: `Effective ${SITE.lastUpdatedLabel}`,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Terms of Service', href: '/terms/' },
    ],
    bodyHtml: `
      <h2>1. Acceptance of terms</h2>
      <p>By accessing or using ${SITE.name} (${SITE.domain}), you agree to these Terms of Service. If you do not agree, please discontinue use of the site.</p>

      <h2>2. Permitted use &amp; exported designs</h2>
      <ul>
        <li>You may create, download, and print unlimited name slips and sticker sheets for personal family use, school classrooms, PTA drives, and print-studio fulfillment of customer orders.</li>
        <li>You retain full ownership of any photos, logos, names, or CSV rosters you load into the tool locally.</li>
        <li>You may not scrape, clone, mirror, or redistribute the ${SITE.name} application source code or template library as a competing hosted template generator without written permission.</li>
      </ul>

      <h2>3. Photos, trademarks &amp; consent</h2>
      <p>You are responsible for ensuring you have permission to use any photographs, school crests, student names, or contact details you include on labels—especially when generating bulk sheets for a classroom or organization.</p>

      <h2>4. Physical printing &amp; calibration disclaimer</h2>
      <p>${SITE.name} generates millimeter-accurate vector PDFs and 300 DPI images, but final output size and color depend on your printer driver, paper/vinyl coating, RIP software, and lamination settings. Always run a single test print on plain paper and measure the <strong>0–50 mm check ruler</strong> with a physical ruler before cutting bulk adhesive sheets. We are not liable for wasted ink, vinyl stock, or commercial print misruns.</p>

      <h2>5. Availability &amp; “as is” service</h2>
      <p>The tool is provided free of charge on an “as is” and “as available” basis without warranties of uninterrupted operation, browser compatibility on unsupported legacy browsers, or fitness for a specific commercial purpose. Because drafts are stored locally in browser storage, we recommend saving a JSON or CSV backup for important projects.</p>

      <h2>6. External links &amp; advertising</h2>
      <p>This site may display third-party advertisements (such as Google AdSense) and links to external reference sites (such as Google Ads settings or label manufacturer guides). We do not endorse or control third-party sites or advertiser claims.</p>

      <h2>7. Contact</h2>
      <p>Questions about these terms can be sent to <a href="mailto:${SITE.email}">${SITE.email}</a>.</p>
    `,
    related: [
      { href: '/privacy/', label: 'Privacy Policy', short: 'Zero-upload architecture & cookie disclosures' },
      { href: '/about/', label: 'About SlipCraft', short: 'Our mission and browser-only design' },
      { href: '/contact/', label: 'Contact Us', short: 'Reach out for support or school requests' },
    ],
  },
  {
    path: '/contact/',
    priority: '0.5',
    changefreq: 'monthly',
    schemaType: 'ContactPage',
    title: `Contact ${SITE.name} — Support, Feature Ideas & Print Shop Feedback`,
    description:
      'Contact SlipCraft Studio for help with exact sticker sheet sizes, school CSV formatting, bug reports, or new template requests.',
    eyebrow: 'Support & Feedback',
    h1: 'Contact SlipCraft Studio',
    lead: 'Need help matching a specific sticker sheet size, formatting a school CSV file, or reporting a layout bug? Reach out anytime—we read every message.',
    ctaHref: 'mailto:' + SITE.email,
    ctaLabel: `Email ${SITE.email}`,
    secondaryCtaHref: '/',
    secondaryCtaLabel: 'Return to Studio',
    readTime: 'Direct email support',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Contact Us', href: '/contact/' },
    ],
    bodyHtml: `
      <h2>How to reach us</h2>
      <div class="card-grid">
        <div class="info-card">
          <h3>General support &amp; bugs</h3>
          <p><a href="mailto:${SITE.email}">${SITE.email}</a></p>
          <p style="margin-top:0.5rem;">Include your browser name, sheet size (e.g. 12×18″ or A4), and whether you used Individual or School Bulk mode.</p>
        </div>
        <div class="info-card">
          <h3>Sheet &amp; template requests</h3>
          <p>Missing a popular local paper size or Avery-equivalent grid? Email the exact millimeter dimensions and margins so we can verify and add it.</p>
        </div>
      </div>

      <div class="callout">
        <strong>Please do not email children’s photos or full student rosters</strong>
        We never need real student data to troubleshoot a layout issue. Replace names with sample placeholders (like “Student A”) or send a short description of the problem instead.
      </div>

      <h2>Quick self-service answers</h2>
      <details class="faq-item">
        <summary>My printed sheet came out slightly smaller than 90×50 mm</summary>
        <div class="faq-body">Your PDF viewer or printer driver likely defaulted to <em>Fit to Page</em> or <em>Shrink Oversized Pages</em>. Re-print at <strong>100% / Actual Size</strong> and confirm the 0–50 mm ruler on the bottom margin measures exactly 5 cm.</div>
      </details>
      <details class="faq-item">
        <summary>Excel turned my phone numbers or roll IDs into scientific notation</summary>
        <div class="faq-body">Format the <code>phone</code> and <code>rollNo</code> columns as <strong>Text</strong> in Excel or Google Sheets before saving as CSV (UTF-8). Leading zeros like <code>007</code> and plus signs like <code>+1</code> will stay intact.</div>
      </details>
      <details class="faq-item">
        <summary>Where did my saved draft go?</summary>
        <div class="faq-body">Because SlipCraft runs 100% locally with no account system, drafts live in the same browser and device where you created them. Use <em>More → Save</em> in the studio header to keep a permanent JSON backup.</div>
      </details>
    `,
    related: [
      { href: '/bulk-school-name-slips/', label: 'School Bulk Slips Guide', short: 'Prepare CSV files and generate class PDFs' },
      { href: '/guides/12x18-sticker-sheet-guide/', label: '12×18″ Studio Guide', short: 'Commercial print settings & bleed specs' },
      { href: '/about/', label: 'About SlipCraft', short: 'Learn how our browser-only tool works' },
    ],
  },
  {
    path: '/bulk-school-name-slips/',
    priority: '0.9',
    changefreq: 'weekly',
    title: `Bulk School Name Slips Generator (CSV to PDF, No Photos) — ${SITE.name}`,
    description:
      'Generate multi-page printable school name slip PDFs from a CSV class roster with zero photo uploads. Classic crest templates, search, sort, page export & 100% privacy.',
    eyebrow: 'For Schools & Print Shops',
    h1: 'Generate an entire class of name slips from one CSV file',
    lead: 'Upload a simple student spreadsheet—no photos required—and SlipCraft Studio automatically lays out clean, classic text-only name slips across A4, A3, SRA3, 12×18″, or US Letter sheets as a print-ready PDF.',
    ctaHref: '/?mode=bulk',
    ctaLabel: 'Open School Bulk Mode →',
    secondaryCtaHref: '/guides/12x18-sticker-sheet-guide/',
    secondaryCtaLabel: '12×18″ Studio Sheet Tips',
    readTime: '4 min read',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Bulk School Name Slips', href: '/bulk-school-name-slips/' },
    ],
    bodyHtml: `
      <h2>How the 4-step bulk workflow works</h2>
      <ol>
        <li><strong>Pick a classic no-photo template:</strong> Choose from <em>Classic Crest</em>, <em>Scholar Ledger</em>, <em>Ribbon Banner</em>, or <em>Clean Typo</em> (or any of our 29 templates with photo turned off).</li>
        <li><strong>Upload your CSV roster:</strong> Download our ready-to-use CSV template directly inside Bulk Mode, paste student names in Excel or Google Sheets, and drop the file back in.</li>
        <li><strong>Choose copies per student &amp; sheet size:</strong> Pack 1 full sheet per student, exact quantities (e.g., 10 or 12 slips per student), or pack different students consecutively to minimize sticker paper waste.</li>
        <li><strong>Verify &amp; export:</strong> Search or sort by Class/ID inside the roster editor, preview every page, and export either the full multi-page PDF, a single page PDF, or a crisp 300 DPI PNG sheet.</li>
      </ol>

      <h2>Exact CSV column format</h2>
      <p>Keep headers lowercase or standard—our parser trims whitespace, supports quoted commas, and lets you export your edited roster back to CSV anytime.</p>
      ${buildTable({
        id: 'bulk-csv-schema',
        caption: 'Recommended columns for the SlipCraft bulk CSV template',
        columns: ['Column', 'Required', 'Example Value', 'Notes'],
        rows: [
          ['<code>name</code>', 'Yes', 'Aarav Sharma', 'Student full name; scales cleanly to fit'],
          ['<code>className</code>', 'Optional', 'Grade 4', 'Renamed freely via the Class label setting'],
          ['<code>section</code>', 'Optional', 'B', 'Section, Form, or Homeroom letter'],
          ['<code>rollNo</code>', 'Optional', '12', 'Roll number, Student ID, or Badge #'],
          ['<code>school</code>', 'Optional', 'Greenfield Academy', 'Overrides shared school name if filled'],
          ['<code>phone</code>', 'Optional', '+1 555-0148', 'Emergency/office tel; format column as Text'],
          ['<code>copies</code>', 'Optional', '10', 'Overrides default slips-per-student count'],
        ],
      })}

      <h2>Classic templates built for crisp text without photos</h2>
      <ul>
        <li><strong>Classic Crest:</strong> Balanced school-shield framing with generous name hierarchy and clean metadata chips.</li>
        <li><strong>Scholar Ledger:</strong> Crisp notebook-ruled lines with structured boxes for writing subjects by hand with a ballpoint pen.</li>
        <li><strong>Ribbon Banner:</strong> Celebratory top banner suited for primary grades, welcome kits, and book-bundle packs.</li>
        <li><strong>Clean Typo:</strong> Minimal high-contrast modern label designed for maximum legibility on matte white or kraft stock.</li>
      </ul>

      <div class="callout callout-tip">
        <strong>School privacy advantage</strong>
        Because student CSV files are parsed strictly in your browser tab, schools and parent-teacher associations never upload minors’ names, sections, or phone numbers to an external cloud server. Your roster saves automatically in local browser storage so you can resume edits later.
      </div>

      <h2>Recommended sheet counts for school runs</h2>
      ${buildTable({
        id: 'bulk-sheet-yield',
        caption: 'Standard 90×50 mm notebook slips per sheet (1.5 mm bleed, 2 mm gap, 5/7/5/5 mm margins)',
        columns: ['Sheet Size', 'Dimensions', 'Slips / Sheet', '40 Students (10 slips ea.)'],
        rows: [
          ['12×18 in', '304.8 × 457.2 mm', '24 slips', '17 sheets'],
          ['SRA3', '320 × 450 mm', '24 slips', '17 sheets'],
          ['13×19 in (A3+)', '329 × 483 mm', '25 slips', '16 sheets'],
          ['A3', '297 × 420 mm', '21 slips', '20 sheets'],
          ['A4', '210 × 297 mm', '10 slips', '40 sheets'],
          ['US Letter', '8.5 × 11 in', '8 slips', '50 sheets'],
        ],
      })}
      <p><em>Calculation tip:</em> When packing continuously across students, divide total labels (400) by slips per sheet and round up. Add one spare sheet for test alignment.</p>
    `,
  },
  {
    path: '/guides/12x18-sticker-sheet-guide/',
    priority: '0.9',
    changefreq: 'weekly',
    title: `12×18 Inch Sticker Sheet Print Guide (24 Name Slips, Bleed & Crop Marks) — ${SITE.name}`,
    description:
      'Get exact commercial print-shop settings for 12×18 in (304.8×457.2 mm) sticker sheets: 24 notebook slips per page, 1.5 mm bleed, 2 mm gap, and 50 mm check ruler.',
    eyebrow: 'Print Studio Guide',
    h1: 'How to set up a 12×18″ sticker sheet for commercial printing',
    lead: '12×18 inch (304.8 × 457.2 mm) is the workhorse sheet of digital sticker studios worldwide. Here is how to pack 24 crisp 90×50 mm name slips onto one sheet with zero white slivers or cut errors.',
    ctaHref: '/?sheet=12x18',
    ctaLabel: 'Open 12×18″ Preset in Studio →',
    secondaryCtaHref: '/guides/combo-pack-school-label-kit/',
    secondaryCtaLabel: 'Try 33-Sticker Combo Pack',
    readTime: '5 min read',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: '12×18″ Sticker Sheet Guide', href: '/guides/12x18-sticker-sheet-guide/' },
    ],
    bodyHtml: `
      <div class="card-grid">
        <div class="info-card">
          <span class="stat-value">24</span>
          <h3>Notebook slips (90×50 mm)</h3>
          <p>Fits cleanly with commercial 1.5 mm bleed, 2 mm gutter gap, and safe press margins.</p>
        </div>
        <div class="info-card">
          <span class="stat-value">48</span>
          <h3>Mini pencil tags (65×30 mm)</h3>
          <p>Ideal for geometry boxes, chargers, water-bottle caps, and stationery.</p>
        </div>
        <div class="info-card">
          <span class="stat-value">33</span>
          <h3>Combo Pack mixed labels</h3>
          <p>12 notebook slips + 16 mini tags + 5 round lunchbox badges on one 12×18″ portrait sheet.</p>
        </div>
      </div>

      <h2>Why commercial defaults beat wide home-printer margins</h2>
      <p>Many free tools reserve 10 mm on every edge, which quietly drops a 12×18″ sheet from <strong>24 slips down to 16 slips</strong>—costing 33% more per order at a sticker shop. SlipCraft uses calibrated digital-press defaults (<code>5 mm</code> top/left/right, <code>7 mm</code> bottom for the 50 mm check ruler, <code>1.5 mm</code> bleed, <code>2 mm</code> gap) so you get maximum yield while staying safely inside production press grippers.</p>

      ${buildTable({
        id: 'sheet-12x18-capacities',
        caption: 'Exact label capacities on 12×18 in (304.8 × 457.2 mm) with 1.5 mm bleed & 2 mm gap',
        columns: ['Label Format', 'Trim Size', 'With 1.5 mm Bleed', 'Max Yield / Sheet'],
        rows: [
          ['Notebook Name Slip', '90 × 50 mm', '93 × 53 mm', '24 slips'],
          ['Mini Pencil-Box Tag', '65 × 30 mm', '68 × 33 mm', '48 tags'],
          ['Round Bottle Badge', '55 mm circle', '58 × 58 mm', '28 badges'],
          ['Compact Round Badge', '50 mm circle', '53 × 53 mm', '40 badges'],
          ['School Combo Kit', '90×50 + 65×30 + 50 mm', '1.5 mm bleed', '33 mixed labels'],
        ],
      })}

      <h2>Exact instructions to hand to your print studio</h2>
      <ol>
        <li>Send the exported <strong>PDF</strong> (not a WhatsApp-compressed screenshot—WhatsApp shrinks images!).</li>
        <li>Ask for <strong>“12×18 inch self-adhesive sticker sheet, print at 100% / Actual Size.”</strong></li>
        <li>Request <strong>matte vinyl</strong> if parents will write subject names with a pen, or <strong>gloss laminated vinyl</strong> for waterproof lunchboxes and bottles.</li>
        <li>Before cutting the full stack, ask the operator to hold a ruler against the printed <strong>0–50 mm check bar</strong> in the bottom margin—it must measure exactly 50 mm (5 cm).</li>
      </ol>

      <div class="callout callout-warn">
        <strong>Check guillotine vs. kiss-cut settings</strong>
        SlipCraft clamps internal crop ticks strictly inside the 2 mm gutter so adjacent cut lines never cross into neighboring designs. For kiss-cut vinyl stickers, ask the shop whether they prefer crop marks turned off or hairline guides kept on.
      </div>

      <h2>Choosing the right sticker stock</h2>
      <ul>
        <li><strong>Matte paper sticker (chromo/mirrorcoat matte):</strong> Lowest cost, smudge-free pen writing for subject lines, best for textbooks and spiral notebooks.</li>
        <li><strong>Glossy paper / laminated sticker:</strong> Brighter colors and splash resistance, best paired with printed subject lists rather than handwritten ink.</li>
        <li><strong>Synthetic PP / PVC vinyl + laminate:</strong> Tear-proof and wipeable—the right choice for lunchboxes, helmets, and sports bottles.</li>
      </ul>
    `,
  },
  {
    path: '/guides/a4-name-slips-home-printer/',
    priority: '0.9',
    changefreq: 'weekly',
    title: `A4 Name Slips Home Printing Guide (10 Slips Per Sheet, 100% Scale) — ${SITE.name}`,
    description:
      'Print crisp A4 (210×297 mm) kids name slips at home using inkjet or laser sticker sheets. Exact printer settings, 10 slips per page, paper selection, and cutting tips.',
    eyebrow: 'Home Printing Guide',
    h1: 'Printing A4 kids name slips at home without skewed margins',
    lead: 'You do not need a print shop to get sharp, vibrant name stickers. With standard A4 self-adhesive sheets and the right printer dialog settings, every sheet fits 10 crisp 90×50 mm notebook slips.',
    ctaHref: '/?sheet=a4',
    ctaLabel: 'Open A4 Preset in Studio →',
    secondaryCtaHref: '/guides/combo-pack-school-label-kit/',
    secondaryCtaLabel: 'Try 13-Label A4 Combo',
    readTime: '4 min read',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'A4 Home Printing Guide', href: '/guides/a4-name-slips-home-printer/' },
    ],
    bodyHtml: `
      <h2>What fits on one A4 (210 × 297 mm) sheet</h2>
      ${buildTable({
        id: 'sheet-a4-capacities',
        caption: 'Verified yields on A4 (210 × 297 mm) using 5/7/5/5 mm margins, 1.5 mm bleed, and 2 mm gap',
        columns: ['Label Type', 'Trim Size', 'Labels / A4 Sheet', 'Best Use'],
        rows: [
          ['Standard Notebook Slip', '90 × 50 mm', '10 slips', 'Textbooks, exercise books, folders'],
          ['Mini Pencil-Box Tag', '65 × 30 mm', '20 tags', 'Geometry boxes, pouches, chargers'],
          ['Round Badge (55 mm)', '55 mm circle', '12 badges', 'Lunchboxes, sports gear, flasks'],
          ['Round Badge (50 mm)', '50 mm circle', '15 badges', 'Small jars, cups, snack boxes'],
          ['School Combo Pack', 'Mixed sizes', '13 labels', '4 notebook + 6 mini + 3 round'],
        ],
      })}

      <h2>The 4 printer settings that prevent shrinkage</h2>
      <ol>
        <li><strong>Scale = 100% / Actual Size:</strong> Turn off <em>Fit to Printable Area</em> and <em>Shrink to Fit</em> in Chrome, Adobe Acrobat, or macOS Preview.</li>
        <li><strong>Paper Size = A4 (210 × 297 mm):</strong> Do not leave the driver on US Letter—Letter is wider and shorter, which clips the bottom row and throws off cut ticks.</li>
        <li><strong>Media Type = Heavy Paper / Photo Matte / Labels:</strong> Choosing the thicker media setting slows the paper feed slightly so inkjet ink dries cleanly and laser toner fuses without smudging.</li>
        <li><strong>Test on plain paper first:</strong> Print page 1 on cheap copier paper, measure the <strong>0–50 mm check ruler</strong>, and hold it up to your sticker sheet against a window before loading adhesive paper.</li>
      </ol>

      <div class="callout callout-tip">
        <strong>Home inkjet tip for extra durability</strong>
        Print on matte inkjet sticker paper, let it cure flat for 10 minutes, then apply clear wide packing tape or self-adhesive book-cover laminate over the sheet <em>before</em> cutting. The result resists backpack friction and light splashes at a fraction of vinyl cost.
      </div>

      <h2>Cutting neatly without a die-cut machine</h2>
      <ul>
        <li>Use a metal ruler and craft knife (or a simple slide paper trimmer) aligned strictly to the outer corner crop marks so each cut runs straight across the sheet.</li>
        <li>Trim 0.5 mm inside the colored bleed edge so no white slivers peek out along any border.</li>
        <li>For rounded corners, an inexpensive R4/R5 corner punch turns straight-cut slips into boutique stickers in seconds and keeps corners from peeling off books.</li>
      </ul>
    `,
  },
  {
    path: '/guides/us-letter-avery-name-labels/',
    priority: '0.8',
    changefreq: 'weekly',
    title: `US Letter (8.5×11″) & Avery-Compatible Name Label Guide — ${SITE.name}`,
    description:
      'Size, align, and print kids name labels on US Letter (8.5×11 in) sticker sheets. Exact yields, full-sheet cut vs pre-cut label alignment tips, and printer settings.',
    eyebrow: 'North America Guide',
    h1: 'Printing kids name labels on US Letter (8.5 × 11″) sheets',
    lead: 'US Letter is slightly shorter and wider than A4, so using an A4 PDF on Letter paper clips rows and shifts margins. Use our native 8.5 × 11 in preset for exact positioning every time.',
    ctaHref: '/?sheet=letter',
    ctaLabel: 'Open US Letter Preset →',
    secondaryCtaHref: '/guides/waterproof-bottle-and-lunchbox-labels/',
    secondaryCtaLabel: 'Waterproof Label Tips',
    readTime: '4 min read',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'US Letter & Avery Guide', href: '/guides/us-letter-avery-name-labels/' },
    ],
    bodyHtml: `
      <h2>Verified yields on US Letter (215.9 × 279.4 mm)</h2>
      ${buildTable({
        id: 'sheet-letter-capacities',
        caption: 'SlipCraft label yields on US Letter (8.5 × 11 in) with 1.5 mm bleed and 2 mm gap',
        columns: ['Label Type', 'Metric / Inches', 'Labels / Sheet', 'Notes'],
        rows: [
          ['Notebook Name Slip', '90 × 50 mm (3.54 × 1.97″)', '8 slips', '10 slips possible if bleed set to 0 mm'],
          ['Mini Pencil-Box Tag', '65 × 30 mm (2.56 × 1.18″)', '15 tags', 'Fits binders, supply cases & folders'],
          ['Round Badge (55 mm)', '55 mm (2.17″) circle', '12 badges', 'Great for lunchboxes & bento lids'],
          ['Round Badge (50 mm)', '50 mm (1.97″) circle', '12 badges', 'Clean spacing for hand-trimming'],
          ['School Combo Pack', 'Mixed sizes', '11 labels', '4 notebook + 4 mini + 3 round'],
        ],
      })}

      <h2>Full-sheet sticker paper vs. pre-cut Avery sheets</h2>
      <ul>
        <li><strong>Full-sheet sticker paper (recommended for beginners):</strong> Uncut 8.5×11″ matte or glossy sticker sheets eliminate die-cut drift completely. Just print with bleed enabled, cut along the crop marks, and peel.</li>
        <li><strong>Pre-cut shipping/name label sheets:</strong> Every brand varies slightly in top margin and row pitch. Measure one row on your physical sheet in inches or millimeters, then match <em>Label Size</em>, <em>Gap</em>, and <em>Margins</em> under <strong>Sheet → Advanced</strong> with <code>Bleed = 0 mm</code>.</li>
        <li><strong>Switch field wording instantly:</strong> Under <strong>Details → Advanced</strong>, pick the <em>US</em> regional preset so labels read <em>GRADE / ROOM / ID</em> instead of <em>CLASS / SEC / ROLL</em>.</li>
      </ul>

      <div class="callout callout-warn">
        <strong>Check your printer’s unprintable bottom edge</strong>
        Some US inkjet printers have a 12.7 mm (0.5″) physical bottom margin. If the 0–50 mm check bar looks slightly clipped, raise <em>Bottom Margin</em> to <code>13 mm</code> inside <strong>Sheet → Advanced</strong> and print again.
      </div>

      <h2>Best practices for US classrooms &amp; daycares</h2>
      <p>Keep emergency contact phone numbers legible on smaller pencil-box and lunchbox labels—or enable the optional <strong>Lost &amp; Found QR code</strong> on larger slips so any teacher or coach can scan and see guardian contact details without crowding tiny text.</p>
    `,
  },
  {
    path: '/guides/waterproof-bottle-and-lunchbox-labels/',
    priority: '0.8',
    changefreq: 'weekly',
    title: `Waterproof Water Bottle & Lunchbox Name Labels Guide — ${SITE.name}`,
    description:
      'Design durable kids water bottle, thermos, and lunchbox labels: best round and slim sizes, vinyl vs paper comparison, lamination tips, and dishwasher care.',
    eyebrow: 'Durability Guide',
    h1: 'Making waterproof water bottle & lunchbox labels that stay stuck',
    lead: 'Paper book slips dissolve after a single rinse. The secret to long-lasting bottle and bento labels is pairing the right label shape and high-contrast design with true vinyl + clear laminate stock.',
    ctaHref: '/?kit=bottle',
    ctaLabel: 'Design Round Bottle Badges →',
    secondaryCtaHref: '/guides/combo-pack-school-label-kit/',
    secondaryCtaLabel: 'Or Mix a Combo Pack',
    readTime: '4 min read',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Waterproof Bottle & Lunchbox Labels', href: '/guides/waterproof-bottle-and-lunchbox-labels/' },
    ],
    bodyHtml: `
      <h2>Best dimensions for bottles, flasks &amp; lunch containers</h2>
      ${buildTable({
        id: 'bottle-sizes-table',
        caption: 'Recommended SlipCraft sizes for everyday school containers',
        columns: ['Item', 'Recommended Preset', 'Why It Works'],
        rows: [
          ['Insulated water bottle', '55 mm Round Badge', 'Flat circular focus; peels less on slight curves'],
          ['Snack jars & bento lids', '50 mm Round Badge', 'Clears lid rims and hinge ridges'],
          ['Slim straw bottles & cups', '65 × 30 mm Mini Tag', 'Wraps cleanly without creasing'],
          ['Pencil / cutlery pouches', '65 × 30 mm Mini Tag', 'Fits narrow front strips and lids'],
        ],
      })}

      <h2>Material comparison: what actually survives washing</h2>
      ${buildTable({
        id: 'material-comparison-table',
        caption: 'Real-world durability comparison across common print stocks',
        columns: ['Material', 'Splash Safe', 'Dishwasher', 'Best Application'],
        rows: [
          ['Uncoated paper sticker', 'No', 'No', 'Notebooks, textbooks, indoor folders'],
          ['Paper + clear tape overlay', 'Light splashes', 'No', 'Budget DIY quick labels for dry boxes'],
          ['Matte/Gloss vinyl + laminate', 'Yes', 'Top-rack* (varies)', 'Daily water bottles, lunchboxes, ice packs'],
          ['BOPP waterproof film', 'Yes', 'Yes (commercial)', 'Daycare/camp packs & heavy daily washing'],
        ],
      })}
      <p><em>*Check your print shop’s adhesive rating: standard sticker vinyl handles hand-washing easily; high-temp steam cycles require permanent acrylic adhesive vinyl.</em></p>

      <h2>Application &amp; care checklist</h2>
      <ol>
        <li><strong>Degrease the surface first:</strong> Wash the bottle or lid with dish soap, wipe dry, and finish with a quick swipe of rubbing alcohol so oils do not lift corners.</li>
        <li><strong>Apply on flat or single-curve areas:</strong> Avoid silicone sleeves, textured powder coats, and sharp lid ridges.</li>
        <li><strong>Wait 24 hours before the first wash:</strong> Pressure-sensitive sticker adhesive reaches full bond strength roughly a day after pressing firmly from center to edges.</li>
        <li><strong>Use high-contrast typography:</strong> On smaller 50 mm badges, keep fields focused (Name + Class + Tel or QR) so text stays crisp even under condensation.</li>
      </ol>
    `,
  },
  {
    path: '/guides/combo-pack-school-label-kit/',
    priority: '0.8',
    changefreq: 'weekly',
    title: `Combo Pack School Label Kit (Notebooks, Pencil Box & Bottles on One Sheet) — ${SITE.name}`,
    description:
      'Save money by packing large notebook slips, slim pencil-box tags, and round water-bottle badges onto a single printable sticker sheet in SlipCraft Studio.',
    eyebrow: 'Smart Sheet Packing',
    h1: 'One sticker sheet for notebooks, pencil boxes & water bottles',
    lead: 'Instead of paying for three separate sticker sheets per child, SlipCraft’s Combo Pack mode automatically mixes large 90×50 mm notebook slips, slim 65×30 mm mini tags, and 50 mm round badges on one page.',
    ctaHref: '/?kit=combo',
    ctaLabel: 'Open Combo Pack Mode →',
    secondaryCtaHref: '/guides/12x18-sticker-sheet-guide/',
    secondaryCtaLabel: '12×18″ Print Shop Guide',
    readTime: '3 min read',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Combo Pack School Label Kit', href: '/guides/combo-pack-school-label-kit/' },
    ],
    bodyHtml: `
      <h2>Exact mixed counts per sheet (portrait default)</h2>
      ${buildTable({
        id: 'combo-yield-table',
        caption: 'Mixed label quantities packed automatically with 1.5 mm bleed and 2 mm gap',
        columns: ['Sheet Size', 'Notebook (90×50 mm)', 'Mini Tag (65×30 mm)', 'Round (50 mm)', 'Total Labels'],
        rows: [
          ['12×18 in', '12', '16', '5', '33 labels'],
          ['SRA3', '12', '16', '5', '33 labels'],
          ['13×19 in (A3+)', '12', '16', '10', '38 labels'],
          ['A3', '9', '12', '10', '31 labels'],
          ['A4', '4', '6', '3', '13 labels'],
          ['US Letter', '4', '4', '3', '11 labels'],
        ],
      })}

      <h2>How to combine Combo Pack with Sibling Split</h2>
      <p>Have two kids heading back to school? Open <strong>Details → Advanced → Sibling Split Sheet</strong> and add Child 2’s name, class, and optional photo. When combined with Combo Pack mode, every sheet splits neatly so both children get a matching starter kit of notebook slips, mini tags, and round badges from a single print run.</p>

      <h2>Smart workflow tips</h2>
      <ul>
        <li><strong>Use Subject List on notebook rows:</strong> Switch to <em>List of subjects</em> inside Details so your large 90×50 mm slips print Math, Science, English, etc. while slim tags keep just Name + Class + Tel.</li>
        <li><strong>Print once on laminated vinyl:</strong> Even though notebooks do not need waterproofing, ordering a single laminated 12×18″ Combo Pack is often cheaper than ordering separate matte paper and vinyl minimum runs.</li>
        <li><strong>Cut outer rows cleanly:</strong> Every non-round slot in Combo Pack mode prints subtle outer hairline trim ticks so hand-trimming each row with a ruler stays effortless.</li>
      </ul>
    `,
  },
];

async function main() {
  for (const page of PAGES) {
    const outPath = join(PUBLIC_DIR, page.path.replace(/^\/|\/$/g, ''), 'index.html');
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, renderPage(page), 'utf8');
  }

  const urls = [
    { loc: `${SITE.domain}/`, lastmod: SITE.lastUpdated, changefreq: 'weekly', priority: '1.0' },
    ...PAGES.map((p) => ({
      loc: `${SITE.domain}${p.path}`,
      lastmod: SITE.lastUpdated,
      changefreq: p.changefreq || 'weekly',
      priority: p.priority || '0.7',
    })),
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Generated automatically from site.config.json -->
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  const robotsTxt = `# Allow Google search and Google AdSense review/ad crawlers
User-agent: Mediapartners-Google
Allow: /

User-agent: Googlebot
Allow: /

User-agent: *
Allow: /

# Generated automatically from site.config.json
Sitemap: ${SITE.domain}/sitemap.xml
`;

  const pubId = String(SITE.adsenseClientId || 'ca-pub-0000000000000000').replace(/^ca-/, '');
  const adsTxt = `# Google AdSense Authorized Digital Sellers (ads.txt)
# Generated automatically from site.config.json
google.com, ${pubId}, DIRECT, f08c47fec0942fa0
`;

  const manifestObj = {
    name: `${SITE.name} — Kids Name Slip Maker`,
    short_name: SITE.shortName,
    description:
      'Free client-side kids name slip and exact-size sticker sheet maker with 29 international themes, school bulk CSV mode, 300 DPI PDF export, and zero uploads.',
    start_url: '/',
    display: 'standalone',
    background_color: SITE.backgroundColor,
    theme_color: SITE.themeColor,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };

  const footerGuides = GUIDE_LINKS.map((g) => `<a href="${g.href}">${g.label}</a>`).join('\n        ');
  const footerPolicies = POLICY_LINKS.map((p) => `<a href="${p.href}">${p.label}</a>`).join('\n        ');
  const notFoundHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>Page Not Found — ${escapeAttr(SITE.name)}</title>
    <meta name="theme-color" content="${SITE.themeColor}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="stylesheet" href="/pages.css" />
  </head>
  <body>
    <header class="site-header">
      <div class="container header-inner">
        <a href="/" class="brand-link">
          <span class="brand-mark" aria-hidden="true">S</span>
          <span>
            <span class="brand-title">${SITE.name}</span>
            <span class="brand-sub">100% Local • Exact-Size Print Studio</span>
          </span>
        </a>
        <nav class="header-nav" aria-label="Primary navigation">
          <a href="/">Studio</a>
          <a href="/bulk-school-name-slips/">Bulk Schools</a>
          <a href="/about/">About</a>
          <a href="/" class="btn btn-primary btn-sm">Open Studio</a>
        </nav>
      </div>
    </header>
    <main class="container page-main">
      <section class="hero-card" style="text-align:center">
        <p class="eyebrow">404 • Page not found</p>
        <h1>That page slipped off the sheet</h1>
        <p class="lead" style="margin-inline:auto">The link may have moved or been mistyped. Jump straight back into the free sticker studio or explore one of our print guides below.</p>
        <div class="hero-actions" style="justify-content:center">
          <a href="/" class="btn btn-primary">Open SlipCraft Studio →</a>
          <a href="/bulk-school-name-slips/" class="btn btn-secondary">School Bulk CSV Mode</a>
        </div>
      </section>
      <section class="related-section" aria-label="Popular guides">
        <h2>Popular printing guides</h2>
        <div class="related-grid">
          ${GUIDE_LINKS.slice(0, 3)
            .map(
              (item) => `<a class="related-card" href="${item.href}">
            <strong>${item.label}</strong>
            <span>${item.short}</span>
          </a>`
            )
            .join('\n          ')}
        </div>
      </section>
    </main>
    <footer class="site-footer">
      <div class="container">
        <nav class="footer-nav" aria-label="Printing guides">
        ${footerGuides}
        </nav>
        <nav class="footer-nav footer-policies" aria-label="Site information and policies">
        ${footerPolicies}
        </nav>
        <p class="footer-brand">${SITE.name} — Kids Name Slip &amp; Exact-Size Sticker Sheet Maker</p>
      </div>
    </footer>
  </body>
</html>
`;

  await writeFile(join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  await writeFile(join(PUBLIC_DIR, 'robots.txt'), robotsTxt, 'utf8');
  await writeFile(join(PUBLIC_DIR, 'ads.txt'), adsTxt, 'utf8');
  await writeFile(join(PUBLIC_DIR, 'manifest.webmanifest'), `${JSON.stringify(manifestObj, null, 2)}\n`, 'utf8');
  await writeFile(join(PUBLIC_DIR, '404.html'), notFoundHtml, 'utf8');
  console.log(`Generated ${PAGES.length} static pages, 404.html, sitemap.xml (${urls.length} URLs), robots.txt, ads.txt & manifest.webmanifest from site.config.json.`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
