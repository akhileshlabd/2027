import React, { useEffect, useRef } from 'react';
import { SITE_CONFIG } from '../lib/siteConfig';

interface AdSlotProps {
  slotId: string;
  format?: 'auto' | 'horizontal' | 'rectangle';
  minHeight?: number;
  label?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

// Reserved zero-CLS ad container.
// Stays hidden until SITE_CONFIG.adsenseEnabled = true with a real approved ca-pub ID.
export const AdSlot: React.FC<AdSlotProps> = ({
  slotId,
  format = 'auto',
  minHeight = 120,
  label = 'Advertisement',
}) => {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!SITE_CONFIG.adsenseEnabled || pushedRef.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // ignore ad-blocker errors
    }
  }, []);

  if (!SITE_CONFIG.adsenseEnabled) return null;

  return (
    <aside
      aria-label={label}
      className="no-print mx-auto my-6 flex w-full max-w-4xl flex-col items-center justify-center overflow-hidden rounded-xl border border-[var(--studio-border)] bg-white/70 px-3 py-2"
      style={{ minHeight }}
    >
      <span className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        {label}
      </span>
      <ins
        className="adsbygoogle"
        style={{ display: 'block', width: '100%' }}
        data-ad-client={SITE_CONFIG.adsenseClientId}
        data-ad-slot={slotId}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
};
