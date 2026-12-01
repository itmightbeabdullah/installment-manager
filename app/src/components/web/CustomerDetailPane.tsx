import { useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import type { Customer } from '../../api/types';
import { money } from '../../api/client';
import { summarize } from '../../api/customers';
import { useI18n } from '../../i18n';
import { StatusPill } from './StatusPill';
import type { PillTone } from './StatusPill';
import { dueInfo, formatDueDate, paymentHistory } from './customerDue';

/**
 * Customer detail pane (template reference: detail-page — summary header
 * with status + actions, repeating line-item list, totals, guarantor
 * metadata). Rendered as the Layout end panel on wide screens and as a
 * card under the table on narrow screens.
 *
 * New strings are local to this file (EN + UR); existing keys come from i18n.
 */
const STR = {
  en: {
    closeDetails: 'Close details',
    widenPanel: 'Widen panel',
    narrowPanel: 'Narrow panel',
    balance: 'Balance',
    paid: 'Paid',
    phone: 'Phone',
    cnic: 'CNIC',
    guarantor: 'Guarantor',
    product: 'Product',
    nextDue: 'Next due',
    paymentHistory: 'Payment history',
    noPayments: 'No payments recorded yet.',
    collectInstallment: 'Collect installment',
    installment: 'Installment',
    completed: 'Completed',
    overdue: 'Overdue',
    dueSoon: 'Due soon',
    active: 'Active',
  },
  ur: {
    closeDetails: 'تفصیل بند کریں',
    widenPanel: 'پینل چوڑا کریں',
    narrowPanel: 'پینل تنگ کریں',
    balance: 'بقایا',
    paid: 'ادا شدہ',
    phone: 'فون',
    cnic: 'شناختی کارڈ',
    guarantor: 'ضامن',
    product: 'پراڈکٹ',
    nextDue: 'اگلی قسط',
    paymentHistory: 'ادائیگی کی تاریخ',
    noPayments: 'ابھی کوئی ادائیگی درج نہیں۔',
    collectInstallment: 'قسط وصول کریں',
    installment: 'قسط',
    completed: 'مکمل',
    overdue: 'واجب الادا',
    dueSoon: 'جلد واجب',
    active: 'فعال',
  },
} as const;

export function CustomerDetailPane({
  customer,
  wide,
  onToggleWidth,
  onClose,
}: {
  customer: Customer;
  wide: boolean;
  onToggleWidth: () => void;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const S = STR[lang];
  const s = summarize(customer);
  const d = dueInfo(customer);
  const total = Number(customer.totalInstallments) || 0;
  const history = paymentHistory(customer);
  const pct = total > 0 ? Math.round((s.paidCount / total) * 100) : 0;

  const pill: { tone: PillTone; label: string } =
    d.status === 'completed'
      ? { tone: 'completed', label: S.completed }
      : d.status === 'overdue'
        ? { tone: 'overdue', label: S.overdue }
        : d.status === 'due-soon'
          ? { tone: 'due-soon', label: S.dueSoon }
          : { tone: 'on-track', label: S.active };
  const guarantors = [
    customer.g1Name
      ? { name: String(customer.g1Name), phone: String(customer.g1Phone || '') }
      : null,
    customer.g2Name
      ? { name: String(customer.g2Name), phone: String(customer.g2Phone || '') }
      : null,
  ].filter((g): g is { name: string; phone: string } => g !== null);

  return (
    <VStack gap={4}>
      <HStack justify="between" align="center">
        <Heading level={2}>{customer.name || '—'}</Heading>
        <HStack gap={1}>
          <IconButton
            label={wide ? S.narrowPanel : S.widenPanel}
            icon={<Icon icon="viewColumns" />}
            variant="ghost"
            onClick={onToggleWidth}
            style={{ minHeight: 44, minWidth: 44 }}
          />
          <IconButton
            label={S.closeDetails}
            icon={<Icon icon="close" />}
            variant="ghost"
            onClick={onClose}
            style={{ minHeight: 44, minWidth: 44 }}
          />
        </HStack>
      </HStack>

      <HStack gap={2}>
        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
        <Text color="secondary">
          {s.paidCount} / {total} {t('paid')}
        </Text>
      </HStack>

      <div>
        <div
          className="progress"
          role="progressbar"
          aria-valuenow={s.paidCount}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label={`${S.paid} ${s.paidCount} / ${total}`}
          style={{ marginBlock: 0 }}
        >
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <Text color="secondary">{pct}%</Text>
      </div>

      <div className="kv-list">
        <div className="kv">
          <span>{S.balance}</span>
          <strong>{money(s.remainingAmount)}</strong>
        </div>
        <div className="kv">
          <span>{S.paid}</span>
          <strong>{money(s.paidSum)}</strong>
        </div>
        <div className="kv">
          <span>{S.nextDue}</span>
          <strong>{formatDueDate(d.dueDate)}</strong>
        </div>
        <div className="kv">
          <span>{S.product}</span>
          <strong>{customer.product || '—'}</strong>
        </div>
        <div className="kv">
          <span>{S.phone}</span>
          <strong dir="ltr">{customer.phone || '—'}</strong>
        </div>
        <div className="kv">
          <span>{S.cnic}</span>
          <strong dir="ltr">{customer.cnic || '—'}</strong>
        </div>
        {guarantors.map((g, i) => (
          <div className="kv" key={i}>
            <span>
              {S.guarantor} {guarantors.length > 1 ? i + 1 : ''}
            </span>
            <strong>
              {g.name}
              {g.phone ? ` · ${g.phone}` : ''}
            </strong>
          </div>
        ))}
      </div>

      <div>
        <Heading level={3}>{S.paymentHistory}</Heading>
        {history.length === 0 ? (
          <Text color="secondary">{S.noPayments}</Text>
        ) : (
          <div className="inst-grid">
            {history.map((h) => (
              <div className="inst-box paid" key={h.n}>
                <small>
                  {S.installment} {h.n}
                </small>
                <strong>{money(h.amount)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <Button
        label={S.collectInstallment}
        variant="primary"
        onClick={() => navigate(`/collect/${customer.id}`)}
        style={{ minHeight: 44 }}
      />
    </VStack>
  );
}
