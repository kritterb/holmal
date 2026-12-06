/** Date helpers working with ISO dates ("2026-12-08") in the device's time zone. */

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(isoDate: string, days: number): string {
  const date = fromIsoDate(isoDate);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** All dates from `start`, `count` days long. */
export function dateRange(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, offset) => addDays(start, offset));
}

/** ISO 8601 calendar week (weeks start on Monday; week 1 contains January 4th). */
export function isoWeekNumber(isoDate: string): number {
  const date = fromIsoDate(isoDate);
  const dayOfWeek = (date.getDay() + 6) % 7; // Monday = 0
  date.setDate(date.getDate() - dayOfWeek + 3); // Thursday of this week
  const firstThursday = new Date(date.getFullYear(), 0, 4);
  const daysSinceFirstThursday = (date.getTime() - firstThursday.getTime()) / 86_400_000;
  return 1 + Math.round((daysSinceFirstThursday - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

export function isMonday(isoDate: string): boolean {
  return fromIsoDate(isoDate).getDay() === 1;
}
