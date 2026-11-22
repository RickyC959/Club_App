import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

export type ThemeSchemeKey = 'modern_stem' | 'scholarly' | 'creative' | 'competition';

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

export const THEME_SCHEMES = {
  modern_stem: {
    name: 'Modern STEM & Coding',
    primary: '#2563EB',
    accent: '#10B981',
    swatches: ['#0F172A', '#2563EB', '#10B981'],
  },
  scholarly: {
    name: 'Classic Scholarly',
    primary: '#1E3A8A',
    accent: '#F59E0B',
    swatches: ['#1E3A8A', '#F59E0B', '#F8FAFC'],
  },
  creative: {
    name: 'Creative & Humanities',
    primary: '#E07A5F',
    accent: '#FB923C',
    swatches: ['#1C1917', '#E07A5F', '#FAF5EF'],
  },
  competition: {
    name: 'Campus & Competition Energy',
    primary: '#FF6B00',
    accent: '#2563EB',
    swatches: ['#1E3A8A', '#FF6B00', '#F1F5F9'],
  },
};

function mergeSettings(existing: AppSettings, incoming: Partial<AppSettings>): AppSettings {
  return {
    ...existing,
    ...incoming,
  };
}

describe('Profile and App Customization Settings', () => {
  it('loads default settings when no preferences have been saved', () => {
    const rawSaved = null;
    const settings = rawSaved ? mergeSettings(DEFAULT_APP_SETTINGS, JSON.parse(rawSaved)) : { ...DEFAULT_APP_SETTINGS };
    assert.deepEqual(settings, DEFAULT_APP_SETTINGS);
    assert.equal(settings.defaultView, 'agenda');
    assert.equal(settings.accentColor, '#2563EB');
    assert.equal(settings.dayOfAnnouncements, true);
    assert.equal(settings.showOnPublicRoster, true);
  });

  it('updates partial settings and preserves unmutated defaults', () => {
    const partialUpdate: Partial<AppSettings> = {
      accentColor: '#CC0000',
      defaultView: 'month',
      dayOfAnnouncements: false,
    };

    const updated = mergeSettings(DEFAULT_APP_SETTINGS, partialUpdate);
    assert.equal(updated.accentColor, '#CC0000');
    assert.equal(updated.defaultView, 'month');
    assert.equal(updated.dayOfAnnouncements, false);
    // Preserved defaults
    assert.equal(updated.defaultFilter, 'all_followed');
    assert.equal(updated.eventReminders, '1h');
    assert.equal(updated.showOnPublicRoster, true);
  });

  it('has valid theme accent color options with proper hex codes', () => {
    assert.ok(ACCENT_COLOR_OPTIONS.length >= 4);
    for (const opt of ACCENT_COLOR_OPTIONS) {
      assert.match(opt.hex, /^#[0-9A-Fa-f]{6}$/);
      assert.ok(opt.name.length > 0);
    }
  });

  it('supports the 4 campus theme schemes with valid palettes and swatches', () => {
    const keys = ['modern_stem', 'scholarly', 'creative', 'competition'] as const;
    for (const key of keys) {
      const scheme = THEME_SCHEMES[key];
      assert.ok(scheme, `Scheme ${key} should exist`);
      assert.ok(scheme.name.length > 0);
      assert.match(scheme.primary, /^#[0-9A-Fa-f]{6}$/);
      assert.match(scheme.accent, /^#[0-9A-Fa-f]{6}$/);
      assert.equal(scheme.swatches.length, 3);
      for (const sw of scheme.swatches) {
        assert.match(sw, /^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it('transforms active theme colors when user switches campus schemes', () => {
    // Modern STEM & Coding -> Classic Scholarly
    let currentScheme: ThemeSchemeKey = 'modern_stem';
    let activeColors = THEME_SCHEMES[currentScheme];
    assert.equal(activeColors.primary, '#2563EB'); // Electric Blue
    assert.equal(activeColors.accent, '#10B981');  // Mint Green

    // User switches to Classic Scholarly
    currentScheme = 'scholarly';
    activeColors = THEME_SCHEMES[currentScheme];
    assert.equal(activeColors.primary, '#1E3A8A'); // Collegiate Navy
    assert.equal(activeColors.accent, '#F59E0B');  // Warm Gold

    // User switches to Creative & Humanities
    currentScheme = 'creative';
    activeColors = THEME_SCHEMES[currentScheme];
    assert.equal(activeColors.primary, '#E07A5F'); // Terracotta
    assert.equal(activeColors.accent, '#FB923C');  // Soft Coral

    // User switches to Campus & Competition Energy
    currentScheme = 'competition';
    activeColors = THEME_SCHEMES[currentScheme];
    assert.equal(activeColors.primary, '#FF6B00'); // Competition Orange
    assert.equal(activeColors.accent, '#2563EB');  // Royal Blue
  });

  it('safely handles empty string or undefined boolean conversion for React Native rendering', () => {
    const rawUser = {
      name: 'John Doe',
      email: 'john@gmail.com',
      edu_email: '', // empty string in DB or state
    };

    // In React Native, evaluating rawUser.edu_email && <View> yields ""
    // which throws fatal redbox Render Error: Text strings must be rendered within a <Text> component
    assert.equal(Boolean(rawUser.edu_email), false);
    assert.equal(rawUser.edu_email && 'rendered', ''); // Redbox trigger in RN!
    assert.equal(Boolean(rawUser.edu_email) ? 'rendered' : null, null); // Safe in RN!

    // Verify Switch component boolean coercion
    const undefinedSetting: boolean | undefined = undefined;
    assert.equal(Boolean(undefinedSetting), false);
  });

  it('validates GitHub-style account deletion confirmation phrases', () => {
    const userEmail = 'student@bu.edu';

    function isDeletionConfirmed(input: string, email?: string): boolean {
      const normalized = input.trim().toLowerCase();
      return (
        normalized === 'delete my account' ||
        (Boolean(email) && normalized === (email || '').toLowerCase())
      );
    }

    assert.equal(isDeletionConfirmed('delete my account'), true);
    assert.equal(isDeletionConfirmed('  Delete My Account  '), true);
    assert.equal(isDeletionConfirmed('student@bu.edu', userEmail), true);
    assert.equal(isDeletionConfirmed('STUDENT@BU.EDU', userEmail), true);

    // Partial strings or typos must fail
    assert.equal(isDeletionConfirmed('delete'), false);
    assert.equal(isDeletionConfirmed('delete my accoun'), false);
    assert.equal(isDeletionConfirmed('delete my account please'), false);
    assert.equal(isDeletionConfirmed('wrong@bu.edu', userEmail), false);
    assert.equal(isDeletionConfirmed(''), false);
  });

  it('validates COPPA age gate requirement for signup', () => {
    function canProceedWithSignup(email: string, ageConfirmed: boolean): { ok: boolean; error?: string } {
      if (!email.trim()) {
        return { ok: false, error: 'Please enter an email address' };
      }
      if (!ageConfirmed) {
        return { ok: false, error: 'You must certify that you are at least 13 years old to continue.' };
      }
      return { ok: true };
    }

    assert.equal(canProceedWithSignup('student@bu.edu', true).ok, true);
    assert.equal(canProceedWithSignup('student@bu.edu', false).ok, false);
    assert.equal(canProceedWithSignup('student@bu.edu', false).error, 'You must certify that you are at least 13 years old to continue.');
    assert.equal(canProceedWithSignup('', true).ok, false);
  });
});
