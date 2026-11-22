import { describe, it } from 'node:test';
import assert from 'node:assert';
import { CreateEventSchema } from '@clubhub/shared';
import { getMonthMatrix, getWeekDates, formatDateKey } from '../lib/calendar.ts';

// ============================================================================
// LAYER 1: SINGLE-COMPONENT TESTS (UNIT) - MOBILE & SHARED BUSINESS LOGIC
// ============================================================================

describe('Layer 1: Mobile & Shared Unit Tests', () => {

  // Prevents invalid event payloads with negative or zero capacity from passing client validation
  it('rejects event creation when max_capacity is non-positive or zero', () => {
    const invalidPayload = {
      title: 'Board Games Night',
      description: 'Casual board games in student lounge',
      start_time: '2026-12-01T18:00:00Z',
      end_time: '2026-12-01T20:00:00Z',
      location_name: 'Student Center Lounge',
      primary_club_id: '550e8400-e29b-41d4-a716-446655440000',
      max_capacity: 0, // Invariant: Capacity must be strictly positive
    };

    const res = CreateEventSchema.safeParse(invalidPayload);
    assert.strictEqual(res.success, false);
    if (!res.success) {
      const capacityError = res.error.issues.find((i) => i.path.includes('max_capacity'));
      assert.ok(capacityError, 'Expected max_capacity validation error');
    }
  });

  // Prevents event payload with empty or whitespace-only title from reaching the network
  it('rejects event creation when title is empty or whitespace only', () => {
    const invalidPayload = {
      title: '     ',
      description: 'Valid description',
      start_time: '2026-12-01T18:00:00Z',
      end_time: '2026-12-01T20:00:00Z',
      location_name: 'Room 101',
      primary_club_id: '550e8400-e29b-41d4-a716-446655440000',
    };

    const res = CreateEventSchema.safeParse(invalidPayload);
    assert.strictEqual(res.success, false);
  });

  // Prevents calendar grid distortion on leap years (February must contain exactly 29 days in 2028)
  it('correctly populates 29 days for February in leap year 2028 without phantom days', () => {
    const matrix = getMonthMatrix(2028, 1); // Feb 2028 (0-indexed month)
    const currentMonthDays = matrix.flat().filter((cell) => cell.isCurrentMonth);
    assert.strictEqual(currentMonthDays.length, 29);
    assert.strictEqual(currentMonthDays[28].dayNumber, 29);
  });

  // Prevents calendar grid from generating 29 days in a common non-leap year (February 2027 has 28 days)
  it('correctly populates 28 days for February in non-leap year 2027', () => {
    const matrix = getMonthMatrix(2027, 1); // Feb 2027
    const currentMonthDays = matrix.flat().filter((cell) => cell.isCurrentMonth);
    assert.strictEqual(currentMonthDays.length, 28);
    assert.strictEqual(currentMonthDays[27].dayNumber, 28);
  });

  // Prevents week strip component from dropping days or misaligning Sunday as day 0 instead of day 6
  it('ensures week generator always returns an invariant 7-day Monday through Sunday slice', () => {
    const middleWednesday = new Date('2026-11-25T12:00:00Z'); // Wednesday
    const week = getWeekDates(middleWednesday);

    assert.strictEqual(week.length, 7);
    assert.strictEqual(week[0].dayName, 'Mon');
    assert.strictEqual(week[6].dayName, 'Sun');
  });

  // Prevents date key format mismatch across UTC and local timezones causing calendar event dropouts
  it('formats calendar date keys into invariant YYYY-MM-DD ISO format', () => {
    const date = new Date(2026, 4, 9, 23, 59, 59); // May 9, 2026
    const key = formatDateKey(date);
    assert.strictEqual(key, '2026-05-09');
  });

});
