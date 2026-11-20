export interface ClubSummary {
  id?: string;
  name: string;
  avatar_url?: string | null;
}

/**
 * Formats a list of hosting clubs into a readable co-host label.
 * Example outputs:
 * - [] -> ""
 * - ["BU Hackers"] -> "BU Hackers"
 * - ["BU Hackers", "Design Club"] -> "BU Hackers × Design Club"
 * - ["BU Hackers", "Design Club", "Robotics Club"] -> "BU Hackers + 2 others"
 */
export function formatCoHostLabel(clubs: (ClubSummary | string)[]): string {
  if (!clubs || clubs.length === 0) return '';

  const names = clubs.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} × ${names[1]}`;

  return `${names[0]} + ${names.length - 1} others`;
}

/**
 * Detailed label showing all names separated by ×
 */
export function formatAllCoHosts(clubs: (ClubSummary | string)[]): string {
  if (!clubs || clubs.length === 0) return '';
  const names = clubs.map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean);
  return names.join(' × ');
}
