/* Installment Manager — Settings.
   The language switch lives HERE (and only here), plus the sheet sync
   setup, data export/import and the danger zone. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.settings = {
  render: function (view) {
    view.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'settings'; }).label))));

    /* Language — the switch lives in Settings, per the requirement. */
    var langCard = IM.ui.el('div', 'card');
    langCard.appendChild(IM.ui.el('h3', '', IM.ui.esc(IM.t('language'))));
    var langRow = IM.ui.el('div', 'row-actions');
    ['en', 'ur'].forEach(function (code) {
      var b = IM.ui.el('button', 'btn ' + (IM.state.lang === code ? 'btn-primary' : 'btn-ghost'),
        code === 'en' ? 'English' : 'اردو');
      b.addEventListener('click', function () {
        IM.state.lang = code;
        localStorage.setItem('im_lang', code);
        document.documentElement.lang = code;
        document.documentElement.dir = code === 'ur' ? 'rtl' : 'ltr';
        IM.init();
        IM.ui.toast(IM.t('saved'));
      });
      langRow.appendChild(b);
    });
    langCard.appendChild(langRow);
    view.appendChild(langCard);

    /* Sheet sync */
    var syncCard = IM.ui.el('div', 'card');
    syncCard.appendChild(IM.ui.el('h3', '', IM.ui.esc(IM.t('syncStatus'))));
    syncCard.appendChild(IM.ui.el('p', 'muted', IM.ui.esc(IM.t('endpointHint'))));
    var ep = IM.ui.el('input', 'input');
    ep.type = 'url';
    ep.placeholder = 'https://script.google.com/macros/s/…/exec';
    ep.value = IM.api.endpoint();
    syncCard.appendChild(IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('endpoint')) + '</span>')).lastChild.appendChild(ep);
    var syncRow = IM.ui.el('div', 'row-actions');
    var saveEp = IM.ui.el('button', 'btn btn-primary', IM.ui.esc(IM.t('save')));
    saveEp.addEventListener('click', function () {
      localStorage.setItem('im_endpoint', ep.value.trim());
      IM.ui.toast(IM.t('saved'));
      IM.ui.refreshSyncBadge();
    });
    var syncBtn = IM.ui.el('button', 'btn btn-ghost', IM.ui.esc(IM.t('syncNow')));
    syncBtn.addEventListener('click', function () {
      IM.api.syncOutbox().then(function (left) {
        IM.ui.toast(left === 0 ? IM.t('synced') : left + ' ' + IM.t('queued'));
      });
    });
    syncRow.appendChild(saveEp); syncRow.appendChild(syncBtn);
    syncCard.appendChild(syncRow);
    view.appendChild(syncCard);

    /* Data */
    var dataCard = IM.ui.el('div', 'card');
    dataCard.appendChild(IM.ui.el('h3', '', 'Data'));
    var dataRow = IM.ui.el('div', 'row-actions');
    var exp = IM.ui.el('button', 'btn btn-ghost', IM.ui.esc(IM.t('exportData')));
    exp.addEventListener('click', function () {
      var blob = new Blob([IM.api.exportAll()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'installment-manager-backup.json';
      a.click();
      IM.ui.toast(IM.t('exported'));
    });
    var imp = IM.ui.el('button', 'btn btn-ghost', IM.ui.esc(IM.t('importData')));
    imp.addEventListener('click', function () {
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json';
      inp.addEventListener('change', function () {
        var f = inp.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try { IM.api.importAll(reader.result); IM.ui.toast(IM.t('imported')); IM.nav.go('dashboard'); }
          catch (e) { IM.ui.toast('Invalid file'); }
        };
        reader.readAsText(f);
      });
      inp.click();
    });
    dataRow.appendChild(exp); dataRow.appendChild(imp);
    dataCard.appendChild(dataRow);
    view.appendChild(dataCard);

    /* Danger zone */
    var dz = IM.ui.el('div', 'card danger');
    dz.appendChild(IM.ui.el('h3', '', IM.ui.esc(IM.t('dangerZone'))));
    var clr = IM.ui.el('button', 'btn btn-danger', IM.ui.esc(IM.t('clearData')));
    clr.addEventListener('click', function () {
      if (!confirm(IM.t('confirmClear'))) return;
      IM.api.clearAll();
      IM.nav.go('dashboard');
    });
    dz.appendChild(clr);
    view.appendChild(dz);
  }
};
