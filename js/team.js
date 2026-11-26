/* Installment Manager — Team & Roles (admin only).
   Admins are set up first; only an admin approves/adds staff. Staff
   accounts are created here and are limited by the roles map in config.js.
   Team members live in the Sheet (Users tab) — this screen talks to the
   bridge, never to browser storage. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.team = {
  render: function (view) {
    view.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'team'; }).label))));
    var list = IM.ui.el('div', 'list');
    view.appendChild(list);

    var card = IM.ui.el('div', 'card');
    card.appendChild(IM.ui.el('h3', '', IM.ui.esc(IM.t('addStaff'))));
    var form = IM.ui.el('div', 'form');
    var nameIn = IM.ui.el('input', 'input'); nameIn.placeholder = IM.t('staffName');
    var pinIn = IM.ui.el('input', 'input'); pinIn.type = 'password'; pinIn.inputmode = 'numeric'; pinIn.maxLength = 4; pinIn.placeholder = IM.t('pin4');
    var roleSel = IM.ui.el('select', 'input');
    ['admin', 'staff'].forEach(function (r) {
      var o = IM.ui.el('option', '', IM.ui.esc(IM.L(IM.config.roles[r].label)));
      o.value = r;
      roleSel.appendChild(o);
    });
    roleSel.value = 'staff';
    form.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('staffName')) + '</span>')).lastChild.appendChild(nameIn);
    form.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('pin4')) + '</span>')).lastChild.appendChild(pinIn);
    form.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('role')) + '</span>')).lastChild.appendChild(roleSel);
    var addBtn = IM.ui.el('button', 'btn btn-primary btn-block', IM.ui.esc(IM.t('addStaff')));
    addBtn.addEventListener('click', function () {
      var name = nameIn.value.trim();
      var pin = pinIn.value.trim();
      if (!name || !/^\d{4}$/.test(pin)) { IM.ui.toast(IM.t('enterPin')); return; }
      IM.users.add({ name: name, pin: pin, role: roleSel.value }).then(function (res) {
        if (res && res.ok) {
          nameIn.value = ''; pinIn.value = '';
          IM.ui.toast(IM.t('saved'));
          draw();
        } else IM.ui.toast(IM.t('loginFailed'));
      });
    });
    form.appendChild(addBtn);
    card.appendChild(form);
    view.appendChild(card);

    function draw() {
      list.innerHTML = '';
      IM.users.list().then(function (res) {
        var users = (res && res.ok && res.users) || [];
        if (!users.length) { list.appendChild(IM.ui.empty(IM.t('noMembers'))); return; }
        users.forEach(function (u) {
          var row = IM.ui.el('div', 'list-row');
          row.innerHTML =
            '<div class="list-main"><strong>' + IM.ui.esc(u.name) + '</strong>' +
            '<small>' + IM.ui.esc(IM.L(IM.config.roles[u.role].label)) + '</small></div>' +
            '<div class="list-side"><span class="badge ' + (u.active === false ? 'warn' : 'ok') + '">' +
            IM.ui.esc(u.active === false ? IM.t('deactivated') : IM.t('active')) + '</span></div>';
          var acts = IM.ui.el('div', 'row-actions');
          var toggle = IM.ui.el('button', 'btn btn-ghost btn-sm',
            IM.ui.esc(u.active === false ? IM.t('active') : IM.t('deactivated')));
          toggle.addEventListener('click', function () {
            IM.users.setActive(u.id, u.active === false ? true : false).then(function () { draw(); });
          });
          var del = IM.ui.el('button', 'btn btn-danger btn-sm', IM.ui.esc(IM.t('delete')));
          del.addEventListener('click', function () {
            if (IM.state.user && IM.state.user.id === u.id) { IM.ui.toast(IM.t('cancel')); return; }
            IM.users.remove(u.id).then(function () { draw(); });
          });
          acts.appendChild(toggle); acts.appendChild(del);
          row.appendChild(acts);
          list.appendChild(row);
        });
      });
    }
    draw();
  }
};
