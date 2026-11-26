/* Installment Manager — Cash / Accounts (admin only).
   Shows how much cash came in, into which account, and who holds it.
   Thin wrapper: tab + fields come from config.js, rendering from listsection.js. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.cash = {
  render: function (view) {
    IM.listSection(view, {
      tab: 'Cash',
      fields: IM.config.cashFields,
      sectionId: 'cash',
      summary: function (rows) {
        if (!rows.length) return null;
        var byAccount = {}, byHolder = {};
        rows.forEach(function (r) {
          var amt = Number(r.amount) || 0;
          var signed = r.type === 'Received' ? amt : -amt;
          byAccount[r.account] = (byAccount[r.account] || 0) + signed;
          byHolder[r.holder] = (byHolder[r.holder] || 0) + signed;
        });
        var strip = IM.ui.el('div', 'stat-grid');
        Object.keys(byAccount).forEach(function (a) {
          var c = IM.ui.el('div', 'stat-card');
          c.innerHTML = '<div class="stat-label">' + IM.ui.esc(a) + '</div>' +
            '<div class="stat-value">' + IM.ui.esc(IM.ui.money(byAccount[a])) + '</div>';
          strip.appendChild(c);
        });
        Object.keys(byHolder).forEach(function (h) {
          var c2 = IM.ui.el('div', 'stat-card');
          c2.innerHTML = '<div class="stat-label">' + IM.ui.esc(IM.t('cash')) + ' — ' + IM.ui.esc(h) + '</div>' +
            '<div class="stat-value">' + IM.ui.esc(IM.ui.money(byHolder[h])) + '</div>';
          strip.appendChild(c2);
        });
        return strip;
      }
    });
  }
};
