import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout } from '@astryxdesign/core/Layout';
import { LayoutContent } from '@astryxdesign/core/Layout';
import { LayoutHeader } from '@astryxdesign/core/Layout';
import { LayoutPanel } from '@astryxdesign/core/Layout';
import { PowerSearch } from '@astryxdesign/core/PowerSearch';
import type {
  PowerSearchConfig,
  PowerSearchFilter,
  PowerSearchHandle,
} from '@astryxdesign/core/PowerSearch';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { append, getData, money, useDataVersion } from '../../api/client';
import { recompute, summarize, validTotalInstallments } from '../../api/customers';
import { CUSTOMER_COLUMNS } from '../../config';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import { FieldForm } from '../../components/FieldForm';
import type { FormValues } from '../../components/FieldForm';
import { StatusPill } from '../../components/web/StatusPill';
import type { PillTone } from '../../components/web/StatusPill';
import { CustomerDetailPane } from '../../components/web/CustomerDetailPane';
import { dueInfo, filterStatus, formatDueDate } from '../../components/web/customerDue';
import type { CustomerFilterStatus } from '../../components/web/customerDue';
import { useMediaQuery, useOnline } from '../../components/web/hooks';
import type { Customer } from '../../api/types';

/**
 * Web Customers (template reference: table-filter — PowerSearch + filter
 * chips + resizable/collapsible detail pane). The add form renders from
 * config CUSTOMER_COLUMNS (34 columns); computed columns are never typed.
 * Staff submissions go to Pending; admin saves go live.
 *
 * The form auto-opens when the screen is reached with
 * location.state.newCustomer (phone Home "New customer") or with
 * ?new=1 (web Dashboard "+ New customer").
 * New strings are local to this file (EN + UR); existing keys come from i18n.
 */
const STR = {
  en: {
    searchLabel: 'Search customers',
    searchPlaceholder: 'Search by name, phone or CNIC',
    nameField: 'Name',
    phoneField: 'Phone',
    cnicField: 'CNIC',
    all: 'All',
    active: 'Active',
    overdue: 'Overdue',
    completed: 'Completed',
    dueSoon: 'Due soon',
    newCustomer: '+ New customer',
    customerDetails: 'Customer details',
    product: 'Product',
    paid: 'Paid',
    balance: 'Balance',
    nextDue: 'Next due',
    status: 'Status',
    offlineNote: 'Showing your saved data — you are offline.',
    count: (shown: number, total: number) => `${shown} of ${total} customers`,
  },
  ur: {
    searchLabel: 'کسٹمر تلاش کریں',
    searchPlaceholder: 'نام، فون یا شناختی کارڈ سے تلاش کریں',
    nameField: 'نام',
    phoneField: 'فون',
    cnicField: 'شناختی کارڈ',
    all: 'سب',
    active: 'فعال',
    overdue: 'واجب الادا',
    completed: 'مکمل',
    dueSoon: 'جلد واجب',
    newCustomer: '+ نیا کسٹمر',
    customerDetails: 'کسٹمر کی تفصیل',
    product: 'پراڈکٹ',
    paid: 'ادا شدہ',
    balance: 'بقایا',
    nextDue: 'اگلی قسط',
    status: 'حالت',
    offlineNote: 'محفوظ شدہ ڈیٹا دکھایا جا رہا ہے — آپ آف لائن ہیں۔',
    count: (shown: number, total: number) => `${total} میں سے ${shown} کسٹمرز`,
  },
} as const;

type Chip = 'all' | CustomerFilterStatus;

function fieldText(c: Customer, field: string): string {
  switch (field) {
    case 'name':
      return c.name || '';
    case 'phone':
      return c.phone || '';
    case 'cnic':
      return c.cnic || '';
    default:
      return `${c.name || ''} ${c.phone || ''} ${c.cnic || ''}`;
  }
}

