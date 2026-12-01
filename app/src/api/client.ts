/**
 * Installment Manager — API layer (TypeScript port of js/api.js).
 * THE ONLY data layer. No screen talks to Google Sheets or localStorage
 * directly — everything goes through here.
 *
 * - Offline-first: every write lands in the local cache immediately AND is
 *   enqueued in the outbox (never fire-and-forget). syncOutbox() flushes
 *   queued ops in order when online; failed ops stay queued.
 * - Pull sync: full read of all 5 tabs on login, every 60s when online,
 *   and on the 'online' event.
 * - The session token rides along automatically; if the bridge rejects it
 *   ('auth'), a session-expired event fires and AuthContext bounces to login.
 */
import { useSyncExternalStore } from 'react';
import { BRIDGE_URL, CURRENCY, TABS } from '../config';
import type { TabName } from '../config';
import type {
  BridgeResult,
  CashRow,
  Customer,
  DataCache,
  OutboxOp,
  PendingEntry,
  Session,
} from './types';
import { sanitizeRow } from './sanitize';
import { nextInstallmentSlot, recompute, summarize } from './customers';

const LS_DATA = 'im_data_v1';
const LS_OUTBOX = 'im_outbox_v1';
const LS_SESSION = 'im_session_v1';

export const SESSION_EXPIRED_EVENT = 'im-session-expired';
const DATA_EVENT = 'im-data-changed';

export function uid(): string {
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function endpoint(): string {
  return BRIDGE_URL.trim();
}

export function money(n: unknown): string {
  const v = Number(n) || 0;
  return CURRENCY + ' ' + v.toLocaleString('en-PK');
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/* ---- local cache ------------------------------------------------------ */

function emptyData(): DataCache {
  return { Customers: [], Stock: [], Expenses: [], Cash: [], Pending: [] };
}

function loadCache(): DataCache {
  try {
    return JSON.parse(localStorage.getItem(LS_DATA) || '') as DataCache;
  } catch {
    return emptyData();
  }
}

let cache: DataCache = loadCache();
let version = 0;
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(LS_DATA, JSON.stringify(cache));
  } catch {
    /* storage full/unavailable — in-memory cache still works this session */
  }
}

function notify() {
  version++;
  listeners.forEach((l) => l());
  window.dispatchEvent(new CustomEvent(DATA_EVENT));
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** React hook: re-render whenever the data cache changes. */
export function useDataVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** Snapshot of the local cache (the UI's source of truth). */
export function getData(): DataCache {
  return cache;
}

export function getSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(LS_SESSION) || '') as Session;
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  localStorage.setItem(LS_SESSION, JSON.stringify(s));
}

function token(): string | null {
  return getSession()?.token ?? null;
}

/* ---- outbox ------------------------------------------------------------ */

function loadOutbox(): OutboxOp[] {
  try {
    return JSON.parse(localStorage.getItem(LS_OUTBOX) || '') as OutboxOp[];
  } catch {
    return [];
  }
}

function saveOutbox(q: OutboxOp[]) {
  try {
    localStorage.setItem(LS_OUTBOX, JSON.stringify(q));
  } catch {
    /* keep going — the in-memory queue is lost on reload, but the local
       cache already holds the applied change */
  }
}

export function outboxCount(): number {
  return loadOutbox().length;
}

function enqueue(op: Omit<OutboxOp, 'opId' | 'createdAt'>) {
  const q = loadOutbox();
  q.push({ ...op, opId: uid(), createdAt: new Date().toISOString() });
  saveOutbox(q);
  notify();
}

/* ---- bridge ------------------------------------------------------------ */

export async function bridge(req: Record<string, unknown>): Promise<BridgeResult> {
  const url = endpoint();
  if (!url) return { ok: false, error: 'no-endpoint' };
  const sent = token();
  const body: Record<string, unknown> = { ...req };
  if (sent) body.token = sent;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as BridgeResult;
    if (data && !data.ok && data.error === 'auth' && sent) {
      // Token rejected: the stored session is dead.
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }
    return data;
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e) };
  }
}

