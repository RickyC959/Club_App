import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import {
  ThemePaletteKey,
  ColorModePreference,
  ResolvedColorMode,
  SemanticThemeTokens,
  getThemeTokens,
  normalizePalette,
  normalizeColorMode,
  resolveColorMode,
  getAppSettings,
  saveAppSettings,
  DEFAULT_APP_SETTINGS,
  AppSettings,
} from './storage';

export interface ThemeContextType {
  palette: ThemePaletteKey;
  colorMode: ColorModePreference;
  resolvedMode: ResolvedColorMode;
  tokens: SemanticThemeTokens;
  setPalette: (palette: ThemePaletteKey) => Promise<void>;
  setColorMode: (mode: ColorModePreference) => Promise<void>;
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
}

const fallbackTokens = getThemeTokens('botanical', 'light');

const ThemeContext = createContext<ThemeContextType>({
  palette: 'botanical',
  colorMode: 'system',
  resolvedMode: 'light',
  tokens: fallbackTokens,
  setPalette: async () => {},
  setColorMode: async () => {},
  settings: DEFAULT_APP_SETTINGS,
  updateSettings: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  useEffect(() => {
    async function init() {
      const saved = await getAppSettings();
      setSettings(saved);
    }
    init();
  }, []);

  const palette = normalizePalette(settings.palette);
  const colorMode = normalizeColorMode(settings.colorMode);
  const resolvedMode = resolveColorMode(colorMode, systemColorScheme === 'dark');
  const tokens = getThemeTokens(palette, resolvedMode);

  const setPalette = async (nextPalette: ThemePaletteKey) => {
    const normalized = normalizePalette(nextPalette);
    setSettings((prev) => ({ ...prev, palette: normalized }));
    await saveAppSettings({ palette: normalized });
  };

  const setColorMode = async (nextMode: ColorModePreference) => {
    const normalized = normalizeColorMode(nextMode);
    setSettings((prev) => ({ ...prev, colorMode: normalized }));
    await saveAppSettings({ colorMode: normalized });
  };

  const updateSettings = async (partial: Partial<AppSettings>) => {
    const nextPalette = partial.palette ? normalizePalette(partial.palette) : settings.palette;
    const nextColorMode = partial.colorMode ? normalizeColorMode(partial.colorMode) : settings.colorMode;
    const cleanPartial = {
      ...partial,
      ...(partial.palette ? { palette: nextPalette } : {}),
      ...(partial.colorMode ? { colorMode: nextColorMode } : {}),
    };
    setSettings((prev) => ({ ...prev, ...cleanPartial }));
    await saveAppSettings(cleanPartial);
  };

  return (
    <ThemeContext.Provider
      value={{
        palette,
        colorMode,
        resolvedMode,
        tokens,
        setPalette,
        setColorMode,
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
