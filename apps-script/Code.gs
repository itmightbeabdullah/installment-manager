/**
 * Installment Manager — Code.gs (Google Apps Script bridge) — v3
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
 *     Who has access: Anyone. Login is server-side (Users tab): the app
 *     sends a session token with every call, and PINs are never returned.
 *     The sheet itself stays private to the owner's Google account.
 *  4. Paste the /exec URL into the app's Settings (or js/config.js).
 *
 * SHEET LAYOUT: every tab starts with an ID column (column A) so rows can
 * be updated reliably. The Customers tab then keeps the owner's exact
 * 34 columns, in order, in columns B–AJ. The Users tab holds logins
 * (ID, Name, PIN, Role, Active); PINs are compared server-side only.
 *
 * v3 CHANGES (see DEPLOY.md for the redeploy + PIN migration steps):
 *  - Per-action, per-tab role allow-list (ROLE_ALLOW): staff may read any
 *    tab except Users, append ONLY to Pending, and update / approve /
 *    reject nothing; admin may do everything. Violations return
 *    { ok:false, error:'forbidden' }.
 *  - PINs are salted SHA-256 hashes, stored as 'salt$hex' in the PIN
 *    column (schema unchanged, no new columns). Legacy plaintext PINs
 *    still log in once, are re-hashed on that login, and that login
 *    returns mustChangePin:true. New PINs must be 6+ digits.
 *  - Login rate limit: 5 consecutive failed logins lock the account
 *    for 15 minutes ({ ok:false, error:'locked', retryAfterSec:N });
 *    other failed logins return triesLeft. Success resets the counter.
 *  - appendRow is idempotent: an existing id returns
 *    { ok:true, id:id, duplicate:true } without writing again.
 *  - Formula injection: string values starting with =, +, - or @ are
 *    prefixed with ' in rowValues so they can never run as a formula.
 *  - Phone/CNIC columns on Customers are set to text format ('@')
 *    after append/update so leading zeros are kept.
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
  ],
  /* Users: login lives here, not in any browser. PINs are NEVER returned
     to the front end — login compares server-side and returns a token.
     The PIN column holds a salted SHA-256 hash ('salt$hex'); a value
     with no '$' is a legacy plaintext PIN, migrated on next login. */
  Users: [
    ['id', 'ID'], ['name', 'Name'], ['pin', 'PIN'],
    ['role', 'Role'], ['active', 'Active']
  ]
};

/* ---- role allow-list (BUG 1) -------------------------------------------- */
/* Staff may: read any tab except Users; append ONLY to Pending (their
   submissions stay pending until an admin approves them); update
   nothing directly; approve/reject nothing; no user management at all.
   Admin may do everything. Enforced in handle() from the session role. */
var ROLE_ALLOW = {
  admin: {
    read: ['*'], append: ['*'], update: ['*'],
    approve: true, reject: true
  },
  staff: {
    read: ['Customers', 'Stock', 'Expenses', 'Cash', 'Pending'],
    append: ['Pending'],
    update: [],
    approve: false, reject: false
  }
};

/* Is `role` allowed to do `action` on `tab`? (`tab` is ignored for
   approve/reject, which are admin-only.) Unknown roles get nothing. */
function canDo(role, action, tab) {
  var allow = ROLE_ALLOW[role];
  if (!allow) return false;
  if (action === 'approve') return !!allow.approve;
  if (action === 'reject') return !!allow.reject;
  var list = allow[action];
  if (!list) return false;
  return list.indexOf('*') !== -1 || list.indexOf(tab) !== -1;
}

