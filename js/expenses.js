/* Installment Manager — Expenses (admin only).
   Thin wrapper: tab + fields come from config.js, rendering from listsection.js. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.expenses = {
  render: function (view) {
    IM.listSection(view, {
      tab: 'Expenses',
      fields: IM.config.expenseFields,
      sectionId: 'expenses',
      summary: function (rows) {
        var total = rows.reduce(function (s, r) { return s + (Number(r.amount) || 0); }, 0);
        if (!rows.length) return null;
        var strip = IM.ui.el('div', 'stat-grid');
        var c = IM.ui.el('div', 'stat-card');
        c.innerHTML = '<div class="stat-label">' + IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'expenses'; }).label)) + '</div>' +
          '<div class="stat-value">' + IM.ui.esc(IM.ui.money(total)) + '</div>';
        strip.appendChild(c);
        return strip;
      }
    });
  }
};
