import {
  ThemePaletteKey,
  ColorModePreference,
  ResolvedColorMode,
  SemanticThemeTokens,
  THEME_PALETTE_META,
  THEME_TOKENS,
  getThemeTokens,
  normalizePalette,
  normalizeColorMode,
  resolveColorMode,
} from '@clubhub/shared';

export {
  THEME_PALETTE_META,
  THEME_TOKENS,
  getThemeTokens,
  normalizePalette,
  normalizeColorMode,
  resolveColorMode,
};
export type {
  ThemePaletteKey,
  ColorModePreference,
  ResolvedColorMode,
  SemanticThemeTokens,
};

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
  palette: ThemePaletteKey;
  colorMode: ColorModePreference;
  dayOfAnnouncements: boolean;
  eventReminders: '1h' | '24h' | 'none';
  showOnPublicRoster: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultView: 'agenda',
  defaultFilter: 'all_followed',
  palette: 'botanical',
  colorMode: 'system',
  dayOfAnnouncements: true,
  eventReminders: '1h',
  showOnPublicRoster: true,
};

const SETTINGS_KEY = 'clubhub_user_settings';

export async function getAppSettings(): Promise<AppSettings> {
  try {
    const raw = await storage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      palette: normalizePalette(parsed?.palette),
      colorMode: normalizeColorMode(parsed?.colorMode),
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveAppSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const updated: AppSettings = {
    ...current,
    ...settings,
    palette: normalizePalette(settings.palette ?? current.palette),
    colorMode: normalizeColorMode(settings.colorMode ?? current.colorMode),
  };
  await storage.setItem(SETTINGS_KEY, JSON.stringify(updated));
  return updated;
}
