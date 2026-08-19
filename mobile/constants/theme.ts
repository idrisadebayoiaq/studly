/** Studly semantic theme tokens — five curated palettes, light/dark/system. */

import tokenTable from './theme-tokens.json';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ThemePalette =
  | 'academicBlue'
  | 'indigoStudy'
  | 'emeraldGrowth'
  | 'amberEnergy'
  | 'roseCalm';

export type ThemeColors = {
  primary: string;
  primaryHover: string;
  primaryMuted: string;
  onPrimary: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  focus: string;
  success: string;
  onSuccess: string;
  warning: string;
  onWarning: string;
  error: string;
  onError: string;
  info: string;
  onInfo: string;
  overlay: string;
  tabBar: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  white: string;
  black: string;
  cardShadow: string;
  /** Alias of secondary — avatar/illustration accents */
  primaryLight: string;
  /** Alias of primaryHover */
  primaryDark: string;
  /** Alias of primaryMuted — selected/emphasis surfaces */
  surfaceSecondary: string;
};

type TokenSet = Omit<ThemeColors, 'primaryLight' | 'primaryDark' | 'surfaceSecondary'>;

const PALETTES = tokenTable as Record<ThemePalette, { light: TokenSet; dark: TokenSet }>;

function toThemeColors(tokens: TokenSet): ThemeColors {
  return {
    ...tokens,
    primaryLight: tokens.secondary,
    primaryDark: tokens.primaryHover,
    surfaceSecondary: tokens.primaryMuted,
  };
}

export const PALETTE_OPTIONS: { id: ThemePalette; label: string; swatch: string }[] = [
  { id: 'academicBlue', label: 'Academic Blue', swatch: PALETTES.academicBlue.light.primary },
  { id: 'indigoStudy', label: 'Indigo Study', swatch: PALETTES.indigoStudy.light.primary },
  { id: 'emeraldGrowth', label: 'Emerald Growth', swatch: PALETTES.emeraldGrowth.light.primary },
  { id: 'amberEnergy', label: 'Amber Energy', swatch: PALETTES.amberEnergy.light.primary },
  { id: 'roseCalm', label: 'Rose Calm', swatch: PALETTES.roseCalm.light.primary },
];

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
};

export type FontSizeKey = keyof typeof FontSize;
export type ScaledFontSize = Record<FontSizeKey, number>;

export type FontScalePreset = 'small' | 'moderate' | 'large' | 'extra_large';

export const FONT_SCALE_PRESETS: Record<FontScalePreset, number> = {
  small: 0.85,
  moderate: 1,
  large: 1.15,
  extra_large: 1.3,
};

export const FONT_SCALE_OPTIONS: { id: FontScalePreset; label: string; sample: string }[] = [
  { id: 'small', label: 'Small', sample: 'Compact text for more on screen' },
  { id: 'moderate', label: 'Moderate', sample: 'Default — balanced readability' },
  { id: 'large', label: 'Large', sample: 'Easier to read' },
  { id: 'extra_large', label: 'Extra large', sample: 'Maximum readability' },
];

export type TypeRole =
  | 'display'
  | 'screenTitle'
  | 'sectionTitle'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'numericMetric';

export type TypeStyle = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700' | '800';
};

const TYPE_ROLES: Record<TypeRole, { size: number; lineHeight: number; weight: TypeStyle['fontWeight'] }> = {
  display: { size: 32, lineHeight: 40, weight: '800' },
  screenTitle: { size: 22, lineHeight: 28, weight: '800' },
  sectionTitle: { size: 18, lineHeight: 24, weight: '700' },
  body: { size: 16, lineHeight: 24, weight: '400' },
  bodyStrong: { size: 16, lineHeight: 24, weight: '600' },
  label: { size: 14, lineHeight: 20, weight: '600' },
  caption: { size: 12, lineHeight: 16, weight: '500' },
  numericMetric: { size: 28, lineHeight: 34, weight: '800' },
};

export type ScaledTypography = Record<TypeRole, TypeStyle>;

export function scaleTypography(multiplier: number): ScaledTypography {
  return Object.fromEntries(
    Object.entries(TYPE_ROLES).map(([role, spec]) => [
      role,
      {
        fontSize: Math.round(spec.size * multiplier),
        lineHeight: Math.round(spec.lineHeight * multiplier),
        fontWeight: spec.weight,
      },
    ])
  ) as ScaledTypography;
}

export const Motion = {
  duration: { fast: 120, normal: 200, slow: 320 },
  easing: { standard: 'ease-in-out' as const, enter: 'ease-out' as const, exit: 'ease-in' as const },
};

export const Elevation = {
  none: { shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  card: { shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2 },
  raised: { shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 4 },
};

export const TouchTarget = {
  min: 44,
};

export const Layout = {
  contentMaxWidth: 720,
  breakpoint: { sm: 480, md: 768, lg: 1024 },
};

export function parseFontScale(stored: string | null | undefined): { preset: FontScalePreset | 'custom'; multiplier: number } {
  if (!stored || stored === 'moderate') return { preset: 'moderate', multiplier: 1 };
  if (stored.startsWith('custom:')) {
    const n = parseFloat(stored.slice(7));
    return { preset: 'custom', multiplier: Number.isFinite(n) ? Math.min(1.5, Math.max(0.8, n)) : 1 };
  }
  if (stored in FONT_SCALE_PRESETS) {
    return { preset: stored as FontScalePreset, multiplier: FONT_SCALE_PRESETS[stored as FontScalePreset] };
  }
  return { preset: 'moderate', multiplier: 1 };
}

export function scaleFontSizes(multiplier: number): ScaledFontSize {
  return Object.fromEntries(
    Object.entries(FontSize).map(([key, value]) => [key, Math.round(value * multiplier)])
  ) as ScaledFontSize;
}

export function resolveTheme(isDark: boolean, paletteId: ThemePalette = 'academicBlue'): ThemeColors {
  const pack = PALETTES[paletteId] ?? PALETTES.academicBlue;
  return toThemeColors(isDark ? pack.dark : pack.light);
}

export function parseThemePalette(stored: string | null | undefined): ThemePalette {
  if (stored && stored in PALETTES) return stored as ThemePalette;
  return 'academicBlue';
}

/** @deprecated use resolveTheme(false, 'academicBlue') */
export const LightTheme = resolveTheme(false, 'academicBlue');
/** @deprecated use resolveTheme(true, 'academicBlue') */
export const DarkTheme = resolveTheme(true, 'academicBlue');
/** @deprecated use useTheme().colors */
export const Colors = LightTheme;