/* ---- login security constants (BUG 2) ------------------------------------ */
var MAX_LOGIN_FAILS = 5;               /* failed logins before a lockout */
var LOCK_MS = 15 * 60 * 1000;          /* lockout length: 15 minutes */
var PIN_RE = /^\d{6,}$/;               /* new PINs: 6 or more digits */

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
    /* Public auth actions — no token yet (this is how a token is earned). */
    if (action === 'hasUsers') out = hasUsers();
    else if (action === 'login') out = login(req.name, req.pin);
    else if (action === 'createFirstAdmin') out = createFirstAdmin(req.name, req.pin);
    else if (action === 'loginUsers') out = loginUsers();
    /* Admin-only user management — needs a valid admin token. A logged-in
       non-admin gets 'forbidden'; no token at all gets 'auth'. */
    else if (action === 'listUsers') out = authAdmin(req, listUsers);
    else if (action === 'addUser') out = authAdmin(req, function () { return addUser(req); });
    else if (action === 'updateUser') out = authAdmin(req, function () { return updateUser(req); });
    else if (action === 'removeUser') out = authAdmin(req, function () { return deleteById('Users', req.id); });
    else if (action === 'logout') out = logout(req.token);
    /* Every data action needs a valid session token, and the session's
       role must allow that action on that tab (ROLE_ALLOW above). */
    else {
      var session = getSession(req.token);
      if (!session) out = { ok: false, error: 'auth' };
      else if (action === 'read' && !canDo(session.role, 'read', req.tab)) out = { ok: false, error: 'forbidden' };
      else if (action === 'append' && !canDo(session.role, 'append', req.tab)) out = { ok: false, error: 'forbidden' };
      else if (action === 'update' && !canDo(session.role, 'update', req.tab)) out = { ok: false, error: 'forbidden' };
      else if (action === 'listPending' && !canDo(session.role, 'read', 'Pending')) out = { ok: false, error: 'forbidden' };
      else if (action === 'approve' && !canDo(session.role, 'approve')) out = { ok: false, error: 'forbidden' };
      else if (action === 'reject' && !canDo(session.role, 'reject')) out = { ok: false, error: 'forbidden' };
      else if (action === 'read') out = readTab(req.tab);
      else if (action === 'append') out = appendRow(req.tab, req.row);
      else if (action === 'update') out = updateRow(req.tab, req.id, req.row);
      else if (action === 'listPending') out = readTab('Pending');
      else if (action === 'approve') out = approvePending(req.id, req.targetTab, req.row);
      else if (action === 'reject') out = deleteById('Pending', req.id);
      else out = { ok: false, error: 'unknown action: ' + action };
    }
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

/* ---- server-side login ---------------------------------------------------- */
/* Sessions live in Script Properties (token -> {id, name, role, exp}).
   The browser keeps only its token; the PIN never leaves this script. */

var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; /* 30 days */

function isActive(u) {
  return u.active !== false && String(u.active).toLowerCase() !== 'false' && u.active !== '';
}

function publicUser(u) {
  return { id: u.id, name: u.name, role: u.role, active: isActive(u) };
}

function newToken() {
  return Utilities.getUuid() + '-' + Math.random().toString(36).slice(2, 10);
}

function saveSession(user) {
  var token = newToken();
  PropertiesService.getScriptProperties().setProperty(
    'sess_' + token,
    JSON.stringify({ id: user.id, name: user.name, role: user.role, exp: Date.now() + SESSION_TTL_MS }));
  return token;
}

function getSession(token) {
  if (!token) return null;
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('sess_' + token);
  if (!raw) return null;
  try {
    var s = JSON.parse(raw);
    if (!s || s.exp < Date.now()) { props.deleteProperty('sess_' + token); return null; }
    return s;
  } catch (e) { return null; }
}

/* The session behind a request, or null. Data actions call this. */
function requireAuth(req) { return getSession(req.token); }

function requireAdmin(req) {
  var s = getSession(req.token);
  return (s && s.role === 'admin') ? s : null;
}

/* Run an admin-only function. No token -> 'auth'; a logged-in staff
   token -> 'forbidden' (the caller is authenticated but not allowed). */
function authAdmin(req, fn) {
  var s = getSession(req.token);
  if (!s) return { ok: false, error: 'auth' };
  if (s.role !== 'admin') return { ok: false, error: 'forbidden' };
  return fn();
}

function hasUsers() {
  return { ok: true, hasUsers: rowsToObjects('Users').length > 0 };
}

/* Names shown on the login dropdown. Public by design: no PINs, no ids. */
function loginUsers() {
  var names = rowsToObjects('Users')
    .filter(function (u) { return isActive(u); })
    .map(function (u) { return { name: u.name, role: u.role }; });
  return { ok: true, users: names };
}

/* ---- PIN hashing (BUG 2) -------------------------------------------------- */
/* Stored form is 'salt$hex', where hex is SHA-256(salt + pin). The salt
   is a fresh UUID per PIN, so two users with the same PIN hash
   differently. A stored value with no '$' is a legacy plaintext PIN. */

function bytesToHex(bytes) {
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i];
    if (b < 0) b += 256;
    hex += ('0' + b.toString(16)).slice(-2);
  }
  return hex;
}

function hashPin(pin) {
  var salt = Utilities.getUuid();
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, salt + String(pin));
  return salt + '$' + bytesToHex(digest);
}

function isLegacyPin(stored) {
  return String(stored).indexOf('$') === -1;
}

