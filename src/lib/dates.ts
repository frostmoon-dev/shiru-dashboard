/** Everything here uses the local calendar day, so "today" ends at the user's midnight and not at UTC's. */
const DAY = 86_400_000;

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Counted between UTC midnights of the local dates, so a clock change never adds or drops a day.
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;

const daysInYear = (year: number) => (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;

/** The year being planned: 2027 first, and after it whichever year it is. */
export const planYear = (d: Date) => Math.max(2027, d.getFullYear());

export function yearLine(d: Date): string {
  const year = d.getFullYear();
  if (year < 2027) {
    const left = dayNumber(new Date(2027, 0, 1)) - dayNumber(d);
    return left === 1 ? '2027 begins tomorrow' : `2027 begins in ${left} days`;
  }
  return `Day ${dayNumber(d) - dayNumber(new Date(year, 0, 1)) + 1} of ${daysInYear(year)}`;
}

export const weekday = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long' });
export const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const dayAndMonth = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
/** "today", "yesterday", "5 days ago", and after two weeks the date itself. */
export function daysAgo(d: Date, now: Date): string {
  const days = dayNumber(now) - dayNumber(d);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return days < 14 ? `${days} days ago` : longDate(d);
}
export const shortDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** The time as this device writes it, 12 or 24 hours, with AM or PM kept apart so it can be set smaller. */
export function timeOfDay(d: Date) {
  const parts = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatToParts(d);
  const half = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const digits = parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim();
  return { digits, half, whole: half ? `${digits} ${half}` : digits };
}
