'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ThemePaletteKey,
  ColorModePreference,
  ResolvedColorMode,
  SemanticThemeTokens,
  getThemeTokens,
  normalizePalette,
  normalizeColorMode,
  resolveColorMode,
} from '@clubhub/shared';

const PALETTE_KEY = 'clubhub_palette';
const COLOR_MODE_KEY = 'clubhub_color_mode';

interface WebThemeContextValue {
  palette: ThemePaletteKey;
  colorMode: ColorModePreference;
  resolvedMode: ResolvedColorMode;
  tokens: SemanticThemeTokens;
  setPalette: (palette: ThemePaletteKey) => void;
  setColorMode: (mode: ColorModePreference) => void;
}

const defaultTokens = getThemeTokens('botanical', 'light');

const WebThemeContext = createContext<WebThemeContextValue>({
  palette: 'botanical',
  colorMode: 'system',
  resolvedMode: 'light',
  tokens: defaultTokens,
  setPalette: () => {},
  setColorMode: () => {},
});

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

function applyDomTheme(palette: ThemePaletteKey, resolvedMode: ResolvedColorMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-palette', palette);
  root.setAttribute('data-mode', resolvedMode);
  if (resolvedMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [palette, setPaletteState] = useState<ThemePaletteKey>('botanical');
  const [colorMode, setColorModeState] = useState<ColorModePreference>('system');
  const [systemIsDark, setSystemIsDark] = useState<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mq.matches);

    const savedPalette = normalizePalette(
      localStorage.getItem(PALETTE_KEY) || readCookie(PALETTE_KEY)
    );
    const savedMode = normalizeColorMode(
      localStorage.getItem(COLOR_MODE_KEY) || readCookie(COLOR_MODE_KEY)
    );

    setPaletteState(savedPalette);
    setColorModeState(savedMode);
    applyDomTheme(savedPalette, resolveColorMode(savedMode, mq.matches));

    const handleChange = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const resolvedMode = resolveColorMode(colorMode, systemIsDark);
  const tokens = getThemeTokens(palette, resolvedMode);

  useEffect(() => {
    applyDomTheme(palette, resolvedMode);
  }, [palette, resolvedMode]);

  const setPalette = useCallback(
    (nextPalette: ThemePaletteKey) => {
      const normalized = normalizePalette(nextPalette);
      setPaletteState(normalized);
      if (typeof window !== 'undefined') {
        localStorage.setItem(PALETTE_KEY, normalized);
        writeCookie(PALETTE_KEY, normalized);
      }
      applyDomTheme(normalized, resolveColorMode(colorMode, systemIsDark));
    },
    [colorMode, systemIsDark]
  );

  const setColorMode = useCallback(
    (nextMode: ColorModePreference) => {
      const normalized = normalizeColorMode(nextMode);
      setColorModeState(normalized);
      if (typeof window !== 'undefined') {
        localStorage.setItem(COLOR_MODE_KEY, normalized);
        writeCookie(COLOR_MODE_KEY, normalized);
      }
      applyDomTheme(palette, resolveColorMode(normalized, systemIsDark));
    },
    [palette, systemIsDark]
  );

  return (
    <WebThemeContext.Provider
      value={{
        palette,
        colorMode,
        resolvedMode,
        tokens,
        setPalette,
        setColorMode,
      }}
    >
      {children}
    </WebThemeContext.Provider>
  );
}

export function useWebTheme() {
  return useContext(WebThemeContext);
}
