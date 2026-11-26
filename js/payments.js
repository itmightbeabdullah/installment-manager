/* Installment Manager — Collect Installment + Receipt.
   Staff submissions go to Pending (button: "Submit for Approval", receipt
   stamped PENDING). Admin entries apply immediately and record the cash. */
window.IM = window.IM || {};
IM.modules = IM.modules || {};

IM.modules.payments = {
  render: function (view) {
    var isStaff = IM.state.user && IM.state.user.role === 'staff';
    view.appendChild(IM.ui.el('h2', '', IM.ui.esc(IM.L(IM.config.sections.find(function (s) { return s.id === 'payments'; }).label))));

    var customers = IM.api.data().Customers || [];
    if (!customers.length) { view.appendChild(IM.ui.empty(IM.t('noCustomers'), IM.t('noCustomersHint'))); return; }

    var sel = IM.ui.el('select', 'input');
    sel.appendChild(IM.ui.el('option', '', '— ' + IM.ui.esc(IM.t('selectCustomer')) + ' —')).value = '';
    customers.forEach(function (c) {
      var o = IM.ui.el('option', '', IM.ui.esc(c.name + ' — ' + (c.product || '') + ' — ' + (c.phone || '')));
      o.value = c.id;
      sel.appendChild(o);
    });
    var pickerLabel = IM.ui.el('label', 'field', '<span class="field-label">' + IM.ui.esc(IM.t('customer')) + '</span>');
    pickerLabel.appendChild(sel);
    view.appendChild(pickerLabel);

    var summary = IM.ui.el('div', 'card hidden');
    var formCard = IM.ui.el('div', 'card hidden');
    var receiptWrap = IM.ui.el('div');
    view.appendChild(summary);
    view.appendChild(formCard);
    view.appendChild(receiptWrap);

    var current = null;

    sel.addEventListener('change', function () {
      receiptWrap.innerHTML = '';
      current = IM.api.findCustomer(sel.value);
      if (!current) { summary.classList.add('hidden'); formCard.classList.add('hidden'); return; }
      var s = IM.customers.summarize(current);
      summary.classList.remove('hidden');
      summary.innerHTML =
        '<h3>' + IM.ui.esc(current.name || '') + '</h3>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('totalPayable')) + '</span><strong>' + IM.ui.esc(IM.ui.money(current.totalPrice)) + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('paid')) + '</span><strong>' + IM.ui.esc(IM.ui.money(s.paidSum)) + ' (' + s.paidCount + '/' + (Number(current.totalInstallments) || 0) + ')</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('nextInstallment')) + ' (' + (s.paidCount + 1) + ')</span><strong>' + IM.ui.esc(IM.ui.money(s.planInstallment)) + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('remainingLabel')) + '</span><strong>' + IM.ui.esc(IM.ui.money(s.remainingAmount)) + '</strong></div>';

      formCard.classList.remove('hidden');
      formCard.innerHTML = '';
      var fields = [
        { key: 'amount', label: { en: 'Amount', ur: 'رقم' }, type: 'number', required: true },
        { key: 'date', label: { en: 'Date', ur: 'تاریخ' }, type: 'date', required: true },
        { key: 'method', label: { en: 'Payment Method', ur: 'ادائیگی کا طریقہ' }, type: 'select', options: ['Cash', 'Bank / Account'], required: true },
        { key: 'account', label: { en: 'Account', ur: 'اکاؤنٹ' }, type: 'text' },
        { key: 'note', label: { en: 'Note', ur: 'نوٹ' }, type: 'text' }
      ];
      var built = IM.ui.form(fields, { amount: s.planInstallment, date: IM.ui.today(), method: 'Cash' });
      formCard.appendChild(built.form);
      var btn = IM.ui.el('button', 'btn btn-primary btn-block',
        IM.ui.esc(isStaff ? IM.t('submitApproval') : IM.t('collectNow')));
      btn.addEventListener('click', function () {
        if (!built.form.reportValidity()) return;
        var vals = built.values();
        collect(current, vals, isStaff);
      });
      formCard.appendChild(btn);
    });

    function collect(cust, vals, asStaff) {
      var s = IM.customers.summarize(cust);
      var receiptNo = 'RCPT-' + Date.now().toString().slice(-8);
      var payload = {
        _kind: 'payment', customerId: cust.id, customerName: cust.name,
        amount: vals.amount, date: vals.date, method: vals.method,
        account: vals.account || '', note: vals.note || '',
        installmentNo: s.paidCount + 1, receiptNo: receiptNo,
        by: (IM.state.user && IM.state.user.name) || 'staff'
      };
      if (asStaff) {
        IM.api.append('Customers', payload, 'pending');
        IM.ui.toast(IM.t('submittedMsg'));
      } else {
        /* Admin: apply now — fills the next installment slot and records
           the cash movement. Nothing else is written. */
        IM.api.applyPending({ targetTab: 'Customers', payload: payload, by: payload.by });
        IM.ui.toast(IM.t('collectedMsg'));
      }
      showReceipt(cust, payload, asStaff);
    }

    function showReceipt(cust, p, isPending) {
      receiptWrap.innerHTML = '';
      var r = IM.ui.el('div', 'card receipt');
      r.innerHTML =
        '<div class="receipt-head"><strong>' + IM.ui.esc(IM.config.appName) + '</strong>' +
        '<span>' + IM.ui.esc(IM.t('receipt')) + ' · ' + IM.ui.esc(p.receiptNo) + '</span></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('customer')) + '</span><strong>' + IM.ui.esc(cust.name || '') + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('installmentNo')) + '</span><strong>' + p.installmentNo + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('amount')) + '</span><strong>' + IM.ui.esc(IM.ui.money(p.amount)) + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('date')) + '</span><strong>' + IM.ui.esc(p.date) + '</strong></div>' +
        '<div class="kv"><span>' + IM.ui.esc(IM.t('method')) + '</span><strong>' + IM.ui.esc(p.method) + (p.account ? ' — ' + IM.ui.esc(p.account) : '') + '</strong></div>' +
        '<div class="receipt-stamp ' + (isPending ? 'pending' : 'confirmed') + '">' +
        IM.ui.esc(isPending ? IM.t('pendingStamp') : IM.t('confirmedStamp')) + '</div>';
      if (isPending) r.appendChild(IM.ui.el('p', 'muted small', IM.ui.esc(IM.t('pendingNote'))));
      var waText = encodeURIComponent(
        IM.config.appName + ' — ' + IM.t('receipt') + ' ' + p.receiptNo + '\n' +
        IM.t('customer') + ': ' + cust.name + '\n' +
        IM.t('installmentNo') + ': ' + p.installmentNo + '\n' +
        IM.t('amount') + ': ' + IM.ui.money(p.amount) + '\n' +
        IM.t('date') + ': ' + p.date + '\n' +
        (isPending ? IM.t('pendingStamp') : IM.t('confirmedStamp')));
      var wa = IM.ui.el('a', 'btn btn-wa btn-block', '↗ ' + IM.ui.esc(IM.t('sendWhatsApp')));
      wa.href = 'https://wa.me/?text=' + waText;
      wa.target = '_blank'; wa.rel = 'noopener';
      r.appendChild(wa);
      receiptWrap.appendChild(r);
      r.scrollIntoView({ behavior: 'smooth' });
    }
  }
};
