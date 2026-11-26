/* ============================================================================
   Installment Manager — app.js
   App shell: session + login, language, navigation (sidebar on laptop,
   ⋮ menu + login strip on phone) and the section router.
   Sections are rendered by their own modules in js/*.js — this file only
   decides WHICH section shows and WHO may see it (roles in config.js).
   ========================================================================== */
window.IM = window.IM || {};

IM.state = {
  user: null,          /* { id, name, role } — from the server; no PIN here */
  lang: localStorage.getItem('im_lang') || 'en',
  section: 'dashboard'
};

/* Users live in the Sheet (Users tab) and are checked server-side.
   This browser keeps NOTHING about users except its own session
   (user + token, never a PIN). Old per-browser accounts are gone:
   the seeded Sheet admin is the only way in. */
IM.users = {
  list: function () { return IM.api.listUsers(); },
  add: function (u) { return IM.api.addUser(u); },
  remove: function (id) { return IM.api.removeUser(id); },
  setActive: function (id, active) { return IM.api.updateUser({ id: id, active: active }); }
};

/* ---- i18n -------------------------------------------------------------- */
IM.t = function (key) {
  var dict = IM.config.i18n[IM.state.lang] || IM.config.i18n.en;
  return dict[key] || IM.config.i18n.en[key] || key;
};
IM.L = function (labelObj) {
  if (!labelObj) return '';
  return labelObj[IM.state.lang] || labelObj.en || '';
};

/* ---- small UI helpers (shared by every module) -------------------------- */
IM.ui = {
  el: function (tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined && html !== null) n.innerHTML = html;
    return n;
  },
  icon: function (svg) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg>';
  },
  money: function (n) {
    n = Number(n) || 0;
    return IM.config.currency + ' ' + n.toLocaleString('en-PK');
  },
  today: function () { return new Date().toISOString().slice(0, 10); },
  esc: function (s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },
  toast: function (msg) {
    var box = document.getElementById('toasts');
    var t = IM.ui.el('div', 'toast', IM.ui.esc(msg));
    box.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, 3200);
  },
  empty: function (title, hint) {
    var d = IM.ui.el('div', 'empty');
    d.appendChild(IM.ui.el('div', 'empty-title', IM.ui.esc(title)));
    if (hint) d.appendChild(IM.ui.el('div', 'empty-hint', IM.ui.esc(hint)));
    return d;
  },
  /* One generic form renderer — driven by a field list from config.js.
     Returns { form, values() }. No section hand-writes the same inputs. */
  form: function (fields, initial) {
    initial = initial || {};
    var form = IM.ui.el('form', 'form');
    fields.forEach(function (f) {
      if (f.computed) return; /* computed columns are shown, never typed */
      var wrap = IM.ui.el('label', 'field');
      wrap.appendChild(IM.ui.el('span', 'field-label', IM.ui.esc(IM.L(f.label)) + (f.required ? ' *' : '')));
      var input;
      if (f.type === 'select') {
        input = IM.ui.el('select', 'input');
        f.options.forEach(function (o) {
          var opt = IM.ui.el('option', '', IM.ui.esc(o));
          opt.value = o;
          input.appendChild(opt);
        });
      } else {
        input = IM.ui.el('input', 'input');
        input.type = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : (f.type === 'tel' ? 'tel' : 'text'));
        if (f.type === 'number') { input.min = '0'; input.step = 'any'; }
      }
      input.name = f.key;
      if (f.required) input.required = true;
      if (initial[f.key] !== undefined && initial[f.key] !== null && initial[f.key] !== '') input.value = initial[f.key];
      wrap.appendChild(input);
      form.appendChild(wrap);
    });
    return {
      form: form,
      values: function () {
        var out = {};
        fields.forEach(function (f) {
          if (f.computed) return;
          var inp = form.elements[f.key];
          if (!inp) return;
          out[f.key] = f.type === 'number' ? (inp.value === '' ? 0 : Number(inp.value)) : inp.value;
        });
        return out;
      }
    };
  },
  refreshSyncBadge: function () {
    var b = document.getElementById('sync-badge');
    if (!b) return;
    var n = IM.api.outboxCount();
    if (!IM.api.endpoint()) { b.textContent = IM.t('notConfigured'); b.className = 'sync-badge warn'; }
    else if (!IM.api.isOnline()) { b.textContent = IM.t('offline'); b.className = 'sync-badge warn'; }
    else if (n > 0) { b.textContent = n + ' ' + IM.t('queued'); b.className = 'sync-badge warn'; }
    else { b.textContent = IM.t('synced'); b.className = 'sync-badge ok'; }
  },
  rerender: function () { IM.nav.go(IM.state.section, true); }
};

