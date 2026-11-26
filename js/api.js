/* ============================================================================
   Installment Manager — api.js
   THE ONLY data layer. No section talks to Google Sheets (or localStorage)
   directly — everything goes through here.
   - Works offline first: every write lands in local storage immediately.
   - When an Apps Script endpoint is configured AND the device is online,
     writes are also sent to the Sheet; when offline (or unconfigured) they
     go to the outbox queue and sync later via syncOutbox().
   ========================================================================== */
window.IM = window.IM || {};

IM.api = (function () {
  var LS_DATA = 'im_data_v1';
  var LS_OUTBOX = 'im_outbox_v1';

  function emptyData() {
    return { Customers: [], Stock: [], Expenses: [], Cash: [], Pending: [] };
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(LS_DATA)) || emptyData(); }
    catch (e) { return emptyData(); }
  }

  var cache = load();

  function persist() {
    localStorage.setItem(LS_DATA, JSON.stringify(cache));
  }

  function loadOutbox() {
    try { return JSON.parse(localStorage.getItem(LS_OUTBOX)) || []; }
    catch (e) { return []; }
  }
  function saveOutbox(q) {
    localStorage.setItem(LS_OUTBOX, JSON.stringify(q));
  }

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function endpoint() {
    return (IM.config.apiEndpoint || localStorage.getItem('im_endpoint') || '').trim();
  }

  function isOnline() { return navigator.onLine !== false; }

  /* The session token from the last server-side login (stored with the
     session in localStorage by IM.auth). No PIN is ever kept here. */
  function token() {
    try {
      var s = JSON.parse(localStorage.getItem('im_session_v1'));
      return (s && s.token) || null;
    } catch (e) { return null; }
  }

  /* One bridge call. Apps Script web apps need text/plain to avoid a
     CORS preflight. Returns parsed JSON or { ok:false, error }.
     The session token rides along automatically; if the bridge rejects
     it ('auth'), the stored session is dead — bounce to login. */
  function bridge(req) {
    var url = endpoint();
    if (!url) return Promise.resolve({ ok: false, error: 'no-endpoint' });
    var sent = token();
    var body = Object.assign({}, req);
    if (sent) body.token = sent;
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && !res.ok && res.error === 'auth' && sent &&
            IM.auth && IM.auth.sessionExpired) IM.auth.sessionExpired();
        return res;
      })
      .catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
  }

  /* ---- server-side login (Users tab) ---------------------------------- */
  function hasUsers() { return bridge({ action: 'hasUsers' }); }
  function loginUsers() { return bridge({ action: 'loginUsers' }); }
  function login(name, pin) { return bridge({ action: 'login', name: name, pin: pin }); }
  function createFirstAdmin(name, pin) { return bridge({ action: 'createFirstAdmin', name: name, pin: pin }); }
  function listUsers() { return bridge({ action: 'listUsers' }); }
  function addUser(u) { return bridge({ action: 'addUser', name: u.name, pin: u.pin, role: u.role }); }
  function updateUser(patch) { return bridge({ action: 'updateUser', id: patch.id, pin: patch.pin, role: patch.role, active: patch.active }); }
  function removeUser(id) { return bridge({ action: 'removeUser', id: id }); }
  function serverLogout() { return bridge({ action: 'logout' }); }

  function queueOp(op) {
    var q = loadOutbox();
    q.push(op);
    saveOutbox(q);
    IM.ui && IM.ui.refreshSyncBadge && IM.ui.refreshSyncBadge();
  }

  /* ---- reads ----------------------------------------------------------- */
  function read(tab) {
    /* Local cache is the source of truth for the UI; refresh from the
       Sheet in the background when a bridge is configured. */
    if (endpoint() && isOnline()) {
      bridge({ action: 'read', tab: tab }).then(function (res) {
        if (res && res.ok && Array.isArray(res.rows)) {
          cache[tab] = res.rows;
          persist();
          IM.ui && IM.ui.rerender && IM.ui.rerender();
        }
      });
    }
    return Promise.resolve(cache[tab] ? cache[tab].slice() : []);
  }

  function readPending() { return read('Pending'); }

  /* ---- writes ---------------------------------------------------------- */
  /* Append a row to a tab. `via` is 'direct' (admin) or 'pending' (staff). */
  function append(tab, row, via) {
    row = Object.assign({ id: row.id || uid(), _created: new Date().toISOString() }, row);
    if (via === 'pending') {
      var entry = {
        id: uid(), targetTab: tab, payload: row,
        by: (IM.state.user && IM.state.user.name) || 'staff',
        at: new Date().toISOString(), status: 'pending'
      };
      cache.Pending.push(entry);
      persist();
      if (endpoint() && isOnline()) {
        bridge({ action: 'append', tab: 'Pending', row: pendingRow(entry) });
      } else {
        queueOp({ op: 'append', tab: 'Pending', row: pendingRow(entry) });
      }
      return Promise.resolve(entry);
    }
    cache[tab].push(row);
    persist();
    if (endpoint() && isOnline()) bridge({ action: 'append', tab: tab, row: row });
    else queueOp({ op: 'append', tab: tab, row: row });
    return Promise.resolve(row);
  }

  function update(tab, id, patch) {
    var rows = cache[tab] || [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id === id) {
        rows[i] = Object.assign({}, rows[i], patch);
        persist();
        if (endpoint() && isOnline()) bridge({ action: 'update', tab: tab, id: id, row: rows[i] });
        else queueOp({ op: 'update', tab: tab, id: id, row: rows[i] });
        return Promise.resolve(rows[i]);
      }
    }
    return Promise.resolve(null);
  }

  function pendingRow(entry) {
    return { id: entry.id, targetTab: entry.targetTab, by: entry.by, at: entry.at,
             status: 'pending', payload: JSON.stringify(entry.payload) };
  }

  /* ---- approvals (admin only) ------------------------------------------ */
  function approve(pendingId) {
    var list = cache.Pending, entry = null, idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === pendingId) { entry = list[i]; idx = i; break; }
    }
    if (!entry) return Promise.resolve(null);
    list.splice(idx, 1);
    var applied = applyPending(entry); /* writes the row into its target tab */
    persist();
    if (endpoint() && isOnline()) {
      bridge({ action: 'approve', id: pendingId, targetTab: entry.targetTab, row: applied });
    } else {
      queueOp({ op: 'approve', id: pendingId, targetTab: entry.targetTab, row: applied });
    }
    return Promise.resolve(applied);
  }

  function reject(pendingId) {
    cache.Pending = cache.Pending.filter(function (p) { return p.id !== pendingId; });
    persist();
    if (endpoint() && isOnline()) bridge({ action: 'reject', id: pendingId });
    else queueOp({ op: 'reject', id: pendingId });
    return Promise.resolve(true);
  }

  /* Apply a pending entry to its target tab. A customer payment fills the
     next empty Installment column and recomputes the derived fields; it
     also records the cash movement. Everything else appends as-is. */
  function applyPending(entry) {
    var p = entry.payload;
    if (entry.targetTab === 'Customers' && p._kind === 'payment') {
      var cust = findCustomer(p.customerId);
      if (cust) {
        var next = nextInstallmentSlot(cust);
        if (next) cust[next] = p.amount;
        IM.customers && IM.customers.recompute(cust);
        cache.Cash.push({
          id: uid(), date: p.date, type: 'Received', amount: p.amount,
          account: p.account || 'Cash', holder: entry.by, note: 'Installment — ' + cust.name,
          _created: new Date().toISOString()
        });
        persist();
        return cust;
      }
      return null;
    }
    cache[entry.targetTab].push(p);
    persist();
    return p;
  }

  function findCustomer(id) {
    var rows = cache.Customers;
    for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i];
    return null;
  }

  function nextInstallmentSlot(cust) {
    for (var n = 1; n <= 12; n++) {
      var k = 'inst' + n;
      if (!cust[k] || Number(cust[k]) <= 0) return k;
    }
    return null;
  }

  /* ---- offline queue ---------------------------------------------------- */
  /* Sends queued ops in order. Ops that succeed are dropped; on the first
     failure (bad/expired token, network error) the rest stay queued, so
     nothing is ever lost — a rejected token just waits for a fresh login. */
  function syncOutbox() {
    var q = loadOutbox();
    if (!endpoint() || !isOnline() || !q.length) return Promise.resolve(q.length);
    var done = 0, failed = false;
    var chain = Promise.resolve();
    q.forEach(function (op) {
      chain = chain.then(function () {
        if (failed) return;
        return bridge(opToRequest(op)).then(function (res) {
          if (res && res.ok) done++;
          else failed = true;
        });
      });
    });
    return chain.then(function () {
      if (done > 0) saveOutbox(q.slice(done));
      IM.ui && IM.ui.refreshSyncBadge && IM.ui.refreshSyncBadge();
      return loadOutbox().length;
    });
  }

  function opToRequest(op) {
    if (op.op === 'approve') return { action: 'approve', id: op.id, targetTab: op.targetTab, row: op.row };
    if (op.op === 'reject') return { action: 'reject', id: op.id };
    return { action: op.op, tab: op.tab, id: op.id, row: op.row };
  }

  function outboxCount() { return loadOutbox().length; }

  /* ---- data management --------------------------------------------------- */
  function exportAll() { return JSON.stringify(cache, null, 2); }
  function importAll(json) {
    var d = JSON.parse(json);
    ['Customers', 'Stock', 'Expenses', 'Cash', 'Pending'].forEach(function (t) {
      if (Array.isArray(d[t])) cache[t] = d[t];
    });
    persist();
  }
  function clearAll() {
    cache = emptyData();
    saveOutbox([]);
    persist();
  }

  window.addEventListener('online', function () { syncOutbox(); });

  return {
    read: read, readPending: readPending,
    append: append, update: update,
    approve: approve, reject: reject,
    applyPending: applyPending, findCustomer: findCustomer, nextInstallmentSlot: nextInstallmentSlot,
    syncOutbox: syncOutbox, outboxCount: outboxCount,
    endpoint: endpoint, isOnline: isOnline, token: token,
    hasUsers: hasUsers, loginUsers: loginUsers, login: login,
    createFirstAdmin: createFirstAdmin, listUsers: listUsers,
    addUser: addUser, updateUser: updateUser, removeUser: removeUser,
    serverLogout: serverLogout,
    exportAll: exportAll, importAll: importAll, clearAll: clearAll,
    data: function () { return cache; },
    uid: uid
  };
})();
