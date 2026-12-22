/** Calendar dates are 'YYYY-MM-DD' strings, like the API. */

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date in the given IANA time zone (the workspace's), or on the device. */
export function todayIn(timezone?: string): string {
  try {
    if (timezone) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
    }
  } catch {
    // fall through to the device's date
  }
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export const startOfMonth = (date: string) => `${date.slice(0, 7)}-01`;
export const startOfYear = (date: string) => `${date.slice(0, 4)}-01-01`;

export const isIsoDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 12 Dec 2026 */
export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 12 Dec */
export function formatShortDate(date: string): string {
  const [, m, d] = date.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Dec (or Dec '26 with year) */
export function formatMonth(date: string, withYear = false): string {
  const [y, m] = date.split('-').map(Number);
  return withYear ? `${MONTHS[m - 1]} '${String(y).slice(2)}` : MONTHS[m - 1];
}

/** "Today", "Yesterday", "In 3 days", "2 days ago" */
export function relativeDay(date: string, today: string): string {
  const diff = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 14) return `In ${diff} days`;
  if (diff < -1 && diff > -14) return `${-diff} days ago`;
  return formatDate(date);
}

/** For timestamps such as notification times. */
export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
