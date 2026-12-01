/**
 * Installment Manager — config (React rebuild).
 * Single source of truth, ported from the root app's js/config.js:
 * change a label, a section, a customer field, a role or a markup option
 * HERE ONLY. Every screen renders from this file.
 */

export const APP_NAME = 'Installment Manager';
export const VERSION = '2.0.0';
export const CURRENCY = 'Rs';
export const BRIDGE_URL =
  'https://script.google.com/macros/s/AKfycbwSFDs8m-0PM9hUDLtkGl-Flgdzy2aufdN5P44Goi2lW6Kktm3inaHXtDc66yqb-vk2/exec';
export const ACCENT = '#0B7A4B';

/** Markup percentages offered by the home-screen calculator. */
export const MARKUP_OPTIONS = [20, 25, 30, 35, 40];

/** The data model caps installments at 12 (12 instN slots in the Sheet). */
export const MAX_INSTALLMENTS = 12;
export const MIN_PIN_LENGTH = 6;

export type TabName = 'Customers' | 'Stock' | 'Expenses' | 'Cash' | 'Pending';
export const TABS: TabName[] = ['Customers', 'Stock', 'Expenses', 'Cash', 'Pending'];

export type Role = 'admin' | 'staff';

export interface SectionDef {
  id: string;
  labelEn: string;
  labelUr: string;
}

/** Sections, in display order. Roles decide who sees what (see ROLES). */
export const SECTIONS: SectionDef[] = [
  { id: 'dashboard', labelEn: 'Dashboard', labelUr: 'ڈیش بورڈ' },
  { id: 'customers', labelEn: 'Customers', labelUr: 'کسٹمرز' },
  { id: 'calculator', labelEn: 'Calculator', labelUr: 'کیلکولیٹر' },
  { id: 'payments', labelEn: 'Collect Installment', labelUr: 'قسط وصول کریں' },
  { id: 'pending', labelEn: 'Pending Approvals', labelUr: 'زیرِ التوا منظوریاں' },
  { id: 'stock', labelEn: 'Stock In / Out', labelUr: 'اسٹاک ان / آؤٹ' },
  { id: 'expenses', labelEn: 'Expenses', labelUr: 'اخراجات' },
  { id: 'cash', labelEn: 'Cash / Accounts', labelUr: 'کیش / اکاؤنٹس' },
  { id: 'team', labelEn: 'Team & Roles', labelUr: 'ٹیم اور رولز' },
  { id: 'settings', labelEn: 'Settings', labelUr: 'سیٹنگز' },
];

/** Staff never sees Stock / Expenses / Cash / Pending / Team. */
export const ROLES: Record<Role, { labelEn: string; labelUr: string; sections: string[] }> = {
  admin: {
    labelEn: 'Admin',
    labelUr: 'ایڈمن',
    sections: ['dashboard', 'customers', 'calculator', 'payments', 'pending', 'stock', 'expenses', 'cash', 'team', 'settings'],
  },
  staff: {
    labelEn: 'Staff',
    labelUr: 'اسٹاف',
    sections: ['dashboard', 'customers', 'calculator', 'payments', 'settings'],
  },
};

export function canSee(role: Role | null, sectionId: string): boolean {
  if (!role) return sectionId === 'dashboard' || sectionId === 'calculator' || sectionId === 'settings';
  return ROLES[role].sections.includes(sectionId);
}

export interface FieldDef {
  key: string;
  labelEn: string;
  labelUr: string;
  type: 'text' | 'number' | 'date' | 'tel' | 'select';
  required?: boolean;
  computed?: boolean;
  options?: string[];
}

/**
 * Customer columns — defined ONCE here, in the exact sheet order
 * (34 columns). `computed` fields are calculated, never typed.
 */
