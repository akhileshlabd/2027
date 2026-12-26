export type Unit = 'mm' | 'cm' | 'in';

export type PhotoStyle =
  | 'original'
  | 'cartoon'
  | 'watercolor'
  | 'sketch'
  | 'sticker-pop';

export type FrameShape =
  | 'circle'
  | 'squircle'
  | 'rounded'
  | 'arch'
  | 'badge'
  | 'scallop'
  | 'heart'
  | 'hexagon'
  | 'polaroid';

export type TemplateId =
  | 'unicorn-castle'
  | 'monster-pop'
  | 'princess-fairy'
  | 'blush-brush'
  | 'study-doodle'
  | 'winter-frost'
  | 'unicorn-dream'
  | 'space-hero'
  | 'jungle-friends'
  | 'cosmic'
  | 'pastel-rainbow'
  | 'safari'
  | 'bauhaus'
  | 'ocean'
  | 'dino-meadow'
  | 'royal-botanical'
  | 'minimal-nordic'
  | 'pixel-arcade'
  | 'sakura-bloom'
  | 'comic-boom'
  | 'all-star'
  | 'mermaid-pearl'
  | 'builder-zone'
  | 'picnic-gingham'
  | 'holo-prism'
  | 'classic-crest'
  | 'scholar-ledger'
  | 'ribbon-banner'
  | 'clean-typo';

export type PatternMode = 'auto' | 'dots' | 'grid' | 'stars' | 'none';

export type SheetOrientation = 'auto' | 'portrait' | 'landscape';

export interface PaletteOverride {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  ink: string;
  surface: string;
  surfaceAlt: string;
  muted: string;
  badgeBg: string;
  badgeText: string;
}

export interface TemplateConfig {
  id: TemplateId;
  name: string;
  tagline: string;
  category: 'Signature' | 'Playful' | 'Modern' | 'Classic' | 'Adventure' | 'Sports & Tech';
  defaultFrame: FrameShape;
  defaultFontDisplay: string;
  defaultFontBody: string;
  isDark: boolean;
  palette: PaletteOverride;
  swatch: [string, string, string];
}

export interface PhotoSettings {
  dataUrl: string | null;
  sourceName: string;
  style: PhotoStyle;
  outlineStrength: number; // 0..100 (comic ink lines)
  brightness: number; // -40..40
  contrast: number; // -30..50
  saturation: number; // -40..60
  warmth: number; // -30..40
  zoom: number; // 0.65..2.8
  panX: number; // -100..100
  panY: number; // -100..100
  rotation: number; // -35..35
  frame: FrameShape;
  stickerBorder: number; // 0..14 px relative
  backdropColor: string;
  flipX: boolean;
}

export type MetaFieldKey = 'class' | 'section' | 'roll';

export type FieldChipStyle = 'card' | 'outline' | 'solid' | 'underline' | 'minimal';

export type FieldChipLayout = 'row' | 'inline' | 'stacked';

export type FieldChipCorners = 'sharp' | 'rounded' | 'pill';

export type FieldCaptionColor = 'muted' | 'accent' | 'ink';

export interface FieldStyleConfig {
  chipStyle: FieldChipStyle;
  chipLayout: FieldChipLayout;
  chipCorners: FieldChipCorners;
  captionColor: FieldCaptionColor;
  showCaptions: boolean;
  uppercaseCaptions: boolean;
  showSeparator: boolean;
  metaOrder: MetaFieldKey[];
  valueScale: number; // 80..130 (%)
}

