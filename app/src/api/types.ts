import type { Role, TabName } from '../config';

export type { Role, TabName };

export interface User {
  id: string;
  name: string;
  role: Role;
  active?: boolean;
}

export interface Session {
  user: User;
  token: string;
}

/** A customer row: the 34 Sheet columns, all optional except id. */
export interface Customer {
  id: string;
  name?: string;
  fatherName?: string;
  address?: string;
  receivingAddress?: string;
  cnic?: string;
  purchaseDate?: string;
  cheque?: string;
  bankName?: string;
  /** Phone numbers are strings only — never Number(). */
  phone?: string;
  product?: string;
  totalPrice?: number;
  totalInstallments?: number;
  pendingInstallments?: number;
  remainingInstallments?: number;
  advance?: number;
  remainingAmount?: number;
  g1Name?: string;
  g1Father?: string;
  g1Cnic?: string;
  g1Phone?: string;
  g2Name?: string;
  g2Phone?: string;
  _created?: string;
  [key: string]: unknown;
}

export interface StockRow {
  id: string;
  date?: string;
  type?: 'In' | 'Out';
  product?: string;
  qty?: number;
  note?: string;
  _created?: string;
}

export interface ExpenseRow {
  id: string;
  date?: string;
  category?: string;
  amount?: number;
  note?: string;
  _created?: string;
}

export interface CashRow {
  id: string;
  date?: string;
  type?: 'Received' | 'Paid Out';
  amount?: number;
  account?: string;
  holder?: string;
  note?: string;
  _created?: string;
}

export interface PendingEntry {
  id: string;
  targetTab: TabName;
  /** JSON-stringified payload as stored in the Sheet Pending tab. */
  payload: string | Record<string, unknown>;
  by?: string;
  at?: string;
  status?: string;
}

export interface DataCache {
  Customers: Customer[];
  Stock: StockRow[];
  Expenses: ExpenseRow[];
  Cash: CashRow[];
  Pending: PendingEntry[];
}

export type OutboxOpType = 'append' | 'update' | 'approve' | 'reject';

/** One queued write. `opId` makes the op identifiable; the row `id` makes
 *  the server-side append idempotent (server v3 dedupes by row id). */
export interface OutboxOp {
  opId: string;
  op: OutboxOpType;
  tab?: TabName;
  id?: string;
  row?: Record<string, unknown>;
  targetTab?: TabName;
  createdAt: string;
}

export interface BridgeResult {
  ok: boolean;
  error?: string;
  hasUsers?: boolean;
  users?: User[];
  user?: User;
  token?: string;
  triesLeft?: number;
  mustChangePin?: boolean;
  rows?: Record<string, unknown>[];
  [key: string]: unknown;
}
