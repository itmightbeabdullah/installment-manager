/**
 * Installment Manager — Code.gs (Google Apps Script bridge)
 *
 * This is the ONLY server-side piece. The static front end (GitHub Pages)
 * never talks to Google Sheets directly — it POSTs small JSON requests
 * here, and this script reads/writes the spreadsheet.
 *
 * SETUP (deployment step, not done by the app):
 *  1. Create a Google Apps Script project, paste this file in.
 *  2. Set SPREADSHEET_ID below to the "Installment Manager — Database"
 *     spreadsheet ID (the long part of its URL).
 *  3. Deploy > New deployment > Web app > Execute as: Me,
 *     Who has access: Anyone (the app sends no secrets; the sheet itself
 *     stays private to the owner's Google account).
 *  4. Paste the /exec URL into the app's Settings (or js/config.js).
 *
 * SHEET LAYOUT: every tab starts with an ID column (column A) so rows can
 * be updated reliably. The Customers tab then keeps the owner's exact
 * 34 columns, in order, in columns B–AJ.
 */

var SPREADSHEET_ID = '1OCZ0RJqhuAOwZwRgWrqvo1yYuWnkg1OBXBAVIVraqh0';

/* Column maps: `key` is what the front end uses, `header` is the sheet text.
   Keep these in sync with js/config.js (single source of truth there). */
var COLUMNS = {
  Customers: [
    ['id', 'ID'],
    ['name', 'Customer Name'], ['fatherName', 'Father / Husband Name'],
    ['address', 'Primary Address'], ['receivingAddress', 'Receiving Address'],
    ['cnic', 'CNIC'], ['purchaseDate', 'Date of Purchase'],
    ['cheque', 'Bank Cheque Details'], ['bankName', 'Bank Name'],
    ['phone', 'Phone Number'], ['product', 'Product Name'],
    ['totalPrice', 'Total Price'], ['totalInstallments', 'Total Installments'],
    ['pendingInstallments', 'Pending Installments'],
    ['remainingInstallments', 'Remaining Installments'],
    ['advance', 'Advance Amount'],
    ['inst1', 'Installment 1'], ['inst2', 'Installment 2'],
    ['inst3', 'Installment 3'], ['inst4', 'Installment 4'],
    ['inst5', 'Installment 5'], ['inst6', 'Installment 6'],
    ['inst7', 'Installment 7'], ['inst8', 'Installment 8'],
    ['inst9', 'Installment 9'], ['inst10', 'Installment 10'],
    ['inst11', 'Installment 11'], ['inst12', 'Installment 12'],
    ['remainingAmount', 'Remaining Amount'],
    ['g1Name', 'Guarantor 1 — Name'],
    ['g1Father', 'Guarantor 1 — Father / Husband Name'],
    ['g1Cnic', 'Guarantor 1 — CNIC'], ['g1Phone', 'Guarantor 1 — Phone'],
    ['g2Name', 'Guarantor 2 — Name'], ['g2Phone', 'Guarantor 2 — Phone']
  ],
  Stock: [
    ['id', 'ID'], ['date', 'Date'], ['type', 'Type'],
    ['product', 'Product'], ['qty', 'Quantity'], ['note', 'Note']
  ],
  Expenses: [
    ['id', 'ID'], ['date', 'Date'], ['category', 'Category'],
    ['amount', 'Amount'], ['note', 'Note']
  ],
  Cash: [
    ['id', 'ID'], ['date', 'Date'], ['type', 'Type'],
    ['amount', 'Amount'], ['account', 'Account'],
    ['holder', 'Held By'], ['note', 'Note']
  ],
  Pending: [
    ['id', 'ID'], ['targetTab', 'Target Tab'], ['by', 'By'],
    ['at', 'At'], ['status', 'Status'], ['payload', 'Payload (JSON)']
  ]
};

function doGet(e) { return handle(e.parameter || {}); }

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { body = {}; }
  return handle(body);
}

function handle(req) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var action = req.action || 'read';
    var out;
    if (action === 'read') out = readTab(req.tab);
    else if (action === 'append') out = appendRow(req.tab, req.row);
    else if (action === 'update') out = updateRow(req.tab, req.id, req.row);
    else if (action === 'listPending') out = readTab('Pending');
    else if (action === 'approve') out = approvePending(req.id, req.targetTab, req.row);
    else if (action === 'reject') out = deleteById('Pending', req.id);
    else out = { ok: false, error: 'unknown action: ' + action };
    return json(out);
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---- sheet helpers ------------------------------------------------------- */

function ss() { return SpreadsheetApp.openById(SPREADSHEET_ID); }

function sheet(tab) {
  var s = ss().getSheetByName(tab);
  if (!s) s = ss().insertSheet(tab);
  ensureHeaders(s, tab);
  return s;
}

