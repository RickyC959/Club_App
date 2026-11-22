import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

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
