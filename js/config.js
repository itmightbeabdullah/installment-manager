/* ============================================================================
   Installment Manager — config.js
   SINGLE SOURCE OF TRUTH.
   Change a label, a section, a customer field, a role, a markup option or
   the sheet layout HERE ONLY. Every screen renders from this file, so a
   future change is one small edit in this one file — never a rewrite.
   ========================================================================== */
window.IM = window.IM || {};

IM.config = {
  appName: 'Installment Manager',
  version: '1.0.0',
  currency: 'Rs',

  /* Apps Script Web App URL (deployed from apps-script/Code.gs).
     Leave empty to run fully offline on local storage; paste the URL here
     — or in Settings — to sync with Google Sheets. */
  apiEndpoint: 'https://script.google.com/macros/s/AKfycbwSFDs8m-0PM9hUDLtkGl-Flgdzy2aufdN5P44Goi2lW6Kktm3inaHXtDc66yqb-vk2/exec',

  /* Markup percentages offered by the home-screen calculator. */
  markupOptions: [20, 25, 30, 35, 40],

  /* Google Sheet tab names (the database spreadsheet). */
  sheetTabs: {
    customers: 'Customers',
    stock: 'Stock',
    expenses: 'Expenses',
    cash: 'Cash',
    pending: 'Pending' /* shared approval queue — staff submissions wait here */
  },

  /* Roles. `sections` is the ONLY place that decides who sees what.
     Staff never sees Stock / Expenses / Cash / Pending / Team. */
  roles: {
    admin: {
      label: { en: 'Admin', ur: 'ایڈمن' },
      sections: ['dashboard', 'customers', 'calculator', 'payments', 'pending', 'stock', 'expenses', 'cash', 'team', 'settings']
    },
    staff: {
      label: { en: 'Staff', ur: 'اسٹاف' },
      sections: ['dashboard', 'customers', 'calculator', 'payments', 'settings']
    }
  },

  /* Sections, in display order. Reorder, rename or add one here and both
     the phone menu and the laptop sidebar follow automatically. */
  sections: [
    { id: 'dashboard',  icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
      label: { en: 'Dashboard', ur: 'ڈیش بورڈ' } },
    { id: 'customers',  icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      label: { en: 'Customers', ur: 'کسٹمرز' } },
    { id: 'calculator', icon: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M8 18h.01M12 18h.01"/>',
      label: { en: 'Calculator', ur: 'کیلکولیٹر' } },
    { id: 'payments',   icon: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
      label: { en: 'Collect Installment', ur: 'قسط وصول کریں' } },
    { id: 'pending',    icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
      label: { en: 'Pending Approvals', ur: 'زیرِ التوا منظوریاں' } },
    { id: 'stock',      icon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
      label: { en: 'Stock In / Out', ur: 'اسٹاک ان / آؤٹ' } },
    { id: 'expenses',   icon: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
      label: { en: 'Expenses', ur: 'اخراجات' } },
    { id: 'cash',       icon: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
      label: { en: 'Cash / Accounts', ur: 'کیش / اکاؤنٹس' } },
    { id: 'team',       icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
      label: { en: 'Team & Roles', ur: 'ٹیم اور رولز' } },
    { id: 'settings',   icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
      label: { en: 'Settings', ur: 'سیٹنگز' } }
  ],

  /* Customer columns — defined ONCE here, in the exact sheet order
     (34 columns). The form, the table and the sheet writer all render
     from this list. `computed` fields are calculated, never typed. */
  customerColumns: [
    { key: 'name',                label: { en: 'Customer Name', ur: 'کسٹمر کا نام' }, type: 'text', required: true },
    { key: 'fatherName',          label: { en: 'Father / Husband Name', ur: 'والد / شوہر کا نام' }, type: 'text' },
    { key: 'address',             label: { en: 'Primary Address', ur: 'بنیادی پتہ' }, type: 'text' },
    { key: 'receivingAddress',    label: { en: 'Receiving Address', ur: 'وصولی کا پتہ' }, type: 'text' },
    { key: 'cnic',                label: { en: 'CNIC', ur: 'شناختی کارڈ' }, type: 'text' },
    { key: 'purchaseDate',        label: { en: 'Date of Purchase', ur: 'خریداری کی تاریخ' }, type: 'date' },
    { key: 'cheque',              label: { en: 'Bank Cheque Details', ur: 'بینک چیک کی تفصیل' }, type: 'text' },
    { key: 'bankName',            label: { en: 'Bank Name', ur: 'بینک کا نام' }, type: 'text' },
    { key: 'phone',               label: { en: 'Phone Number', ur: 'فون نمبر' }, type: 'tel', required: true },
    { key: 'product',             label: { en: 'Product Name', ur: 'پراڈکٹ کا نام' }, type: 'text', required: true },
    { key: 'totalPrice',          label: { en: 'Total Price', ur: 'کل قیمت' }, type: 'number', required: true },
    { key: 'totalInstallments',   label: { en: 'Total Installments', ur: 'کل اقساط' }, type: 'number', required: true },
    { key: 'pendingInstallments', label: { en: 'Pending Installments', ur: 'باقی اقساط' }, type: 'number', computed: true },
    { key: 'remainingInstallments', label: { en: 'Remaining Installments', ur: 'باقی ماندہ اقساط' }, type: 'number', computed: true },
    { key: 'advance',             label: { en: 'Advance Amount', ur: 'ایڈوانس رقم' }, type: 'number' },
    { key: 'inst1',  label: { en: 'Installment 1',  ur: 'قسط 1' },  type: 'number' },
    { key: 'inst2',  label: { en: 'Installment 2',  ur: 'قسط 2' },  type: 'number' },
    { key: 'inst3',  label: { en: 'Installment 3',  ur: 'قسط 3' },  type: 'number' },
    { key: 'inst4',  label: { en: 'Installment 4',  ur: 'قسط 4' },  type: 'number' },
    { key: 'inst5',  label: { en: 'Installment 5',  ur: 'قسط 5' },  type: 'number' },
    { key: 'inst6',  label: { en: 'Installment 6',  ur: 'قسط 6' },  type: 'number' },
    { key: 'inst7',  label: { en: 'Installment 7',  ur: 'قسط 7' },  type: 'number' },
    { key: 'inst8',  label: { en: 'Installment 8',  ur: 'قسط 8' },  type: 'number' },
    { key: 'inst9',  label: { en: 'Installment 9',  ur: 'قسط 9' },  type: 'number' },
    { key: 'inst10', label: { en: 'Installment 10', ur: 'قسط 10' }, type: 'number' },
    { key: 'inst11', label: { en: 'Installment 11', ur: 'قسط 11' }, type: 'number' },
    { key: 'inst12', label: { en: 'Installment 12', ur: 'قسط 12' }, type: 'number' },
    { key: 'remainingAmount',     label: { en: 'Remaining Amount', ur: 'باقی رقم' }, type: 'number', computed: true },
    { key: 'g1Name',              label: { en: 'Guarantor 1 — Name', ur: 'ضامن 1 — نام' }, type: 'text' },
    { key: 'g1Father',            label: { en: 'Guarantor 1 — Father / Husband Name', ur: 'ضامن 1 — والد / شوہر کا نام' }, type: 'text' },
    { key: 'g1Cnic',              label: { en: 'Guarantor 1 — CNIC', ur: 'ضامن 1 — شناختی کارڈ' }, type: 'text' },
    { key: 'g1Phone',             label: { en: 'Guarantor 1 — Phone', ur: 'ضامن 1 — فون' }, type: 'tel' },
    { key: 'g2Name',              label: { en: 'Guarantor 2 — Name', ur: 'ضامن 2 — نام' }, type: 'text' },
    { key: 'g2Phone',             label: { en: 'Guarantor 2 — Phone', ur: 'ضامن 2 — فون' }, type: 'tel' }
  ],

  /* Stock / Expenses / Cash field lists — also defined once, rendered by
     their modules. */
  stockFields: [
    { key: 'date',    label: { en: 'Date', ur: 'تاریخ' }, type: 'date', required: true },
    { key: 'type',    label: { en: 'Type', ur: 'قسم' }, type: 'select', options: ['In', 'Out'], required: true },
    { key: 'product', label: { en: 'Product', ur: 'پراڈکٹ' }, type: 'text', required: true },
    { key: 'qty',     label: { en: 'Quantity', ur: 'مقدار' }, type: 'number', required: true },
    { key: 'note',    label: { en: 'Note', ur: 'نوٹ' }, type: 'text' }
  ],
  expenseFields: [
    { key: 'date',     label: { en: 'Date', ur: 'تاریخ' }, type: 'date', required: true },
    { key: 'category', label: { en: 'Category', ur: 'زمرہ' }, type: 'text', required: true },
    { key: 'amount',   label: { en: 'Amount', ur: 'رقم' }, type: 'number', required: true },
    { key: 'note',     label: { en: 'Note', ur: 'نوٹ' }, type: 'text' }
  ],
  cashFields: [
    { key: 'date',    label: { en: 'Date', ur: 'تاریخ' }, type: 'date', required: true },
    { key: 'type',    label: { en: 'Type', ur: 'قسم' }, type: 'select', options: ['Received', 'Paid Out'], required: true },
    { key: 'amount',  label: { en: 'Amount', ur: 'رقم' }, type: 'number', required: true },
    { key: 'account', label: { en: 'Account', ur: 'اکاؤنٹ' }, type: 'text', required: true },
    { key: 'holder',  label: { en: 'Held By', ur: 'کس کے پاس ہے' }, type: 'text', required: true },
    { key: 'note',    label: { en: 'Note', ur: 'نوٹ' }, type: 'text' }
  ],

  /* UI strings, English-first. Language switch lives in Settings. */
  i18n: {
    en: {
      tagline: 'Installments, stock, expenses & cash — in one place',
      login: 'Login', logout: 'Logout', switchAccount: 'Switch Account',
      loginTitle: 'Sign in to continue', enterPin: 'Enter PIN',
      loginFailed: 'Wrong name or PIN. Try again.',
      needInternet: 'Login needs an internet connection and the Sheet link — connect and try again.',
      sessionExpired: 'Your session expired. Please log in again.',
      bridgeOutdated: 'The login service could not be reached. Check your connection, or ask Muse to update the bridge.',
      setupAdminTitle: 'Create your first Admin', setupAdminHint: 'No admin exists yet. Create the first admin account — admins approve staff.',
      yourName: 'Your name', pin4: 'PIN (4 digits)', createAdmin: 'Create Admin',
      addStaff: 'Add Staff Member', staffName: 'Staff name', role: 'Role',
      save: 'Save', cancel: 'Cancel', add: 'Add', search: 'Search…',
      submitApproval: 'Submit for Approval', approve: 'Approve', reject: 'Reject',
      back: 'Back', edit: 'Edit', delete: 'Delete', close: 'Close',
      pendingStamp: 'PENDING APPROVAL — NOT CONFIRMED YET',
      confirmedStamp: 'CONFIRMED',
      pendingNote: 'This entry is pending. It will go live only after an admin approves it.',
      noData: 'Nothing here yet.',
      noDataHint: 'Add your first entry using the form below.',
      noCustomers: 'No customers yet.',
      noCustomersHint: 'Add your first customer — the form uses the same 34 columns as your sheet.',
      noPending: 'No pending approvals. Staff submissions will appear here.',
      totalCustomers: 'Total Customers', outstanding: 'Total Outstanding',
      collected: 'Total Collected', pendingCount: 'Pending Approvals',
      nextDue: 'Next installment due', recentActivity: 'Recent activity',
      customer: 'Customer', amount: 'Amount', date: 'Date', status: 'Status',
      receipt: 'Receipt', receiptNo: 'Receipt No.', sendWhatsApp: 'Send on WhatsApp',
      itemPrice: 'Item Price', markup: 'Markup %', advance: 'Advance Amount (optional)',
      months: 'Number of Months', perInstallment: 'Per-Installment Amount',
      remaining: 'Remaining', totalPayable: 'Total Payable', markupAmount: 'Markup Amount',
      language: 'Language', syncNow: 'Sync Now', syncStatus: 'Sync status',
      endpoint: 'Apps Script URL', endpointHint: 'Paste your deployed Apps Script Web App URL to sync with Google Sheets. Leave empty to work offline only.',
      exportData: 'Export Data (JSON)', importData: 'Import Data (JSON)', clearData: 'Clear Local Data',
      dangerZone: 'Danger zone', online: 'Online', offline: 'Offline — entries will sync later',
      notConfigured: 'Sheet sync not configured — working offline',
      synced: 'All changes synced', queued: 'changes waiting to sync',
      allSections: 'All Sections', paid: 'Paid', remainingLabel: 'Remaining',
      installmentNo: 'Installment No.', method: 'Payment Method', cash: 'Cash', bank: 'Bank / Account',
      account: 'Account', note: 'Note', selectCustomer: 'Select a customer',
      planSummary: 'Plan summary', nextInstallment: 'Next installment',
      collectNow: 'Collect Installment', viewReceipt: 'View Receipt',
      members: 'Team members', noMembers: 'No team members yet.',
      deactivated: 'Deactivated', active: 'Active',
      confirmClear: 'This deletes ALL local data on this device. Continue?',
      imported: 'Data imported.', exported: 'Data exported.', saved: 'Saved.',
      approvedMsg: 'Approved — now live.', rejectedMsg: 'Rejected and removed.',
      submittedMsg: 'Submitted for approval.', collectedMsg: 'Installment collected.',
      qtyIn: 'In', qtyOut: 'Out', stockOnHand: 'Stock on hand'
    },
    ur: {
      tagline: 'اقساط، اسٹاک، اخراجات اور کیش — ایک جگہ',
      login: 'لاگ ان', logout: 'لاگ آؤٹ', switchAccount: 'اکاؤنٹ بدلیں',
      loginTitle: 'جاری رکھنے کے لیے سائن ان کریں', enterPin: 'پن درج کریں',
      loginFailed: 'غلط نام یا پن۔ دوبارہ کوشش کریں۔',
      needInternet: 'لاگ ان کے لیے انٹرنیٹ اور شیٹ کا لنک چاہیے — کنیکٹ کر کے دوبارہ کوشش کریں۔',
      sessionExpired: 'آپ کا سیشن ختم ہو گیا۔ براہ کرم دوبارہ لاگ ان کریں۔',
      bridgeOutdated: 'لاگ ان سروس سے رابطہ نہیں ہو سکا۔ اپنا کنیکشن چیک کریں، یا Muse سے پل اپ ڈیٹ کرنے کو کہیں۔',
      setupAdminTitle: 'پہلا ایڈمن بنائیں', setupAdminHint: 'ابھی کوئی ایڈمن نہیں ہے۔ پہلا ایڈمن اکاؤنٹ بنائیں — ایڈمن اسٹاف کی منظوری دیتا ہے۔',
      yourName: 'آپ کا نام', pin4: 'پن (4 ہندسے)', createAdmin: 'ایڈمن بنائیں',
      addStaff: 'اسٹاف ممبر شامل کریں', staffName: 'اسٹاف کا نام', role: 'کردار',
      save: 'محفوظ کریں', cancel: 'منسوخ کریں', add: 'شامل کریں', search: 'تلاش کریں…',
      submitApproval: 'منظوری کے لیے بھیجیں', approve: 'منظور کریں', reject: 'مسترد کریں',
      back: 'واپس', edit: 'تبدیل کریں', delete: 'حذف کریں', close: 'بند کریں',
      pendingStamp: 'منظوری زیرِ التوا — ابھی تصدیق شدہ نہیں',
      confirmedStamp: 'تصدیق شدہ',
      pendingNote: 'یہ اندراج زیرِ التوا ہے۔ ایڈمن کی منظوری کے بعد ہی لائیو ہوگا۔',
      noData: 'ابھی یہاں کچھ نہیں ہے۔',
      noDataHint: 'نیچے دیے گئے فارم سے پہلا اندراج شامل کریں۔',
      noCustomers: 'ابھی کوئی کسٹمر نہیں ہے۔',
      noCustomersHint: 'پہلا کسٹمر شامل کریں — فارم میں وہی 34 کالم ہیں جو آپ کی شیٹ میں ہیں۔',
      noPending: 'کوئی زیرِ التوا منظوری نہیں۔ اسٹاف کی درخواستیں یہاں نظر آئیں گی۔',
      totalCustomers: 'کل کسٹمرز', outstanding: 'کل باقی رقم',
      collected: 'کل وصول شدہ', pendingCount: 'زیرِ التوا منظوریاں',
      nextDue: 'اگلی قسط', recentActivity: 'حالیہ سرگرمی',
      customer: 'کسٹمر', amount: 'رقم', date: 'تاریخ', status: 'حالت',
      receipt: 'رسید', receiptNo: 'رسید نمبر', sendWhatsApp: 'واٹس ایپ پر بھیجیں',
      itemPrice: 'چیز کی قیمت', markup: 'منافع %', advance: 'ایڈوانس رقم (اختیاری)',
      months: 'مہینوں کی تعداد', perInstallment: 'فی قسط رقم',
      remaining: 'باقی', totalPayable: 'کل قابلِ ادائیگی', markupAmount: 'منافع کی رقم',
      language: 'زبان', syncNow: 'ابھی سنک کریں', syncStatus: 'سنک کی حالت',
      endpoint: 'ایپس اسکرپٹ یو آر ایل', endpointHint: 'گوگل شیٹس سے سنک کے لیے اپنا ایپس اسکرپٹ ویب ایپ یو آر ایل یہاں ڈالیں۔ صرف آف لائن کام کے لیے خالی چھوڑ دیں۔',
      exportData: 'ڈیٹا ایکسپورٹ کریں (JSON)', importData: 'ڈیٹا امپورٹ کریں (JSON)', clearData: 'مقامی ڈیٹا صاف کریں',
      dangerZone: 'خطرناک زون', online: 'آن لائن', offline: 'آف لائن — اندراجات بعد میں سنک ہوں گے',
      notConfigured: 'شیٹ سنک سیٹ نہیں — آف لائن کام جاری ہے',
      synced: 'تمام تبدیلیاں سنک ہو گئیں', queued: 'تبدیلیاں سنک کے منتظر ہیں',
      allSections: 'تمام حصے', paid: 'ادا شدہ', remainingLabel: 'باقی',
      installmentNo: 'قسط نمبر', method: 'ادائیگی کا طریقہ', cash: 'کیش', bank: 'بینک / اکاؤنٹ',
      account: 'اکاؤنٹ', note: 'نوٹ', selectCustomer: 'کسٹمر منتخب کریں',
      planSummary: 'پلان کی تفصیل', nextInstallment: 'اگلی قسط',
      collectNow: 'قسط وصول کریں', viewReceipt: 'رسید دیکھیں',
      members: 'ٹیم ممبرز', noMembers: 'ابھی کوئی ٹیم ممبر نہیں ہے۔',
      deactivated: 'غیر فعال', active: 'فعال',
      confirmClear: 'اس سے اس ڈیوائس کا تمام مقامی ڈیٹا حذف ہو جائے گا۔ جاری رکھیں؟',
      imported: 'ڈیٹا امپورٹ ہو گیا۔', exported: 'ڈیٹا ایکسپورٹ ہو گیا۔', saved: 'محفوظ ہو گیا۔',
      approvedMsg: 'منظور — اب لائیو ہے۔', rejectedMsg: 'مسترد کر کے ہٹا دیا گیا۔',
      submittedMsg: 'منظوری کے لیے بھیج دیا گیا۔', collectedMsg: 'قسط وصول ہو گئی۔',
      qtyIn: 'ان', qtyOut: 'آؤٹ', stockOnHand: 'موجودہ اسٹاک'
    }
  }
};
