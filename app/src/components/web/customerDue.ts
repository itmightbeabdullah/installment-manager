import type { Customer, PendingEntry } from '../../api/types';
import { summarize } from '../../api/customers';
import { money } from '../../api/client';
import { MAX_INSTALLMENTS } from '../../config';

/**
 * Due-date math for the web screens.
 *
 * The Sheet has NO due-date column, so the next installment is derived:
 * installments are monthly, installment n is due purchaseDate + n months,
 * so the next unpaid installment is due purchaseDate + (paidCount + 1)
 * months. When there is no purchase date, the record's creation date is
 * used; with neither, no due date can be shown.
 */
export type DueStatus = 'completed' | 'overdue' | 'due-soon' | 'on-track';

export interface DueInfo {
  status: DueStatus;
  /** Date the next installment is due, or null when it cannot be derived. */
  dueDate: Date | null;
  /** Whole days until the due date; negative when overdue, null when n/a. */
  daysUntil: number | null;
}

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}

function parseDate(s: unknown): Date | null {
  if (typeof s !== 'string' || !s) return null;
  const d = new Date(s.length === 10 ? s + 'T00:00:00' : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function dueInfo(c: Customer): DueInfo {
  const s = summarize(c);
  const total = Number(c.totalInstallments) || 0;
  if (s.remainingAmount <= 0 || (total > 0 && s.paidCount >= total)) {
    return { status: 'completed', dueDate: null, daysUntil: null };
  }
  const base = parseDate(c.purchaseDate) ?? parseDate(c._created);
  if (!base) return { status: 'on-track', dueDate: null, daysUntil: null };
  const due = addMonths(base, s.paidCount + 1);
  const days = Math.round(
    (startOfDay(due).getTime() - startOfDay(new Date()).getTime()) / 86_400_000,
  );
  if (days < 0) return { status: 'overdue', dueDate: due, daysUntil: days };
  if (days <= 30) return { status: 'due-soon', dueDate: due, daysUntil: days };
  return { status: 'on-track', dueDate: due, daysUntil: days };
}

/** Coarse status for the Customers filter chips. */
export type CustomerFilterStatus = 'active' | 'overdue' | 'completed';

export function filterStatus(c: Customer): CustomerFilterStatus {
  const d = dueInfo(c);
  if (d.status === 'completed') return 'completed';
  if (d.status === 'overdue') return 'overdue';
  return 'active';
}

export function formatDueDate(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export interface PaidInstallment {
  n: number;
  amount: number;
}

/** Paid installments in plan order (inst1..inst12 with an amount > 0). */
export function paymentHistory(c: Customer): PaidInstallment[] {
  const out: PaidInstallment[] = [];
  for (let n = 1; n <= MAX_INSTALLMENTS; n++) {
    const v = Number(c[`inst${n}`]) || 0;
    if (v > 0) out.push({ n, amount: v });
  }
  return out;
}

/** One-line human description of a Pending entry (mirrors Approvals). */
export function describePending(p: PendingEntry): string {
  let payload: Record<string, unknown>;
  try {
    payload =
      typeof p.payload === 'string'
        ? (JSON.parse(p.payload) as Record<string, unknown>)
        : (p.payload as Record<string, unknown>);
  } catch {
    return '—';
  }
  if (payload._kind === 'payment') {
    return `${String(payload.customerName || '')} — ${money(payload.amount)}`;
  }
  if (payload._kind === 'customer') {
    return `${String(payload.name || '')} — ${String(payload.product || '')}`;
  }
  return Object.entries(payload)
    .filter(([k]) => !k.startsWith('_') && k !== 'id')
    .slice(0, 3)
    .map(([, v]) => String(v))
    .join(' · ');
}