function isValidPin(pin) {
  return PIN_RE.test(String(pin || '').trim());
}

/* Verify a PIN against the stored value: salted-hash check when the
   stored value contains '$', plaintext comparison for legacy PINs. */
function verifyPin(pin, stored) {
  var entered = String(pin).trim();
  var s = String(stored);
  var idx = s.indexOf('$');
  if (idx === -1) return entered === s;
  var salt = s.slice(0, idx);
  var expected = s.slice(idx + 1);
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, salt + entered);
  return bytesToHex(digest) === expected;
}

/* ---- login rate limit (BUG 2) --------------------------------------------- */
/* Script Properties per user: fail_<userId> = { count, lockUntil }.
   5 consecutive failures lock the account for 15 minutes. A successful
   login clears the counter. */

function failKey(userId) { return 'fail_' + userId; }

function getFailState(userId) {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(failKey(userId));
    if (!raw) return { count: 0, lockUntil: 0 };
    var st = JSON.parse(raw);
    return { count: st.count || 0, lockUntil: st.lockUntil || 0 };
  } catch (e) {
    return { count: 0, lockUntil: 0 };
  }
}

function setFailState(userId, st) {
  PropertiesService.getScriptProperties().setProperty(
    failKey(userId), JSON.stringify(st));
}

function clearFailState(userId) {
  PropertiesService.getScriptProperties().deleteProperty(failKey(userId));
}

/* Record one failed login. Returns { locked, triesLeft, retryAfterSec }:
   on the 5th consecutive failure the account locks (retryAfterSec 900). */
function recordFailedLogin(userId) {
  var st = getFailState(userId);
  st.count = (st.count || 0) + 1;
  if (st.count >= MAX_LOGIN_FAILS) {
    st.lockUntil = Date.now() + LOCK_MS;
    setFailState(userId, st);
    return { locked: true, triesLeft: 0, retryAfterSec: Math.ceil(LOCK_MS / 1000) };
  }
  setFailState(userId, st);
  return { locked: false, triesLeft: MAX_LOGIN_FAILS - st.count, retryAfterSec: 0 };
}

/* Name match is case-insensitive; the PIN must match exactly.
   - Unknown name: generic { ok:false, error:'invalid login' } (no
     triesLeft — there is no account to count failures against, and
     revealing whether a name exists would help an attacker).
   - Locked account: { ok:false, error:'locked', retryAfterSec:N }.
   - Wrong PIN / inactive account: { ok:false, error:'invalid login',
     triesLeft:N } (the 5th failure instead returns 'locked').
   - Legacy plaintext PIN: on success it is immediately re-hashed and
     stored, and the response adds mustChangePin:true — the old PIN was
     4 digits and must be replaced with a new 6+ digit PIN. */
function login(name, pin) {
  if (!name || pin === undefined || pin === null || String(pin).trim() === '') {
    return { ok: false, error: 'invalid login' };
  }
  var want = String(name).trim().toLowerCase();
  var rows = rowsToObjects('Users');
  var found = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].name).trim().toLowerCase() === want) { found = rows[i]; break; }
  }
  if (!found) return { ok: false, error: 'invalid login' };
  var fail = getFailState(found.id);
  if (fail.lockUntil && fail.lockUntil > Date.now()) {
    return { ok: false, error: 'locked',
      retryAfterSec: Math.ceil((fail.lockUntil - Date.now()) / 1000) };
  }
  if (!verifyPin(pin, found.pin) || !isActive(found)) {
    var res = recordFailedLogin(found.id);
    if (res.locked) return { ok: false, error: 'locked', retryAfterSec: res.retryAfterSec };
    return { ok: false, error: 'invalid login', triesLeft: res.triesLeft };
  }
  clearFailState(found.id);
  var mustChangePin = false;
  if (isLegacyPin(found.pin)) {
    updateRow('Users', found.id, { pin: hashPin(String(pin).trim()) });
    mustChangePin = true;
  }
  var user = { id: found.id, name: found.name, role: found.role };
  var out = { ok: true, user: user, token: saveSession(user) };
  if (mustChangePin) out.mustChangePin = true;
  return out;
}

/* Bootstrap only: works when the Users tab is completely empty, and only
   then. Once an admin exists, no stranger can create one from any browser. */
