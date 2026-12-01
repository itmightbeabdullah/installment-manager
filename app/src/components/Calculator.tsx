import { useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { MARKUP_OPTIONS, MAX_INSTALLMENTS } from '../config';
import { calcInstallment } from '../api/customers';
import { money } from '../api/client';
import { useI18n } from '../i18n';
import { clampMonths } from '../api/sanitize';

/**
 * Home-screen installment calculator.
 * Formula (confirmed): per-installment = (remaining + markup) / months,
 * remaining = price − advance, markup = remaining × markup%.
 * Months are capped at 12 — the data model has only 12 installment slots.
 */
export function Calculator() {
  const { t, L } = useI18n();
  const [price, setPrice] = useState('');
  const [markup, setMarkup] = useState(20);
  const [advance, setAdvance] = useState('');
  const [months, setMonths] = useState(12);

  const result = useMemo(
    () => calcInstallment(Number(price) || 0, markup, Number(advance) || 0, months),
    [price, markup, advance, months],
  );

  const monthOptions = [3, 6, 9, 10, 12];

  return (
    <Card padding={6}>
      <Heading level={2}>{L('Calculator', 'کیلکولیٹر')}</Heading>
      <div className="form" style={{ marginBlockStart: '1rem' }}>
        <label className="field">
          <span className="field-label">{t('itemPrice')}</span>
          <input
            className="input"
            type="number"
            min={0}
            inputMode="decimal"
            value={price}
            placeholder="100000"
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">{t('markup')}</span>
          <select className="input" value={markup} onChange={(e) => setMarkup(Number(e.target.value))}>
            {MARKUP_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}%
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">{t('advance')}</span>
          <input
            className="input"
            type="number"
            min={0}
            inputMode="decimal"
            value={advance}
            placeholder="0"
            onChange={(e) => setAdvance(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">
            {t('months')} (1–{MAX_INSTALLMENTS})
          </span>
          <select
            className="input"
            value={months}
            onChange={(e) => setMonths(clampMonths(Number(e.target.value)))}
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div style={{ marginBlockStart: '1rem' }}>
        <div className="kv">
          <span>{t('remaining')}</span>
          <strong>{money(result.remaining)}</strong>
        </div>
        <div className="kv">
          <span>
            {t('markupAmount')} ({markup}%)
          </span>
          <strong>{money(result.markup)}</strong>
        </div>
        <div className="kv">
          <span>{t('totalPayable')}</span>
          <strong>{money(result.total)}</strong>
        </div>
        <div className="calc-big">
          <span>{t('perInstallment')}</span>
          <strong>
            {money(Math.round(result.perInstallment))} / {t('months')}
          </strong>
        </div>
      </div>
    </Card>
  );
}