/* ---- roles -------------------------------------------------------------- */
IM.canSee = function (sectionId) {
  if (!IM.state.user) return sectionId === 'dashboard' || sectionId === 'calculator' || sectionId === 'settings';
  var role = IM.config.roles[IM.state.user.role];
  return role && role.sections.indexOf(sectionId) !== -1;
};
IM.isAdmin = function () { return IM.state.user && IM.state.user.role === 'admin'; };

/* ---- navigation + router ------------------------------------------------- */
IM.nav = {
  go: function (sectionId, soft) {
    if (!IM.canSee(sectionId)) sectionId = 'dashboard';
    IM.state.section = sectionId;
    var view = document.getElementById('view');
    view.classList.remove('anim');
    void view.offsetWidth; /* restart the transition */
    view.innerHTML = '';
    var mod = IM.modules[sectionId];
    if (mod && mod.render) mod.render(view);
    view.classList.add('anim');
    document.querySelectorAll('.nav-item').forEach(function (n) {
      n.classList.toggle('active', n.dataset.section === sectionId);
    });
    var title = IM.config.sections.find(function (s) { return s.id === sectionId; });
    var h = document.getElementById('page-title');
    if (h && title) h.textContent = IM.L(title.label);
    document.getElementById('mobile-menu').classList.remove('open');
    window.scrollTo({ top: 0 });
  },

  build: function () {
    var items = IM.config.sections.filter(function (s) { return IM.canSee(s.id); });
    var side = document.getElementById('sidebar-nav');
    var mob = document.getElementById('mobile-menu');
    side.innerHTML = ''; mob.innerHTML = '';
    mob.appendChild(IM.ui.el('div', 'menu-heading', IM.ui.esc(IM.t('allSections'))));
    items.forEach(function (s) {
      [side, mob].forEach(function (parent) {
        var b = IM.ui.el('button', 'nav-item');
        b.dataset.section = s.id;
        b.innerHTML = '<span class="nav-ico">' + IM.ui.icon(s.icon) + '</span><span>' + IM.ui.esc(IM.L(s.label)) + '</span>';
        b.addEventListener('click', function () { IM.nav.go(s.id); });
        parent.appendChild(b);
      });
    });
    IM.ui.refreshSyncBadge();
  },

  renderUserBlocks: function () {
    var u = IM.state.user;
    var html = u
      ? '<div class="user-chip"><span class="avatar">' + IM.ui.esc(u.name.charAt(0).toUpperCase()) + '</span>' +
        '<span class="user-meta"><strong>' + IM.ui.esc(u.name) + '</strong><small>' +
        IM.ui.esc(IM.L(IM.config.roles[u.role].label)) + '</small></span>' +
        '<button class="btn btn-ghost btn-sm" id="logout-btn">' + IM.ui.esc(IM.t('logout')) + '</button></div>'
      : '<button class="btn btn-primary btn-block" id="login-btn">' + IM.ui.esc(IM.t('login')) + '</button>';
    var strip = document.getElementById('login-strip');
    var side = document.getElementById('sidebar-user');
    strip.innerHTML = html;
    side.innerHTML = html;
    [strip, side].forEach(function (parent) {
      var lo = parent.querySelector('#logout-btn');
      if (lo) lo.addEventListener('click', IM.auth.logout);
      var li = parent.querySelector('#login-btn');
      if (li) li.addEventListener('click', IM.auth.showLogin);
    });
  }
};

