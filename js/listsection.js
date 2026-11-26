/* Installment Manager — listsection.js
   ONE generic renderer for the simple admin tables (Stock, Expenses, Cash).
   Each of those sections is just: a tab name + a field list from config.js.
   No section re-implements its own form or table. */
window.IM = window.IM || {};

IM.listSection = function (view, opts) {
  /* opts: { tab, fields, sectionId, summary(rows)->element|null } */
  var title = IM.config.sections.find(function (s) { return s.id === opts.sectionId; });
  view.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(title.label))));

  if (opts.summary) {
    var sum = opts.summary(IM.api.data()[opts.tab] || []);
    if (sum) view.appendChild(sum);
  }

  var listWrap = IM.ui.el('div', 'list');
  view.appendChild(listWrap);

  var formCard = IM.ui.el('div', 'card');
  formCard.appendChild(IM.ui.el('h3', '', IM.ui.esc(IM.t('add'))));
  var built = IM.ui.form(opts.fields, { date: IM.ui.today() });
  formCard.appendChild(built.form);
  var isStaff = IM.state.user && IM.state.user.role === 'staff';
  var submit = IM.ui.el('button', 'btn btn-primary btn-block',
    IM.ui.esc(isStaff ? IM.t('submitApproval') : IM.t('save')));
  submit.addEventListener('click', function () {
    if (!built.form.reportValidity()) return;
    var vals = built.values();
    if (isStaff) {
      IM.api.append(opts.tab, Object.assign({ _kind: opts.tab.toLowerCase() }, vals), 'pending');
      IM.ui.toast(IM.t('submittedMsg'));
    } else {
      IM.api.append(opts.tab, vals, 'direct');
      IM.ui.toast(IM.t('saved'));
    }
    draw();
    built.form.reset();
  });
  formCard.appendChild(submit);
  view.appendChild(formCard);

  function draw() {
    listWrap.innerHTML = '';
    var rows = (IM.api.data()[opts.tab] || []).slice().reverse();
    if (!rows.length) { listWrap.appendChild(IM.ui.empty(IM.t('noData'), IM.t('noDataHint'))); return; }
    rows.forEach(function (r) {
      var row = IM.ui.el('div', 'list-row');
      var main = opts.fields.map(function (f) {
        if (f.key === 'note' || f.key === 'date') return null;
        var v = r[f.key];
        return f.type === 'number' ? IM.ui.money(v) : IM.ui.esc(v === undefined ? '' : v);
      }).filter(Boolean).join(' · ');
      row.innerHTML =
        '<div class="list-main"><strong>' + main + '</strong>' +
        '<small>' + IM.ui.esc(r.date || '') + (r.note ? ' · ' + IM.ui.esc(r.note) : '') + '</small></div>';
      listWrap.appendChild(row);
    });
    if (opts.summary) {
      var old = view.querySelector('.summary-strip');
      if (old) old.remove();
      var s2 = opts.summary(IM.api.data()[opts.tab] || []);
      if (s2) { s2.classList.add('summary-strip'); view.insertBefore(s2, listWrap); }
    }
  }
  draw();
};
