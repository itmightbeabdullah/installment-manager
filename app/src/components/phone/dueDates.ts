/**
 * Installment due dates — shared by the phone Home and CustomerDetail
 * screens. Due date of installment N (1-based) is the purchase date + N
 * months. No purchase date on the record means no computable due date.
 */

/** Add N calendar months to a YYYY-MM-DD date, clamping the day to the
 *  target month (e.g. Jan 31 + 1 month -> Feb 28). Returns '' for a bad
 *  input date. */
export function addMonths(dateStr: string, months: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return '';
  const day = Number(m[3]);
  const target = new Date(Number(m[1]), Number(m[2]) - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${p(target.getMonth() + 1)}-${p(target.getDate())}`;
}

/** Due date (YYYY-MM-DD) of installment `n` for a purchase, or '' when the
 *  record has no purchase date. */
export function installmentDueDate(purchaseDate: string | undefined, n: number): string {
  if (!purchaseDate) return '';
  return addMonths(purchaseDate, n);
}
