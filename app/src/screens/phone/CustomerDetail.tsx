import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/Stack';
import { findCustomer, money, today, useDataVersion } from '../../api/client';
import { summarize } from '../../api/customers';
import { CUSTOMER_COLUMNS, MAX_INSTALLMENTS } from '../../config';
import { useI18n } from '../../i18n';
import type { Lang } from '../../i18n';
import { StatusBadge } from '../../components/phone/StatusBadge';
import { SegmentProgress } from '../../components/phone/SegmentProgress';
import { StickyCta } from '../../components/phone/StickyCta';
import { installmentDueDate } from '../../components/phone/dueDates';

/** Strings new to this screen — kept local (i18n files are not edited). */
interface DetailStrings {
  perMonth: string;
  guarantor: string;
  guarantor2: string;
  paymentTimeline: string;
  call: string;
  overdue: string;
  dueToday: string;
  upcoming: string;
  onTrack: string;
  details: string;
  installment: string;
}

const STR: Record<Lang, DetailStrings> = {
  en: {
    perMonth: 'Per month',
    guarantor: 'Guarantor',
    guarantor2: 'Guarantor 2',
    paymentTimeline: 'Payment timeline',
    call: 'Call',
    overdue: 'Overdue',
    dueToday: 'Due today',
    upcoming: 'Upcoming',
    onTrack: 'On track',
    details: 'Details',
    installment: 'Installment',
  },
  ur: {
    perMonth: 'ماہانہ',
    guarantor: 'ضامن',
    guarantor2: 'ضامن 2',
    paymentTimeline: 'ادائیگی کی تفصیل',
    call: 'کال کریں',
    overdue: 'واجب الادا',
    dueToday: 'آج واجب الادا',
    upcoming: 'آئندہ',
    onTrack: 'شیڈول کے مطابق',
    details: 'تفصیلات',
    installment: 'قسط',
  },
};

/** Columns already shown in the balance / facts / timeline sections, so the
 *  Details list below does not repeat them. */
const SHOWN_KEYS = new Set([
  'name',
  'product',
  'phone',
  'totalPrice',
  'totalInstallments',
  'pendingInstallments',
  'remainingInstallments',
  'remainingAmount',
  'g1Name',
  'g1Phone',
  'g2Name',
  'g2Phone',
  ...Array.from({ length: MAX_INSTALLMENTS }, (_, i) => `inst${i + 1}`),
]);

/**
 * Customer detail (template reference: detail-page — summary header with
 * status + actions, line-item list, totals block, chronological timeline).
 * Serves /customers/:id on both phone and desktop: one column at 390px,
 * two columns (summary + timeline) when there is room. Balance card with
 * 12-segment progress, facts (product, per month, phone, guarantors),
 * a 1..12 payment timeline (due date = purchase date + N months; numbers
 * only when there is no purchase date), a tel: call button, and a sticky
 * "Collect installment" button.
 */
