/**
 * Format a Date object to YYYY-MM-DD
 */
export function formatDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface RecurrenceOccurrence {
  occurrenceIndex: number;
  startDate: Date;
  dateKey: string; // YYYY-MM-DD
  isExcluded: boolean;
}

/**
 * Expands a weekly recurring series into concrete occurrences, taking into account excluded dates.
 *
 * @param startDate The initial start date of the first event
 * @param count Number of weekly occurrences to generate
 * @param excludedDates List of dates in YYYY-MM-DD format to skip
 * @returns Array of active Date objects (excluding the skipped ones)
 */
export function expandWeeklyDates(
  startDate: Date | string,
  count: number,
  excludedDates: string[] = []
): Date[] {
  const initialDate = typeof startDate === 'string' ? new Date(startDate) : new Date(startDate.getTime());
  const excludedSet = new Set(excludedDates);
  const result: Date[] = [];

  for (let i = 0; i < count; i++) {
    const current = new Date(initialDate.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    const dateKey = formatDateOnly(current);

    if (!excludedSet.has(dateKey)) {
      result.push(current);
    }
  }

  return result;
}

/**
 * Returns full list of occurrences annotated with their inclusion status (useful for UI mini-calendars)
 */
export function getRecurrenceSlots(
  startDate: Date | string,
  count: number,
  excludedDates: string[] = []
): RecurrenceOccurrence[] {
  const initialDate = typeof startDate === 'string' ? new Date(startDate) : new Date(startDate.getTime());
  const excludedSet = new Set(excludedDates);
  const slots: RecurrenceOccurrence[] = [];

  for (let i = 0; i < count; i++) {
    const current = new Date(initialDate.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    const dateKey = formatDateOnly(current);

    slots.push({
      occurrenceIndex: i,
      startDate: current,
      dateKey,
      isExcluded: excludedSet.has(dateKey),
    });
  }

  return slots;
}