export interface StudentFields {
  name: string;
  className: string;
  section: string;
  rollNo: string;
  school: string;
  subject: string;
  phone: string;
  year: string;
  customLine: string;
  // Fully customizable field label captions
  classLabel: string;
  sectionLabel: string;
  rollLabel: string;
  subjectLabel: string;
  phoneLabel: string;
  extraLabel: string;
  extraValue: string;
  showExtra: boolean;
  subjectMode: 'blank' | 'single' | 'list';
  subjectList: string;
  showPhoto: boolean;
  showClass: boolean;
  showSection: boolean;
  showRollNo: boolean;
  showSchool: boolean;
  showSubject: boolean;
  showPhone: boolean;
  showYear: boolean;
  showQr: boolean;
  qrMode: 'standard' | 'custom';
  qrCustomValue: string;
  fieldOrder: 'standard' | 'compact';
  labelLocale: 'intl' | 'in' | 'uk' | 'us';
  fieldStyle: FieldStyleConfig;
}

export interface LabelSizePreset {
  id: string;
  name: string;
  subtitle: string;
  widthMm: number;
  heightMm: number;
  cornerRadiusMm: number;
  isRound?: boolean;
}

export interface SheetSizePreset {
  id: string;
  name: string;
  group: 'Print Studio' | 'Home / Office' | 'Photo Kiosk' | 'Custom';
  subtitle: string;
  widthMm: number;
  heightMm: number;
}

export interface SheetSettings {
  presetId: string;
  customWidth: number;
  customHeight: number;
  customUnit: Unit;
  orientation: SheetOrientation;
  labelPresetId: string;
  labelWidth: number;
  labelHeight: number;
  labelUnit: Unit;
  cornerRadiusMm: number;
  isRoundLabel: boolean;
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  gapXMm: number;
  gapYMm: number;
  bleedMm: number;
  autoPack: boolean;
  manualCols: number;
  manualRows: number;
  showCropMarks: boolean;
  showCutLine: boolean;
  showBleedGuide: boolean;
  showStudioFooter: boolean;
  showRuler: boolean;
  whiteSheetBg: boolean;
  centerGrid: boolean;
  comboMode: boolean;
  dpi: 300 | 200 | 150;
  copiesMode: 'fill-sheet' | 'subject-list';
}

export interface SiblingProfile {
  enabled: boolean;
  name: string;
  className: string;
  section: string;
  rollNo: string;
  school: string;
  templateId: TemplateId | 'same';
  photoDataUrl: string | null;
  photoSourceName: string;
}

export type AppMode = 'individual' | 'bulk';

export interface BulkStudentRow {
  id: string;
  name: string;
  className: string;
  section: string;
  rollNo: string;
  school: string;
  subject: string;
  phone: string;
  year: string;
  extra: string;
  copies: number;
}

export interface BulkSettings {
  rows: BulkStudentRow[];
  defaultCopies: number;
  multiplyBySubjects: boolean;
  subjectList: string;
  useGlobalSchool: boolean;
  globalSchool: string;
  useGlobalYear: boolean;
  globalYear: string;
  rowSeparator: boolean;
}

export interface ProjectState {
  templateId: TemplateId;
  paletteId: string; // 'template' | 'photo-match' | palette override id
  customPalette: PaletteOverride | null;
  patternMode: PatternMode;
  fontOverride: string; // 'template' or font family
  photo: PhotoSettings;
  fields: StudentFields;
  sibling: SiblingProfile;
  sheet: SheetSettings;
}

export type LabelRegionKind = 'photo' | 'school' | 'name' | 'meta' | 'subject' | 'phone';

export interface LabelHitBox {
  region: LabelRegionKind;
  x: number; // fraction 0..1 of canvas width
  y: number; // fraction 0..1 of canvas height
  w: number;
  h: number;
}

export interface ComputedLayout {
  sheetW: number; // mm (after orientation)
  sheetH: number; // mm
  orientationUsed: 'portrait' | 'landscape';
  labelW: number; // mm (trim)
  labelH: number; // mm
  bleedMm: number;
  cellW: number; // labelW + 2*bleed
  cellH: number; // labelH + 2*bleed
  cols: number;
  rows: number;
  count: number;
  gapX: number;
  gapY: number;
  startX: number; // trim origin X of first col
  startY: number; // trim origin Y of first row
  efficiencyPct: number;
  fits: boolean;
}
