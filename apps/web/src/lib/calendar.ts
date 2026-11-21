export interface DayCell {
  date: Date;
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  dayName: string;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export function formatDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function getWeekDates(anchor: Date): DayCell[] {
  const today = new Date();
  const current = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const dayOfWeek = current.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
  const diffToMonday = (dayOfWeek + 6) % 7; // Monday is 0, Sunday is 6
  const monday = new Date(current);
  monday.setDate(current.getDate() - diffToMonday);

  const cells: DayCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    cells.push({
      date: d,
      dateKey: formatDateKey(d),
      dayNumber: d.getDate(),
      dayName: DAYS_OF_WEEK[i],
      isCurrentMonth: d.getMonth() === anchor.getMonth(),
      isToday: isSameDay(d, today),
    });
  }
  return cells;
}

export function getMonthMatrix(year: number, monthIndex: number): DayCell[] {
  const today = new Date();
  const firstDay = new Date(year, monthIndex, 1);
  const dayOfWeek = firstDay.getDay(); // 0 is Sunday
  const diffToMonday = (dayOfWeek + 6) % 7;

  const startDate = new Date(year, monthIndex, 1 - diffToMonday);
  const matrix: DayCell[] = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);

    // If 35 days have elapsed and we are strictly into the next month, omit the 6th row
    if (i === 35 && d.getMonth() !== monthIndex) {
      break;
    }

    matrix.push({
      date: d,
      dateKey: formatDateKey(d),
      dayNumber: d.getDate(),
      dayName: DAYS_OF_WEEK[i % 7],
      isCurrentMonth: d.getMonth() === monthIndex,
      isToday: isSameDay(d, today),
    });
  }
  return matrix;
}

export function groupEventsByDate<T extends { start_time: string }>(events: T[]): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const event of events) {
    if (!event.start_time) continue;
    const d = new Date(event.start_time);
    const key = formatDateKey(d);
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(event);
  }
  return groups;
}

export function formatWeekRange(weekCells: DayCell[]): string {
  if (weekCells.length === 0) return '';
  const first = weekCells[0].date;
  const last = weekCells[weekCells.length - 1].date;

  const firstMonth = MONTH_NAMES[first.getMonth()].slice(0, 3);
  const lastMonth = MONTH_NAMES[last.getMonth()].slice(0, 3);

  if (first.getMonth() === last.getMonth()) {
    return `${firstMonth} ${first.getDate()} – ${last.getDate()}, ${first.getFullYear()}`;
  }
  return `${firstMonth} ${first.getDate()} – ${lastMonth} ${last.getDate()}, ${first.getFullYear()}`;
}