/* ---- server-side login (Users tab) ------------------------------------- */

export function hasUsers() {
  return bridge({ action: 'hasUsers' });
}
export function loginUsers() {
  return bridge({ action: 'loginUsers' });
}
export function login(name: string, pin: string) {
  return bridge({ action: 'login', name, pin });
}
export function createFirstAdmin(name: string, pin: string) {
  return bridge({ action: 'createFirstAdmin', name, pin });
}
export function listUsers() {
  return bridge({ action: 'listUsers' });
}
export function addUser(u: { name: string; pin: string; role: string }) {
  return bridge({ action: 'addUser', name: u.name, pin: u.pin, role: u.role });
}
export function updateUser(patch: { id: string; pin?: string; role?: string; active?: boolean }) {
  return bridge({ action: 'updateUser', id: patch.id, pin: patch.pin, role: patch.role, active: patch.active });
}
export function removeUser(id: string) {
  return bridge({ action: 'removeUser', id });
}
export function serverLogout() {
  return bridge({ action: 'logout' });
}

/* ---- reads / pull sync -------------------------------------------------- */

/** Local rows now; refresh from the Sheet in the background when online. */
export function read(tab: TabName): (Customer | CashRow | PendingEntry | Record<string, unknown>)[] {
  if (endpoint() && isOnline()) {
    void bridge({ action: 'read', tab }).then((res) => {
      if (res && res.ok && Array.isArray(res.rows)) {
        (cache as unknown as Record<string, unknown[]>)[tab] = res.rows as unknown[];
        persist();
        notify();
      }
    });
  }
  return (cache[tab] as unknown as (Customer | CashRow | PendingEntry | Record<string, unknown>)[]).slice();
}

/** Full pull of all 5 tabs from the server. Runs on login, every 60s when
 *  online, and on the 'online' event. Returns false when it could not run. */
export async function pullAll(): Promise<boolean> {
  if (!endpoint() || !isOnline()) return false;
  for (const tab of TABS) {
    const res = await bridge({ action: 'read', tab });
    if (res && res.ok && Array.isArray(res.rows)) {
      (cache as unknown as Record<string, unknown[]>)[tab] = res.rows as unknown[];
    }
  }
  persist();
  notify();
  await syncOutbox();
  return true;
}

let pullTimer: ReturnType<typeof setInterval> | null = null;
let onlineListenerOn = false;

/** Start the 60s pull loop + 'online' flush. Call once from the app root. */
export function startSyncLoop() {
  if (pullTimer) return;
  pullTimer = setInterval(() => {
    if (isOnline()) void pullAll();
  }, 60_000);
  if (!onlineListenerOn) {
    onlineListenerOn = true;
    window.addEventListener('online', () => void pullAll());
    window.addEventListener('offline', () => notify());
  }
}

/* ---- writes (NEVER fire-and-forget) ------------------------------------- */
/* Every write: apply locally, enqueue an op, attempt a sync. Offline writes
 * stay queued in the outbox and flush in order when back online. */

function pendingRow(entry: PendingEntry): Record<string, unknown> {
  return {
    id: entry.id,
    targetTab: entry.targetTab,
    by: entry.by,
    at: entry.at,
    status: 'pending',
    payload: typeof entry.payload === 'string' ? entry.payload : JSON.stringify(entry.payload),
  };
}

export async function append(
  tab: TabName,
  row: Record<string, unknown>,
  via: 'direct' | 'pending' = 'direct',
  byName?: string,
): Promise<Record<string, unknown>> {
  const clean = sanitizeRow({ id: row.id || uid(), _created: new Date().toISOString(), ...row });
  if (via === 'pending') {
    const entry: PendingEntry = {
      id: uid(),
      targetTab: tab,
      payload: clean,
      by: byName || 'staff',
      at: new Date().toISOString(),
      status: 'pending',
    };
    cache.Pending.push(entry);
    persist();
    enqueue({ op: 'append', tab: 'Pending', row: pendingRow(entry) });
    void syncOutbox();
    return entry as unknown as Record<string, unknown>;
  }
  (cache[tab] as Record<string, unknown>[]).push(clean);
  persist();
  enqueue({ op: 'append', tab, row: clean });
  notify();
  void syncOutbox();
  return clean;
}

