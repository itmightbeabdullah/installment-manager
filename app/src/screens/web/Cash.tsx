import { CASH_FIELDS } from '../../config';
import { money } from '../../api/client';
import { useI18n } from '../../i18n';
import { TabScreen } from '../../components/TabScreen';

/** Cash & accounts (admin only). Summary: cash on hand = received − paid out. */
export function CashScreen() {
  const { t } = useI18n();
  return (
    <TabScreen
      tab="Cash"
      fields={CASH_FIELDS}
      title={t('cashAccounts')}
      summary={(rows) => {
        let inSum = 0;
        let outSum = 0;
        for (const r of rows) {
          if (r.type === 'Received') inSum += Number(r.amount) || 0;
          if (r.type === 'Paid Out') outSum += Number(r.amount) || 0;
        }
        return { label: t('cash'), value: money(inSum - outSum) };
      }}
    />
  );
}
