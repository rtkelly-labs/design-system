import type { HTMLAttributes, RefAttributes } from 'react';
import type { CodeReference } from '../../lib/code';
import { recipe } from '../../lib/recipe';
import { dependencyLink as dependencyLinkMessages } from '../../messages/en/review';
import { withLabels, type Labels } from '../../messages/messages';
import { ReferenceList } from './ReferenceList';

const dependencyLink = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-4 text-content-primary',
    ends: 'flex min-w-0 items-stretch type-data type-strong',
    end: 'flex min-w-0 items-center border border-edge-strong bg-surface-raised px-3 py-2 wrap-anywhere',
    lines: 'w-16 shrink-0 self-center sm:w-24',
    mutual: 'm-0 type-note type-strong text-intent-danger',
    way: 'flex min-w-0 flex-col gap-1',
    title: 'm-0 type-data type-strong wrap-anywhere',
    none: 'm-0 type-note text-content-secondary',
  },
});

export interface DependencyLinkProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The name of what does the using. */
  from: string;
  /** The name of what is used. */
  to: string;
  /** The lines in `from` that use `to`. With none, the link is drawn dashed: nothing has confirmed it. */
  references: readonly CodeReference[];
  /** The lines the other way, in `to` that use `from`. Give them when the two use each other. */
  back?: readonly CodeReference[];
  /** Wrap long lines instead of scrolling them. */
  wrap?: boolean;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'dependencyLink'>;
}

/**
 * One link of a drawing, and the lines of code that make it.
 *
 * A drawing says that one thing uses another. What to do about it depends on how: forty places are
 * a design, and one line is an afternoon. This is what to show when a reader selects a link, such
 * as from `DependencyCircle`'s `onLinkSelect`.
 *
 * Two things that use each other are in the danger role and said to be so, with both directions
 * listed. A link with no lines behind it is dashed, as every drawing here marks what nothing has
 * confirmed. It needs no client script.
 *
 * @example
 * ```tsx
 * <DependencyLink
 *   from="Cart"
 *   to="Pricing"
 *   references={[{ path: 'src/cart.ts', line: 12, text: 'return total(rows);', columns: [7, 12] }]}
 * />
 * ```
 *
 * A link that means something other than "uses" says so in a whole sentence, which a translation can put in its own order.
 *
 * ```tsx
 * <DependencyLink from="Web" to="Api" references={[]} labels={{ link: ({ from, to }) => `${from} calls ${to}` }} />
 * ```
 */
export function DependencyLink(
  { ref, from, to, references, back = [], wrap, className, labels, ...props }: DependencyLinkProps & RefAttributes<HTMLElement>,
) {
  const styles = dependencyLink();
  const messages = withLabels(dependencyLinkMessages, labels);
  const mutual = back.length > 0;
  const way = (user: string, used: string, places: readonly CodeReference[]) => (
    <div data-slot="dependency-link-way" className={styles.way()}>
      <p className={styles.title()}>{messages.link({ from: user, to: used })}</p>
      {places.length
        ? <ReferenceList references={places} labels={{ ...messages, total: messages.places, noun: messages.place }} wrap={wrap} />
        : <p className={styles.none()}>{messages.notFound}</p>}
    </div>
  );
  return (
    <section ref={ref} data-slot="dependency-link" aria-label={messages.link({ from, to })} {...props} className={styles.root({ className })}>
      <div aria-hidden="true" className={styles.ends()}>
        <span className={styles.end()}>{from}</span>
        {/* Stretched to the room there is, so the heads are drawn apart from the lines and keep their shape. */}
        <span className={styles.lines()}>
          <Arrow tone={mutual ? 'mutual' : 'selected'} dashed={!references.length} />
          {mutual ? <Arrow tone="mutual" reversed /> : null}
        </span>
        <span className={styles.end()}>{to}</span>
      </div>
      {mutual ? <p className={styles.mutual()}>{messages.mutual}</p> : null}
      {way(from, to, references)}
      {mutual ? way(to, from, back) : null}
    </section>
  );
}

const TONE = { selected: 'text-accent-primary', mutual: 'text-intent-danger' };

function Arrow({ tone, dashed = false, reversed = false }: { tone: keyof typeof TONE; dashed?: boolean; reversed?: boolean }) {
  const head = <path d={reversed ? 'M8 1L0 5L8 9Z' : 'M0 1L8 5L0 9Z'} fill="currentColor" />;
  return (
    <span className={`flex h-3 items-center ${TONE[tone]}`}>
      {reversed ? <svg width={8} height={10} className="shrink-0">{head}</svg> : null}
      <svg height={2} className="w-0 min-w-0 flex-1"><line x1={0} x2="100%" y1={1} y2={1} stroke="currentColor" strokeWidth={2} strokeDasharray={dashed ? '5 4' : undefined} /></svg>
      {reversed ? null : <svg width={8} height={10} className="shrink-0">{head}</svg>}
    </span>
  );
}
