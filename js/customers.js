/* Installment Manager — Customers.
   The form, the table and the sheet writer all render from
   config.customerColumns — the 34 columns are defined once, here never.
   Derived fields (pending/remaining installments, remaining amount) are
   computed from the Installment 1..12 values, never typed by hand. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.customers = {
  /* Paid count / paid sum / remaining, from one customer record. */
  summarize: function (c) {
    var total = Number(c.totalPrice) || 0;
    var advance = Number(c.advance) || 0;
    var plan = Number(c.totalInstallments) || 0;
    var paidCount = 0, paidSum = 0;
    for (var n = 1; n <= 12; n++) {
      var v = Number(c['inst' + n]) || 0;
      if (v > 0) { paidCount++; paidSum += v; }
    }
    var remainingAmount = Math.max(0, total - advance - paidSum);
    return {
      paidCount: paidCount, paidSum: paidSum,
      planInstallment: plan > 0 ? Math.round((total - advance) / plan) : 0,
      pendingInstallments: Math.max(0, plan - paidCount),
      remainingInstallments: Math.max(0, plan - paidCount),
      remainingAmount: remainingAmount
    };
  },

  /* Fill the computed columns on a record before it is saved. */
  recompute: function (c) {
    var s = IM.customers.summarize(c);
    c.pendingInstallments = s.pendingInstallments;
    c.remainingInstallments = s.remainingInstallments;
    c.remainingAmount = s.remainingAmount;
    return c;
  },

  /* One customer row as the sheet expects it (config column order). */
  toSheetRow: function (c) {
    return IM.config.customerColumns.map(function (col) { return c[col.key] === undefined ? '' : c[col.key]; });
  }
};

