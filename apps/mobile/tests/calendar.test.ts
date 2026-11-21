import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateKey,
  isSameDay,
  getWeekDates,
  getMonthMatrix,
  groupEventsByDate,
  formatWeekRange,
} from '../lib/calendar.ts';
import type { DayCell } from '../lib/calendar.ts';

describe('Mobile Calendar Engine', () => {
  describe('formatDateKey & isSameDay', () => {
    it('formats dates consistently to YYYY-MM-DD local format', () => {
      const d = new Date(2026, 9, 15); // Month 9 is October
      assert.equal(formatDateKey(d), '2026-10-15');

      const dJan = new Date(2026, 0, 5); // Month 0 is January
      assert.equal(formatDateKey(dJan), '2026-01-05');
    });

    it('identifies identical calendar days regardless of time', () => {
      const d1 = new Date(2026, 9, 15, 9, 30);
      const d2 = new Date(2026, 9, 15, 22, 45);
      const d3 = new Date(2026, 9, 16, 9, 30);
      assert.equal(isSameDay(d1, d2), true);
      assert.equal(isSameDay(d1, d3), false);
    });
  });

  describe('getWeekDates', () => {
    it('always generates a 7-day strip starting on Monday and ending on Sunday', () => {
      // Wednesday, Oct 21, 2026
      const wednesday = new Date(2026, 9, 21);
      const week = getWeekDates(wednesday);

      assert.equal(week.length, 7);
      assert.equal(week[0].dayName, 'Mon');
      assert.equal(week[0].dateKey, '2026-10-19');
      assert.equal(week[6].dayName, 'Sun');
      assert.equal(week[6].dateKey, '2026-10-25');
    });

    it('correctly handles month boundaries spanning two different months', () => {
      // Saturday, Oct 31, 2026
      const saturday = new Date(2026, 9, 31);
      const week = getWeekDates(saturday);

      assert.equal(week.length, 7);
      assert.equal(week[0].dateKey, '2026-10-26'); // Monday Oct 26
      assert.equal(week[5].dateKey, '2026-10-31'); // Saturday Oct 31
      assert.equal(week[6].dateKey, '2026-11-01'); // Sunday Nov 1
    });
  });

  describe('getMonthMatrix', () => {
    it('generates a 7-column calendar grid with complete week rows', () => {
      // October 2026 (starts on Thursday Oct 1 -> Mon Sep 28 is first cell)
      const matrix = getMonthMatrix(2026, 9);

      // Must be a multiple of 7 (35 or 42)
      assert.equal(matrix.length % 7, 0);
      assert.ok(matrix.length === 35 || matrix.length === 42);

      // Filter cells belonging to current month
      const currentMonthCells = matrix.filter((c) => c.isCurrentMonth);
      assert.equal(currentMonthCells.length, 31); // October has 31 days

      // First cell should be from September (padding)
      assert.equal(matrix[0].isCurrentMonth, false);
      assert.equal(matrix[0].dayName, 'Mon');
    });

    it('handles February correctly in a leap year (2028 has 29 days)', () => {
      const matrix = getMonthMatrix(2028, 1);
      const currentMonthCells = matrix.filter((c) => c.isCurrentMonth);
      assert.equal(currentMonthCells.length, 29);
    });

    it('handles February correctly in a non-leap year (2026 has 28 days)', () => {
      const matrix = getMonthMatrix(2026, 1);
      const currentMonthCells = matrix.filter((c) => c.isCurrentMonth);
      assert.equal(currentMonthCells.length, 28);
    });
  });

  describe('groupEventsByDate', () => {
    it('indexes events by their local YYYY-MM-DD date key', () => {
      const rawEvents = [
        { id: '1', title: 'Tech Talk', start_time: '2026-10-15T18:00:00Z' },
        { id: '2', title: 'Dinner Social', start_time: '2026-10-15T20:00:00Z' },
        { id: '3', title: 'Hackathon', start_time: '2026-10-16T10:00:00Z' },
        { id: '4', title: 'No Date Event' },
      ];

      const grouped = groupEventsByDate(rawEvents);
      const keys = Object.keys(grouped);

      assert.ok(keys.length >= 2);
      // Verify events on the same day are grouped into an array
      const oct15Events = Object.values(grouped).find((list) =>
        list.some((e) => e.id === '1')
      );
      assert.ok(oct15Events);
      assert.ok(oct15Events.some((e) => e.id === '2'));
    });
  });

  describe('formatWeekRange', () => {
    it('formats date range within the same month', () => {
      const cells: DayCell[] = [
        {
          date: new Date(2026, 9, 19),
          dateKey: '2026-10-19',
          dayNumber: 19,
          dayName: 'Mon',
          isCurrentMonth: true,
          isToday: false,
        },
        {
          date: new Date(2026, 9, 25),
          dateKey: '2026-10-25',
          dayNumber: 25,
          dayName: 'Sun',
          isCurrentMonth: true,
          isToday: false,
        },
      ];
      assert.equal(formatWeekRange(cells), 'Oct 19 – 25, 2026');
    });

    it('formats date range across different months', () => {
      const cells: DayCell[] = [
        {
          date: new Date(2026, 9, 26),
          dateKey: '2026-10-26',
          dayNumber: 26,
          dayName: 'Mon',
          isCurrentMonth: true,
          isToday: false,
        },
        {
          date: new Date(2026, 10, 1),
          dateKey: '2026-11-01',
          dayNumber: 1,
          dayName: 'Sun',
          isCurrentMonth: false,
          isToday: false,
        },
      ];
      assert.equal(formatWeekRange(cells), 'Oct 26 – Nov 1, 2026');
    });

    it('returns empty string for empty cells', () => {
      assert.equal(formatWeekRange([]), '');
    });
  });
});
