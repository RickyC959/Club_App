import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatCoHostLabel, formatAllCoHosts } from '../src/utils/collabs.ts';

describe('Collaboration label formatters', () => {
  describe('formatCoHostLabel', () => {
    it('returns empty string for empty or null list', () => {
      assert.equal(formatCoHostLabel([]), '');
      assert.equal(formatCoHostLabel(null as any), '');
    });

    it('returns single club name for one club', () => {
      assert.equal(formatCoHostLabel(['BU Hackers']), 'BU Hackers');
      assert.equal(formatCoHostLabel([{ name: 'Design Club' }]), 'Design Club');
    });

    it('formats two clubs with multiplication sign', () => {
      assert.equal(
        formatCoHostLabel(['BU Hackers', 'Design Club']),
        'BU Hackers × Design Club'
      );
      assert.equal(
        formatCoHostLabel([{ name: 'Robotics' }, { name: 'AI Society' }]),
        'Robotics × AI Society'
      );
    });

    it('formats three or more clubs with count summary', () => {
      assert.equal(
        formatCoHostLabel(['BU Hackers', 'Design Club', 'Robotics Club']),
        'BU Hackers + 2 others'
      );
      assert.equal(
        formatCoHostLabel([
          { name: 'Club 1' },
          { name: 'Club 2' },
          { name: 'Club 3' },
          { name: 'Club 4' },
        ]),
        'Club 1 + 3 others'
      );
    });

    it('handles mixed string and object inputs while filtering out empty names', () => {
      assert.equal(
        formatCoHostLabel(['BU Hackers', { name: '' }, 'Design Club']),
        'BU Hackers × Design Club'
      );
    });
  });

  describe('formatAllCoHosts', () => {
    it('returns empty string for empty inputs', () => {
      assert.equal(formatAllCoHosts([]), '');
    });

    it('joins all club names with multiplication sign', () => {
      assert.equal(
        formatAllCoHosts(['Club A', 'Club B', 'Club C']),
        'Club A × Club B × Club C'
      );
    });
  });
});