export async function update(
  tab: TabName,
  id: string,
  patch: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const rows = cache[tab] as Record<string, unknown>[];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      rows[i] = { ...rows[i], ...sanitizeRow(patch) };
      persist();
      enqueue({ op: 'update', tab, id, row: rows[i] });
      notify();
      void syncOutbox();
      return rows[i];
    }
  }
  return null;
}

export function findCustomer(id: string): Customer | null {
  return cache.Customers.find((c) => c.id === id) ?? null;
}

/** Apply a pending entry to its target tab (local side of approve). */
export function applyPending(entry: PendingEntry): Record<string, unknown> | null {
  const p = (typeof entry.payload === 'string' ? JSON.parse(entry.payload) : entry.payload) as Record<string, unknown>;
  if (entry.targetTab === 'Customers' && p._kind === 'payment') {
    const cust = findCustomer(String(p.customerId || ''));
    if (!cust) return null;
    const slot = nextInstallmentSlot(cust);
    if (slot) cust[slot] = Number(p.amount) || 0;
    recompute(cust);
    cache.Cash.push({
      id: uid(),
      date: String(p.date || today()),
      type: 'Received',
      amount: Number(p.amount) || 0,
      account: String(p.account || 'Cash'),
      holder: entry.by || '',
      note: 'Installment — ' + (cust.name || ''),
      _created: new Date().toISOString(),
    });
    persist();
    notify();
    return cust as unknown as Record<string, unknown>;
  }
  (cache[entry.targetTab] as Record<string, unknown>[]).push({ id: uid(), ...sanitizeRow(p) });
  persist();
  notify();
  return p;
}

export async function approve(pendingId: string): Promise<Record<string, unknown> | null> {
  const idx = cache.Pending.findIndex((p) => p.id === pendingId);
  if (idx === -1) return null;
  const entry = cache.Pending[idx];
  cache.Pending.splice(idx, 1);
  const applied = applyPending(entry);
  persist();
  if (applied) {
    // NOTE: the server-side approve (bridge v3) is expected to mirror
    // applyPending — write the row into its target tab, including the cash
    // movement for a payment. If the server does NOT do that, the cash row
    // needs a separate append op; flag it to the parent if approve ever
    // stops recording cash server-side.
    enqueue({ op: 'approve', id: pendingId, targetTab: entry.targetTab, row: applied });
  } else {
    enqueue({ op: 'reject', id: pendingId });
  }
  notify();
  void syncOutbox();
  return applied;
}

export async function reject(pendingId: string): Promise<boolean> {
  cache.Pending = cache.Pending.filter((p) => p.id !== pendingId);
  persist();
  enqueue({ op: 'reject', id: pendingId });
  notify();
  void syncOutbox();
  return true;
}

/* ---- payments ------------------------------------------------------------ */

export interface PaymentInput {
  customerId: string;
  amount: number;
  date: string;
  method: string;
  account?: string;
  note?: string;
}

export interface PaymentResult {
  ok: boolean;
  error?: string;
  receiptNo?: string;
  installmentNo?: number;
  pending?: boolean;
}

/**
 * Record an installment payment. Admin: applies locally (fills the next
 * empty instN slot 1..12, recomputes pending/remaining, appends a Cash row)
 * AND enqueues both ops (update Customers row + append Cash row) so the
 * payment syncs. Staff: goes to Pending for admin approval.
 */
