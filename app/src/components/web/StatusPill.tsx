import type { CSSProperties, ReactNode } from 'react';

/**
 * Status pill in the exact palette the design rules mandate. The pill is a
 * light chip with dark text, so its contrast holds in light and dark mode.
 */
export type PillTone = 'overdue' | 'due-soon' | 'on-track' | 'completed' | 'pending';

const TONES: Record<PillTone, CSSProperties> = {
  overdue: { color: '#B42318', backgroundColor: '#FDE8E6' },
  'due-soon': { color: '#93370D', backgroundColor: '#FEF0DC' },
  'on-track': { color: '#075C38', backgroundColor: '#E6F3EC' },
  completed: { color: '#075C38', backgroundColor: '#E6F3EC' },
  pending: { color: '#93370D', backgroundColor: '#FEF0DC' },
};

export function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-block',
        borderRadius: 999,
        paddingBlock: '0.2rem',
        paddingInline: '0.6rem',
        fontSize: '0.8rem',
        fontWeight: 700,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        ...TONES[tone],
      }}
    >
      {children}
    </span>
  );
}
