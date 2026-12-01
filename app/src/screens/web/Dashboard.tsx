import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Layout } from '@astryxdesign/core/Layout';
import { LayoutContent } from '@astryxdesign/core/Layout';
import { LayoutHeader } from '@astryxdesign/core/Layout';
import { SegmentedControl } from '@astryxdesign/core/SegmentedControl';
import { SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table } from '@astryxdesign/core/Table';
import type { TableColumn } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { getData, money, useDataVersion } from '../../api/client';
import { summarize } from '../../api/customers';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import { StatusPill } from '../../components/web/StatusPill';
import { describePending, dueInfo, formatDueDate } from '../../components/web/customerDue';
import type { DueStatus } from '../../components/web/customerDue';
import { useOnline } from '../../components/web/hooks';

/**
 * Web Dashboard (template reference: dashboard-comparison — headline tiles,
 * then breakdowns; shell-side-nav supplies the app shell in App.tsx).
 * Totals come from the same customer/cash records every other section uses.
 * The chart is a hand-built accessible SVG — no chart library.
 *
 * Due dates are derived (the Sheet has no due-date column): installment n is
 * due purchaseDate + n months — see src/components/web/customerDue.ts.
 * New strings are local to this file (EN + UR); existing keys come from i18n.
 */
const STR = {
  en: {
    period: 'Period',
    thisMonth: 'This month',
    lastMonth: 'Last month',
    year: 'Year',
    newCustomer: '+ New customer',
    totalOutstanding: 'Total outstanding',
    collectedThisMonth: 'Collected this month',
    collectedLastMonth: 'Collected last month',
    collectedThisYear: 'Collected this year',
    activeCustomers: 'Active customers',
    overdueInstallments: 'Overdue installments',
    collections6m: 'Collections — last 6 months',
    noCollections: 'No collections in the last 6 months.',
    needsApproval: 'Needs your approval',
    seeAll: 'See all',
    review: 'Review',
    dueSoon: 'Due soon',
    product: 'Product',
    dueDate: 'Due date',
    amount: 'Amount',
    status: 'Status',
    view: 'View',
    overdue: 'Overdue',
    onTrack: 'On track',
    offlineNote: 'Showing your saved data — you are offline.',
    overdueBy: (n: number) => `Overdue by ${n} day${n === 1 ? '' : 's'}`,
    dueIn: (n: number) => (n === 0 ? 'Due today' : `Due in ${n} day${n === 1 ? '' : 's'}`),
  },
  ur: {
    period: 'مدت',
    thisMonth: 'اس ماہ',
    lastMonth: 'پچھلا ماہ',
    year: 'سال',
    newCustomer: '+ نیا کسٹمر',
    totalOutstanding: 'کل بقایا',
    collectedThisMonth: 'اس ماہ کی وصولی',
    collectedLastMonth: 'پچھلے ماہ کی وصولی',
    collectedThisYear: 'اس سال کی وصولی',
    activeCustomers: 'فعال کسٹمرز',
    overdueInstallments: 'واجب الادا اقساط',
    collections6m: 'وصولیاں — پچھلے 6 ماہ',
    noCollections: 'پچھلے 6 ماہ میں کوئی وصولی نہیں۔',
    needsApproval: 'آپ کی منظوری درکار ہے',
    seeAll: 'سب دیکھیں',
    review: 'جائزہ',
    dueSoon: 'جلد واجب',
    product: 'پراڈکٹ',
    dueDate: 'واجب تاریخ',
    amount: 'رقم',
    status: 'حالت',
    view: 'دیکھیں',
    overdue: 'واجب الادا',
    onTrack: 'درست',
    offlineNote: 'محفوظ شدہ ڈیٹا دکھایا جا رہا ہے — آپ آف لائن ہیں۔',
    overdueBy: (n: number) => `واجب الادا ${n} دن سے`,
    dueIn: (n: number) => (n === 0 ? 'آج واجب' : `${n} دن میں واجب`),
  },
} as const;

type Period = 'this' | 'last' | 'year';

interface DueRow extends Record<string, unknown> {
  id: string;
  name: string;
  product: string;
  due: string;
  amount: string;
  status: DueStatus;
  days: number | null;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function DashboardScreen() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { user } = useAuth();
  const online = useOnline();
  useDataVersion();
  const S = STR[lang];
  const [period, setPeriod] = useState<Period>('this');

  const d = getData();
  const customers = d.Customers;
  const cash = d.Cash;
  const pending = d.Pending;
  const isAdmin = user?.role === 'admin';

  let totalOut = 0;
  let totalCollected = 0;
  let activeCount = 0;
  let overdueCount = 0;
  for (const c of customers) {
    const s = summarize(c);
    totalOut += s.remainingAmount;
    totalCollected += s.paidSum;
    if (s.remainingAmount > 0) {
      activeCount++;
      if (dueInfo(c).status === 'overdue') overdueCount++;
    }
  }

