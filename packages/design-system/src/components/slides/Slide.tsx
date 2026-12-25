import type React from 'react';

import type { Background } from '../../lib/backgrounds/types';
import { GeneratedBackground } from '../GeneratedBackground';

export interface SlideProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  /**
   * Presenter notes for this slide.
   *
   * `Slide` itself never renders them — they are for the presenter, not the
   * audience. `SlideDeck` reads them off its children and shows them in a panel
   * below the frame, toggled with `N` or the notes control, off by default. A
   * slide rendered outside a deck therefore shows nothing, which is correct.
   *
   * Whitespace-only strings count as no notes.
   */
  speakerNotes?: string;
  /**
   * A generated drawing behind the slide: `background={contourBackground}`.
   *
   * On its own a slide shows it as a still. In a `SlideDeck` the deck draws it, moving slowly, in
   * place of the deck's own; `false` leaves this slide plain in a deck that has one.
   */
  background?: Background | false;
}

export const Slide: React.FC<SlideProps> = ({
  title,
  subtitle,
  children,
  background,
}) => {
  return (
    <div data-slot="slide"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '3rem 4rem',
        // See-through when a deck is drawing behind it.
        backgroundColor: 'var(--slide-ground, var(--ds-surface-base))',
        position: 'relative',
        isolation: 'isolate',
        color: 'var(--ds-text-primary)',
        boxSizing: 'border-box',
        // An accent does not clear its contrast on a mark of the same accent. Secondary text does.
        ...(background ? { '--slide-accent': 'var(--ds-text-secondary)' } : {}),
      } as React.CSSProperties}
    >
      {background ? <GeneratedBackground background={background} className="-z-10" /> : null}

      {/* Slide Header */}
      {title && (
        <div style={{ marginBottom: '2rem', borderBottom: '2px solid var(--ds-border-strong)', paddingBottom: '1rem' }}>
          <h2
            style={{
              fontFamily: 'var(--ds-font-display)',
              fontSize: '2.5rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '-0.02em',
              color: 'var(--ds-text-primary)',
              margin: 0,
            }}
          >
            {`[\u00a0${title}\u00a0]`}
          </h2>
          {subtitle && (
            <p
              style={{
                fontFamily: 'var(--ds-font-mono)',
                fontSize: '1rem',
                color: 'var(--slide-accent, var(--ds-accent-primary))',
                marginTop: '0.5rem',
              }}
            >
              &gt; {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Slide Content Body */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {children}
      </div>

      {/* Slide Footer Branding */}
      <div
        style={{
          marginTop: '2rem',
          paddingTop: '1rem',
          borderTop: '2px solid var(--ds-border-strong)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: 'var(--ds-font-mono)',
          fontSize: '0.75rem',
          color: 'var(--slide-accent, var(--ds-accent-primary))',
        }}
      >
        <span>// BRUTALIST PRESENTATION ENGINE //</span>
        <span>RYANKELLY.DEV</span>
      </div>
    </div>
  );
};
