/* Installment Manager — Dashboard. Totals are computed from the same
   customer records every other section uses (see customers.js). */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.dashboard = {
  render: function (view) {
    var d = IM.api.data();
    var customers = d.Customers || [];
    var totalOut = 0, totalCollected = 0;
    customers.forEach(function (c) {
      var s = IM.customers.summarize(c);
      totalOut += s.remainingAmount;
      totalCollected += s.paidSum;
    });

    var hero = IM.ui.el('div', 'hero');
    hero.innerHTML =
      '<div class="hero-main"><div class="hero-label">' + IM.ui.esc(IM.t('outstanding')) + '</div>' +
      '<div class="hero-big">' + IM.ui.esc(IM.ui.money(totalOut)) + '</div>' +
      '<div class="hero-sub">' + customers.length + ' ' + IM.ui.esc(IM.t('totalCustomers')) + ' · ' +
      IM.ui.esc(IM.t('collected')) + ': ' + IM.ui.esc(IM.ui.money(totalCollected)) + '</div></div>' +
      '<div class="hero-ring"><div class="ring-num">' + (d.Pending || []).length + '</div>' +
      '<div class="ring-label">' + IM.ui.esc(IM.t('pendingCount')) + '</div></div>';
    view.appendChild(hero);

    var stats = IM.ui.el('div', 'stat-grid');
    [
      [IM.t('totalCustomers'), String(customers.length)],
      [IM.t('collected'), IM.ui.money(totalCollected)],
      [IM.t('outstanding'), IM.ui.money(totalOut)],
      [IM.t('pendingCount'), String((d.Pending || []).length)]
    ].forEach(function (s) {
      var c = IM.ui.el('div', 'stat-card');
      c.innerHTML = '<div class="stat-label">' + IM.ui.esc(s[0]) + '</div><div class="stat-value">' + IM.ui.esc(s[1]) + '</div>';
      stats.appendChild(c);
    });
    view.appendChild(stats);

    var h = IM.ui.el('h3', 'section-h', IM.ui.esc(IM.t('nextDue')));
    view.appendChild(h);
    var due = customers
      .map(function (c) { return { c: c, s: IM.customers.summarize(c) }; })
      .filter(function (x) { return x.s.remainingAmount > 0; })
      .sort(function (a, b) { return b.s.remainingAmount - a.s.remainingAmount; })
      .slice(0, 5);
    if (!due.length) { view.appendChild(IM.ui.empty(IM.t('noCustomers'), IM.t('noCustomersHint'))); return; }
    var list = IM.ui.el('div', 'list');
    due.forEach(function (x) {
      var row = IM.ui.el('div', 'list-row');
      row.innerHTML =
        '<div class="list-main"><strong>' + IM.ui.esc(x.c.name || '') + '</strong>' +
        '<small>' + IM.ui.esc(x.c.product || '') + ' · ' + IM.ui.esc(IM.t('nextInstallment')) + ' ' + (x.s.paidCount + 1) +
        ' · ' + IM.ui.esc(IM.ui.money(x.s.planInstallment)) + '</small></div>' +
        '<div class="list-side"><span class="badge warn">' + IM.ui.esc(IM.ui.money(x.s.remainingAmount)) + '</span></div>';
      row.addEventListener('click', function () { IM.nav.go('payments'); });
      list.appendChild(row);
    });
    view.appendChild(list);
  }
};