export async function recordPayment(
  input: PaymentInput,
  opts: { isStaff: boolean; byName: string },
): Promise<PaymentResult> {
  const cust = findCustomer(input.customerId);
  if (!cust) return { ok: false, error: 'customer-not-found' };
  const s = summarize(cust);
  const slot = nextInstallmentSlot(cust);
  if (!slot) return { ok: false, error: 'plan-full' };
  if (!input.amount || input.amount <= 0) return { ok: false, error: 'bad-amount' };

  const receiptNo = 'RCPT-' + Date.now().toString().slice(-8);
  const installmentNo = s.paidCount + 1;
  const payload: Record<string, unknown> = {
    _kind: 'payment',
    customerId: cust.id,
    customerName: cust.name,
    amount: input.amount,
    date: input.date,
    method: input.method,
    account: input.account || '',
    note: input.note || '',
    installmentNo,
    receiptNo,
    by: opts.byName,
  };

  if (opts.isStaff) {
    await append('Customers', payload, 'pending', opts.byName);
    return { ok: true, receiptNo, installmentNo, pending: true };
  }

  // Admin: apply now, locally and in the outbox — never fire-and-forget.
  cust[slot] = input.amount;
  recompute(cust);
  const cashRow: CashRow = {
    id: uid(),
    date: input.date,
    type: 'Received',
    amount: input.amount,
    account: input.account || 'Cash',
    holder: opts.byName,
    note: 'Installment — ' + (cust.name || ''),
    _created: new Date().toISOString(),
  };
  cache.Cash.push(cashRow);
  persist();
  enqueue({ op: 'update', tab: 'Customers', id: cust.id, row: { ...cust } });
  enqueue({ op: 'append', tab: 'Cash', row: { ...cashRow } });
  notify();
  void syncOutbox();
  return { ok: true, receiptNo, installmentNo, pending: false };
}

/* ---- offline queue ------------------------------------------------------- */

function opToRequest(op: OutboxOp): Record<string, unknown> {
  if (op.op === 'approve') return { action: 'approve', id: op.id, targetTab: op.targetTab, row: op.row };
  if (op.op === 'reject') return { action: 'reject', id: op.id };
  return { action: op.op, tab: op.tab, id: op.id, row: op.row };
}

/**
 * Flush queued ops in order. On the first transient failure the rest stay
 * queued. A 'forbidden' op is a permanent server rejection: it is dropped
 * (and logged) so one bad op can never block the whole queue. An 'auth'
 * failure stops the flush — the session is dead and the user must log in.
 */
export async function syncOutbox(): Promise<number> {
  const q = loadOutbox();
  if (!endpoint() || !isOnline() || !q.length) return q.length;
  const remaining: OutboxOp[] = [...q];
  while (remaining.length > 0) {
    const op = remaining[0];
    const res = await bridge(opToRequest(op));
    if (res && res.ok) {
      remaining.shift();
      continue;
    }
    if (res && res.error === 'forbidden') {
      console.warn('[api] dropping forbidden op', op.opId, op.op);
      remaining.shift();
      continue;
    }
    break; // transient failure (or auth) — keep the rest queued
  }
  saveOutbox(remaining);
  notify();
  return remaining.length;
}

/* ---- data management ----------------------------------------------------- */

export function exportAll(): string {
  return JSON.stringify(cache, null, 2);
}

export function importAll(json: string) {
  const d = JSON.parse(json) as Partial<DataCache>;
  (Object.keys(emptyData()) as TabName[]).forEach((t) => {
    if (Array.isArray(d[t])) (cache as unknown as Record<string, unknown[]>)[t] = d[t] as unknown[];
  });
  persist();
  notify();
}

/** Clear ALL local data (used by logout). */
export function clearLocalData() {
  cache = emptyData();
  saveOutbox([]);
  try {
    localStorage.removeItem(LS_DATA);
    localStorage.removeItem(LS_OUTBOX);
    localStorage.removeItem(LS_SESSION);
  } catch {
    /* ignore */
  }
  persist();
  notify();
}
