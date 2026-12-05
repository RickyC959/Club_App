import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_TOKENS,
  THEME_PALETTE_META,
  normalizePalette,
  normalizeColorMode,
  resolveColorMode,
  getThemeTokens,
} from '../src/theme.ts';
import { PERKS } from '../src/constants.ts';

describe('Dual-Theme Design Token System', () => {
  it('normalizes unknown or legacy palettes back to botanical default', () => {
    assert.equal(normalizePalette('botanical'), 'botanical');
    assert.equal(normalizePalette('coastal'), 'coastal');
    assert.equal(normalizePalette('indigo_night'), 'botanical');
    assert.equal(normalizePalette(null), 'botanical');
    assert.equal(normalizePalette(undefined), 'botanical');
  });

  it('normalizes unknown color modes back to system preference', () => {
    assert.equal(normalizeColorMode('system'), 'system');
    assert.equal(normalizeColorMode('light'), 'light');
    assert.equal(normalizeColorMode('dark'), 'dark');
    assert.equal(normalizeColorMode('auto'), 'system');
    assert.equal(normalizeColorMode(null), 'system');
  });

  it('resolves system color mode against OS appearance and preserves explicit light/dark overrides', () => {
    assert.equal(resolveColorMode('system', true), 'dark');
    assert.equal(resolveColorMode('system', false), 'light');
    assert.equal(resolveColorMode('light', true), 'light');
    assert.equal(resolveColorMode('dark', false), 'dark');
  });

  it('provides distinct tokens and high-contrast accentOnPrimary across all 4 theme states', () => {
    const botLight = getThemeTokens('botanical', 'light');
    const botDark = getThemeTokens('botanical', 'dark');
    const coastLight = getThemeTokens('coastal', 'light');
    const coastDark = getThemeTokens('coastal', 'dark');

    assert.equal(botLight.bgApp, '#F7F6F2');
    assert.equal(botLight.accentPrimary, '#245243');
    assert.equal(botLight.accentOnPrimary, '#FFFFFF');

    assert.equal(botDark.bgApp, '#111412');
    assert.equal(botDark.accentPrimary, '#5CA38B');
    assert.equal(botDark.accentOnPrimary, '#111412');

    assert.equal(coastLight.bgApp, '#F8F9F7');
    assert.equal(coastLight.accentPrimary, '#1D5B63');
    assert.equal(coastLight.accentOnPrimary, '#FFFFFF');

    assert.equal(coastDark.bgApp, '#101517');
    assert.equal(coastDark.accentPrimary, '#5BA6B0');
    assert.equal(coastDark.accentOnPrimary, '#101517');

    assert.equal(THEME_PALETTE_META.botanical.swatches.length, 3);
    assert.equal(THEME_PALETTE_META.coastal.swatches.length, 3);
    assert.ok(THEME_TOKENS.botanical.light.bgSurface === '#FFFFFF');
  });

  it('uses vector icon identifiers instead of decorative emojis in shared PERKS', () => {
    for (const perk of Object.values(PERKS)) {
      assert.equal(typeof perk.iconName, 'string');
      assert.equal(typeof perk.ionicon, 'string');
      assert.ok(perk.iconName.length > 0);
      assert.ok(perk.ionicon.length > 0);
    }
  });
});
