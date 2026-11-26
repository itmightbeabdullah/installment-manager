/* Installment Manager — Calculator (home screen).
   Formula (confirmed): per-installment = (remaining + markup) / months,
   where remaining = price − advance (or the full price if no advance)
   and markup = remaining × markup% . Pure function — no data needed. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.calculator = {
  /* Pure calculation, shared by the UI and any future caller. */
  calc: function (price, markupPct, advance, months) {
    price = Number(price) || 0;
    advance = Number(advance) || 0;
    months = Number(months) || 0;
    var remaining = Math.max(0, price - advance);
    var markup = remaining * (Number(markupPct) || 0) / 100;
    var total = remaining + markup;
    return {
      remaining: remaining,
      markup: markup,
      total: total,
      perInstallment: months > 0 ? total / months : 0
    };
  },

  render: function (view) {
    var card = IM.ui.el('div', 'card');
    card.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'calculator'; }).label))));

    var form = IM.ui.el('div', 'form');
    function field(label, inner) {
      var l = IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(label) + '</span>');
      l.appendChild(inner);
      return l;
    }
    var price = IM.ui.el('input', 'input'); price.type = 'number'; price.min = '0'; price.placeholder = '100000';
    var advance = IM.ui.el('input', 'input'); advance.type = 'number'; advance.min = '0'; advance.placeholder = '0';
    var months = IM.ui.el('input', 'input'); months.type = 'number'; months.min = '1'; months.value = '12';
    var markupSel = IM.ui.el('select', 'input');
    IM.config.markupOptions.forEach(function (m) {
      var o = IM.ui.el('option', '', m + '%'); o.value = m; markupSel.appendChild(o);
    });
    markupSel.value = '20';
    var monthsSel = IM.ui.el('select', 'input');
    [3, 6, 9, 10, 12, 18, 24].forEach(function (m) {
      var o = IM.ui.el('option', '', String(m)); o.value = m; monthsSel.appendChild(o);
    });
    monthsSel.value = '12';
    /* Months: dropdown preferred, manual entry also allowed. */
    monthsSel.addEventListener('change', function () { months.value = monthsSel.value; update(); });

    form.appendChild(field(IM.t('itemPrice'), price));
    form.appendChild(field(IM.t('markup'), markupSel));
    form.appendChild(field(IM.t('advance'), advance));
    form.appendChild(field(IM.t('months'), monthsSel));
    var manual = IM.ui.el('div', 'muted small', IM.ui.esc(IM.t('months')) + ' (manual): ');
    manual.appendChild(months);
    form.appendChild(manual);
    card.appendChild(form);

    var out = IM.ui.el('div', 'calc-out');
    card.appendChild(out);

    function update() {
      var r = IM.modules.calculator.calc(price.value, markupSel.value, advance.value, months.value);
      out.innerHTML =
        '<div class="calc-row"><span>' + IM.ui.esc(IM.t('remaining')) + '</span><strong>' + IM.ui.esc(IM.ui.money(r.remaining)) + '</strong></div>' +
        '<div class="calc-row"><span>' + IM.ui.esc(IM.t('markupAmount')) + ' (' + IM.ui.esc(markupSel.value) + '%)</span><strong>' + IM.ui.esc(IM.ui.money(r.markup)) + '</strong></div>' +
        '<div class="calc-row"><span>' + IM.ui.esc(IM.t('totalPayable')) + '</span><strong>' + IM.ui.esc(IM.ui.money(r.total)) + '</strong></div>' +
        '<div class="calc-big"><span>' + IM.ui.esc(IM.t('perInstallment')) + '</span><strong>' + IM.ui.esc(IM.ui.money(Math.round(r.perInstallment))) + ' / ' + IM.ui.esc(IM.t('months')) + '</strong></div>';
    }
    [price, advance, months, markupSel].forEach(function (el) { el.addEventListener('input', update); el.addEventListener('change', update); });
    update();
    view.appendChild(card);
  }
};
