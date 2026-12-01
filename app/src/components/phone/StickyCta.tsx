import type { ReactNode } from 'react';

/**
 * Sticky bottom call-to-action bar. On phones it rests above the fixed
 * bottom tabs; on wider screens (where the tabs are hidden) it hugs the
 * viewport bottom instead. The media query lives here because the shared
 * stylesheet is out of scope for phone screens.
 */
export function StickyCta({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{`@media (min-width: 1024px){.im-sticky-cta{bottom:1rem !important}}`}</style>
      <div
        className="im-sticky-cta"
        style={{
          position: 'sticky',
          bottom: 'calc(4.5rem + env(safe-area-inset-bottom))',
          zIndex: 5,
        }}
      >
        {children}
      </div>
    </>
  );
}
