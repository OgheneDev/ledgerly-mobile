/**
 * Money is integer kobo everywhere. The API sends kobo as decimal strings and takes it as
 * numbers; on the device it is BigInt so nothing is ever rounded through floating point.
 */
export type Kobo = string | number | bigint;

const MAX_INPUT_KOBO = BigInt(Number.MAX_SAFE_INTEGER);

export const toBig = (value: Kobo | null | undefined): bigint => {
  if (value === null || value === undefined || value === '') return 0n;
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.trunc(value));
  return BigInt(value);
};

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+$)/g, ',');

/** ₦1,250.50 — or ₦1,250 with `whole`. */
export function formatNaira(
  value: Kobo | null | undefined,
  opts: { whole?: boolean; sign?: boolean } = {},
): string {
  const kobo = toBig(value);
  const negative = kobo < 0n;
  const abs = negative ? -kobo : kobo;
  const naira = group((abs / 100n).toString());
  const rest = (abs % 100n).toString().padStart(2, '0');
  const body = opts.whole ? `₦${naira}` : `₦${naira}.${rest}`;
  if (negative) return `-${body}`;
  return opts.sign && kobo > 0n ? `+${body}` : body;
}

/** ₦1.2M, ₦850K — for chart labels only. */
export function formatCompact(value: Kobo): string {
  const kobo = toBig(value);
  const negative = kobo < 0n;
  const naira = (negative ? -kobo : kobo) / 100n;
  const units: [bigint, string][] = [
    [1_000_000_000n, 'B'],
    [1_000_000n, 'M'],
    [1_000n, 'K'],
  ];
  let out = `₦${naira}`;
  for (const [size, suffix] of units) {
    if (naira >= size) {
      const tenths = (naira * 10n) / size;
      const whole = tenths / 10n;
      const frac = tenths % 10n;
      out = `₦${whole}${frac && whole < 100n ? `.${frac}` : ''}${suffix}`;
      break;
    }
  }
  return negative ? `-${out}` : out;
}

/**
 * Parses what the user typed ("1,250.5") into kobo. Returns null when it isn't a valid
 * positive amount with at most two decimal places.
 */
export function parseNaira(input: string, allowZero = false): number | null {
  const cleaned = input.replace(/[,\s₦]/g, '');
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const kobo = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
  if (kobo > MAX_INPUT_KOBO) return null;
  if (kobo === 0n && !allowZero) return null;
  return Number(kobo);
}

/** Signed variant for opening balances (credit cards can start negative). */
export function parseSignedNaira(input: string): number | null {
  const trimmed = input.trim();
  const negative = trimmed.startsWith('-');
  const value = parseNaira(negative ? trimmed.slice(1) : trimmed, true);
  if (value === null) return null;
  return negative ? -value : value;
}

/** Kobo to an editable naira string, without grouping: 125050 -> "1250.50". */
export function toInput(value: Kobo | null | undefined): string {
  if (value === null || value === undefined) return '';
  const kobo = toBig(value);
  const negative = kobo < 0n;
  const abs = negative ? -kobo : kobo;
  const rest = abs % 100n;
  const text = rest === 0n ? `${abs / 100n}` : `${abs / 100n}.${rest.toString().padStart(2, '0')}`;
  return negative ? `-${text}` : text;
}

/** Live formatting while typing: groups thousands, keeps up to two decimals. */
export function maskNaira(input: string): string {
  const cleaned = input.replace(/[^\d.]/g, '');
  const [whole = '', ...fractions] = cleaned.split('.');
  const wholeDigits = whole.replace(/^0+(?=\d)/, '');
  const grouped = group(wholeDigits);
  if (fractions.length === 0) return grouped;
  return `${grouped || '0'}.${fractions.join('').slice(0, 2)}`;
}

/** Fraction of a whole for progress bars: 0..1, never NaN. */
export function ratio(part: Kobo, whole: Kobo): number {
  const w = toBig(whole);
  if (w <= 0n) return 0;
  const p = toBig(part);
  if (p <= 0n) return 0;
  const permille = Number((p * 1000n) / w);
  return Math.min(permille / 1000, 1);
}

/** For chart scaling only (display), never for stored values. */
export const toChartNumber = (value: Kobo) => Number(toBig(value) / 100n);
