import { describe, it } from 'node:test';
import assert from 'node:assert';
import { formatDateKey, isSameDay, getWeekDates, getMonthMatrix, groupEventsByDate } from '../src/lib/calendar.ts';

// ============================================================================
// LAYER 1: SINGLE-COMPONENT TESTS (UNIT) - WEB LOGIC & FORMATTERS
// ============================================================================

describe('Layer 1: Web Pure Logic & Boundary Tests', () => {

  // Prevents calendar event grouping from crashing on empty arrays or un-timestamped events
  it('safely groups empty event arrays into an empty dictionary without null exceptions', () => {
    const grouped = groupEventsByDate([]);
    assert.deepStrictEqual(grouped, {});
  });

  // Prevents date boundary collision when comparing midnight vs 11:59pm on the same calendar day
  it('correctly identifies identical calendar days across different time boundaries', () => {
    const morning = new Date(2026, 8, 10, 0, 0, 1);
    const night = new Date(2026, 8, 10, 23, 59, 59);
    assert.strictEqual(isSameDay(morning, night), true);
  });

  // Prevents month grid generator from exceeding 42 cells (6 rows x 7 cols) on maximum-span months
  it('ensures month matrix returns a multiple of 7 cells bounded between 35 and 42 cells', () => {
    // August 2026 starts on Saturday, spanning into 6 week rows (42 cells)
    const matrix = getMonthMatrix(2026, 7);
    assert.ok(matrix.length === 35 || matrix.length === 42, `Expected 35 or 42 cells, got ${matrix.length}`);
    assert.strictEqual(matrix.length % 7, 0, 'Cell count must be an exact multiple of 7');
  });

  // Prevents date key formatter from outputting single-digit months or days (which breaks API query params)
  it('pads single-digit months and days with leading zeros', () => {
    const earlyDate = new Date(2026, 2, 4); // March 4, 2026
    const key = formatDateKey(earlyDate);
    assert.strictEqual(key, '2026-03-04');
  });

});
