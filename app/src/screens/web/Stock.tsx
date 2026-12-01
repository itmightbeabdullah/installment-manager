import { STOCK_FIELDS } from '../../config';
import { useI18n } from '../../i18n';
import { TabScreen } from '../../components/TabScreen';

/** Stock in / out (admin only). Summary: units on hand (In − Out). */
export function StockScreen() {
  const { t } = useI18n();
  return (
    <TabScreen
      tab="Stock"
      fields={STOCK_FIELDS}
      title={t('stock')}
      summary={(rows) => {
        let onHand = 0;
        for (const r of rows) {
          const q = Number(r.qty) || 0;
          if (r.type === 'In') onHand += q;
          if (r.type === 'Out') onHand -= q;
        }
        return { label: t('stockOnHand'), value: String(onHand) };
      }}
    />
  );
}
