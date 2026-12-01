/**
 * Sanitization (bug fix: formula injection).
 * Neutralize values that a spreadsheet would treat as a formula, and strip
 * control characters. Applied to every text field before it is stored or
 * sent to the bridge.
 */
export function sanitizeText(value: unknown): string {
  if (value === undefined || value === null) return '';
  let s = String(value);
  // Strip control characters (keep tab/newline out of single-line fields).
  // eslint-disable-next-line no-control-regex
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  s = s.trim();
  // Leading =, +, -, @ would make Sheets/Excel evaluate the cell as a formula.
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

/** Sanitize every string value of a row object (numbers/dates pass through). */
export function sanitizeRow<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const k of Object.keys(out)) {
    const v = out[k];
    if (typeof v === 'string') out[k] = sanitizeText(v);
  }
  return out as T;
}

/**
 * Phone / CNIC / guarantor phones are stored as strings only.
 * Never Number() them: leading zeros and "+" would be lost and long numbers
 * would lose precision. Keeps digits, "+", spaces and "-".
 */
export function asPhoneString(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

/** Clamp/validate the installment-months selector: 1..12 always. */
export function clampMonths(n: number): number {
  if (!Number.isFinite(n)) return 12;
  return Math.min(12, Math.max(1, Math.round(n)));
}
