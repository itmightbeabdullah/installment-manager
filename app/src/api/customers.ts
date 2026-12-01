/**
 * Customer math — pure functions ported from js/customers.js and
 * js/calculator.js. No I/O here, so screens and the API layer share them.
 */
import { MAX_INSTALLMENTS } from '../config';
import type { Customer } from './types';
import { clampMonths } from './sanitize';

export interface CustomerSummary {
  paidCount: number;
  paidSum: number;
  /** Per-installment amount of the plan: (total − advance) / months. */
  planInstallment: number;
  pendingInstallments: number;
  remainingInstallments: number;
  remainingAmount: number;
}

export function summarize(c: Customer): CustomerSummary {
  const total = Number(c.totalPrice) || 0;
  const advance = Number(c.advance) || 0;
  const plan = clampMonths(Number(c.totalInstallments) || 0);
  let paidCount = 0;
  let paidSum = 0;
  for (let n = 1; n <= MAX_INSTALLMENTS; n++) {
    const v = Number(c[`inst${n}`]) || 0;
    if (v > 0) {
      paidCount++;
      paidSum += v;
    }
  }
  const remainingAmount = Math.max(0, total - advance - paidSum);
  return {
    paidCount,
    paidSum,
    planInstallment: plan > 0 ? Math.round((total - advance) / plan) : 0,
    pendingInstallments: Math.max(0, plan - paidCount),
    remainingInstallments: Math.max(0, plan - paidCount),
    remainingAmount,
  };
}

/** Fill the computed columns on a record before it is saved. */
export function recompute(c: Customer): Customer {
  const s = summarize(c);
  c.pendingInstallments = s.pendingInstallments;
  c.remainingInstallments = s.remainingInstallments;
  c.remainingAmount = s.remainingAmount;
  return c;
}

/** First empty installment slot (inst1..inst12), or null when fully paid. */
export function nextInstallmentSlot(c: Customer): string | null {
  for (let n = 1; n <= MAX_INSTALLMENTS; n++) {
    const k = `inst${n}`;
    if (!c[k] || Number(c[k]) <= 0) return k;
  }
  return null;
}

/** Home-screen calculator. Formula (confirmed):
 *  per-installment = (remaining + markup) / months,
 *  remaining = price − advance, markup = remaining × markup%. */
export function calcInstallment(price: number, markupPct: number, advance: number, months: number) {
  const remaining = Math.max(0, (Number(price) || 0) - (Number(advance) || 0));
  const markup = remaining * ((Number(markupPct) || 0) / 100);
  const total = remaining + markup;
  const m = clampMonths(months);
  return { remaining, markup, total, perInstallment: m > 0 ? total / m : 0, months: m };
}

/** Validate a plan's totalInstallments: must be 1..12 (data model limit). */
export function validTotalInstallments(n: unknown): boolean {
  const v = Number(n);
  return Number.isFinite(v) && v >= 1 && v <= MAX_INSTALLMENTS;
}