  const now = new Date();
  const thisKey = monthKey(now);
  const lastKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const yearPrefix = `${now.getFullYear()}-`;
  const sumReceived = (pred: (date: string) => boolean) =>
    cash
      .filter((r) => r.type === 'Received' && pred(typeof r.date === 'string' ? r.date : ''))
      .reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  const collected =
    period === 'this'
      ? sumReceived((date) => date.slice(0, 7) === thisKey)
      : period === 'last'
        ? sumReceived((date) => date.slice(0, 7) === lastKey)
        : sumReceived((date) => date.startsWith(yearPrefix));
  const collectedLabel =
    period === 'this' ? S.collectedThisMonth : period === 'last' ? S.collectedLastMonth : S.collectedThisYear;

  // Collections per month for the last 6 calendar months (Cash "Received").
  // Computed inline (not memoized): the month window must roll over if the
  // app stays open across a month boundary.
  const chartMonths = (() => {
    const out: { key: string; label: string; total: number }[] = [];
    const base = new Date(now.getFullYear(), now.getMonth(), 1);
    for (let i = 5; i >= 0; i--) {
      const m = new Date(base.getFullYear(), base.getMonth() - i, 1);
      out.push({
        key: monthKey(m),
        label: m.toLocaleString(lang === 'ur' ? 'ur' : 'en', { month: 'short' }),
        total: 0,
      });
    }
    for (const r of cash) {
      if (r.type !== 'Received') continue;
      const k = typeof r.date === 'string' ? r.date.slice(0, 7) : '';
      const m = out.find((x) => x.key === k);
      if (m) m.total += Number(r.amount) || 0;
    }
    return out;
  })();

  const chartMax = Math.max(...chartMonths.map((m) => m.total), 1);
  const chartAria = `${S.collections6m}: ${chartMonths.map((m) => `${m.label} ${money(m.total)}`).join(', ')}`;

  const dueRows: DueRow[] = customers
    .map((c) => ({ c, s: summarize(c), d: dueInfo(c) }))
    .filter((x) => x.s.remainingAmount > 0)
    .sort((a, b) => {
      const rank = (s: DueStatus) => (s === 'overdue' ? 0 : s === 'due-soon' ? 1 : 2);
      const r = rank(a.d.status) - rank(b.d.status);
      if (r !== 0) return r;
      return (a.d.daysUntil ?? 9999) - (b.d.daysUntil ?? 9999);
    })
    .slice(0, 8)
    .map(({ c, s, d: di }) => ({
      id: c.id,
      name: c.name || '',
      product: c.product || '',
      due: formatDueDate(di.dueDate),
      amount: money(s.planInstallment),
      status: di.status,
      days: di.daysUntil,
    }));

  const statusLabel = (r: DueRow): string => {
    if (r.status === 'overdue') return S.overdueBy(Math.abs(r.days ?? 0));
    if (r.status === 'due-soon') return S.dueIn(r.days ?? 0);
    return S.onTrack;
  };

  const columns: TableColumn<DueRow>[] = [
    {
      key: 'name',
      header: t('customer'),
      renderCell: (r) => <strong>{r.name}</strong>,
    },
    { key: 'product', header: S.product, renderCell: (r) => r.product || '—' },
    { key: 'due', header: S.dueDate, renderCell: (r) => r.due },
    { key: 'amount', header: S.amount, align: 'end', renderCell: (r) => r.amount },
    {
      key: 'status',
      header: S.status,
      renderCell: (r) => <StatusPill tone={r.status}>{statusLabel(r)}</StatusPill>,
    },
    {
      key: 'open',
      header: '',
      renderCell: (r) => (
        <IconButton
          label={`${S.view} ${r.name}`}
          icon={<Icon icon="chevronRight" />}
          variant="ghost"
          onClick={() => navigate(`/customers/${r.id}`)}
          style={{ minHeight: 44, minWidth: 44 }}
        />
      ),
    },
  ];

