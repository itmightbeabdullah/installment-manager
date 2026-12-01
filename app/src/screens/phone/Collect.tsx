import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/Stack';
import { getData, isOnline, money, recordPayment, today, useDataVersion } from '../../api/client';
import { summarize } from '../../api/customers';
import { CURRENCY } from '../../config';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import type { Lang } from '../../i18n';
import { ReceiptCard } from '../../components/phone/ReceiptCard';
import type { ReceiptData } from '../../components/phone/ReceiptCard';
import { SegmentProgress } from '../../components/phone/SegmentProgress';
import { StickyCta } from '../../components/phone/StickyCta';

/** Strings new to this screen — kept local (i18n files are not edited). */
interface CollectStrings {
  recordPayment: string;
  paidInto: string;
  cashInHand: string;
  bankAccount: string;
  selectCustomerFirst: string;
  customerNotFound: string;
  recordFailed: string;
  backToHome: string;
  collectAnother: string;
  chooseCustomerHint: string;
}

const STR: Record<Lang, CollectStrings> = {
  en: {
    recordPayment: 'Record payment',
    paidInto: 'Paid into',
    cashInHand: 'Cash in hand',
    bankAccount: 'Bank account',
    selectCustomerFirst: 'Choose a customer first.',
    customerNotFound: 'Customer not found.',
    recordFailed: 'Could not record the payment. Try again.',
    backToHome: 'Back to Home',
    collectAnother: 'Collect another payment',
    chooseCustomerHint: 'Pick a customer above to see their plan and record a payment.',
  },
  ur: {
    recordPayment: 'ادائیگی درج کریں',
    paidInto: 'ادائیگی موصول',
    cashInHand: 'نقد ہاتھ میں',
    bankAccount: 'بینک اکاؤنٹ',
    selectCustomerFirst: 'پہلے کسٹمر منتخب کریں۔',
    customerNotFound: 'کسٹمر نہیں ملا۔',
    recordFailed: 'ادائیگی درج نہیں ہو سکی۔ دوبارہ کوشش کریں۔',
    backToHome: 'ہوم پر واپس جائیں',
    collectAnother: 'ایک اور ادائیگی وصول کریں',
    chooseCustomerHint: 'پلان دیکھنے اور ادائیگی درج کرنے کے لیے اوپر سے کسٹمر منتخب کریں۔',
  },
};

type PaidInto = 'Cash' | 'Bank';

/**
 * Phone Collect installment (template references: payment-form — sectioned
 * form beside a recalculating summary; single screen, not a wizard).
 * Big amount input prefilled with the plan's per-month amount, "Paid into"
 * toggle, optional note, sticky bottom submit button whose label tracks the
 * amount live. Staff submissions go to Pending for admin approval; admin
 * payments apply immediately and queue for sync. After recording, the
 * receipt is shown with a WhatsApp link and a way back Home.
 */
