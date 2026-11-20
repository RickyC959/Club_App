export const PERKS = {
  free_food: {
    id: 'free_food',
    label: 'Free Food',
    icon: '🍕',
    color: '#10B981',
  },
  beginner_friendly: {
    id: 'beginner_friendly',
    label: 'Beginner Friendly',
    icon: '🌱',
    color: '#3B82F6',
  },
  limited_spots: {
    id: 'limited_spots',
    label: 'Limited Spots',
    icon: '⏳',
    color: '#F59E0B',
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

export const COLOR_TOKENS = {
  brand: {
    primary: '#4F46E5', // Indigo 600
    primaryLight: '#EEF2FF', // Indigo 50
    primaryDark: '#3730A3', // Indigo 800
    accent: '#06B6D4', // Cyan 500
  },
  amber: {
    highlight: '#FEF3C7',
    border: '#F59E0B',
    text: '#B45309',
  },
  neutral: {
    white: '#FFFFFF',
    bg: '#0F172A',
    surface: '#1E293B',
    surfaceMuted: '#334155',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    border: '#334155',
  },
  status: {
    going: '#10B981', // Emerald
    interested: '#6366F1', // Indigo
    waitlisted: '#F59E0B', // Amber
    hidden: '#64748B', // Slate
  },
} as const;

export const MAX_ANNOUNCEMENT_LENGTH = 280;
export const INVITE_EXPIRATION_HOURS = 48;