function createFirstAdmin(name, pin) {
  if (!name || !String(name).trim()) return { ok: false, error: 'invalid admin' };
  if (!isValidPin(pin)) return { ok: false, error: 'invalid pin' };
  if (rowsToObjects('Users').length > 0) return { ok: false, error: 'users exist' };
  var user = {
    id: 'id-' + new Date().getTime().toString(36),
    name: String(name).trim(), pin: hashPin(String(pin).trim()), role: 'admin', active: true
  };
  appendRow('Users', user);
  var pub = { id: user.id, name: user.name, role: user.role };
  return { ok: true, user: pub, token: saveSession(pub) };
}

function listUsers() {
  return { ok: true, users: rowsToObjects('Users').map(publicUser) };
}

function addUser(req) {
  if (!req.name || !String(req.name).trim()) return { ok: false, error: 'invalid user' };
  if (!isValidPin(req.pin)) return { ok: false, error: 'invalid pin' };
  var role = (req.role === 'admin') ? 'admin' : 'staff';
  var user = {
    id: 'id-' + new Date().getTime().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    name: String(req.name).trim(), pin: hashPin(String(req.pin).trim()), role: role, active: true
  };
  appendRow('Users', user);
  return { ok: true, user: publicUser(user) };
}

function updateUser(req) {
  var found = findRowById('Users', req.id);
  if (!found) return { ok: false, error: 'user not found' };
  var patch = {};
  if (req.pin !== undefined && req.pin !== '') {
    if (!isValidPin(req.pin)) return { ok: false, error: 'invalid pin' };
    patch.pin = hashPin(String(req.pin).trim());
  }
  if (req.role === 'admin' || req.role === 'staff') patch.role = req.role;
  if (req.active !== undefined) patch.active = req.active ? true : false;
  updateRow('Users', req.id, patch);
  return { ok: true, id: req.id };
}

function logout(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty('sess_' + token);
  return { ok: true };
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

/* Formula injection (BUG 8): a string whose trimmed form starts with
   =, +, - or @ would run as a formula if written bare. Prefixing it
   with a single quote makes Sheets store it as plain text (the quote
   itself is a text marker and is not displayed). Numbers are untouched. */
function rowValues(tab, obj) {
  return COLUMNS[tab].map(function (c) {
    var v = obj[c[0]];
    if (c[0] === 'payload' && typeof v !== 'string') v = JSON.stringify(v || {});
    if (v === undefined || v === null) return '';
    if (typeof v === 'string') {
      var first = v.trim().charAt(0);
      if (first === '=' || first === '+' || first === '-' || first === '@') return "'" + v;
    }
    return v;
  });
}

function findRowById(tab, id) {
  var rows = rowsToObjects(tab);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) return rows[i];
  }
  return null;
}

/* Phone/CNIC as text (BUG 8): these columns must stay text so leading
   zeros (and long digit strings) are never stripped or reformatted.
   Applied after the write, on the written row only. Column indexes come
   from COLUMNS.Customers, so a header reorder stays correct. */
var CUSTOMER_TEXT_FIELDS = ['phone', 'cnic', 'g1Cnic', 'g1Phone', 'g2Phone'];

function setCustomerTextFormat(s, rowNum) {
  var cols = COLUMNS.Customers;
  for (var i = 0; i < cols.length; i++) {
    if (CUSTOMER_TEXT_FIELDS.indexOf(cols[i][0]) !== -1) {
      s.getRange(rowNum, i + 1, 1, 1).setNumberFormat('@');
    }
  }
}

/* ---- actions -------------------------------------------------------------- */

function readTab(tab) {
  if (!COLUMNS[tab]) return { ok: false, error: 'unknown tab: ' + tab };
  var rows = rowsToObjects(tab);
  /* PINs never leave the script — even for a logged-in admin. */
  if (tab === 'Users') rows = rows.map(publicUser);
  return { ok: true, tab: tab, rows: rows };
}

function appendRow(tab, row) {
  if (!COLUMNS[tab]) return { ok: false, error: 'unknown tab: ' + tab };
  var s = sheet(tab);
  if (!row.id) row.id = 'id-' + new Date().getTime().toString(36);
  /* Idempotent append (BUG 5 support): a retry of the same row (same
     id, e.g. an offline outbox entry sent twice) must not write a
     second copy. */
  if (findRowById(tab, row.id)) return { ok: true, id: row.id, duplicate: true };
  s.appendRow(rowValues(tab, row));
  var rowNum = s.getLastRow();
  if (tab === 'Customers') setCustomerTextFormat(s, rowNum);
  return { ok: true, id: row.id, row: rowNum };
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
  if (tab === 'Customers') setCustomerTextFormat(s, found._row);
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
