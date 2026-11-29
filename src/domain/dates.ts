import { DateString } from './types';

// Asia/Kolkata is UTC+05:30
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Return today's date in IST as "YYYY-MM-DD" */
export function today(): DateString {
  return toISTDateString(new Date());
}

/** Convert a Date object to IST "YYYY-MM-DD" */
export function toISTDateString(date: Date): DateString {
  const istDate = new Date(date.getTime() + IST_OFFSET_MS);
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse "YYYY-MM-DD" into a UTC Date matching IST midnight */
export function fromDateString(ds: DateString): Date {
  const [y, m, d] = ds.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - IST_OFFSET_MS);
}

/** Add or subtract calendar days from "YYYY-MM-DD" */
export function addDays(ds: DateString, n: number): DateString {
  const [y, m, d] = ds.split('-').map(Number);
  // Calculate in UTC calendar days to avoid daylight saving issues
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/**
 * Get day of week for a DateString (0 = Sunday, 1 = Monday, ..., 6 = Saturday).
 * Calculated in IST.
 */
export function getDayOfWeek(ds: DateString): number {
  const [y, m, d] = ds.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCDay();
}

/** Returns the first day of the month: "YYYY-MM-01" */
export function startOfMonth(ds: DateString): DateString {
  const [y, m] = ds.split('-');
  return `${y}-${m}-01`;
}

/** Returns the last day of the month: "YYYY-MM-DD" */
export function endOfMonth(ds: DateString): DateString {
  const [y, m] = ds.split('-').map(Number);
  // Day 0 of next month is the last day of the current month
  const last = new Date(Date.UTC(y, m, 0));
  const d = String(last.getUTCDate()).padStart(2, '0');
  return `${y}-${String(m).padStart(2, '0')}-${d}`;
}

/** All dates between start and end inclusive */
export function eachDayOfPeriod(start: DateString, end: DateString): DateString[] {
  const days: DateString[] = [];
  let cur = start;
  while (cur <= end) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}

/** True if date is between start and end (inclusive) */
export function isBetween(date: DateString, start: DateString, end: DateString): boolean {
  return date >= start && date <= end;
}

/** "YYYY-MM" */
export function monthLabel(ds: DateString): string {
  return ds.slice(0, 7);
}

/** First day of previous month */
export function prevMonthStart(ds: DateString): DateString {
  const [y, m] = ds.split('-').map(Number);
  if (m === 1) return `${y - 1}-12-01`;
  return `${y}-${String(m - 1).padStart(2, '0')}-01`;
}

/** First day of next month */
export function nextMonthStart(ds: DateString): DateString {
  const [y, m] = ds.split('-').map(Number);
  if (m === 12) return `${y + 1}-01-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

/** Human readable date: "28 Nov 2026" */
export function formatDate(ds: DateString): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = ds.split('-').map(Number);
  return `${d} ${months[m - 1]} ${y}`;
}

/** Human readable month-year: "November 2026" */
export function formatMonthYear(ds: DateString): string {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const [y, m] = ds.split('-').map(Number);
  return `${months[m - 1]} ${y}`;
}
