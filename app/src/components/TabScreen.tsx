import { useMemo } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { append, getData, money, useDataVersion } from '../api/client';
import type { TabName } from '../config';
import type { FieldDef } from '../config';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { FieldForm } from './FieldForm';
import type { FormValues } from './FieldForm';

/**
 * Generic admin table screen (ported from js/listsection.js): a list plus an
 * add form, both rendered from a field list in config.ts. Staff never
 * reaches these routes (route guard), but the submit still routes through
 * Pending when the role is staff, matching the old app.
 */
export function TabScreen({
  tab,
  fields,
  title,
  summary,
}: {
  tab: TabName;
  fields: FieldDef[];
  title: string;
  summary?: (rows: Record<string, unknown>[]) => { label: string; value: string } | null;
}) {
  const { t, L } = useI18n();
  const { user } = useAuth();
  const version = useDataVersion();
  const rows = useMemo(
    () => [...(getData()[tab] as unknown as Record<string, unknown>[])].reverse(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, tab],
  );

  const isStaff = user?.role === 'staff';
  const sum = summary ? summary(rows) : null;

  const submit = async (vals: FormValues) => {
    if (isStaff) {
      await append(tab, { _kind: tab.toLowerCase(), ...vals }, 'pending', user?.name);
    } else {
      await append(tab, vals, 'direct');
    }
  };

  return (
    <div className="stack-gap">
      <Heading level={1}>{title}</Heading>

      {sum && (
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-label">{sum.label}</div>
            <div className="stat-value">{sum.value}</div>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <Card padding={6}>
          <div className="empty">
            <div className="empty-title">{t('noData')}</div>
            <div>{t('noDataHint')}</div>
          </div>
        </Card>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                {fields.map((f) => (
                  <th key={f.key}>{L(f.labelEn, f.labelUr)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={String(r.id)}>
                  {fields.map((f) => (
                    <td key={f.key}>
                      {f.type === 'number' && typeof r[f.key] === 'number'
                        ? money(r[f.key])
                        : String(r[f.key] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Card padding={6}>
        <Heading level={2}>{t('add')}</Heading>
        <div style={{ marginBlockStart: '0.75rem' }}>
          <FieldForm
            fields={fields}
            initial={{ date: new Date().toISOString().slice(0, 10) }}
            submitLabel={isStaff ? t('submitApproval') : t('save')}
            onSubmit={(v) => void submit(v)}
          />
        </div>
      </Card>
    </div>
  );
}