function ensureHeaders(s, tab) {
  var headers = COLUMNS[tab].map(function (c) { return c[1]; });
  if (s.getLastRow() === 0) {
    s.getRange(1, 1, 1, headers.length).setValues([headers]);
    s.setFrozenRows(1);
  }
}

function rowsToObjects(tab) {
  var s = sheet(tab);
  var last = s.getLastRow();
  if (last < 2) return [];
  var values = s.getRange(2, 1, last - 1, COLUMNS[tab].length).getValues();
  return values.map(function (row, i) {
    var obj = { _row: i + 2 };
    COLUMNS[tab].forEach(function (c, j) { obj[c[0]] = row[j] === '' ? '' : row[j]; });
    if (tab === 'Pending' && obj.payload) {
      try { obj.payload = JSON.parse(obj.payload); } catch (e) { /* keep raw */ }
    }
    return obj;
  });
}

function rowValues(tab, obj) {
  return COLUMNS[tab].map(function (c) {
    var v = obj[c[0]];
    if (c[0] === 'payload' && typeof v !== 'string') v = JSON.stringify(v || {});
    return v === undefined || v === null ? '' : v;
  });
}

function findRowById(tab, id) {
  var rows = rowsToObjects(tab);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) return rows[i];
  }
  return null;
}

/* ---- actions -------------------------------------------------------------- */

function readTab(tab) {
  if (!COLUMNS[tab]) return { ok: false, error: 'unknown tab: ' + tab };
  return { ok: true, tab: tab, rows: rowsToObjects(tab) };
}

function appendRow(tab, row) {
  if (!COLUMNS[tab]) return { ok: false, error: 'unknown tab: ' + tab };
  var s = sheet(tab);
  if (!row.id) row.id = 'id-' + new Date().getTime().toString(36);
  s.appendRow(rowValues(tab, row));
  return { ok: true, id: row.id, row: s.getLastRow() };
}

function updateRow(tab, id, row) {
  var found = findRowById(tab, id);
  if (!found) return { ok: false, error: 'row not found: ' + id };
  var s = sheet(tab);
  var merged = {};
  COLUMNS[tab].forEach(function (c) {
    merged[c[0]] = (row && row[c[0]] !== undefined) ? row[c[0]] : found[c[0]];
  });
  merged.id = id;
  s.getRange(found._row, 1, 1, COLUMNS[tab].length).setValues([rowValues(tab, merged)]);
  return { ok: true, id: id };
}

function deleteById(tab, id) {
  var found = findRowById(tab, id);
  if (!found) return { ok: false, error: 'row not found: ' + id };
  sheet(tab).deleteRow(found._row);
  return { ok: true, id: id };
}

/* A staff payment fills the customer's next empty Installment column and
   recomputes the derived fields; the cash movement is recorded too.
   Mirrors js/customers.js `summarize` / `recompute`. */
function approvePending(id, targetTab, row) {
  var pending = findRowById('Pending', id);
  if (!pending) return { ok: false, error: 'pending entry not found: ' + id };
  var p = (typeof pending.payload === 'string') ? JSON.parse(pending.payload) : pending.payload;

  if (targetTab === 'Customers' && p._kind === 'payment') {
    var cust = findRowById('Customers', p.customerId);
    if (!cust) return { ok: false, error: 'customer not found: ' + p.customerId };
    var slot = null;
    for (var n = 1; n <= 12; n++) {
      if (!cust['inst' + n] || Number(cust['inst' + n]) <= 0) { slot = 'inst' + n; break; }
    }
    if (slot) cust[slot] = Number(p.amount) || 0;
    recomputeCustomer(cust);
    updateRow('Customers', cust.id, cust);
    appendRow('Cash', {
      date: p.date, type: 'Received', amount: Number(p.amount) || 0,
      account: p.account || 'Cash', holder: p.by || pending.by,
      note: 'Installment — ' + cust.name
    });
  } else if (targetTab === 'Customers' && p._kind === 'customer') {
    recomputeCustomer(p);
    appendRow('Customers', p);
  } else {
    appendRow(targetTab, p);
  }
  deleteById('Pending', id);
  return { ok: true, id: id };
}

function recomputeCustomer(c) {
  var total = Number(c.totalPrice) || 0;
  var advance = Number(c.advance) || 0;
  var plan = Number(c.totalInstallments) || 0;
  var paidCount = 0, paidSum = 0;
  for (var n = 1; n <= 12; n++) {
    var v = Number(c['inst' + n]) || 0;
    if (v > 0) { paidCount++; paidSum += v; }
  }
  c.pendingInstallments = Math.max(0, plan - paidCount);
  c.remainingInstallments = Math.max(0, plan - paidCount);
  c.remainingAmount = Math.max(0, total - advance - paidSum);
  return c;
}
