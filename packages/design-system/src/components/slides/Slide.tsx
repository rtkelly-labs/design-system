import type React from 'react';

import type { Background } from '../../lib/backgrounds/types';
import { GeneratedBackground } from '../GeneratedBackground';

export interface SlideProps {
  /** The slide’s heading, ruled off from the body. Without one there is no header. */
  title?: string;
  /** A line under the title. Drawn only when there is a `title`. */
  subtitle?: string;
  /** The body, centred down the space that is left. */
  children: React.ReactNode;
  /** A line at the foot of the slide: a site's name, an event, a date. Not drawn unless given. */
  footer?: React.ReactNode;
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

/**
 * One slide: a ruled heading, a body centred in what is left, and an optional line at the foot. Put
 * it in a `SlideDeck` for paging and full screen; alone, it fills its parent.
 */
export const Slide: React.FC<SlideProps> = ({
  title,
  subtitle,
  children,
  footer,
  background,
}) => {
  // React prints nothing for these, so neither does the line above them. It does print `0`.
  const hasFooter = footer != null && typeof footer !== 'boolean' && footer !== '';

  return (
    <div data-slot="slide"
      className="relative isolate"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '3rem 4rem',
        // See-through when a deck is drawing behind it.
        backgroundColor: 'var(--slide-ground, var(--ds-surface-base))',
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
            className="type-heading-1"
            style={{ '--ds-role-heading-1-size': '2.5rem', color: 'var(--ds-text-primary)', margin: 0 } as React.CSSProperties}
          >
            {title}
          </h2>
          {subtitle && (
            <p
              className="type-body"
              style={{
                color: 'var(--slide-accent, var(--ds-accent-primary))',
                marginTop: '0.5rem',
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Slide Content Body */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {children}
      </div>

      {hasFooter ? (
        <div
          data-slot="slide-footer"
          className="type-note"
          style={{
            marginTop: '2rem',
            paddingTop: '1rem',
            borderTop: '2px solid var(--ds-border-strong)',
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            color: 'var(--slide-accent, var(--ds-accent-primary))',
          }}
        >
          {footer}
        </div>
      ) : null}
    </div>
  );
};