/* ---- auth ---------------------------------------------------------------- */
/* Server-side login. The session stored here is { user, token } — the token
   proves the login to the bridge; the PIN is never stored on this device.
   Login needs the bridge (internet). An existing session keeps working
   offline; its queued writes sync when back online. */
IM.auth = {
  sessionKey: 'im_session_v1',
  current: function () {
    try { return JSON.parse(localStorage.getItem(this.sessionKey)); } catch (e) { return null; }
  },
  token: function () {
    var s = this.current();
    return (s && s.token) || null;
  },
  login: function (user, token) {
    IM.state.user = user;
    localStorage.setItem(this.sessionKey, JSON.stringify({ user: user, token: token }));
    IM.nav.build();
    IM.nav.renderUserBlocks();
    IM.nav.go('dashboard');
  },
  logout: function () {
    IM.api.serverLogout && IM.api.serverLogout(); /* invalidate the token */
    IM.state.user = null;
    localStorage.removeItem(IM.auth.sessionKey);
    IM.nav.build();
    IM.nav.renderUserBlocks();
    IM.nav.go('dashboard');
  },
  /* The bridge rejected our token (expired / logged out elsewhere).
     Drop the dead session and ask for a fresh login. Idempotent — a
     second call while already logged out does nothing. */
  sessionExpired: function () {
    if (!this.current()) return;
    localStorage.removeItem(this.sessionKey);
    IM.state.user = null;
    IM.nav.build();
    IM.nav.renderUserBlocks();
    IM.ui.toast(IM.t('sessionExpired'));
    IM.auth.showLogin();
  },
  showLogin: function () {
    var view = document.getElementById('view');
    view.classList.remove('anim'); void view.offsetWidth;
    view.innerHTML = '';
    var card = IM.ui.el('div', 'card login-card');
    view.appendChild(card);
    view.classList.add('anim');
    if (!IM.api.endpoint() || !IM.api.isOnline()) {
      /* Login is server-side, so it cannot happen offline. */
      card.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.t('loginTitle'))));
      card.appendChild(IM.ui.el('p', 'muted', IM.ui.esc(IM.t('needInternet'))));
      return;
    }
    IM.api.hasUsers().then(function (res) {
      if (!res || !res.ok) {
        /* The bridge is unreachable, or still the old version without
           the login actions — say so plainly instead of a blank card. */
        card.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.t('loginTitle'))));
        card.appendChild(IM.ui.el('p', 'muted', IM.ui.esc(IM.t('bridgeOutdated'))));
        var retry = IM.ui.el('button', 'btn btn-primary btn-block', IM.ui.esc(IM.t('syncNow')));
        retry.addEventListener('click', function () { IM.auth.showLogin(); });
        card.appendChild(retry);
        return;
      }
      if (!res.hasUsers) IM.auth.showCreateAdmin(card);
      else IM.auth.showLoginForm(card);
    });
  },
  showCreateAdmin: function (card) {
    /* First run — create the first admin. Only works while the Users
       tab is empty; the bridge enforces that server-side. */
    card.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.t('setupAdminTitle'))));
    card.appendChild(IM.ui.el('p', 'muted', IM.ui.esc(IM.t('setupAdminHint'))));
    var f = IM.ui.el('div', 'form');
    f.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('yourName')) + ' *</span><input class="input" id="su-name" required>'));
    f.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('pin4')) + ' *</span><input class="input" id="su-pin" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required>'));
    var btn = IM.ui.el('button', 'btn btn-primary btn-block', IM.ui.esc(IM.t('createAdmin')));
    btn.addEventListener('click', function () {
      var name = document.getElementById('su-name').value.trim();
      var pin = document.getElementById('su-pin').value.trim();
      if (!name || !/^\d{4}$/.test(pin)) { IM.ui.toast(IM.t('enterPin')); return; }
      IM.api.createFirstAdmin(name, pin).then(function (res) {
        if (res && res.ok) { IM.auth.login(res.user, res.token); IM.ui.toast(IM.t('saved')); }
        else IM.ui.toast(IM.t('loginFailed'));
      });
    });
    f.appendChild(btn);
    card.appendChild(f);
  },
  showLoginForm: function (card) {
    card.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.t('loginTitle'))));
    var sel = IM.ui.el('select', 'input');
    card.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('yourName')) + '</span>'));
    card.lastChild.appendChild(sel);
    card.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('enterPin')) + '</span><input class="input" id="li-pin" type="password" inputmode="numeric" maxlength="4">'));
    /* Inline error, shown on the card itself and kept visible until the
       user tries again. The old 3-second toast at the bottom of the
       screen was easy to miss — on a phone it hides behind the
       keyboard — so a failed login must say so here, in plain sight. */
    var err = IM.ui.el('p', 'login-error', '');
    err.id = 'li-error';
    err.setAttribute('role', 'alert');
    err.hidden = true;
    card.appendChild(err);
    var pinInput = document.getElementById('li-pin');
    function showErr(msg) { err.textContent = msg; err.hidden = false; }
    function clearErr() { err.hidden = true; err.textContent = ''; }
    pinInput.addEventListener('input', clearErr);
    sel.addEventListener('change', clearErr);
    var btn = IM.ui.el('button', 'btn btn-primary btn-block', IM.ui.esc(IM.t('login')));
    btn.addEventListener('click', function () {
      var name = sel.value;
      var pin = pinInput.value.trim();
      clearErr();
      if (!name || !pin) { showErr(IM.t('enterPin')); return; }
      IM.api.login(name, pin).then(function (res) {
        if (res && res.ok) { IM.auth.login(res.user, res.token); IM.ui.toast(IM.t('saved')); }
        else showErr(IM.t('loginFailed'));
      });
    });
    card.appendChild(btn);
    IM.api.loginUsers().then(function (res) {
      var users = (res && res.ok && res.users) || [];
      users.forEach(function (u) {
        var o = IM.ui.el('option', '', IM.ui.esc(u.name + ' — ' + IM.L(IM.config.roles[u.role].label)));
        o.value = u.name;
        sel.appendChild(o);
      });
    });
  }
};

