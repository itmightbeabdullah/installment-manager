import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { HStack } from '@astryxdesign/core/Stack';
import { VStack } from '@astryxdesign/core/Stack';
import { getData, isOnline, money, today, useDataVersion } from '../../api/client';
import { summarize } from '../../api/customers';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import type { Lang } from '../../i18n';
import { Calculator } from '../../components/Calculator';
import { SyncBadge } from '../../components/SyncBadge';
import { StatusBadge } from '../../components/phone/StatusBadge';
import { installmentDueDate } from '../../components/phone/dueDates';

/** Strings new to this screen — kept local (i18n files are not edited). */
interface HomeStrings {
  morning: string;
  afternoon: string;
  evening: string;
  collectedToday: string;
  dueToday: string;
  newCustomer: string;
  overdue: string;
  dueTodayTag: string;
  noDueToday: string;
  noDueTodayHint: string;
  offlineNote: string;
  installmentOf: (n: number) => string;
  outstandingLine: (customers: number, outstanding: string) => string;
}

const STR: Record<Lang, HomeStrings> = {
  en: {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
    collectedToday: 'Collected today',
    dueToday: 'Due today',
    newCustomer: 'New customer',
    overdue: 'Overdue',
    dueTodayTag: 'Due today',
    noDueToday: 'No payments due today.',
    noDueTodayHint: 'Nothing is due right now — installments will show here when their date arrives.',
    offlineNote: 'You are offline — showing saved data. New entries will sync later.',
    installmentOf: (n) => `Installment ${n} of 12`,
    outstandingLine: (customers, outstanding) => `${customers} customers · ${outstanding} outstanding`,
  },
  ur: {
    morning: 'صبح بخیر',
    afternoon: 'دوپہر بخیر',
    evening: 'شام بخیر',
    collectedToday: 'آج وصول شدہ',
    dueToday: 'آج واجب الادا',
    newCustomer: 'نیا کسٹمر',
    overdue: 'واجب الادا',
    dueTodayTag: 'آج واجب الادا',
    noDueToday: 'آج کوئی ادائیگی واجب الادا نہیں۔',
    noDueTodayHint: 'ابھی کچھ واجب الادا نہیں — تاریخ آنے پر اقساط یہاں نظر آئیں گی۔',
    offlineNote: 'آپ آف لائن ہیں — محفوظ شدہ ڈیٹا دکھایا جا رہا ہے۔ نئے اندراجات بعد میں سنک ہوں گے۔',
    installmentOf: (n) => `قسط ${n} از 12`,
    outstandingLine: (customers, outstanding) => `${customers} کسٹمرز · ${outstanding} باقی`,
  },
};

/**
 * Phone Home: time-of-day greeting + sync badge, "Collected today" card,
 * quick actions, and the "Due today" list (next installment due today or
 * overdue, or with no purchase date to derive one from). Tapping a row
 * opens that customer. Works offline on the local cache.
 */
export function HomeScreen() {
  const { t, lang } = useI18n();
  const s = STR[lang];
  const navigate = useNavigate();
  const { user } = useAuth();
  useDataVersion();
  const [online, setOnline] = useState(isOnline());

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

  const d = getData();
  const customers = d.Customers;
  const todayStr = today();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? s.morning : hour < 17 ? s.afternoon : s.evening;

  const collectedToday = d.Cash.filter((r) => r.type === 'Received' && r.date === todayStr).reduce(
    (sum, r) => sum + (Number(r.amount) || 0),
    0,
  );

  let totalOut = 0;
  for (const c of customers) totalOut += summarize(c).remainingAmount;

  const due = customers
    .map((c) => {
      const summary = summarize(c);
      const next = summary.paidCount + 1;
      const dueDate = installmentDueDate(c.purchaseDate, next);
      return {
        c,
        summary,
        next,
        dueDate,
        isOverdue: dueDate !== '' && dueDate < todayStr,
        isDueToday: dueDate === todayStr,
        noDate: dueDate === '',
      };
    })
    .filter((x) => x.summary.remainingAmount > 0 && (x.isOverdue || x.isDueToday || x.noDate))
    .sort((a, b) => {
      const rank = (x: typeof a) => (x.isOverdue ? 0 : x.isDueToday ? 1 : 2);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (a.dueDate && b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      return (a.c.name || '').localeCompare(b.c.name || '');
    })
    .slice(0, 8);

  return (
    <VStack gap={4}>
      <HStack justify="between" align="center" gap={2}>
        <Heading level={1}>
          {greeting}
          {user ? `, ${user.name}` : ''}
        </Heading>
        <SyncBadge />
      </HStack>

      {!online && (
        <p className="muted small" role="status" style={{ margin: 0 }}>
          {s.offlineNote}
        </p>
      )}

      <div className="hero">
        <div style={{ opacity: 0.85 }}>{s.collectedToday}</div>
        <div className="hero-big">{money(collectedToday)}</div>
        <div className="hero-sub">{s.outstandingLine(customers.length, money(totalOut))}</div>
      </div>

      <div className="row-actions" style={{ marginBlockStart: 0 }}>
        <Button label={t('collectNow')} variant="primary" onClick={() => navigate('/collect')} />
        <Button
          label={'+ ' + s.newCustomer}
          variant="secondary"
          onClick={() => navigate('/customers', { state: { newCustomer: true } })}
        />
      </div>

      <Heading level={2}>{s.dueToday}</Heading>
      {customers.length === 0 ? (
        <Card padding={6}>
          <div className="empty">
            <div className="empty-title">{t('noCustomers')}</div>
            <div>{t('noCustomersHint')}</div>
          </div>
          <div className="row-actions" style={{ justifyContent: 'center' }}>
            <Button
              label={'+ ' + s.newCustomer}
              variant="primary"
              onClick={() => navigate('/customers', { state: { newCustomer: true } })}
            />
          </div>
        </Card>
      ) : due.length === 0 ? (
        <Card padding={6}>
          <Text>{s.noDueToday}</Text>
          <p className="muted small" style={{ marginBlockEnd: 0 }}>
            {s.noDueTodayHint}
          </p>
        </Card>
      ) : (
        <div className="list">
          {due.map(({ c, summary, next, dueDate, isOverdue, isDueToday }) => (
            <button
              key={c.id}
              type="button"
              className="list-row"
              onClick={() => navigate(`/customers/${c.id}`)}
            >
              <span className="list-main">
                <strong>{c.name || ''}</strong>
                <small>
                  {s.installmentOf(next)} · {money(summary.planInstallment)}
                  {dueDate ? ` · ${dueDate}` : ''}
                </small>
              </span>
              <span className="list-side">
                {isOverdue ? (
                  <StatusBadge tone="overdue">{s.overdue}</StatusBadge>
                ) : isDueToday ? (
                  <StatusBadge tone="dueSoon">{s.dueTodayTag}</StatusBadge>
                ) : (
                  <span className="badge warn">{money(summary.remainingAmount)}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      <Calculator />
    </VStack>
  );
}
