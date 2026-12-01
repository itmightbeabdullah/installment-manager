import type { ReactNode } from 'react';

export type StatusTone = 'overdue' | 'dueSoon' | 'active';

/**
 * Status pill in the fixed status palette (light chip, dark text — readable
 * in both light and dark mode, so the exact colors are kept as specified):
 *  Overdue  #B42318 on #FDE8E6
 *  Due soon #93370D on #FEF0DC
 *  Active / On track #075C38 on #E6F3EC
 */
const COLORS: Record<StatusTone, { color: string; background: string }> = {
  overdue: { color: '#B42318', background: '#FDE8E6' },
  dueSoon: { color: '#93370D', background: '#FEF0DC' },
  active: { color: '#075C38', background: '#E6F3EC' },
};

export function StatusBadge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const c = COLORS[tone];
  return (
    <span
      style={{
        display: 'inline-block',
        borderRadius: 999,
        paddingBlock: '0.15rem',
        paddingInline: '0.55rem',
        fontSize: '0.8rem',
        fontWeight: 600,
        lineHeight: 1.5,
        color: c.color,
        background: c.background,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}