/* ---- boot ---------------------------------------------------------------- */
IM.init = function () {
  document.documentElement.lang = IM.state.lang;
  document.documentElement.dir = IM.state.lang === 'ur' ? 'rtl' : 'ltr';
  document.getElementById('app-name').textContent = IM.config.appName;
  document.getElementById('app-tagline').textContent = IM.t('tagline');
  IM.state.user = IM.auth.current();
  if (IM.state.user) {
    /* Sessions are server-issued now: a stored session is trusted until
       the bridge rejects its token (then sessionExpired bounces to
       login). A session without a token is from the old per-browser
       login — ignore it and log in again through the Sheet. */
    var s = IM.state.user;
    IM.state.user = (s.user && s.token) ? s.user : null;
    if (!IM.state.user) localStorage.removeItem(IM.auth.sessionKey);
  }
  IM.nav.build();
  IM.nav.renderUserBlocks();
  IM.nav.go('dashboard');
  /* onclick (not addEventListener) so re-init after a language switch
     never binds the toggle twice. */
  document.getElementById('menu-btn').onclick = function () {
    document.getElementById('mobile-menu').classList.toggle('open');
  };
  window.addEventListener('online', function () { IM.ui.refreshSyncBadge(); IM.api.syncOutbox(); });
  window.addEventListener('offline', function () { IM.ui.refreshSyncBadge(); });
  IM.ui.refreshSyncBadge();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache optional */ });
  }
};

document.addEventListener('DOMContentLoaded', IM.init);
