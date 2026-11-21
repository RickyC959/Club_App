import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateOnly,
  expandWeeklyDates,
  getRecurrenceSlots,
} from '../src/utils/recurrence.ts';

describe('Recurrence Date Utilities', () => {
  describe('formatDateOnly', () => {
    it('formats UTC dates into YYYY-MM-DD with zero-padding', () => {
      const d = new Date(Date.UTC(2026, 1, 5)); // 2026-02-05
      assert.equal(formatDateOnly(d), '2026-02-05');
      const dNov = new Date(Date.UTC(2026, 10, 21)); // 2026-11-21
      assert.equal(formatDateOnly(dNov), '2026-11-21');
    });
  });

  describe('expandWeeklyDates', () => {
    it('generates sequential weekly dates given a start date and count', () => {
      const start = new Date(Date.UTC(2026, 9, 7, 18, 0, 0)); // Oct 7, 2026
      const occurrences = expandWeeklyDates(start, 4);

      assert.equal(occurrences.length, 4);
      assert.equal(formatDateOnly(occurrences[0]), '2026-10-07');
      assert.equal(formatDateOnly(occurrences[1]), '2026-10-14');
      assert.equal(formatDateOnly(occurrences[2]), '2026-10-21');
      assert.equal(formatDateOnly(occurrences[3]), '2026-10-28');
    });

    it('skips excluded dates (e.g. university holidays or exam weeks)', () => {
      const start = new Date(Date.UTC(2026, 9, 7, 18, 0, 0));
      // Exclude Oct 14
      const occurrences = expandWeeklyDates(start, 4, ['2026-10-14']);

      assert.equal(occurrences.length, 3);
      assert.equal(formatDateOnly(occurrences[0]), '2026-10-07');
      assert.equal(formatDateOnly(occurrences[1]), '2026-10-21');
      assert.equal(formatDateOnly(occurrences[2]), '2026-10-28');
    });

    it('accepts string date representation as start date', () => {
      const occurrences = expandWeeklyDates('2026-10-07T18:00:00Z', 2);
      assert.equal(occurrences.length, 2);
      assert.equal(formatDateOnly(occurrences[0]), '2026-10-07');
      assert.equal(formatDateOnly(occurrences[1]), '2026-10-14');
    });
  });

  describe('getRecurrenceSlots', () => {
    it('returns full slot metadata including isExcluded flag for visual builders', () => {
      const start = new Date(Date.UTC(2026, 9, 7, 18, 0, 0));
      const slots = getRecurrenceSlots(start, 3, ['2026-10-14']);

      assert.equal(slots.length, 3);
      assert.equal(slots[0].occurrenceIndex, 0);
      assert.equal(slots[0].dateKey, '2026-10-07');
      assert.equal(slots[0].isExcluded, false);

      assert.equal(slots[1].occurrenceIndex, 1);
      assert.equal(slots[1].dateKey, '2026-10-14');
      assert.equal(slots[1].isExcluded, true);

      assert.equal(slots[2].occurrenceIndex, 2);
      assert.equal(slots[2].dateKey, '2026-10-21');
      assert.equal(slots[2].isExcluded, false);
    });
  });
});
