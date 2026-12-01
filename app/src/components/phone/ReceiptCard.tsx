import type { ReactNode } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { money } from '../../api/client';
import { useI18n } from '../../i18n';

export interface ReceiptData {
  receiptNo: string;
  installmentNo: number;
  amount: number;
  date: string;
  method: string;
  account: string;
  pending: boolean;
  customerName: string;
  customerPhone: string;
}

/**
 * Receipt card shared by the Collect flow: receipt number, installment,
 * amount, date, method, a CONFIRMED / PENDING stamp, and a WhatsApp share
 * link. Extra actions (e.g. "Back to Home") are passed in as children.
 */
export function ReceiptCard({ receipt, children }: { receipt: ReceiptData; children?: ReactNode }) {
  const { t } = useI18n();

  const waText = encodeURIComponent(
    `Installment Manager — ${t('receipt')} ${receipt.receiptNo}\n${t('customer')}: ${receipt.customerName}\n${t('installmentNo')}: ${receipt.installmentNo}\n${t('amount')}: ${money(receipt.amount)}\n${t('date')}: ${receipt.date}\n${receipt.pending ? t('pendingStamp') : t('confirmedStamp')}`,
  );

  return (
    <Card padding={6}>
      <Heading level={2}>
        {t('receipt')} · {receipt.receiptNo}
      </Heading>
      <div className="kv">
        <span>{t('customer')}</span>
        <strong>{receipt.customerName}</strong>
      </div>
      <div className="kv">
        <span>{t('installmentNo')}</span>
        <strong>{receipt.installmentNo}</strong>
      </div>
      <div className="kv">
        <span>{t('amount')}</span>
        <strong>{money(receipt.amount)}</strong>
      </div>
      <div className="kv">
        <span>{t('date')}</span>
        <strong>{receipt.date}</strong>
      </div>
      <div className="kv">
        <span>{t('method')}</span>
        <strong>
          {receipt.method}
          {receipt.account ? ` — ${receipt.account}` : ''}
        </strong>
      </div>
      <div className={`receipt-stamp ${receipt.pending ? 'pending' : ''}`}>
        {receipt.pending ? t('pendingStamp') : t('confirmedStamp')}
      </div>
      {receipt.pending && <p className="muted small">{t('pendingNote')}</p>}
      <div className="row-actions">
        <a
          className="badge"
          href={`https://wa.me/?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
        >
          ↗ {t('sendWhatsApp')}
        </a>
      </div>
      {children && <div className="row-actions">{children}</div>}
    </Card>
  );
}
