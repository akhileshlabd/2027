import type {
  FrameShape,
  LabelSizePreset,
  PaletteOverride,
  PhotoStyle,
  ProjectState,
  SheetSizePreset,
  TemplateConfig,
} from '../types';

export const TEMPLATES: TemplateConfig[] = [
  {
    id: 'unicorn-castle',
    name: 'Unicorn Castle',
    tagline: 'Dual unicorns, rainbow, fairy castle & cloud frame',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Playfair Display',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#E9D5FF', '#F472B6', '#831843'],
    palette: {
      id: 'unicorn-castle-sig',
      name: 'Signature',
      primary: '#FDF2F8',
      secondary: '#C084FC',
      accent: '#831843',
      ink: '#6B1340',
      surface: '#FFFFFF',
      surfaceAlt: '#F5F3FF',
      muted: '#7E22CE',
      badgeBg: '#9333EA',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'monster-pop',
    name: 'Monster Splash',
    tagline: 'Right-wave photo, yellow name blob & silly monsters',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFFFFF', '#FACC15', '#84CC16'],
    palette: {
      id: 'monster-pop-sig',
      name: 'Signature',
      primary: '#FFFFFF',
      secondary: '#84CC16',
      accent: '#FACC15',
      ink: '#18181B',
      surface: '#FFFFFF',
      surfaceAlt: '#FEF9C3',
      muted: '#52525B',
      badgeBg: '#FACC15',
      badgeText: '#18181B',
    },
  },
  {
    id: 'princess-fairy',
    name: 'Fairy Palace',
    tagline: 'Scalloped portrait, glossy pill rows & castle banner',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Playfair Display',
    defaultFontBody: 'Quicksand',
    isDark: false,
    swatch: ['#FBCFE8', '#C084FC', '#38BDF8'],
    palette: {
      id: 'princess-fairy-sig',
      name: 'Signature',
      primary: '#FDF4FF',
      secondary: '#A855F7',
      accent: '#7C3AED',
      ink: '#3B0764',
      surface: '#FFFFFF',
      surfaceAlt: '#F3E8FF',
      muted: '#6D28D9',
      badgeBg: '#9333EA',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'blush-brush',
    name: 'Blush Doodle',
    tagline: 'Pink brush splash, hearts & dotted school lines',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFFFFF', '#F7C6D0', '#D93B6B'],
    palette: {
      id: 'blush-brush-sig',
      name: 'Signature',
      primary: '#FFFFFF',
      secondary: '#F8C6D2',
      accent: '#D93B6B',
      ink: '#18181B',
      surface: '#FFFFFF',
      surfaceAlt: '#FFF1F5',
      muted: '#52525B',
      badgeBg: '#D93B6B',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'study-doodle',
    name: 'Study Buddy',
    tagline: 'Sky brush splash, books, backpack & paper plane',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFFFFF', '#7CC4F5', '#0B4DA2'],
    palette: {
      id: 'study-doodle-sig',
      name: 'Signature',
      primary: '#FFFFFF',
      secondary: '#93CCF5',
      accent: '#0B4DA2',
      ink: '#1E293B',
      surface: '#FFFFFF',
      surfaceAlt: '#EFF6FF',
      muted: '#475569',
      badgeBg: '#0B4DA2',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'winter-frost',
    name: 'Winter Wonder',
    tagline: 'Snowman, penguin, cabin & ribbon banner',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Baloo 2',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#CBE7FF', '#1D4ED8', '#FFFFFF'],
    palette: {
      id: 'winter-frost-sig',
      name: 'Signature',
      primary: '#DDF0FF',
      secondary: '#1D4ED8',
      accent: '#0F4DA8',
      ink: '#1E293B',
      surface: '#FFFFFF',
      surfaceAlt: '#EFF6FF',
      muted: '#475569',
      badgeBg: '#1D4ED8',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'unicorn-dream',
    name: 'Unicorn Cloud',
    tagline: 'Rainbow sparkle cloud, magic wand & stars',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Baloo 2',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#FCE7F3', '#A78BFA', '#EC4899'],
    palette: {
      id: 'unicorn-dream-sig',
      name: 'Signature',
      primary: '#FDF2F8',
      secondary: '#D8B4FE',
      accent: '#9333EA',
      ink: '#3B0764',
      surface: '#FFFFFF',
      surfaceAlt: '#F5F3FF',
      muted: '#6B21A8',
      badgeBg: '#9333EA',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'space-hero',
    name: 'Rocket Galaxy',
    tagline: 'Blasting rocket, Saturn & stitched cloud panel',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#1E3A8A', '#EF4444', '#FBBF24'],
    palette: {
      id: 'space-hero-sig',
      name: 'Signature',
      primary: '#1E3A8A',
      secondary: '#3B82F6',
      accent: '#E11D48',
      ink: '#0F172A',
      surface: '#FFFFFF',
      surfaceAlt: '#EFF6FF',
      muted: '#475569',
      badgeBg: '#1E3A8A',
      badgeText: '#FDE047',
    },
  },
  {
    id: 'jungle-friends',
    name: 'Safari Doodle',
    tagline: 'Sage brush splash, monstera leaves & sunny hills',
    category: 'Signature',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#FFFDF5', '#86C197', '#166534'],
    palette: {
      id: 'jungle-friends-sig',
      name: 'Signature',
      primary: '#FFFDF7',
      secondary: '#9ED1AA',
      accent: '#166534',
      ink: '#14532D',
      surface: '#FFFFFF',
      surfaceAlt: '#ECFDF5',
      muted: '#3F6212',
      badgeBg: '#166534',
      badgeText: '#FEF9C3',
    },
  },
  {
    id: 'cosmic',
    name: 'Cosmic Explorer',
    tagline: 'Midnight sky, ringed planet & stardust ring',
    category: 'Adventure',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: true,
    swatch: ['#1E1B4B', '#6366F1', '#FBBF24'],
    palette: {
      id: 'cosmic-sig',
      name: 'Signature',
      primary: '#191642',
      secondary: '#3730A3',
      accent: '#FBBF24',
      ink: '#FFFFFF',
      surface: 'rgba(255,255,255,0.12)',
      surfaceAlt: '#242058',
      muted: 'rgba(226,232,240,0.82)',
      badgeBg: '#FBBF24',
      badgeText: '#1E1B4B',
    },
  },
  {
    id: 'pastel-rainbow',
    name: 'Cloud & Rainbow',
    tagline: 'Soft dreamy sky with golden rainbow arc',
    category: 'Playful',
    defaultFrame: 'scallop',
    defaultFontDisplay: 'Baloo 2',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#FDF2F8', '#F472B6', '#38BDF8'],
    palette: {
      id: 'pastel-sig',
      name: 'Signature',
      primary: '#FDF2F8',
      secondary: '#E0F2FE',
      accent: '#EC4899',
      ink: '#312E51',
      surface: 'rgba(255,255,255,0.86)',
      surfaceAlt: '#FCE7F3',
      muted: '#645A84',
      badgeBg: '#F472B6',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'bauhaus',
    name: 'Playful Geo',
    tagline: 'Scandinavian color blocks, bold & joyful',
    category: 'Modern',
    defaultFrame: 'squircle',
    defaultFontDisplay: 'Space Grotesk',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FF6B4A', '#FBBF24', '#2563EB'],
    palette: {
      id: 'bauhaus-sig',
      name: 'Signature',
      primary: '#FFFBF2',
      secondary: '#FF6B4A',
      accent: '#2563EB',
      ink: '#18181B',
      surface: '#FFFFFF',
      surfaceAlt: '#FEF3C7',
      muted: '#52525B',
      badgeBg: '#18181B',
      badgeText: '#FDE047',
    },
  },
  {
    id: 'safari',
    name: 'Safari Leaves',
    tagline: 'Warm botanical adventure with explorer badge',
    category: 'Adventure',
    defaultFrame: 'arch',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#F7F4EA', '#2F6F4E', '#E07A5F'],
    palette: {
      id: 'safari-sig',
      name: 'Signature',
      primary: '#F6F3E8',
      secondary: '#2F6F4E',
      accent: '#D97742',
      ink: '#1F3A2C',
      surface: 'rgba(255,255,255,0.84)',
      surfaceAlt: '#E6EFE6',
      muted: '#4C6457',
      badgeBg: '#2F6F4E',
      badgeText: '#FEF9C3',
    },
  },
  {
    id: 'ocean',
    name: 'Ocean Splash',
    tagline: 'Crisp aqua waves, coral pops & bubbles',
    category: 'Playful',
    defaultFrame: 'circle',
    defaultFontDisplay: 'Baloo 2',
    defaultFontBody: 'Quicksand',
    isDark: false,
    swatch: ['#0EA5E9', '#0369A1', '#FB7185'],
    palette: {
      id: 'ocean-sig',
      name: 'Signature',
      primary: '#ECFEFF',
      secondary: '#0284C7',
      accent: '#F43F5E',
      ink: '#0C3B5E',
      surface: 'rgba(255,255,255,0.90)',
      surfaceAlt: '#CCFBF1',
      muted: '#2C6A88',
      badgeBg: '#0284C7',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'dino-meadow',
    name: 'Dino Meadow',
    tagline: 'Sunny mint hills with cute dino tracks',
    category: 'Playful',
    defaultFrame: 'rounded',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#ECFDF5', '#10B981', '#F59E0B'],
    palette: {
      id: 'dino-sig',
      name: 'Signature',
      primary: '#F0FDF4',
      secondary: '#059669',
      accent: '#F59E0B',
      ink: '#144530',
      surface: 'rgba(255,255,255,0.88)',
      surfaceAlt: '#D1FAE5',
      muted: '#3D6B55',
      badgeBg: '#F59E0B',
      badgeText: '#144530',
    },
  },
  {
    id: 'royal-botanical',
    name: 'Botanical Foil',
    tagline: 'Blush ivory, gold hairline & corner sprigs',
    category: 'Classic',
    defaultFrame: 'badge',
    defaultFontDisplay: 'Playfair Display',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFF9F5', '#C2955A', '#9D4E6B'],
    palette: {
      id: 'royal-sig',
      name: 'Signature',
      primary: '#FFF9F4',
      secondary: '#C69755',
      accent: '#8E4162',
      ink: '#3A232E',
      surface: 'rgba(255,255,255,0.82)',
      surfaceAlt: '#F9EBF0',
      muted: '#7B5B69',
      badgeBg: '#8E4162',
      badgeText: '#FFF8F0',
    },
  },
  {
    id: 'minimal-nordic',
    name: 'Nordic Editorial',
    tagline: 'Crisp studio stationery with bold accent bar',
    category: 'Modern',
    defaultFrame: 'polaroid',
    defaultFontDisplay: 'Plus Jakarta Sans',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFFFFF', '#18181B', '#4F46E5'],
    palette: {
      id: 'nordic-sig',
      name: 'Signature',
      primary: '#FFFFFF',
      secondary: '#18181B',
      accent: '#4F46E5',
      ink: '#18181B',
      surface: '#F4F4F5',
      surfaceAlt: '#EEF2FF',
      muted: '#64748B',
      badgeBg: '#4F46E5',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'sakura-bloom',
    name: 'Sakura Bloom',
    tagline: 'Japanese stationery cream with drifting blossoms',
    category: 'Classic',
    defaultFrame: 'arch',
    defaultFontDisplay: 'Playfair Display',
    defaultFontBody: 'Quicksand',
    isDark: false,
    swatch: ['#FFF8F6', '#F48FB1', '#8D495C'],
    palette: {
      id: 'sakura-sig',
      name: 'Signature',
      primary: '#FFF7F5',
      secondary: '#F48FB1',
      accent: '#BE4D72',
      ink: '#42202E',
      surface: 'rgba(255,255,255,0.88)',
      surfaceAlt: '#FFE4EA',
      muted: '#855A6B',
      badgeBg: '#BE4D72',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'comic-boom',
    name: 'Comic Boom',
    tagline: 'Vibrant pop-art sunburst & Ben-Day halftone dots',
    category: 'Playful',
    defaultFrame: 'hexagon',
    defaultFontDisplay: 'Fredoka',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FDE047', '#EF4444', '#06B6D4'],
    palette: {
      id: 'comic-sig',
      name: 'Signature',
      primary: '#FEF08A',
      secondary: '#EF4444',
      accent: '#0284C7',
      ink: '#18181B',
      surface: '#FFFFFF',
      surfaceAlt: '#FEF9C3',
      muted: '#3F3F46',
      badgeBg: '#EF4444',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'pixel-arcade',
    name: 'Pixel Quest',
    tagline: 'Retro-modern pixel hearts, grid & glowing mint',
    category: 'Sports & Tech',
    defaultFrame: 'rounded',
    defaultFontDisplay: 'Space Grotesk',
    defaultFontBody: 'Space Grotesk',
    isDark: true,
    swatch: ['#111827', '#22D3EE', '#A3E635'],
    palette: {
      id: 'pixel-sig',
      name: 'Signature',
      primary: '#111827',
      secondary: '#1F2937',
      accent: '#22D3EE',
      ink: '#F8FAFC',
      surface: 'rgba(34,211,238,0.12)',
      surfaceAlt: '#0F172A',
      muted: 'rgba(203,213,225,0.84)',
      badgeBg: '#A3E635',
      badgeText: '#0F172A',
    },
  },
  {
    id: 'all-star',
    name: 'All-Star Arena',
    tagline: 'Crisp varsity stripes & metallic gold star crest',
    category: 'Sports & Tech',
    defaultFrame: 'badge',
    defaultFontDisplay: 'Space Grotesk',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: true,
    swatch: ['#0F2942', '#DC2626', '#FBBF24'],
    palette: {
      id: 'allstar-sig',
      name: 'Signature',
      primary: '#0F2942',
      secondary: '#1D4ED8',
      accent: '#FBBF24',
      ink: '#FFFFFF',
      surface: 'rgba(255,255,255,0.12)',
      surfaceAlt: '#1E3A5F',
      muted: 'rgba(219,234,254,0.84)',
      badgeBg: '#DC2626',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'mermaid-pearl',
    name: 'Coral & Pearl',
    tagline: 'Iridescent lagoon shimmer with scalloped scales',
    category: 'Playful',
    defaultFrame: 'scallop',
    defaultFontDisplay: 'Baloo 2',
    defaultFontBody: 'Quicksand',
    isDark: false,
    swatch: ['#E0F2FE', '#C4B5FD', '#FB7185'],
    palette: {
      id: 'mermaid-sig',
      name: 'Signature',
      primary: '#F0FDFA',
      secondary: '#A78BFA',
      accent: '#0D9488',
      ink: '#1E2942',
      surface: 'rgba(255,255,255,0.86)',
      surfaceAlt: '#EDE9FE',
      muted: '#4C657A',
      badgeBg: '#FB7185',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'builder-zone',
    name: 'Builder Zone',
    tagline: 'Blueprint sky, crisp hazard edge & geometric gears',
    category: 'Adventure',
    defaultFrame: 'squircle',
    defaultFontDisplay: 'Space Grotesk',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#F8FAFC', '#F59E0B', '#1E293B'],
    palette: {
      id: 'builder-sig',
      name: 'Signature',
      primary: '#EFF6FF',
      secondary: '#1E293B',
      accent: '#F59E0B',
      ink: '#0F172A',
      surface: '#FFFFFF',
      surfaceAlt: '#FEF3C7',
      muted: '#475569',
      badgeBg: '#F59E0B',
      badgeText: '#0F172A',
    },
  },
  {
    id: 'picnic-gingham',
    name: 'Picnic Gingham',
    tagline: 'Korean-style pastel check border & cream card',
    category: 'Classic',
    defaultFrame: 'heart',
    defaultFontDisplay: 'Baloo 2',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#FEF3C7', '#86EFAC', '#EA580C'],
    palette: {
      id: 'gingham-sig',
      name: 'Signature',
      primary: '#FFFDF7',
      secondary: '#FDE68A',
      accent: '#D97706',
      ink: '#451A03',
      surface: '#FFFFFF',
      surfaceAlt: '#FEF9C3',
      muted: '#785A3D',
      badgeBg: '#EA580C',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'holo-prism',
    name: 'Holo Prism',
    tagline: 'Iridescent lilac-aqua glassmorphic studio shine',
    category: 'Modern',
    defaultFrame: 'squircle',
    defaultFontDisplay: 'Plus Jakarta Sans',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#E0E7FF', '#FBCFE8', '#99F6E4'],
    palette: {
      id: 'holo-sig',
      name: 'Signature',
      primary: '#F5F3FF',
      secondary: '#6366F1',
      accent: '#EC4899',
      ink: '#1E1B4B',
      surface: 'rgba(255,255,255,0.78)',
      surfaceAlt: '#E0F2FE',
      muted: '#5B567D',
      badgeBg: '#1E1B4B',
      badgeText: '#F0ABFC',
    },
  },
  {
    id: 'classic-crest',
    name: 'Academic Crest',
    tagline: 'Timeless ivory & navy gold-bordered school label',
    category: 'Classic',
    defaultFrame: 'badge',
    defaultFontDisplay: 'Playfair Display',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FDFCF7', '#1E3A5F', '#B4883E'],
    palette: {
      id: 'crest-sig',
      name: 'Signature',
      primary: '#FDFBF5',
      secondary: '#1E3A5F',
      accent: '#B4883E',
      ink: '#14243B',
      surface: '#FFFFFF',
      surfaceAlt: '#F3EFE4',
      muted: '#5B6778',
      badgeBg: '#1E3A5F',
      badgeText: '#FEF3C7',
    },
  },
  {
    id: 'scholar-ledger',
    name: 'Scholar Ledger',
    tagline: 'Clean index-card rules made for bulk school sets',
    category: 'Classic',
    defaultFrame: 'rounded',
    defaultFontDisplay: 'Plus Jakarta Sans',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFFFFF', '#BE123C', '#2563EB'],
    palette: {
      id: 'ledger-sig',
      name: 'Signature',
      primary: '#FFFDFB',
      secondary: '#BE123C',
      accent: '#2563EB',
      ink: '#1E293B',
      surface: 'rgba(241,245,249,0.72)',
      surfaceAlt: '#FEE2E2',
      muted: '#64748B',
      badgeBg: '#BE123C',
      badgeText: '#FFFFFF',
    },
  },
  {
    id: 'ribbon-banner',
    name: 'Heritage Ribbon',
    tagline: 'Deep emerald header ribbon & stitched cream card',
    category: 'Classic',
    defaultFrame: 'rounded',
    defaultFontDisplay: 'Playfair Display',
    defaultFontBody: 'Nunito',
    isDark: false,
    swatch: ['#14532D', '#D97706', '#FEFCE8'],
    palette: {
      id: 'ribbon-sig',
      name: 'Signature',
      primary: '#FFFDF5',
      secondary: '#14532D',
      accent: '#D97706',
      ink: '#183222',
      surface: '#FFFFFF',
      surfaceAlt: '#ECFDF5',
      muted: '#4D6B57',
      badgeBg: '#14532D',
      badgeText: '#FEF3C7',
    },
  },
  {
    id: 'clean-typo',
    name: 'Swiss Label',
    tagline: 'Ultra-crisp monochrome & accent rule (laser ready)',
    category: 'Modern',
    defaultFrame: 'rounded',
    defaultFontDisplay: 'Space Grotesk',
    defaultFontBody: 'Plus Jakarta Sans',
    isDark: false,
    swatch: ['#FFFFFF', '#0F172A', '#4F46E5'],
    palette: {
      id: 'swiss-sig',
      name: 'Signature',
      primary: '#FFFFFF',
      secondary: '#0F172A',
      accent: '#4F46E5',
      ink: '#0F172A',
      surface: '#F8FAFC',
      surfaceAlt: '#F1F5F9',
      muted: '#64748B',
      badgeBg: '#0F172A',
      badgeText: '#FFFFFF',
    },
  },
];

export const PALETTE_OVERRIDES: PaletteOverride[] = [
  {
    id: 'berry-pop',
    name: 'Berry Pop',
    primary: '#FFF5F7',
    secondary: '#E11D48',
    accent: '#7C3AED',
    ink: '#3B0F26',
    surface: 'rgba(255,255,255,0.9)',
    surfaceAlt: '#FFE4E6',
    muted: '#7D4B61',
    badgeBg: '#E11D48',
    badgeText: '#FFFFFF',
  },
  {
    id: 'sunny-sky',
    name: 'Sunny Sky',
    primary: '#F0F9FF',
    secondary: '#0284C7',
    accent: '#F59E0B',
    ink: '#0C3559',
    surface: 'rgba(255,255,255,0.9)',
    surfaceAlt: '#E0F2FE',
    muted: '#476A8A',
    badgeBg: '#F59E0B',
    badgeText: '#0C3559',
  },
  {
    id: 'matcha-cream',
    name: 'Matcha Cream',
    primary: '#F5F7F0',
    secondary: '#4D7C0F',
    accent: '#D97706',
    ink: '#243514',
    surface: 'rgba(255,255,255,0.88)',
    surfaceAlt: '#ECFCCB',
    muted: '#576847',
    badgeBg: '#4D7C0F',
    badgeText: '#FFFFFF',
  },
  {
    id: 'lavender-mist',
    name: 'Lavender Mist',
    primary: '#F5F3FF',
    secondary: '#7C3AED',
    accent: '#EC4899',
    ink: '#2E1065',
    surface: 'rgba(255,255,255,0.9)',
    surfaceAlt: '#EDE9FE',
    muted: '#66538A',
    badgeBg: '#7C3AED',
    badgeText: '#FFFFFF',
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    primary: '#0F172A',
    secondary: '#334155',
    accent: '#F59E0B',
    ink: '#F8FAFC',
    surface: 'rgba(255,255,255,0.1)',
    surfaceAlt: '#1E293B',
    muted: 'rgba(203,213,225,0.82)',
    badgeBg: '#F59E0B',
    badgeText: '#0F172A',
  },
  {
    id: 'coral-peach',
    name: 'Coral Peach',
    primary: '#FFF7ED',
    secondary: '#EA580C',
    accent: '#0D9488',
    ink: '#431407',
    surface: 'rgba(255,255,255,0.9)',
    surfaceAlt: '#FFEDD5',
    muted: '#7C4F38',
    badgeBg: '#EA580C',
    badgeText: '#FFFFFF',
  },
];

export const LABEL_SIZE_PRESETS: LabelSizePreset[] = [
  { id: 'notebook-std', name: 'Standard Notebook', subtitle: '90 × 50 mm • Global classic', widthMm: 90, heightMm: 50, cornerRadiusMm: 4 },
  { id: 'book-compact', name: 'Compact Book Slip', subtitle: '80 × 45 mm • High yield', widthMm: 80, heightMm: 45, cornerRadiusMm: 3.5 },
  { id: 'binder-lg', name: 'Large Binder / Folder', subtitle: '100 × 60 mm • Generous room', widthMm: 100, heightMm: 60, cornerRadiusMm: 5 },
  { id: 'mini-box', name: 'Pencil Box / Bottle', subtitle: '65 × 30 mm • Slim waterproof', widthMm: 65, heightMm: 30, cornerRadiusMm: 3 },
  { id: 'square-sticker', name: 'Square Sticker', subtitle: '60 × 60 mm • Lunchbox & gear', widthMm: 60, heightMm: 60, cornerRadiusMm: 6 },
  { id: 'round-badge', name: 'Round Badge Sticker', subtitle: '55 mm circle • Die-cut', widthMm: 55, heightMm: 55, cornerRadiusMm: 27.5, isRound: true },
  { id: 'avery-5160', name: 'Avery 5160 / US 30-up', subtitle: '66.7 × 25.4 mm • 2.625×1 in', widthMm: 66.675, heightMm: 25.4, cornerRadiusMm: 2 },
  { id: 'us-3x2', name: 'US Name Badge (3×2 in)', subtitle: '76.2 × 50.8 mm • Standard', widthMm: 76.2, heightMm: 50.8, cornerRadiusMm: 4 },
  { id: 'custom', name: 'Custom Exact Size', subtitle: 'Any mm / cm / inch', widthMm: 90, heightMm: 50, cornerRadiusMm: 4 },
];

export const SHEET_SIZE_PRESETS: SheetSizePreset[] = [
  { id: 'a4', name: 'A4 Sheet', group: 'Home / Office', subtitle: '210 × 297 mm • Worldwide', widthMm: 210, heightMm: 297 },
  { id: 'letter', name: 'US Letter', group: 'Home / Office', subtitle: '215.9 × 279.4 mm • 8.5×11 in', widthMm: 215.9, heightMm: 279.4 },
  { id: 'legal', name: 'US Legal', group: 'Home / Office', subtitle: '215.9 × 355.6 mm • 8.5×14 in', widthMm: 215.9, heightMm: 355.6 },
  { id: 'a5', name: 'A5 Half-Sheet', group: 'Home / Office', subtitle: '148 × 210 mm • Compact pack', widthMm: 148, heightMm: 210 },
  { id: '12x18', name: '12 × 18 in (Studio)', group: 'Print Studio', subtitle: '304.8 × 457.2 mm • #1 sticker press', widthMm: 304.8, heightMm: 457.2 },
  { id: 'sra3', name: 'SRA3 Digital Press', group: 'Print Studio', subtitle: '320 × 450 mm • Commercial bleed', widthMm: 320, heightMm: 450 },
  { id: 'a3', name: 'A3 Print Shop', group: 'Print Studio', subtitle: '297 × 420 mm • Double A4', widthMm: 297, heightMm: 420 },
  { id: '13x19', name: '13 × 19 in (A3+)', group: 'Print Studio', subtitle: '329 × 483 mm • Super B photo', widthMm: 329, heightMm: 483 },
  { id: '4x6', name: '4 × 6 in Photo', group: 'Photo Kiosk', subtitle: '101.6 × 152.4 mm • Kiosk / mini', widthMm: 101.6, heightMm: 152.4 },
  { id: '5x7', name: '5 × 7 in Photo', group: 'Photo Kiosk', subtitle: '127 × 177.8 mm • Glossy sheet', widthMm: 127, heightMm: 177.8 },
  { id: 'custom', name: 'Custom Sheet Size', group: 'Custom', subtitle: 'Any mm / cm / inch', widthMm: 210, heightMm: 297 },
];

export const PHOTO_STYLES: { id: PhotoStyle; label: string; desc: string }[] = [
  { id: 'original', label: 'Original Photo', desc: 'Your kid’s photo as it is' },
  { id: 'sticker-pop', label: 'Vinyl Pop', desc: 'Crisp vibrant die-cut portrait' },
  { id: 'cartoon', label: 'Pop Cartoon', desc: 'Smooth cel-shaded comic look' },
  { id: 'watercolor', label: 'Storybook', desc: 'Soft pastel painted portrait' },
  { id: 'sketch', label: 'Pencil Sketch', desc: 'Hand-drawn graphite art' },
];

export const FRAME_SHAPES: { id: FrameShape; label: string }[] = [
  { id: 'circle', label: 'Circle' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'scallop', label: 'Scallop' },
  { id: 'arch', label: 'Arch' },
  { id: 'badge', label: 'Shield' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'heart', label: 'Heart' },
];

export const FONT_OPTIONS = [
  { id: 'template', label: 'Template Default' },
  { id: 'Fredoka', label: 'Fredoka (Playful)' },
  { id: 'Baloo 2', label: 'Baloo 2 (Bouncy)' },
  { id: 'Nunito', label: 'Nunito (Warm)' },
  { id: 'Quicksand', label: 'Quicksand (Soft)' },
  { id: 'Plus Jakarta Sans', label: 'Jakarta Sans (Clean)' },
  { id: 'Space Grotesk', label: 'Space Grotesk (Geo)' },
  { id: 'Playfair Display', label: 'Playfair (Classic)' },
];

export const LOCALE_LABELS: Record<
  'intl' | 'in' | 'uk' | 'us',
  { classLabel: string; sectionLabel: string; rollLabel: string; subjectLabel: string; phoneLabel: string }
> = {
  intl: { classLabel: 'CLASS', sectionLabel: 'SEC', rollLabel: 'ID', subjectLabel: 'SUBJECT', phoneLabel: 'TEL' },
  in: { classLabel: 'CLASS', sectionLabel: 'SEC', rollLabel: 'ROLL', subjectLabel: 'SUB', phoneLabel: 'PH' },
  uk: { classLabel: 'YEAR', sectionLabel: 'HOUSE', rollLabel: 'NO.', subjectLabel: 'SUBJECT', phoneLabel: 'TEL' },
  us: { classLabel: 'GRADE', sectionLabel: 'ROOM', rollLabel: 'ID #', subjectLabel: 'SUBJECT', phoneLabel: 'TEL' },
};

// Generates crisp, joyful illustrated SVG kid avatars encoded as data URLs so parents
// can preview every template and photo look immediately before uploading a photo.
function makeSampleAvatarSvg(variant: 'navami' | 'vihan' | 'abhinav'): string {
  if (variant === 'navami') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#DBEAFE"/>
          <stop offset="100%" stop-color="#FCE7F3"/>
        </linearGradient>
        <linearGradient id="shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F472B6"/>
          <stop offset="100%" stop-color="#DB2777"/>
        </linearGradient>
      </defs>
      <rect width="420" height="420" fill="url(#bg)"/>
      <circle cx="80" cy="86" r="46" fill="#FFFFFF" opacity="0.5"/>
      <circle cx="350" cy="108" r="32" fill="#FDE68A" opacity="0.65"/>
      <circle cx="340" cy="340" r="52" fill="#BAE6FD" opacity="0.55"/>
      <!-- Pigtails -->
      <circle cx="116" cy="195" r="54" fill="#3B2418"/>
      <circle cx="304" cy="195" r="54" fill="#3B2418"/>
      <circle cx="136" cy="176" r="14" fill="#FBBF24"/>
      <circle cx="284" cy="176" r="14" fill="#FBBF24"/>
      <!-- Shoulders / Overall -->
      <path d="M98 420 C106 326 148 292 210 292 C272 292 314 326 322 420 Z" fill="url(#shirt)"/>
      <path d="M164 298 L210 340 L256 298 L256 420 L164 420 Z" fill="#FFFFFF" opacity="0.92"/>
      <circle cx="210" cy="364" r="12" fill="#FBBF24"/>
      <!-- Neck -->
      <rect x="190" y="256" width="40" height="54" rx="18" fill="#E9B491"/>
      <!-- Ears -->
      <circle cx="128" cy="204" r="20" fill="#E9B491"/>
      <circle cx="292" cy="204" r="20" fill="#E9B491"/>
      <!-- Hair base -->
      <path d="M120 198 C118 112 158 84 210 84 C262 84 302 112 300 198 C286 150 248 134 210 138 C172 134 134 150 120 198 Z" fill="#3B2418"/>
      <!-- Face -->
      <ellipse cx="210" cy="196" rx="84" ry="90" fill="#F3C5A3"/>
      <!-- Bangs -->
      <path d="M124 186 C132 116 172 90 210 90 C252 90 288 118 296 186 C272 142 246 138 228 156 C210 132 178 134 154 156 C140 144 130 162 124 186 Z" fill="#3B2418"/>
      <!-- Rosy cheeks -->
      <ellipse cx="154" cy="218" rx="18" ry="11" fill="#F472B6" opacity="0.45"/>
      <ellipse cx="266" cy="218" rx="18" ry="11" fill="#F472B6" opacity="0.45"/>
      <!-- Eyebrows -->
      <path d="M156 174 Q174 164 190 172" stroke="#3B2418" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M230 172 Q246 164 264 174" stroke="#3B2418" stroke-width="6" fill="none" stroke-linecap="round"/>
      <!-- Big joyful eyes -->
      <ellipse cx="174" cy="198" rx="14" ry="16" fill="#231815"/>
      <ellipse cx="246" cy="198" rx="14" ry="16" fill="#231815"/>
      <circle cx="179" cy="192" r="5" fill="#FFFFFF"/>
      <circle cx="251" cy="192" r="5" fill="#FFFFFF"/>
      <circle cx="169" cy="204" r="2.5" fill="#FFFFFF"/>
      <circle cx="241" cy="204" r="2.5" fill="#FFFFFF"/>
      <!-- Nose -->
      <ellipse cx="210" cy="214" rx="6" ry="4" fill="#DC9F7A"/>
      <!-- Smile -->
      <path d="M178 234 Q210 264 242 234" stroke="#7C2D12" stroke-width="5.5" fill="#FFFFFF" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Hair clips -->
      <rect x="148" y="132" width="22" height="9" rx="4.5" transform="rotate(-18 148 132)" fill="#F43F5E"/>
      <rect x="252" y="128" width="22" height="9" rx="4.5" transform="rotate(18 252 128)" fill="#38BDF8"/>
    </svg>`;
  }
  if (variant === 'vihan') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FEF3C7"/>
          <stop offset="100%" stop-color="#CCFBF1"/>
        </linearGradient>
      </defs>
      <rect width="420" height="420" fill="url(#bg)"/>
      <circle cx="76" cy="316" r="56" fill="#99F6E4" opacity="0.55"/>
      <circle cx="348" cy="84" r="46" fill="#FDE68A" opacity="0.7"/>
      <!-- Hoodie -->
      <path d="M90 420 C100 326 146 290 210 290 C274 290 320 326 330 420 Z" fill="#1D4ED8"/>
      <path d="M150 294 Q210 342 270 294 L270 330 Q210 374 150 330 Z" fill="#3B82F6"/>
      <path d="M180 340 L180 398 M240 340 L240 398" stroke="#FBBF24" stroke-width="6" stroke-linecap="round"/>
      <!-- Neck -->
      <rect x="190" y="256" width="40" height="52" rx="18" fill="#C98A63"/>
      <!-- Ears -->
      <circle cx="126" cy="202" r="20" fill="#C98A63"/>
      <circle cx="294" cy="202" r="20" fill="#C98A63"/>
      <!-- Face -->
      <ellipse cx="210" cy="198" rx="84" ry="88" fill="#D59A73"/>
      <!-- Spiky playful hair -->
      <path d="M124 192 C116 124 154 88 202 80 L218 62 L228 84 C264 78 294 106 300 144 C308 164 300 184 296 196 C276 150 246 130 212 136 C174 132 146 152 124 192 Z" fill="#1C1917"/>
      <!-- Cool round glasses -->
      <circle cx="174" cy="198" r="27" fill="rgba(255,255,255,0.28)" stroke="#1E293B" stroke-width="6"/>
      <circle cx="246" cy="198" r="27" fill="rgba(255,255,255,0.28)" stroke="#1E293B" stroke-width="6"/>
      <path d="M201 196 Q210 190 219 196" stroke="#1E293B" stroke-width="6" fill="none"/>
      <!-- Eyes -->
      <ellipse cx="174" cy="200" rx="11" ry="13" fill="#1C1917"/>
      <ellipse cx="246" cy="200" rx="11" ry="13" fill="#1C1917"/>
      <circle cx="178" cy="194" r="4" fill="#FFFFFF"/>
      <circle cx="250" cy="194" r="4" fill="#FFFFFF"/>
      <!-- Cheeks -->
      <ellipse cx="152" cy="224" rx="14" ry="8" fill="#FB7185" opacity="0.35"/>
      <ellipse cx="268" cy="224" rx="14" ry="8" fill="#FB7185" opacity="0.35"/>
      <!-- Nose -->
      <ellipse cx="210" cy="218" rx="6" ry="4.5" fill="#B5754F"/>
      <!-- Smile -->
      <path d="M180 240 Q210 264 240 240" stroke="#451A03" stroke-width="5.5" fill="none" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#DCFCE7"/>
        <stop offset="100%" stop-color="#E0E7FF"/>
      </linearGradient>
    </defs>
    <rect width="420" height="420" fill="url(#bg)"/>
    <circle cx="344" cy="316" r="56" fill="#C7D2FE" opacity="0.65"/>
    <circle cx="72" cy="86" r="42" fill="#BBF7D0" opacity="0.8"/>
    <!-- Sweater -->
    <path d="M94 420 C104 328 148 294 210 294 C272 294 316 328 326 420 Z" fill="#10B981"/>
    <rect x="94" y="348" width="232" height="22" fill="#FDE047"/>
    <!-- Neck -->
    <rect x="190" y="256" width="40" height="52" rx="18" fill="#E8B99B"/>
    <!-- Ears -->
    <circle cx="126" cy="202" r="20" fill="#E8B99B"/>
    <circle cx="294" cy="202" r="20" fill="#E8B99B"/>
    <!-- Curly hair clouds -->
    <g fill="#7C3F1C">
      <circle cx="146" cy="134" r="38"/>
      <circle cx="192" cy="106" r="42"/>
      <circle cx="242" cy="108" r="42"/>
      <circle cx="282" cy="138" r="38"/>
      <circle cx="124" cy="176" r="28"/>
      <circle cx="296" cy="176" r="28"/>
    </g>
    <!-- Face -->
    <ellipse cx="210" cy="198" rx="84" ry="88" fill="#F4CCAF"/>
    <!-- Freckles -->
    <g fill="#C8825D" opacity="0.6">
      <circle cx="152" cy="218" r="2.8"/><circle cx="162" cy="224" r="2.4"/><circle cx="144" cy="225" r="2.2"/>
      <circle cx="268" cy="218" r="2.8"/><circle cx="258" cy="224" r="2.4"/><circle cx="276" cy="225" r="2.2"/>
    </g>
    <!-- Eyes -->
    <ellipse cx="174" cy="196" rx="12" ry="14" fill="#1E293B"/>
    <ellipse cx="246" cy="196" rx="12" ry="14" fill="#1E293B"/>
    <circle cx="178" cy="190" r="4.5" fill="#FFFFFF"/>
    <circle cx="250" cy="190" r="4.5" fill="#FFFFFF"/>
    <path d="M158 172 Q174 162 190 170" stroke="#7C3F1C" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M230 170 Q246 162 262 172" stroke="#7C3F1C" stroke-width="5" fill="none" stroke-linecap="round"/>
    <!-- Cheeks -->
    <ellipse cx="154" cy="220" rx="15" ry="9" fill="#FB7185" opacity="0.34"/>
    <ellipse cx="266" cy="220" rx="15" ry="9" fill="#FB7185" opacity="0.34"/>
    <!-- Nose -->
    <ellipse cx="210" cy="215" rx="6" ry="4" fill="#D59B78"/>
    <!-- Happy grin -->
    <path d="M180 236 Q210 264 240 236 Z" fill="#FFFFFF" stroke="#7C2D12" stroke-width="4.5" stroke-linejoin="round"/>
  </svg>`;
}

export const SAMPLE_AVATARS = [
  {
    id: 'navami',
    label: 'Navami',
    dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(makeSampleAvatarSvg('navami'))}`,
  },
  {
    id: 'vihan',
    label: 'Vihan',
    dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(makeSampleAvatarSvg('vihan'))}`,
  },
  {
    id: 'abhinav',
    label: 'Abhinav',
    dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(makeSampleAvatarSvg('abhinav'))}`,
  },
];

export const DEFAULT_PROJECT: ProjectState = {
  templateId: 'pastel-rainbow',
  paletteId: 'template',
  customPalette: null,
  patternMode: 'auto',
  fontOverride: 'template',
  photo: {
    dataUrl: SAMPLE_AVATARS[0].dataUrl,
    sourceName: 'Sample — Navami (upload your photo!)',
    style: 'original',
    outlineStrength: 45,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
    zoom: 1.04,
    panX: 0,
    panY: 0,
    rotation: 0,
    frame: 'scallop',
    stickerBorder: 6,
    backdropColor: '#FFFFFF',
    flipX: false,
  },
  fields: {
    name: 'Dhwani',
    className: 'Grade 3',
    section: 'A',
    rollNo: '14',
    school: 'Greenfield International School',
    subject: 'Mathematics',
    phone: '+1 555-0194',
    year: '2027',
    customLine: '',
    classLabel: 'CLASS',
    sectionLabel: 'SEC',
    rollLabel: 'ID',
    subjectLabel: 'SUBJECT',
    phoneLabel: 'TEL',
    extraLabel: 'HOUSE',
    extraValue: '',
    showExtra: false,
    subjectMode: 'blank',
    subjectList: 'Mathematics, English, Science, History, Geography, Art & Craft, Music, Computer, Reading, Sports',
    showPhoto: true,
    showClass: true,
    showSection: true,
    showRollNo: true,
    showSchool: true,
    showSubject: true,
    showPhone: false,
    showYear: false,
    showQr: false,
    qrMode: 'standard',
    qrCustomValue: '',
    fieldOrder: 'standard',
    labelLocale: 'intl',
    fieldStyle: {
      chipStyle: 'card',
      chipLayout: 'row',
      chipCorners: 'rounded',
      captionColor: 'muted',
      showCaptions: true,
      uppercaseCaptions: true,
      showSeparator: true,
      metaOrder: ['class', 'section', 'roll'],
      valueScale: 100,
    },
  },
  sibling: {
    enabled: false,
    name: 'Arjun Patel',
    className: 'Grade 5',
    section: 'B',
    rollNo: '07',
    school: 'Greenfield International School',
    templateId: 'bauhaus',
    photoDataUrl: SAMPLE_AVATARS[1].dataUrl,
    photoSourceName: 'Sample — Vihan',
  },
  sheet: {
    presetId: '12x18',
    customWidth: 304.8,
    customHeight: 457.2,
    customUnit: 'in',
    orientation: 'auto',
    labelPresetId: 'notebook-std',
    labelWidth: 90,
    labelHeight: 50,
    labelUnit: 'mm',
    cornerRadiusMm: 4,
    isRoundLabel: false,
    marginTopMm: 5,
    marginBottomMm: 7,
    marginLeftMm: 5,
    marginRightMm: 5,
    gapXMm: 2,
    gapYMm: 2,
    bleedMm: 1.5,
    autoPack: true,
    manualCols: 3,
    manualRows: 6,
    showCropMarks: true,
    showCutLine: true,
    showBleedGuide: false,
    showStudioFooter: true,
    showRuler: true,
    whiteSheetBg: true,
    centerGrid: true,
    comboMode: false,
    dpi: 300,
    copiesMode: 'fill-sheet',
  },
};

export function resolveTemplate(templateId: string): TemplateConfig {
  return TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];
}

export function resolvePalette(
  template: TemplateConfig,
  paletteId: string,
  customPalette?: PaletteOverride | null
): PaletteOverride {
  if (paletteId === 'photo-match' && customPalette) return customPalette;
  if (paletteId === 'template') return template.palette;
  return PALETTE_OVERRIDES.find((p) => p.id === paletteId) ?? template.palette;
}
