/* Installment Manager — Stock In / Out (admin only).
   Thin wrapper: tab + fields come from config.js, rendering from listsection.js. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.stock = {
  render: function (view) {
    IM.listSection(view, {
      tab: 'Stock',
      fields: IM.config.stockFields,
      sectionId: 'stock',
      summary: function (rows) {
        var onHand = {};
        rows.forEach(function (r) {
          onHand[r.product] = (onHand[r.product] || 0) + (r.type === 'In' ? Number(r.qty) || 0 : -(Number(r.qty) || 0));
        });
        var strip = IM.ui.el('div', 'stat-grid');
        Object.keys(onHand).forEach(function (p) {
          var c = IM.ui.el('div', 'stat-card');
          c.innerHTML = '<div class="stat-label">' + IM.ui.esc(p) + ' — ' + IM.ui.esc(IM.t('stockOnHand')) + '</div>' +
            '<div class="stat-value">' + onHand[p] + '</div>';
          strip.appendChild(c);
        });
        return Object.keys(onHand).length ? strip : null;
      }
    });
  }
};
