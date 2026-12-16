export type PanelKey = 'color' | 'material' | 'visor' | 'logo';

export type ShellColorId =
  | 'obsidian'
  | 'ivory'
  | 'slate'
  | 'british'
  | 'oxblood'
  | 'navy';

export type MaterialId = 'gloss' | 'matte' | 'brushed' | 'carbon';

export type VisorId = 'smoked' | 'clear' | 'amber' | 'chrome' | 'none';

export type LogoId = 'crest' | 'monogram' | 'stripe' | 'none';

export type HelmetSizeId = 'S' | 'M' | 'L' | 'XL';

export interface ShellColorOption {
  id: ShellColorId;
  label: string;
  hi: string;
  mid: string;
  lo: string;
}

export interface MaterialOption {
  id: MaterialId;
  label: string;
}

export interface VisorOption {
  id: VisorId;
  label: string;
  swatchId: string;
  tintHex: string;
  opacity: number;
  metalness: number;
  roughness: number;
}

export interface LogoOption {
  id: LogoId;
  label: string;
}

export interface HelmetSizeOption {
  id: HelmetSizeId;
  label: string;
  cm: string;
}

export interface HelmetAnglePreset {
  id: string;
  label: string;
  azimuth: number; // radians around Y (0 = front +Z)
  polar: number; // radians from +Y
}

export interface HelmetBuildState {
  color: ShellColorId;
  material: MaterialId;
  visor: VisorId;
  logo: LogoId;
  monogram: string;
  size: HelmetSizeId;
}

export interface SavedReservation extends HelmetBuildState {
  referenceId: string;
  reservedAt: string;
}

export const DEFAULT_BUILD_STATE: HelmetBuildState = {
  color: 'obsidian',
  material: 'gloss',
  visor: 'smoked',
  logo: 'crest',
  monogram: 'AM',
  size: 'M',
};

export const COLOR_OPTIONS: ShellColorOption[] = [
  { id: 'obsidian', label: 'Obsidian Black', hi: '#4A4A4A', mid: '#1C1C1C', lo: '#0A0A0A' },
  { id: 'ivory', label: 'Warm Ivory', hi: '#FFFFFF', mid: '#EFEAE0', lo: '#CBC3B4' },
  { id: 'slate', label: 'Slate Grey', hi: '#7B8084', mid: '#525659', lo: '#2E3133' },
  { id: 'british', label: 'British Green', hi: '#3C5B49', mid: '#21382B', lo: '#111F17' },
  { id: 'oxblood', label: 'Oxblood', hi: '#82383E', mid: '#5A1F24', lo: '#330F12' },
  { id: 'navy', label: 'Classic Navy', hi: '#3B4B62', mid: '#1D2939', lo: '#0E151E' },
];

export const MATERIAL_OPTIONS: MaterialOption[] = [
  { id: 'gloss', label: 'Gloss Lacquer' },
  { id: 'matte', label: 'Matte Satin' },
  { id: 'brushed', label: 'Brushed Alloy' },
  { id: 'carbon', label: 'Carbon Weave' },
];

export const VISOR_OPTIONS: VisorOption[] = [
  {
    id: 'smoked',
    label: 'Smoked',
    swatchId: 'url(#swatchVisorSmoked)',
    tintHex: '#23282C',
    opacity: 0.72,
    metalness: 0.1,
    roughness: 0.06,
  },
  {
    id: 'clear',
    label: 'Clear',
    swatchId: 'url(#swatchVisorClear)',
    tintHex: '#EAF1F5',
    opacity: 0.28,
    metalness: 0.05,
    roughness: 0.04,
  },
  {
    id: 'amber',
    label: 'Amber',
    swatchId: 'url(#swatchVisorAmber)',
    tintHex: '#D9822B',
    opacity: 0.56,
    metalness: 0.08,
    roughness: 0.06,
  },
  {
    id: 'chrome',
    label: 'Chrome Mirror',
    swatchId: 'url(#swatchVisorChrome)',
    tintHex: '#DCE2E6',
    opacity: 0.94,
    metalness: 0.95,
    roughness: 0.05,
  },
  {
    id: 'none',
    label: 'No Visor',
    swatchId: 'none',
    tintHex: '#FFFFFF',
    opacity: 0,
    metalness: 0,
    roughness: 0,
  },
];

export const LOGO_OPTIONS: LogoOption[] = [
  { id: 'crest', label: 'Atelier Crest' },
  { id: 'monogram', label: 'Monogram' },
  { id: 'stripe', label: 'Heritage Stripe' },
  { id: 'none', label: 'Clean Shell' },
];

export const HELMET_SIZES: HelmetSizeOption[] = [
  { id: 'S', label: 'Small', cm: '55–56 cm' },
  { id: 'M', label: 'Medium', cm: '57–58 cm' },
  { id: 'L', label: 'Large', cm: '59–60 cm' },
  { id: 'XL', label: 'X-Large', cm: '61–62 cm' },
];

export const PANEL_TITLES: Record<PanelKey, string> = {
  color: 'Shell Color',
  material: 'Shell Material',
  visor: 'Visor Shield',
  logo: 'Side Emblem',
};

export const HELMET_ANGLES: HelmetAnglePreset[] = [
  { id: 'front', label: '360° · Front', azimuth: 0, polar: 1.44 },
  { id: 'quarter-right', label: '360° · 3/4 Right', azimuth: 0.68, polar: 1.40 },
  { id: 'side-right', label: '360° · Right Side', azimuth: Math.PI / 2, polar: 1.45 },
  { id: 'back', label: '360° · Back', azimuth: Math.PI, polar: 1.42 },
  { id: 'side-left', label: '360° · Left Side', azimuth: -Math.PI / 2, polar: 1.45 },
  { id: 'quarter-left', label: '360° · 3/4 Left', azimuth: -0.68, polar: 1.40 },
];