export function CustomerDetailScreen() {
  const { t, lang, L } = useI18n();
  const s = STR[lang];
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  useDataVersion();
  const c = id ? findCustomer(id) : null;

  if (!c) {
    return (
      <Card padding={6}>
        <Text>{t('noCustomers')}</Text>
        <div className="row-actions">
          <Button label={t('back')} variant="secondary" onClick={() => navigate('/customers')} />
        </div>
      </Card>
    );
  }

  const summary = summarize(c);
  const plan = Number(c.totalInstallments) || 0;
  const todayStr = today();
  const fullyPaid = plan > 0 && summary.paidCount >= plan;
  const nextN = summary.paidCount + 1;
  const nextDue = fullyPaid ? '' : installmentDueDate(c.purchaseDate, nextN);
  const nextOverdue = nextDue !== '' && nextDue < todayStr;
  const nextDueToday = nextDue === todayStr;

  // Timeline covers the plan's installments (1..plan); without a valid plan
  // it falls back to the full 1..12 range of the data model.
  const timelineCount = plan >= 1 && plan <= MAX_INSTALLMENTS ? plan : MAX_INSTALLMENTS;

  const callHref = c.phone ? `tel:${String(c.phone).replace(/[^+\d]/g, '')}` : undefined;

  return (
    <VStack gap={4}>
      <div>
        <Button label={'← ' + t('back')} variant="ghost" onClick={() => navigate('/customers')} />
        <Heading level={1}>{c.name || ''}</Heading>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Card padding={6}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
              }}
            >
              <Heading level={2}>{t('remainingLabel')}</Heading>
              {fullyPaid ? (
                <StatusBadge tone="active">{t('planFullyPaid')}</StatusBadge>
              ) : nextOverdue ? (
                <StatusBadge tone="overdue">{s.overdue}</StatusBadge>
              ) : nextDueToday ? (
                <StatusBadge tone="dueSoon">{s.dueToday}</StatusBadge>
              ) : (
                <StatusBadge tone="active">{s.onTrack}</StatusBadge>
              )}
            </div>
            <div className="hero-big" style={{ marginBlock: '0.25rem' }}>
              {money(summary.remainingAmount)}
            </div>
            <div style={{ marginBlock: '0.75rem' }}>
              <SegmentProgress
                paidCount={summary.paidCount}
                total={plan}
                label={`${t('paid')} ${summary.paidCount} / ${plan}`}
              />
            </div>
            <div className="kv">
              <span>{t('totalPayable')}</span>
              <strong>{money(c.totalPrice)}</strong>
            </div>
            <div className="kv">
              <span>{t('paid')}</span>
              <strong>
                {money(summary.paidSum)} ({summary.paidCount}/{plan})
              </strong>
            </div>
            <div className="kv">
              <span>{s.perMonth}</span>
              <strong>{money(summary.planInstallment)}</strong>
            </div>
          </Card>

          <Card padding={6}>
            <Heading level={2}>{t('customerDetail')}</Heading>
            <div className="kv">
              <span>{L('Product', 'پراڈکٹ')}</span>
              <strong>{c.product || '—'}</strong>
            </div>
            <div className="kv">
              <span>{s.perMonth}</span>
              <strong>{money(summary.planInstallment)}</strong>
            </div>
            <div className="kv">
              <span>{L('Phone Number', 'فون نمبر')}</span>
              <strong>{c.phone || '—'}</strong>
            </div>
            {c.g1Name && (
              <div className="kv">
                <span>{s.guarantor}</span>
                <strong>
                  {c.g1Name}
                  {c.g1Phone ? ` · ${c.g1Phone}` : ''}
                </strong>
              </div>
            )}
            {c.g2Name && (
              <div className="kv">
                <span>{s.guarantor2}</span>
                <strong>
                  {c.g2Name}
                  {c.g2Phone ? ` · ${c.g2Phone}` : ''}
                </strong>
              </div>
            )}
            {callHref && (
              <div className="row-actions">
                <a
                  href={callHref}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 44,
                    paddingBlock: '0.5rem',
                    paddingInline: '1rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--color-border, #e5e4e7)',
                    background: 'var(--color-background-surface, #fff)',
                    color: 'inherit',
                    font: 'inherit',
                    fontWeight: 600,
                    textDecoration: 'none',
                    cursor: 'pointer',
                  }}
                >
                  ☎ {s.call} {c.phone || ''}
                </a>
              </div>
            )}
          </Card>
        </div>

        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          <Card padding={6}>
            <Heading level={2}>{s.paymentTimeline}</Heading>
            <div className="list" style={{ marginBlockStart: '0.75rem' }}>
              {Array.from({ length: timelineCount }, (_, i) => i + 1).map((n) => {
                const paidValue = Number(c[`inst${n}`]) || 0;
                const paid = paidValue > 0;
                const dueDate = installmentDueDate(c.purchaseDate, n);
                const overdue = !paid && dueDate !== '' && dueDate < todayStr;
                const dueTodayRow = !paid && dueDate === todayStr;
                const dotColor = paid
                  ? '#0B7A4B'
                  : overdue
                    ? '#B42318'
                    : 'var(--color-border, #e5e4e7)';
                return (
                  <div
                    key={n}
                    className="list-row"
                    style={{ cursor: 'default' }}
                    aria-label={`${s.installment} ${n}: ${paid ? t('paid') : overdue ? s.overdue : dueTodayRow ? s.dueToday : s.upcoming}`}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        flexShrink: 0,
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: dotColor,
                      }}
                    />
                    <span className="list-main">
                      <strong>
                        {s.installment} {n}
                      </strong>
                      <small>{dueDate || '—'}</small>
                    </span>
                    <span className="list-side" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <strong>{money(paid ? paidValue : summary.planInstallment)}</strong>
                      {paid ? (
                        <StatusBadge tone="active">{t('paid')}</StatusBadge>
                      ) : overdue ? (
                        <StatusBadge tone="overdue">{s.overdue}</StatusBadge>
                      ) : dueTodayRow ? (
                        <StatusBadge tone="dueSoon">{s.dueToday}</StatusBadge>
                      ) : (
                        <span className="muted small">{s.upcoming}</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <Card padding={6}>
        <Heading level={2}>{s.details}</Heading>
        <div className="kv-list">
          {CUSTOMER_COLUMNS.map((col) => {
            if (SHOWN_KEYS.has(col.key)) return null;
            const v = c[col.key];
            if (v === undefined || v === '' || v === 0) return null;
            return (
              <div className="kv" key={col.key}>
                <span>{L(col.labelEn, col.labelUr)}</span>
                <strong>{col.type === 'number' ? money(v) : String(v)}</strong>
              </div>
            );
          })}
        </div>
      </Card>

      <StickyCta>
        <Button
          label={t('collectNow')}
          variant="primary"
          onClick={() => navigate(`/collect/${c.id}`)}
          style={{ width: '100%', minHeight: 48 }}
        />
      </StickyCta>
    </VStack>
  );
}