  return (
    <Layout
      height="auto"
      padding={0}
      header={
        <LayoutHeader hasDivider>
          <HStack justify="between" align="center" style={{ flexWrap: 'wrap' }}>
            <Heading level={1}>{t('dashboard')}</Heading>
            <HStack gap={2} align="center" style={{ flexWrap: 'wrap' }}>
              <SegmentedControl
                value={period}
                onChange={(v) => setPeriod(v as Period)}
                label={S.period}
                style={{ minHeight: 44 }}
              >
                <SegmentedControlItem value="this" label={S.thisMonth} />
                <SegmentedControlItem value="last" label={S.lastMonth} />
                <SegmentedControlItem value="year" label={S.year} />
              </SegmentedControl>
              <Button
                label={S.newCustomer}
                variant="primary"
                onClick={() => navigate('/customers?new=1')}
                style={{ minHeight: 44 }}
              />
            </HStack>
          </HStack>
        </LayoutHeader>
      }
    >
      <LayoutContent padding={0} isScrollable={false}>
        <VStack gap={4}>
          {!online && <Banner status="warning" title={t('offline')} description={S.offlineNote} />}

          {customers.length === 0 ? (
            <EmptyState
              title={t('noCustomers')}
              description={t('noCustomersHint')}
              actions={
                <Button
                  label={S.newCustomer}
                  variant="primary"
                  onClick={() => navigate('/customers?new=1')}
                  style={{ minHeight: 44 }}
                />
              }
            />
          ) : (
            <>
              <div className="stat-grid">
                <div className="stat-card">
                  <div className="stat-label">{S.totalOutstanding}</div>
                  <div className="stat-value">{money(totalOut)}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">{collectedLabel}</div>
                  <div className="stat-value">{money(collected)}</div>
                  <div className="muted small">
                    {t('collected')}: {money(totalCollected)}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">{S.activeCustomers}</div>
                  <div className="stat-value">{activeCount}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">{S.overdueInstallments}</div>
                  <div className="stat-value">
                    <span
                      style={{
                        display: 'inline-block',
                        borderRadius: 999,
                        paddingBlock: '0.1rem',
                        paddingInline: '0.7rem',
                        color: '#B42318',
                        backgroundColor: '#FDE8E6',
                      }}
                    >
                      {overdueCount}
                    </span>
                  </div>
                </div>
              </div>

              <Card padding={6}>
                <VStack gap={3}>
                  <Heading level={2}>{S.collections6m}</Heading>
                  {chartMonths.every((m) => m.total === 0) ? (
                    <Text color="secondary">{S.noCollections}</Text>
                  ) : (
                    <svg
                      viewBox="0 0 640 240"
                      width="100%"
                      role="img"
                      aria-label={chartAria}
                      style={{ display: 'block' }}
                    >
                      <title>{chartAria}</title>
                      {chartMonths.map((m, i) => {
                        const h = Math.max(0, (m.total / chartMax) * 150);
                        const x = i * 106 + 25;
                        const y = 195 - h;
                        return (
                          <g key={m.key}>
                            <rect
                              x={x}
                              y={y}
                              width={56}
                              height={Math.max(h, m.total > 0 ? 4 : 0)}
                              rx={6}
                              fill="var(--im-accent)"
                            />
                            {m.total > 0 && (
                              <text
                                x={x + 28}
                                y={Math.max(y - 8, 12)}
                                textAnchor="middle"
                                fontSize={12}
                                fill="var(--color-text-secondary, #6b6375)"
                              >
                                {money(m.total)}
                              </text>
                            )}
                            <text
                              x={x + 28}
                              y={218}
                              textAnchor="middle"
                              fontSize={12}
                              fill="var(--color-text-secondary, #6b6375)"
                            >
                              {m.label}
                            </text>
                          </g>
                        );
                      })}
                      <line
                        x1={0}
                        x2={640}
                        y1={195}
                        y2={195}
                        stroke="var(--color-border, #e5e4e7)"
                        strokeWidth={1}
                      />
                    </svg>
                  )}
                </VStack>
              </Card>

              {isAdmin && (
                <Card padding={6}>
                  <VStack gap={3}>
                    <HStack justify="between" align="center">
                      <Heading level={2}>
                        {S.needsApproval} ({pending.length})
                      </Heading>
                      <Button
                        label={S.seeAll}
                        variant="ghost"
                        onClick={() => navigate('/approvals')}
                        style={{ minHeight: 44 }}
                      />
                    </HStack>
                    {pending.length === 0 ? (
                      <Text color="secondary">{t('noPending')}</Text>
                    ) : (
                      <div className="list">
                        {pending.slice(0, 5).map((p) => (
                          <div key={p.id} className="list-row">
                            <span className="list-main">
                              <strong>{describePending(p)}</strong>
                              <small>
                                {p.by || ''} · {p.at || ''}
                              </small>
                            </span>
                            <span className="list-side">
                              <Button
                                label={S.review}
                                variant="secondary"
                                onClick={() => navigate('/approvals')}
                                style={{ minHeight: 44 }}
                              />
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </VStack>
                </Card>
              )}

              <div>
                <Heading level={2}>{S.dueSoon}</Heading>
                <div style={{ marginBlockStart: '0.75rem' }}>
                  <Table
                    data={dueRows}
                    columns={columns}
                    idKey="id"
                    hasHover
                    emptyState={<EmptyState title={t('noOutstanding')} isCompact />}
                  />
                </div>
              </div>
            </>
          )}
        </VStack>
      </LayoutContent>
    </Layout>
  );
}
