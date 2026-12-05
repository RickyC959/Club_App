/**
 * ClubHub Centralized Dual-Theme Semantic Token Architecture
 *
 * Mirrored 1:1 across Web (CSS custom properties + Tailwind) and Mobile (React Native ThemeProvider).
 * Two switchable palettes:
 * - botanical (Default): Linen & Botanical Forest
 * - coastal (Alternate): Warm Chalk & Coastal Teal
 * Each palette supports Light and Dark modes (4 total states).
 */

export type ThemePaletteKey = 'botanical' | 'coastal';
export type ColorModePreference = 'system' | 'light' | 'dark';
export type ResolvedColorMode = 'light' | 'dark';

export interface SemanticThemeTokens {
  palette: ThemePaletteKey;
  mode: ResolvedColorMode;
  bgApp: string;
  bgSurface: string;
  bgElevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderHairline: string;
  accentPrimary: string;
  accentPrimaryHover: string;
  accentOnPrimary: string;
  accentSoftTint: string;
  accentSecondary: string;
  statusSuccess: string;
  statusSuccessTint: string;
  statusWarning: string;
  statusWarningTint: string;
  statusDestructive: string;
  statusDestructiveTint: string;
}

export interface ThemePaletteMeta {
  key: ThemePaletteKey;
  label: string;
  name: string;
  description: string;
  swatches: [string, string, string];
}

export const THEME_PALETTE_META: Record<ThemePaletteKey, ThemePaletteMeta> = {
  botanical: {
    key: 'botanical',
    label: 'Botanical',
    name: 'Linen & Botanical Forest',
    description: 'Grounded, organic linen surfaces with deep forest greens and warm brass.',
    swatches: ['#F7F6F2', '#245243', '#B5843F'],
  },
  coastal: {
    key: 'coastal',
    label: 'Coastal',
    name: 'Warm Chalk & Coastal Teal',
    description: 'Crisp, airy chalk surfaces paired with coastal teal and muted clay.',
    swatches: ['#F8F9F7', '#1D5B63', '#C46D4E'],
  },
};

export const STATUS_COLORS = {
  light: {
    success: '#2E6B53',
    successTint: '#E6F0EC',
    warning: '#B47B2B',
    warningTint: '#F5EFE4',
    destructive: '#A63A3A',
    destructiveTint: '#F6EAEA',
  },
  dark: {
    success: '#6BA38B',
    successTint: '#182922',
    warning: '#D9A452',
    warningTint: '#2A2215',
    destructive: '#D96B6B',
    destructiveTint: '#2C1B1B',
  },
} as const;

export const THEME_TOKENS: Record<ThemePaletteKey, Record<ResolvedColorMode, SemanticThemeTokens>> = {
  botanical: {
    light: {
      palette: 'botanical',
      mode: 'light',
      bgApp: '#F7F6F2',
      bgSurface: '#FFFFFF',
      bgElevated: '#ECEAE2',
      textPrimary: '#181C19',
      textSecondary: '#4F5650',
      textMuted: '#808780',
      borderHairline: '#E0DDD4',
      accentPrimary: '#245243',
      accentPrimaryHover: '#1B3F33',
      accentOnPrimary: '#FFFFFF',
      accentSoftTint: '#E4EFEA',
      accentSecondary: '#B5843F',
      statusSuccess: STATUS_COLORS.light.success,
      statusSuccessTint: STATUS_COLORS.light.successTint,
      statusWarning: STATUS_COLORS.light.warning,
      statusWarningTint: STATUS_COLORS.light.warningTint,
      statusDestructive: STATUS_COLORS.light.destructive,
      statusDestructiveTint: STATUS_COLORS.light.destructiveTint,
    },
    dark: {
      palette: 'botanical',
      mode: 'dark',
      bgApp: '#111412',
      bgSurface: '#191E1B',
      bgElevated: '#232A26',
      textPrimary: '#F2F1EC',
      textSecondary: '#A8B0AA',
      textMuted: '#6F7872',
      borderHairline: '#29322C',
      accentPrimary: '#5CA38B',
      accentPrimaryHover: '#72B8A0',
      accentOnPrimary: '#111412',
      accentSoftTint: '#1A2B24',
      accentSecondary: '#D4A55D',
      statusSuccess: STATUS_COLORS.dark.success,
      statusSuccessTint: STATUS_COLORS.dark.successTint,
      statusWarning: STATUS_COLORS.dark.warning,
      statusWarningTint: STATUS_COLORS.dark.warningTint,
      statusDestructive: STATUS_COLORS.dark.destructive,
      statusDestructiveTint: STATUS_COLORS.dark.destructiveTint,
    },
  },
  coastal: {
    light: {
      palette: 'coastal',
      mode: 'light',
      bgApp: '#F8F9F7',
      bgSurface: '#FFFFFF',
      bgElevated: '#EEF0EC',
      textPrimary: '#151B1E',
      textSecondary: '#4B585E',
      textMuted: '#7D8A90',
      borderHairline: '#DDE2DF',
      accentPrimary: '#1D5B63',
      accentPrimaryHover: '#15464D',
      accentOnPrimary: '#FFFFFF',
      accentSoftTint: '#E3EFF0',
      accentSecondary: '#C46D4E',
      statusSuccess: STATUS_COLORS.light.success,
      statusSuccessTint: STATUS_COLORS.light.successTint,
      statusWarning: STATUS_COLORS.light.warning,
      statusWarningTint: STATUS_COLORS.light.warningTint,
      statusDestructive: STATUS_COLORS.light.destructive,
      statusDestructiveTint: STATUS_COLORS.light.destructiveTint,
    },
    dark: {
      palette: 'coastal',
      mode: 'dark',
      bgApp: '#101517',
      bgSurface: '#171F22',
      bgElevated: '#202B2F',
      textPrimary: '#F0F3F2',
      textSecondary: '#A4B2B8',
      textMuted: '#6B7B82',
      borderHairline: '#263338',
      accentPrimary: '#5BA6B0',
      accentPrimaryHover: '#73BAC3',
      accentOnPrimary: '#101517',
      accentSoftTint: '#172A2E',
      accentSecondary: '#DE8A6C',
      statusSuccess: STATUS_COLORS.dark.success,
      statusSuccessTint: STATUS_COLORS.dark.successTint,
      statusWarning: STATUS_COLORS.dark.warning,
      statusWarningTint: STATUS_COLORS.dark.warningTint,
      statusDestructive: STATUS_COLORS.dark.destructive,
      statusDestructiveTint: STATUS_COLORS.dark.destructiveTint,
    },
  },
};

export function normalizePalette(value: unknown): ThemePaletteKey {
  if (value === 'coastal') return 'coastal';
  return 'botanical';
}

export function normalizeColorMode(value: unknown): ColorModePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return 'system';
}

export function resolveColorMode(
  preference: ColorModePreference,
  systemIsDark: boolean
): ResolvedColorMode {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemIsDark ? 'dark' : 'light';
}

export function getThemeTokens(
  palette: ThemePaletteKey,
  mode: ResolvedColorMode
): SemanticThemeTokens {
  const safePalette = normalizePalette(palette);
  const safeMode: ResolvedColorMode = mode === 'dark' ? 'dark' : 'light';
  return THEME_TOKENS[safePalette][safeMode];
}
