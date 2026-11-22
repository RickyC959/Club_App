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
  accentColor: '#2563EB',
  dayOfAnnouncements: true,
  eventReminders: '1h',
  showOnPublicRoster: true,
};

export const ACCENT_COLOR_OPTIONS = [
  { name: 'Electric Blue', hex: '#2563EB' },
  { name: 'Sky Cyan', hex: '#0284C7' },
  { name: 'BU Crimson', hex: '#CC0000' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Sunset Amber', hex: '#F59E0B' },
  { name: 'Coral Rose', hex: '#F43F5E' },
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
