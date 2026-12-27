import type { ReactNode } from 'react';
import { CARD_FORMATS, type CardFormat } from './formats';

/**
 * The frame every card shares: a fixed size in CSS pixels, a strip saying whose
 * system this is and which Level it is drawn on, the choice as a sentence, and
 * the evidence under it. `data-card` is what `pnpm cards` captures.
 */
export function CardFrame({
  format,
  index,
  total,
  levelLabel,
  statement,
  gloss,
  flush = false,
  children,
}: {
  format: CardFormat;
  index: number;
  total: number;
  levelLabel: string;
  statement: string;
  gloss: string;
  /** The evidence meets the frame's edges, for a card that draws its own grounds. */
  flush?: boolean;
  children: ReactNode;
}) {
  const { width, height } = CARD_FORMATS[format];
  return (
    <article
      data-card
      style={{ width, height }}
      className="flex shrink-0 flex-col overflow-hidden border-2 border-edge-strong bg-surface-base text-content-primary"
    >
      <header className="flex items-center justify-between border-b-2 border-edge-strong px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest">
        <span>rtkelly-labs / design-system</span>
        <span className="text-content-muted">
          {levelLabel} · {String(index).padStart(2, '0')}/{String(total).padStart(2, '0')}
        </span>
      </header>
      <div className={format === 'landscape' ? 'grid min-h-0 flex-1 grid-cols-[5fr_7fr]' : 'flex min-h-0 flex-1 flex-col'}>
        <div
          className={
            format === 'landscape'
              ? 'flex flex-col justify-between border-r-2 border-edge-strong bg-surface-raised p-5'
              : 'border-b-2 border-edge-strong bg-surface-raised p-5'
          }
        >
          <h2 className="m-0 font-display text-[28px] leading-none font-extrabold uppercase">{statement}</h2>
          <p className="m-0 mt-3 text-[13px] leading-snug text-content-secondary">{gloss}</p>
        </div>
        <div className={flush ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-0 flex-1 overflow-hidden p-5'}>{children}</div>
      </div>
    </article>
  );
}