export function CollectScreen() {
  const { t, lang } = useI18n();
  const s = STR[lang];
  const navigate = useNavigate();
  const { customerId } = useParams<{ customerId?: string }>();
  const { user } = useAuth();
  useDataVersion();
  const [online, setOnline] = useState(isOnline());
  const [selectedId, setSelectedId] = useState(customerId ?? '');
  const [amountStr, setAmountStr] = useState('');
  const [method, setMethod] = useState<PaidInto>('Cash');
  const [account, setAccount] = useState('');
  const [note, setNote] = useState('');
  const [dateStr, setDateStr] = useState(today());
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const isStaff = user?.role === 'staff';
  const customers = getData().Customers;
  const current = customers.find((c) => c.id === selectedId) ?? null;
  const summary = current ? summarize(current) : null;
  const plan = current ? Number(current.totalInstallments) || 0 : 0;

  // Prefill the amount with the plan's per-month amount when the customer changes.
  useEffect(() => {
    const planAmount = current ? summarize(current).planInstallment : 0;
    setAmountStr(planAmount > 0 ? String(planAmount) : '');
    setReceipt(null);
    setError('');
    // Keyed on the customer only — typing in the amount must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const amountNum = Number(amountStr) || 0;

  const submit = async () => {
    if (!current) {
      setError(s.selectCustomerFirst);
      return;
    }
    setError('');
    if (amountNum <= 0) {
      setError(t('enterAmount'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await recordPayment(
        {
          customerId: current.id,
          amount: amountNum,
          date: dateStr || today(),
          method: method === 'Cash' ? 'Cash' : 'Bank / Account',
          account: method === 'Bank' ? account : '',
          note,
        },
        { isStaff, byName: user?.name ?? 'staff' },
      );
      if (!res.ok) {
        setError(
          res.error === 'plan-full'
            ? t('allInstallmentsPaid')
            : res.error === 'customer-not-found'
              ? s.customerNotFound
              : s.recordFailed,
        );
        return;
      }
      setReceipt({
        receiptNo: res.receiptNo ?? '',
        installmentNo: res.installmentNo ?? 0,
        amount: amountNum,
        date: dateStr || today(),
        method: method === 'Cash' ? 'Cash' : 'Bank / Account',
        account: method === 'Bank' ? account : '',
        pending: !!res.pending,
        customerName: current.name || '',
        customerPhone: current.phone || '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStyle = (active: boolean): CSSProperties => ({
    flex: 1,
    minHeight: 44,
    borderRadius: '0.6rem',
    border: `1px solid ${active ? 'var(--im-accent, #0B7A4B)' : 'var(--color-border, #e5e4e7)'}`,
    background: active
      ? 'var(--im-accent-soft, rgba(11, 122, 75, 0.12))'
      : 'var(--color-background-surface, #fff)',
    color: 'inherit',
    font: 'inherit',
    fontWeight: active ? 700 : 400,
    cursor: 'pointer',
    paddingBlock: '0.5rem',
    paddingInline: '0.75rem',
  });

  return (
    <VStack gap={4}>
      <Heading level={1}>{t('collectInstallment')}</Heading>

      <label className="field">
        <span className="field-label">{t('customer')}</span>
        <select
          className="input"
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value);
          }}
        >
          <option value="">— {t('selectCustomer')} —</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.product || ''} — {c.phone || ''}
            </option>
          ))}
        </select>
      </label>

      {!current && (
        <Card padding={6}>
          <p className="muted" style={{ margin: 0 }}>
            {s.chooseCustomerHint}
          </p>
        </Card>
      )}

      {receipt && (
        <ReceiptCard receipt={receipt}>
          <Button label={s.backToHome} variant="primary" onClick={() => navigate('/home')} />
          <Button
            label={s.collectAnother}
            variant="secondary"
            onClick={() => {
              setReceipt(null);
              const planAmount = current ? summarize(current).planInstallment : 0;
              setAmountStr(planAmount > 0 ? String(planAmount) : '');
              setNote('');
              setAccount('');
            }}
          />
        </ReceiptCard>
      )}

      {!receipt && current && summary && summary.remainingAmount <= 0 && (
        <Card padding={6}>
          <p>{t('allInstallmentsPaid')}</p>
          <div className="row-actions">
            <Button label={t('back')} variant="secondary" onClick={() => navigate('/customers')} />
          </div>
        </Card>
      )}

      {!receipt && current && summary && summary.remainingAmount > 0 && (
        <>
          <Card padding={6}>
            <Heading level={2}>{current.name}</Heading>
            <div style={{ marginBlock: '0.75rem' }}>
              <SegmentProgress
                paidCount={summary.paidCount}
                total={plan}
                label={`${t('paid')} ${summary.paidCount} / ${plan}`}
              />
            </div>
            <div className="kv">
              <span>{t('paid')}</span>
              <strong>
                {money(summary.paidSum)} ({summary.paidCount}/{plan})
              </strong>
            </div>
            <div className="kv">
              <span>
                {t('nextInstallment')} ({summary.paidCount + 1})
              </span>
              <strong>{money(summary.planInstallment)}</strong>
            </div>
            <div className="kv">
              <span>{t('remainingLabel')}</span>
              <strong>{money(summary.remainingAmount)}</strong>
            </div>
          </Card>

          <form
            id="collect-form"
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Card padding={6}>
              <div className="form" style={{ gap: '1rem' }}>
                {error && (
                  <p className="login-error" role="alert" style={{ margin: 0 }}>
                    {error}
                  </p>
                )}

                {!online && (
                  <p
                    role="status"
                    style={{
                      margin: 0,
                      borderRadius: '0.6rem',
                      paddingBlock: '0.6rem',
                      paddingInline: '0.75rem',
                      background: '#FEF0DC',
                      color: '#93370D',
                      fontWeight: 600,
                    }}
                  >
                    {t('offline')}
                  </p>
                )}

                <label className="field" htmlFor="collect-amount">
                  <span className="field-label">
                    {t('amount')} ({CURRENCY})
                  </span>
                  <input
                    id="collect-amount"
                    className="input"
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    style={{ fontSize: '1.75rem', fontWeight: 700, minHeight: 56, paddingBlock: '0.6rem' }}
                  />
                </label>

                <div className="field">
                  <span className="field-label" id="paid-into-label">
                    {s.paidInto}
                  </span>
                  <div role="group" aria-labelledby="paid-into-label" style={{ display: 'flex', gap: '0.5rem' }}>
                    <button type="button" aria-pressed={method === 'Cash'} onClick={() => setMethod('Cash')} style={toggleStyle(method === 'Cash')}>
                      {s.cashInHand}
                    </button>
                    <button type="button" aria-pressed={method === 'Bank'} onClick={() => setMethod('Bank')} style={toggleStyle(method === 'Bank')}>
                      {s.bankAccount}
                    </button>
                  </div>
                </div>

                {method === 'Bank' && (
                  <TextInput label={t('account')} value={account} onChange={setAccount} />
                )}

                <label className="field">
                  <span className="field-label">{t('date')}</span>
                  <input
                    className="input"
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                  />
                </label>

                <TextInput label={t('note')} value={note} onChange={setNote} isOptional />
              </div>
            </Card>
          </form>

          <StickyCta>
            <Button
              label={`${s.recordPayment} — ${money(amountNum)}`}
              variant="primary"
              type="submit"
              form="collect-form"
              isDisabled={submitting}
              isLoading={submitting}
              style={{ width: '100%', minHeight: 48 }}
            />
          </StickyCta>
        </>
      )}
    </VStack>
  );
}
