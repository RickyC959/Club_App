let memoryStorage: Record<string, string> = {};
let isInitialized = false;

async function initStorage(): Promise<void> {
  if (isInitialized) return;
  try {
    const { documentDirectory, readAsStringAsync, getInfoAsync } = await import('expo-file-system/legacy');
    if (documentDirectory) {
      const filePath = `${documentDirectory}clubhub_storage.json`;
      const info = await getInfoAsync(filePath);
      if (info.exists) {
        const raw = await readAsStringAsync(filePath);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed === 'object' && parsed !== null) {
            memoryStorage = { ...memoryStorage, ...parsed };
          }
        }
      }
    }
  } catch {
    // In Node / non-native environments, memoryStorage serves as fallback
  } finally {
    isInitialized = true;
  }
}

async function persistStorage(): Promise<void> {
  try {
    const { documentDirectory, writeAsStringAsync } = await import('expo-file-system/legacy');
    if (documentDirectory) {
      const filePath = `${documentDirectory}clubhub_storage.json`;
      await writeAsStringAsync(filePath, JSON.stringify(memoryStorage));
    }
  } catch {
    // Non-critical fallback
  }
}

export const storage = {
  getItem: async (key: string): Promise<string | null> => {
    await initStorage();
    return memoryStorage[key] || null;
  },
  setItem: async (key: string, value: string): Promise<void> => {
    await initStorage();
    memoryStorage[key] = value;
    await persistStorage();
  },
  removeItem: async (key: string): Promise<void> => {
    await initStorage();
    delete memoryStorage[key];
    await persistStorage();
  },
};

export type ThemeSchemeKey = 'modern_stem' | 'scholarly' | 'creative' | 'competition';

export interface ThemeScheme {
  key: ThemeSchemeKey;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  primary: string;
  accent: string;
  background: string;
  surface: string;
  border: string;
  borderLight: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  badgeBg: string;
  badgeText: string;
  swatches: string[];
}

export const THEME_SCHEMES: Record<ThemeSchemeKey, ThemeScheme> = {
  modern_stem: {
    key: 'modern_stem',
    name: 'Modern STEM & Coding',
    tagline: 'Deep Slate • Electric Blue • Mint Green',
    description: 'Cool blues and slates support focus, while mint green signals completed tasks, streaks, and attendance.',
    icon: 'code-slash-outline',
    primary: '#2563EB',      // Electric Blue
    accent: '#10B981',       // Mint Green
    background: '#0F172A',   // Deep Slate
    surface: '#1E293B',
    border: '#334155',
    borderLight: '#475569',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    badgeBg: 'rgba(16, 185, 129, 0.15)',
    badgeText: '#34D399',
    swatches: ['#0F172A', '#2563EB', '#10B981'],
  },
  scholarly: {
    key: 'scholarly',
    name: 'Classic Scholarly',
    tagline: 'Navy • Warm Gold • Crisp Off-White',
    description: 'Navy builds trust and structure, warm gold highlights achievements and upcoming events, and off-white keeps reading comfortable.',
    icon: 'school-outline',
    primary: '#1E3A8A',      // Collegiate Navy
    accent: '#F59E0B',       // Warm Gold
    background: '#0B132B',   // Deep Midnight Navy
    surface: '#1C2A4A',      // Navy Slate Surface
    border: '#2E4069',
    borderLight: '#3D5488',
    text: '#F8FAFC',         // Crisp Off-White
    textSecondary: '#CBD5E1',
    textMuted: '#8B9CB5',
    badgeBg: 'rgba(245, 158, 11, 0.15)',
    badgeText: '#FBBF24',
    swatches: ['#1E3A8A', '#F59E0B', '#F8FAFC'],
  },
  creative: {
    key: 'creative',
    name: 'Creative & Humanities',
    tagline: 'Warm Charcoal • Terracotta/Coral • Soft Cream',
    description: 'Soft terracotta or coral adds warmth without harshness, welcoming for debate, writing, art, or cultural clubs.',
    icon: 'color-palette-outline',
    primary: '#E07A5F',      // Terracotta Coral
    accent: '#FB923C',       // Soft Coral
    background: '#1C1917',   // Warm Charcoal
    surface: '#292524',      // Warm Stone Slate
    border: '#44403C',
    borderLight: '#57534E',
    text: '#FAF5EF',         // Soft Cream
    textSecondary: '#D6D3D1',
    textMuted: '#A8A29E',
    badgeBg: 'rgba(224, 122, 95, 0.15)',
    badgeText: '#FDBA74',
    swatches: ['#1C1917', '#E07A5F', '#FAF5EF'],
  },
  competition: {
    key: 'competition',
    name: 'Campus & Competition Energy',
    tagline: 'Royal Blue • Vibrant Orange • Light Gray',
    description: 'High energy for hackathons, quiz bowls, and club drives, using vibrant orange for primary RSVP and Join buttons.',
    icon: 'flash-outline',
    primary: '#FF6B00',      // Vibrant Orange
    accent: '#2563EB',       // Royal Blue
    background: '#0B0F19',   // High-contrast Carbon
    surface: '#182030',      // Competition Slate
    border: '#2E3A52',
    borderLight: '#3E4D6C',
    text: '#F1F5F9',         // Light Gray
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    badgeBg: 'rgba(255, 107, 0, 0.15)',
    badgeText: '#FB923C',
    swatches: ['#182030', '#FF6B00', '#F1F5F9'],
  },
};

export interface AppSettings {
  defaultView: 'agenda' | 'week' | 'month';
  defaultFilter: 'all_followed' | 'my_schedule';
  accentColor: string;
  themeScheme: ThemeSchemeKey;
  dayOfAnnouncements: boolean;
  eventReminders: '1h' | '24h' | 'none';
  showOnPublicRoster: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultView: 'agenda',
  defaultFilter: 'all_followed',
  accentColor: '#2563EB',
  themeScheme: 'modern_stem',
  dayOfAnnouncements: true,
  eventReminders: '1h',
  showOnPublicRoster: true,
};

export const ACCENT_COLOR_OPTIONS = [
  { name: 'Electric Blue', hex: '#2563EB' },
  { name: 'Warm Gold', hex: '#F59E0B' },
  { name: 'Terracotta Coral', hex: '#E07A5F' },
  { name: 'Competition Orange', hex: '#FF6B00' },
  { name: 'Mint Green', hex: '#10B981' },
  { name: 'Collegiate Navy', hex: '#1E3A8A' },
];

const SETTINGS_KEY = 'clubhub_user_settings';

export async function getAppSettings(): Promise<AppSettings> {
  try {
    const raw = await storage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_APP_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveAppSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const updated = { ...current, ...settings };
  await storage.setItem(SETTINGS_KEY, JSON.stringify(updated));
  return updated;
}
