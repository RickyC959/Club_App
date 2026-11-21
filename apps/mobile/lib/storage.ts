let memoryStorage: Record<string, string> = {};

export const storage = {
  getItem: async (key: string): Promise<string | null> => {
    return memoryStorage[key] || null;
  },
  setItem: async (key: string, value: string): Promise<void> => {
    memoryStorage[key] = value;
  },
  removeItem: async (key: string): Promise<void> => {
    delete memoryStorage[key];
  },
};

export interface AppSettings {
  defaultView: 'agenda' | 'week' | 'month';
  defaultFilter: 'all_followed' | 'my_schedule';
  accentColor: string;
  dayOfAnnouncements: boolean;
  eventReminders: '1h' | '24h' | 'none';
  showOnPublicRoster: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultView: 'agenda',
  defaultFilter: 'all_followed',
  accentColor: '#6366F1',
  dayOfAnnouncements: true,
  eventReminders: '1h',
  showOnPublicRoster: true,
};

export const ACCENT_COLOR_OPTIONS = [
  { name: 'Indigo', value: '#6366F1' },
  { name: 'BU Crimson', value: '#CC0000' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Amber', value: '#F59E0B' },
  { name: 'Electric Sky', value: '#0284C7' },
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
