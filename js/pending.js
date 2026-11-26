/* Installment Manager — Pending Approvals (admin only).
   Staff entries sit here — NOT live, balances unchanged — until an admin
   approves (then applied + permanently saved) or rejects (removed). */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.pending = {
  render: function (view) {
    view.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'pending'; }).label))));
    var list = IM.ui.el('div', 'list');
    view.appendChild(list);

    function draw() {
      list.innerHTML = '';
      var rows = IM.api.data().Pending || [];
      if (!rows.length) { list.appendChild(IM.ui.empty(IM.t('noPending'))); return; }
      rows.forEach(function (p) {
        var c = IM.ui.el('div', 'card pending-card');
        var title = p.payload && p.payload._kind === 'payment'
          ? (IM.t('collectNow') + ' — ' + (p.payload.customerName || ''))
          : (IM.t('customer') + ' — ' + ((p.payload && p.payload.name) || ''));
        c.innerHTML =
          '<div class="pending-head"><strong>' + IM.ui.esc(title) + '</strong>' +
          '<span class="badge warn">' + IM.ui.esc(IM.t('pendingStamp')) + '</span></div>' +
          '<div class="muted small">' + IM.ui.esc(IM.t('customer')) + ': ' + IM.ui.esc(p.by || '') + ' · ' +
          IM.ui.esc(p.at ? p.at.slice(0, 10) : '') + '</div>' +
          '<pre class="pending-json">' + IM.ui.esc(JSON.stringify(p.payload, null, 1)) + '</pre>';
        var acts = IM.ui.el('div', 'row-actions');
        var ok = IM.ui.el('button', 'btn btn-primary', IM.ui.esc(IM.t('approve')));
        ok.addEventListener('click', function () {
          IM.api.approve(p.id).then(function () { IM.ui.toast(IM.t('approvedMsg')); draw(); });
        });
        var no = IM.ui.el('button', 'btn btn-danger', IM.ui.esc(IM.t('reject')));
        no.addEventListener('click', function () {
          IM.api.reject(p.id).then(function () { IM.ui.toast(IM.t('rejectedMsg')); draw(); });
        });
        acts.appendChild(ok); acts.appendChild(no);
        c.appendChild(acts);
        list.appendChild(c);
      });
    }
    draw();
  }
};
