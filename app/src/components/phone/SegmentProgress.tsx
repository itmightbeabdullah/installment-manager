import { MAX_INSTALLMENTS } from '../../config';

/**
 * 12-segment progress bar: one segment per installment slot, filled up to
 * the number paid. Segments past the plan's length are shown as faint
 * outlines so the bar always reads as "N of 12".
 */
export function SegmentProgress({
  paidCount,
  total,
  label,
}: {
  paidCount: number;
  /** Planned installments (1..12); defaults to 12 when unknown. */
  total?: number;
  /** Accessible label for the progressbar. */
  label: string;
}) {
  const plan = total && total >= 1 && total <= MAX_INSTALLMENTS ? total : MAX_INSTALLMENTS;
  return (
    <div
      role="progressbar"
      aria-valuenow={paidCount}
      aria-valuemin={0}
      aria-valuemax={plan}
      aria-label={label}
      style={{ display: 'flex', gap: '0.25rem', minHeight: '0.5rem' }}
    >
      {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map((n) => {
        const filled = n <= paidCount;
        const inPlan = n <= plan;
        return (
          <span
            key={n}
            aria-hidden="true"
            style={{
              flex: 1,
              height: '0.5rem',
              borderRadius: 999,
              background: filled
                ? 'var(--im-accent, #0B7A4B)'
                : inPlan
                  ? 'var(--color-border, #e5e4e7)'
                  : 'transparent',
              border: inPlan ? undefined : '1px dashed var(--color-border, #e5e4e7)',
              boxSizing: 'border-box',
            }}
          />
        );
      })}
    </div>
  );
}