export function CustomersScreen() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const online = useOnline();
  const wideLayout = useMediaQuery('(min-width: 1024px)');
  useDataVersion();
  const S = STR[lang];

  const [searchParams] = useSearchParams();
  const location = useLocation();
  // Auto-open the add form when navigated here to create a customer:
  // location.state.newCustomer (phone Home) or ?new=1 (web Dashboard).
  const [showForm, setShowForm] = useState(() => {
    if (searchParams.get('new') === '1') return true;
    const st = location.state as { newCustomer?: boolean } | null;
    return st?.newCustomer === true;
  });
  const [filters, setFilters] = useState<ReadonlyArray<PowerSearchFilter>>([]);
  const [chip, setChip] = useState<Chip>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paneOpen, setPaneOpen] = useState(false);
  const [paneWide, setPaneWide] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const searchHandle = useRef<PowerSearchHandle | null>(null);

  // Ctrl+K / Cmd+K focuses the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchHandle.current?.focusTypeahead();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isStaff = user?.role === 'staff';
  const rows = getData().Customers;

  const searchConfig: PowerSearchConfig = useMemo(
    () => ({
      name: 'CustomerSearch',
      contentSearchFieldKey: 'query',
      fields: [
        {
          key: 'query',
          label: S.searchLabel,
          operators: [{ key: 'contains', label: 'contains', value: { type: 'string' } }],
        },
        {
          key: 'name',
          label: S.nameField,
          operators: [{ key: 'contains', label: 'contains', value: { type: 'string' } }],
        },
        {
          key: 'phone',
          label: S.phoneField,
          operators: [{ key: 'contains', label: 'contains', value: { type: 'string' } }],
        },
        {
          key: 'cnic',
          label: S.cnicField,
          operators: [{ key: 'contains', label: 'contains', value: { type: 'string' } }],
        },
      ],
    }),
    [S],
  );

  const textFilters = useMemo(
    () =>
      filters.flatMap((f) => {
        if (f.value.type !== 'string') return [];
        const v = f.value.value.trim().toLowerCase();
        if (!v) return [];
        return [{ field: f.field, value: v }];
      }),
    [filters],
  );

  const counts = useMemo(() => {
    const c: Record<Chip, number> = { all: rows.length, active: 0, overdue: 0, completed: 0 };
    for (const r of rows) c[filterStatus(r)]++;
    return c;
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter((c) => {
        if (chip !== 'all' && filterStatus(c) !== chip) return false;
        return textFilters.every((tf) =>
          fieldText(c, tf.field).toLowerCase().includes(tf.value),
        );
      }),
    [rows, chip, textFilters],
  );

  const selected = rows.find((c) => c.id === selectedId) ?? null;
  const showPane = paneOpen && selected !== null;

  const selectCustomer = (id: string) => {
    setSelectedId(id);
    setPaneOpen(true);
  };

  const submit = async (vals: FormValues) => {
    setFormError('');
    if (!validTotalInstallments(vals.totalInstallments)) {
      setFormError(t('months') + ': 1–12');
      return;
    }
    const row = recompute({ ...(vals as unknown as Record<string, unknown>), id: '' }) as unknown as Record<string, unknown>;
    delete row.id;
    if (isStaff) {
      await append('Customers', { _kind: 'customer', ...row }, 'pending', user?.name);
      setSavedMsg(t('submittedMsg'));
    } else {
      const saved = await append('Customers', row, 'direct');
      setSavedMsg(t('saved'));
      const id = String(saved.id || '');
      if (id) {
        setSelectedId(id);
        setPaneOpen(true);
      }
    }
    setShowForm(false);
  };

  const chips: { key: Chip; label: string }[] = [
    { key: 'all', label: S.all },
    { key: 'active', label: S.active },
    { key: 'overdue', label: S.overdue },
    { key: 'completed', label: S.completed },
  ];

  const detailPane = showPane && selected && (
    <CustomerDetailPane
      customer={selected}
      wide={paneWide}
      onToggleWidth={() => setPaneWide((v) => !v)}
      onClose={() => setPaneOpen(false)}
    />
  );

  return (
    <Layout
      height="auto"
      padding={0}
      header={
        <LayoutHeader hasDivider>
          <HStack justify="between" align="center" style={{ flexWrap: 'wrap' }}>
            <Heading level={1}>{t('customers')}</Heading>
            <Button
              label={S.newCustomer}
              variant="primary"
              onClick={() => setShowForm((v) => !v)}
              style={{ minHeight: 44 }}
            />
          </HStack>
        </LayoutHeader>
      }
      end={
        wideLayout && showPane ? (
          <LayoutPanel
            hasDivider
            role="complementary"
            label={S.customerDetails}
            width={paneWide ? 480 : 340}
            padding={4}
          >
            {detailPane}
          </LayoutPanel>
        ) : undefined
      }
    >
      <LayoutContent padding={0} isScrollable={false}>
        <VStack gap={4}>
          {!online && <Banner status="warning" title={t('offline')} description={S.offlineNote} />}

          <PowerSearch
            config={searchConfig}
            filters={filters}
            onChange={(next) => setFilters(next)}
            handleRef={searchHandle}
            label={S.searchLabel}
            placeholder={`${S.searchPlaceholder} — Ctrl+K`}
          />

          <HStack gap={2} style={{ flexWrap: 'wrap' }} role="group" aria-label={S.status}>
            {chips.map((c) => (
              <Button
                key={c.key}
                label={`${c.label} (${counts[c.key]})`}
                variant={chip === c.key ? 'primary' : 'secondary'}
                onClick={() => setChip(c.key)}
                style={{ minHeight: 44 }}
              />
            ))}
          </HStack>

          {savedMsg && (
            <p className="muted" role="status">
              {savedMsg}
            </p>
          )}

          {showForm && (
            <Card padding={6}>
              {formError && (
                <p className="login-error" role="alert">
                  {formError}
                </p>
              )}
              <FieldForm
                fields={CUSTOMER_COLUMNS}
                initial={{ purchaseDate: new Date().toISOString().slice(0, 10) }}
                submitLabel={isStaff ? t('submitApproval') : t('save')}
                onSubmit={(v) => void submit(v)}
              />
            </Card>
          )}

          <Text color="secondary">{S.count(filtered.length, rows.length)}</Text>

          {filtered.length === 0 ? (
            <EmptyState
              title={t('noCustomers')}
              description={t('noCustomersHint')}
              actions={
                <Button
                  label={S.newCustomer}
                  variant="primary"
                  onClick={() => setShowForm(true)}
                  style={{ minHeight: 44 }}
                />
              }
            />
          ) : (
            <Table hasHover>
              <TableHeader>
                <TableRow isHeaderRow>
                  <TableHeaderCell scope="col">{t('customer')}</TableHeaderCell>
                  <TableHeaderCell scope="col">{S.product}</TableHeaderCell>
                  <TableHeaderCell scope="col">{S.paid}</TableHeaderCell>
                  <TableHeaderCell scope="col">{S.balance}</TableHeaderCell>
                  <TableHeaderCell scope="col">{S.nextDue}</TableHeaderCell>
                  <TableHeaderCell scope="col">{S.status}</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => {
                  const s = summarize(c);
                  const total = Number(c.totalInstallments) || 0;
                  const d = dueInfo(c);
                  const pct = total > 0 ? Math.round((s.paidCount / total) * 100) : 0;
                  const isSelected = c.id === selectedId;
                  const pill: { tone: PillTone; label: string } =
                    d.status === 'completed'
                      ? { tone: 'completed', label: S.completed }
                      : d.status === 'overdue'
                        ? { tone: 'overdue', label: S.overdue }
                        : d.status === 'due-soon'
                          ? { tone: 'due-soon', label: S.dueSoon }
                          : { tone: 'on-track', label: S.active };
                  return (
                    <TableRow
                      key={c.id}
                      tabIndex={0}
                      onClick={() => selectCustomer(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectCustomer(c.id);
                        }
                      }}
                      style={{
                        cursor: 'pointer',
                        background: isSelected ? 'var(--im-accent-soft)' : undefined,
                      }}
                    >
                      <TableCell>
                        <div>
                          <strong>{c.name || ''}</strong>
                        </div>
                        <div className="muted small" dir="ltr">
                          {c.phone || ''}
                        </div>
                      </TableCell>
                      <TableCell>{c.product || '—'}</TableCell>
                      <TableCell>
                        <div>
                          {s.paidCount} / {total}
                        </div>
                        <div
                          className="progress"
                          role="progressbar"
                          aria-valuenow={s.paidCount}
                          aria-valuemin={0}
                          aria-valuemax={total}
                          aria-label={`${S.paid} ${s.paidCount} / ${total}`}
                        >
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </TableCell>
                      <TableCell>{money(s.remainingAmount)}</TableCell>
                      <TableCell>{formatDueDate(d.dueDate)}</TableCell>
                      <TableCell>
                        <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {!wideLayout && showPane && <Card padding={6}>{detailPane}</Card>}
        </VStack>
      </LayoutContent>
    </Layout>
  );
}
