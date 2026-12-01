import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { approve, getData, money, reject, useDataVersion } from '../../api/client';
import { useI18n } from '../../i18n';

/**
 * Pending approvals (admin only). Staff submissions wait here until an admin
 * accepts them — only then do they go live. Payment entries show the
 * customer, amount and installment number from their payload.
 */
export function ApprovalsScreen() {
  const { t } = useI18n();
  useDataVersion();
  const pending = getData().Pending;

  const describe = (payload: unknown): string => {
    const p = (typeof payload === 'string' ? JSON.parse(payload) : payload) as Record<string, unknown>;
    if (p._kind === 'payment') {
      return `${p.customerName || ''} — ${t('installmentNo')} ${p.installmentNo} — ${money(p.amount)}`;
    }
    if (p._kind === 'customer') {
      return `${p.name || ''} — ${p.product || ''}`;
    }
    return Object.entries(p)
      .filter(([k]) => !k.startsWith('_') && k !== 'id')
      .slice(0, 3)
      .map(([, v]) => String(v))
      .join(' · ');
  };

  return (
    <div className="stack-gap">
      <Heading level={1}>{t('approvals')}</Heading>
      {pending.length === 0 ? (
        <Card padding={6}>
          <div className="empty">
            <div className="empty-title">{t('noPending')}</div>
          </div>
        </Card>
      ) : (
        <div className="list">
          {pending.map((p) => (
            <Card key={p.id} padding={6}>
              <div className="list-main">
                <strong>
                  {p.targetTab} — {describe(p.payload)}
                </strong>
                <small className="muted">
                  {p.by || ''} · {p.at || ''}
                </small>
              </div>
              <div className="row-actions">
                <Button label={t('approve')} variant="primary" onClick={() => void approve(p.id)} />
                <Button label={t('reject')} variant="destructive" onClick={() => void reject(p.id)} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
