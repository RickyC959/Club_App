import { THEME_TOKENS } from './theme.ts';

export const PERKS = {
  free_food: {
    id: 'free_food',
    label: 'Free Food',
    iconName: 'utensils',
    ionicon: 'restaurant-outline',
  },
  beginner_friendly: {
    id: 'beginner_friendly',
    label: 'Beginner Friendly',
    iconName: 'sprout',
    ionicon: 'leaf-outline',
  },
  limited_spots: {
    id: 'limited_spots',
    label: 'Limited Spots',
    iconName: 'hourglass',
    ionicon: 'hourglass-outline',
  },
} as const;

export type PerkType = keyof typeof PERKS;

export const DEFAULT_INTEREST_TAGS = [
  'Tech & Coding',
  'Design & Creative',
  'Business & Entrepreneurship',
  'Cultural & Identity',
  'Sports & Fitness',
  'Music & Performing Arts',
  'Volunteering & Impact',
  'Gaming & Esports',
  'Academic & Research',
  'Social & Greek Life',
] as const;

const defaultLight = THEME_TOKENS.botanical.light;

export const COLOR_TOKENS = {
  brand: {
    primary: defaultLight.accentPrimary,
    primaryLight: defaultLight.accentSoftTint,
    primaryDark: defaultLight.accentPrimaryHover,
    accent: defaultLight.accentSecondary,
  },
  neutral: {
    white: '#FFFFFF',
    bg: defaultLight.bgApp,
    surface: defaultLight.bgSurface,
    surfaceMuted: defaultLight.bgElevated,
    textPrimary: defaultLight.textPrimary,
    textSecondary: defaultLight.textSecondary,
    border: defaultLight.borderHairline,
  },
  status: {
    going: defaultLight.statusSuccess,
    interested: defaultLight.accentPrimary,
    waitlisted: defaultLight.statusWarning,
    hidden: defaultLight.textMuted,
  },
} as const;

export const MAX_ANNOUNCEMENT_LENGTH = 280;
export const INVITE_EXPIRATION_HOURS = 48;
