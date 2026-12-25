// Single configuration file to finalize before deploying & applying for Google AdSense.
export const SITE_CONFIG = {
  siteName: 'SlipCraft Studio',
  tagline: 'Free International Kids Name Slip & Exact-Size Sticker Sheet Maker',
  // Replace with your custom .com domain before submitting to Google AdSense & Search Console:
  domain: 'https://YOURDOMAIN.com',
  // Replace with your real monitored domain email before applying:
  contactEmail: 'hello@YOURDOMAIN.com',
  lastPolicyUpdate: 'December 2026',

  // Set adsenseEnabled to true and paste your approved ca-pub ID after approval:
  adsenseEnabled: false,
  adsenseClientId: 'ca-pub-0000000000000000',
  adSlots: {
    belowWorkspace: '0000000001',
    midGuide: '0000000002',
    bottomGuide: '0000000003',
  },
} as const;
