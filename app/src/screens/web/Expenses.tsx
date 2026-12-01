import { EXPENSE_FIELDS } from '../../config';
import { money } from '../../api/client';
import { useI18n } from '../../i18n';
import { TabScreen } from '../../components/TabScreen';

/** Expenses (admin only). Summary: total expenses. */
export function ExpensesScreen() {
  const { t } = useI18n();
  return (
    <TabScreen
      tab="Expenses"
      fields={EXPENSE_FIELDS}
      title={t('expenses')}
      summary={(rows) => {
        let total = 0;
        for (const r of rows) total += Number(r.amount) || 0;
        return { label: t('expenses'), value: money(total) };
      }}
    />
  );
}