IM.modules.customers = {
  render: function (view) {
    var isStaff = IM.state.user && IM.state.user.role === 'staff';
    var head = IM.ui.el('div', 'page-head');
    head.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'customers'; }).label))));
    var addBtn = IM.ui.el('button', 'btn btn-primary', '+ ' + IM.ui.esc(IM.t('add')));
    head.appendChild(addBtn);
    view.appendChild(head);

    var search = IM.ui.el('input', 'input search');
    search.placeholder = IM.t('search');
    view.appendChild(search);

    var listWrap = IM.ui.el('div', 'list');
    view.appendChild(listWrap);

    var formWrap = IM.ui.el('div', 'card hidden');
    view.appendChild(formWrap);

    function drawList(filter) {
      listWrap.innerHTML = '';
      var rows = IM.api.data().Customers || [];
      if (filter) {
        var q = filter.toLowerCase();
        rows = rows.filter(function (c) {
          return (c.name || '').toLowerCase().indexOf(q) !== -1 ||
                 (c.phone || '').indexOf(q) !== -1 ||
                 (c.cnic || '').indexOf(q) !== -1;
        });
      }
      if (!rows.length) { listWrap.appendChild(IM.ui.empty(IM.t('noCustomers'), IM.t('noCustomersHint'))); return; }
      rows.forEach(function (c) {
        var s = IM.customers.summarize(c);
        var row = IM.ui.el('div', 'list-row');
        row.innerHTML =
          '<div class="list-main"><strong>' + IM.ui.esc(c.name || '') + '</strong>' +
          '<small>' + IM.ui.esc(c.product || '') + ' · ' + IM.ui.esc(c.phone || '') + ' · ' +
          s.paidCount + '/' + (Number(c.totalInstallments) || 0) + ' ' + IM.ui.esc(IM.t('paid')) + '</small></div>' +
          '<div class="list-side"><span class="badge ' + (s.remainingAmount > 0 ? 'warn' : 'ok') + '">' +
          IM.ui.esc(IM.ui.money(s.remainingAmount)) + '</span></div>';
        row.addEventListener('click', function () { drawDetail(c); });
        listWrap.appendChild(row);
      });
    }

    function drawDetail(c) {
      listWrap.innerHTML = '';
      var s = IM.customers.summarize(c);
      var d = IM.ui.el('div', 'card');
      d.innerHTML =
        '<button class="btn btn-ghost btn-sm" id="bk">← ' + IM.ui.esc(IM.t('back')) + '</button>' +
        '<h3>' + IM.ui.esc(c.name || '') + '</h3>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('totalPayable')) + '</span><strong>' + IM.ui.esc(IM.ui.money(c.totalPrice)) + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('paid')) + '</span><strong>' + IM.ui.esc(IM.ui.money(s.paidSum)) + ' (' + s.paidCount + '/' + (Number(c.totalInstallments) || 0) + ')</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('remainingLabel')) + '</span><strong>' + IM.ui.esc(IM.ui.money(s.remainingAmount)) + '</strong></div>' +
        '<div class="progress"><div class="progress-fill" style="width:' + (Number(c.totalInstallments) ? Math.round(s.paidCount / Number(c.totalInstallments) * 100) : 0) + '%"></div></div>';
      /* Installment grid 1..12 */
      var grid = IM.ui.el('div', 'inst-grid');
      for (var n = 1; n <= 12; n++) {
        var v = Number(c['inst' + n]) || 0;
        var box = IM.ui.el('div', 'inst-box ' + (v > 0 ? 'paid' : 'due'),
          '<small>' + n + '</small><strong>' + (v > 0 ? IM.ui.esc(IM.ui.money(v)) : '—') + '</strong>');
        grid.appendChild(box);
      }
      d.appendChild(grid);
      /* Full record, rendered from the config columns (read-only here). */
      var table = IM.ui.el('div', 'kv-list');
      IM.config.customerColumns.forEach(function (col) {
        var v = c[col.key];
        if (v === undefined || v === '' || v === 0) return;
        var r = IM.ui.el('div', 'kv');
        r.innerHTML = '<span>' + IM.ui.esc(IM.L(col.label)) + '</span><strong>' + IM.ui.esc(col.type === 'number' ? IM.ui.money(v) : v) + '</strong>';
        table.appendChild(r);
      });
      d.appendChild(table);
      var acts = IM.ui.el('div', 'row-actions');
      var pay = IM.ui.el('button', 'btn btn-primary', IM.ui.esc(IM.t('collectNow')));
      pay.addEventListener('click', function () { IM.nav.go('payments'); });
      acts.appendChild(pay);
      d.appendChild(acts);
      d.querySelector('#bk').addEventListener('click', function () { drawList(search.value); });
      listWrap.appendChild(d);
    }

    function showForm() {
      formWrap.classList.remove('hidden');
      formWrap.innerHTML = '';
      formWrap.appendChild(IM.ui.el('h3', '', IM.ui.esc(IM.t('add')) + ' — ' + IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'customers'; }).label))));
      var built = IM.ui.form(IM.config.customerColumns, { purchaseDate: IM.ui.today() });
      formWrap.appendChild(built.form);
      var submit = IM.ui.el('button', 'btn btn-primary btn-block',
        IM.ui.esc(isStaff ? IM.t('submitApproval') : IM.t('save')));
      submit.addEventListener('click', function () {
        if (!built.form.reportValidity()) return;
        var vals = built.values();
        IM.customers.recompute(vals);
        if (isStaff) {
          IM.api.append('Customers', Object.assign({ _kind: 'customer' }, vals), 'pending');
          IM.ui.toast(IM.t('submittedMsg'));
        } else {
          IM.api.append('Customers', vals, 'direct');
          IM.ui.toast(IM.t('saved'));
        }
        formWrap.classList.add('hidden');
        formWrap.innerHTML = '';
        drawList(search.value);
      });
      formWrap.appendChild(submit);
      formWrap.scrollIntoView({ behavior: 'smooth' });
    }

    addBtn.addEventListener('click', showForm);
    search.addEventListener('input', function () { drawList(search.value); });
    drawList('');
  }
};