export const CUSTOMER_COLUMNS: FieldDef[] = [
  { key: 'name', labelEn: 'Customer Name', labelUr: 'کسٹمر کا نام', type: 'text', required: true },
  { key: 'fatherName', labelEn: 'Father / Husband Name', labelUr: 'والد / شوہر کا نام', type: 'text' },
  { key: 'address', labelEn: 'Primary Address', labelUr: 'بنیادی پتہ', type: 'text' },
  { key: 'receivingAddress', labelEn: 'Receiving Address', labelUr: 'وصولی کا پتہ', type: 'text' },
  { key: 'cnic', labelEn: 'CNIC', labelUr: 'شناختی کارڈ', type: 'text' },
  { key: 'purchaseDate', labelEn: 'Date of Purchase', labelUr: 'خریداری کی تاریخ', type: 'date' },
  { key: 'cheque', labelEn: 'Bank Cheque Details', labelUr: 'بینک چیک کی تفصیل', type: 'text' },
  { key: 'bankName', labelEn: 'Bank Name', labelUr: 'بینک کا نام', type: 'text' },
  { key: 'phone', labelEn: 'Phone Number', labelUr: 'فون نمبر', type: 'tel', required: true },
  { key: 'product', labelEn: 'Product Name', labelUr: 'پراڈکٹ کا نام', type: 'text', required: true },
  { key: 'totalPrice', labelEn: 'Total Price', labelUr: 'کل قیمت', type: 'number', required: true },
  { key: 'totalInstallments', labelEn: 'Total Installments', labelUr: 'کل اقساط', type: 'number', required: true },
  { key: 'pendingInstallments', labelEn: 'Pending Installments', labelUr: 'باقی اقساط', type: 'number', computed: true },
  { key: 'remainingInstallments', labelEn: 'Remaining Installments', labelUr: 'باقی ماندہ اقساط', type: 'number', computed: true },
  { key: 'advance', labelEn: 'Advance Amount', labelUr: 'ایڈوانس رقم', type: 'number' },
  { key: 'inst1', labelEn: 'Installment 1', labelUr: 'قسط 1', type: 'number' },
  { key: 'inst2', labelEn: 'Installment 2', labelUr: 'قسط 2', type: 'number' },
  { key: 'inst3', labelEn: 'Installment 3', labelUr: 'قسط 3', type: 'number' },
  { key: 'inst4', labelEn: 'Installment 4', labelUr: 'قسط 4', type: 'number' },
  { key: 'inst5', labelEn: 'Installment 5', labelUr: 'قسط 5', type: 'number' },
  { key: 'inst6', labelEn: 'Installment 6', labelUr: 'قسط 6', type: 'number' },
  { key: 'inst7', labelEn: 'Installment 7', labelUr: 'قسط 7', type: 'number' },
  { key: 'inst8', labelEn: 'Installment 8', labelUr: 'قسط 8', type: 'number' },
  { key: 'inst9', labelEn: 'Installment 9', labelUr: 'قسط 9', type: 'number' },
  { key: 'inst10', labelEn: 'Installment 10', labelUr: 'قسط 10', type: 'number' },
  { key: 'inst11', labelEn: 'Installment 11', labelUr: 'قسط 11', type: 'number' },
  { key: 'inst12', labelEn: 'Installment 12', labelUr: 'قسط 12', type: 'number' },
  { key: 'remainingAmount', labelEn: 'Remaining Amount', labelUr: 'باقی رقم', type: 'number', computed: true },
  { key: 'g1Name', labelEn: 'Guarantor 1 — Name', labelUr: 'ضامن 1 — نام', type: 'text' },
  { key: 'g1Father', labelEn: 'Guarantor 1 — Father / Husband Name', labelUr: 'ضامن 1 — والد / شوہر کا نام', type: 'text' },
  { key: 'g1Cnic', labelEn: 'Guarantor 1 — CNIC', labelUr: 'ضامن 1 — شناختی کارڈ', type: 'text' },
  { key: 'g1Phone', labelEn: 'Guarantor 1 — Phone', labelUr: 'ضامن 1 — فون', type: 'tel' },
  { key: 'g2Name', labelEn: 'Guarantor 2 — Name', labelUr: 'ضامن 2 — نام', type: 'text' },
  { key: 'g2Phone', labelEn: 'Guarantor 2 — Phone', labelUr: 'ضامن 2 — فون', type: 'tel' },
];

export const STOCK_FIELDS: FieldDef[] = [
  { key: 'date', labelEn: 'Date', labelUr: 'تاریخ', type: 'date', required: true },
  { key: 'type', labelEn: 'Type', labelUr: 'قسم', type: 'select', options: ['In', 'Out'], required: true },
  { key: 'product', labelEn: 'Product', labelUr: 'پراڈکٹ', type: 'text', required: true },
  { key: 'qty', labelEn: 'Quantity', labelUr: 'مقدار', type: 'number', required: true },
  { key: 'note', labelEn: 'Note', labelUr: 'نوٹ', type: 'text' },
];

export const EXPENSE_FIELDS: FieldDef[] = [
  { key: 'date', labelEn: 'Date', labelUr: 'تاریخ', type: 'date', required: true },
  { key: 'category', labelEn: 'Category', labelUr: 'زمرہ', type: 'text', required: true },
  { key: 'amount', labelEn: 'Amount', labelUr: 'رقم', type: 'number', required: true },
  { key: 'note', labelEn: 'Note', labelUr: 'نوٹ', type: 'text' },
];

export const CASH_FIELDS: FieldDef[] = [
  { key: 'date', labelEn: 'Date', labelUr: 'تاریخ', type: 'date', required: true },
  { key: 'type', labelEn: 'Type', labelUr: 'قسم', type: 'select', options: ['Received', 'Paid Out'], required: true },
  { key: 'amount', labelEn: 'Amount', labelUr: 'رقم', type: 'number', required: true },
  { key: 'account', labelEn: 'Account', labelUr: 'اکاؤنٹ', type: 'text', required: true },
  { key: 'holder', labelEn: 'Held By', labelUr: 'کس کے پاس ہے', type: 'text', required: true },
  { key: 'note', labelEn: 'Note', labelUr: 'نوٹ', type: 'text' },
];

/** Payment form fields (Collect screen), ported from js/payments.js. */
export const PAYMENT_FIELDS: FieldDef[] = [
  { key: 'amount', labelEn: 'Amount', labelUr: 'رقم', type: 'number', required: true },
  { key: 'date', labelEn: 'Date', labelUr: 'تاریخ', type: 'date', required: true },
  { key: 'method', labelEn: 'Payment Method', labelUr: 'ادائیگی کا طریقہ', type: 'select', options: ['Cash', 'Bank / Account'], required: true },
  { key: 'account', labelEn: 'Account', labelUr: 'اکاؤنٹ', type: 'text' },
  { key: 'note', labelEn: 'Note', labelUr: 'نوٹ', type: 'text' },
];
