import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { SITE_CONFIG } from '../lib/siteConfig';

const CONSENT_KEY = 'slipcraft_consent_v1';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function updateGtagConsent(granted: boolean): void {
  window.dataLayer = window.dataLayer || [];
  const gtag =
    window.gtag ||
    ((...args: unknown[]) => {
      window.dataLayer?.push(args);
    });
  const status = granted ? 'granted' : 'denied';
  gtag('consent', 'update', {
    ad_storage: status,
    ad_user_data: status,
    ad_personalization: status,
    analytics_storage: status,
  });
}

// Dormant until SITE_CONFIG.adsenseEnabled = true so local dev stays uncluttered.
export const ConsentBanner: React.FC<{ onOpenPrivacy: () => void }> = ({ onOpenPrivacy }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!SITE_CONFIG.adsenseEnabled) return;
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (!saved) setVisible(true);
      else updateGtagConsent(saved === 'accepted');
    } catch {
      setVisible(true);
    }
  }, []);

  if (!SITE_CONFIG.adsenseEnabled || !visible) return null;

  const choose = (accepted: boolean) => {
    try {
      localStorage.setItem(CONSENT_KEY, accepted ? 'accepted' : 'essential');
    } catch {
      // ignore
    }
    updateGtagConsent(accepted);
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="no-print fixed inset-x-4 bottom-20 z-50 mx-auto max-w-2xl rounded-2xl border border-[var(--studio-border-strong)] bg-white p-4 shadow-2xl lg:bottom-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs leading-relaxed text-[var(--studio-muted)]">
          <div className="mb-1 inline-flex items-center gap-1.5 font-bold text-[var(--studio-ink)]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Privacy &amp; Cookie Choice
          </div>
          <p>
            Children’s photos and names stay 100% on your device. We use advertising cookies only with your consent to keep {SITE_CONFIG.siteName} free.{' '}
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="font-semibold text-[var(--brand-primary)] underline"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose(false)}
            className="rounded-xl border border-[var(--studio-border)] bg-white px-3 py-2 text-xs font-bold text-[var(--studio-ink)] hover:bg-zinc-50"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className="rounded-xl bg-[var(--brand-primary)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-primary-hover)]"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  );
};
