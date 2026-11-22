import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  THEME_SCHEMES,
  ThemeScheme,
  ThemeSchemeKey,
  getAppSettings,
  saveAppSettings,
  DEFAULT_APP_SETTINGS,
  AppSettings,
} from './storage';

export interface ThemeContextType {
  schemeKey: ThemeSchemeKey;
  scheme: ThemeScheme;
  accentColor: string;
  setScheme: (key: ThemeSchemeKey) => Promise<void>;
  setAccentColor: (hex: string) => Promise<void>;
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType>({
  schemeKey: 'modern_stem',
  scheme: THEME_SCHEMES.modern_stem,
  accentColor: THEME_SCHEMES.modern_stem.primary,
  setScheme: async () => {},
  setAccentColor: async () => {},
  settings: DEFAULT_APP_SETTINGS,
  updateSettings: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [schemeKey, setSchemeKeyState] = useState<ThemeSchemeKey>('modern_stem');

  useEffect(() => {
    async function init() {
      const saved = await getAppSettings();
      setSettings(saved);
      if (saved.themeScheme && THEME_SCHEMES[saved.themeScheme]) {
        setSchemeKeyState(saved.themeScheme);
      }
    }
    init();
  }, []);

  const scheme = THEME_SCHEMES[schemeKey] || THEME_SCHEMES.modern_stem;
  const accentColor = settings.accentColor || scheme.primary;

  const setScheme = async (key: ThemeSchemeKey) => {
    if (!THEME_SCHEMES[key]) return;
    const targetScheme = THEME_SCHEMES[key];
    setSchemeKeyState(key);
    const updated = {
      ...settings,
      themeScheme: key,
      accentColor: targetScheme.primary,
    };
    setSettings(updated);
    await saveAppSettings({
      themeScheme: key,
      accentColor: targetScheme.primary,
    });
  };

  const setAccentColor = async (hex: string) => {
    const updated = { ...settings, accentColor: hex };
    setSettings(updated);
    await saveAppSettings({ accentColor: hex });
  };

  const updateSettings = async (partial: Partial<AppSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    if (partial.themeScheme && THEME_SCHEMES[partial.themeScheme]) {
      setSchemeKeyState(partial.themeScheme);
    }
    await saveAppSettings(partial);
  };

  return (
    <ThemeContext.Provider
      value={{
        schemeKey,
        scheme,
        accentColor,
        setScheme,
        setAccentColor,
        settings,
        updateSettings,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
