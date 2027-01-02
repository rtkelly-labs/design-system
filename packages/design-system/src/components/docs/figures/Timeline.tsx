/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/graph-timeline/graph-timeline.tsx
 * The local port replaces motion and graph variables with deterministic
 * semantic token classes and preserves the Markdown child API.
 */

import type { ReactNode } from 'react';
import type * as React from 'react';
import {
  childItems,
  defineFigureItem,
  FigureBody,
  hasHost,
  itemText,
  listItems,
  splitLabel,
  textOf,
  type FigurePalette,
} from './FigureFrame';
import { cn } from '../../../lib/recipe';
import { timeline as timelineMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export type TimelineState = 'done' | 'now' | 'next';

export interface TimelineEvent {
  /** Date or time label shown in the middle column. */
  date: string;
  /** Falls back to the child text for `<Event date="14:02">p95 crossed</Event>`. */
  label?: string;
  state?: TimelineState;
}

export interface TimelineProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name; the enclosing FigureFrame owns the caption. */
  label?: string;
  /** Data form. If omitted, the component reads Markdown or `<Event>` children. */
  events?: TimelineEvent[];
  /** Markdown list or `<Event>` content used to derive events. */
  children?: ReactNode;
  /** Accent palette used for current and upcoming events. */
  palette?: FigurePalette;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'timeline'>;
  /** Additional classes for this timeline. */
  className?: string;
}

/** MDX-only timeline item, for example `<Event date="Mar 18" state="now">Launch</Event>`. */
export const Event = defineFigureItem<TimelineEvent>('Event');

const MARK: Record<TimelineState, string> = { done: '●', now: '●', next: '○' };

function stateClass(palette: FigurePalette | undefined, state: TimelineState): string {
  if (state === 'now') return 'text-accent-primary';
  if (state === 'next') return palette === 'multi' ? 'text-accent-secondary' : 'text-content-muted';
  return 'text-content-primary';
}

function eventsOf(children: ReactNode): TimelineEvent[] {
  const listed = listItems(children).map((item) => {
    const text = itemText(item);
    const time = text.match(/^(\d{1,2}:\d{2})\s*:\s*(.*)$/);
    const { label: date, rest } = time ? { label: time[1] ?? '', rest: time[2] ?? '' } : splitLabel(text);
    const content = (item.props as { children?: ReactNode }).children;
    const now = hasHost(content, ['strong', 'b']);
    const next = !now && hasHost(content, ['em', 'i']);
    return { date, label: rest || date, state: now ? 'now' : next ? 'next' : 'done' } as TimelineEvent;
  });
  if (listed.length > 0) return listed;

  return childItems(children, Event).map((entry) => ({
    ...entry,
    label: entry.label ?? textOf(entry.children),
  }));
}

/** Renders a dated sequence with explicit done, current, and upcoming states. */
export function Timeline({ ref, label, events: eventsProp, children, palette, className, labels, ...rest }: TimelineProps & React.RefAttributes<HTMLDivElement>) {
  const messages = withLabels(timelineMessages, labels);
  const events = eventsProp ?? eventsOf(children);
  // A log of what has happened has one mark throughout, which says nothing.
  const mixed = events.some((event) => (event.state ?? 'done') !== 'done');

  return (
      <FigureBody data-slot="timeline" ref={ref} {...rest} className={className}>
        <ol className="grid grid-cols-[1.25rem_fit-content(40%)_minmax(0,1fr)] gap-x-4" aria-label={label ?? messages.label}>
          {events.map((event, index) => {
            const state = event.state ?? 'done';
            const last = index === events.length - 1;
            const label = event.label ?? '';
            // The label is drawn where the message puts it, or before one that leaves it out.
            const spoken = mixed ? messages.event({ label, state }) : label;
            const at = spoken.indexOf(label);
            const before = spoken.slice(0, Math.max(at, 0));
            const after = at < 0 ? ` ${spoken}` : spoken.slice(at + label.length);
            return (
              <li className={cn('relative col-span-full grid grid-cols-subgrid', !last && 'pb-7')} key={`${event.date}-${label}-${index}`}>
                <div className="col-span-full grid grid-cols-subgrid items-baseline">
                  <span aria-hidden="true" className={cn('select-none text-center leading-none', stateClass(palette, state))}>{MARK[state]}</span>
                  <span className={cn('tabular-nums', state === 'next' ? 'text-content-muted' : 'text-content-primary')}>{event.date}</span>{' '}
                  <span className={cn('wrap-anywhere', stateClass(palette, state))}>{before ? <span className="sr-only">{before}</span> : null}{label}{after ? <span className="sr-only">{after}</span> : null}</span>
                </div>
                {last ? null : <span aria-hidden="true" className="absolute top-7 bottom-1 start-2.5 border-s border-edge-default" />}
              </li>
            );
          })}
        </ol>
        <span className="sr-only">{events.length === 0 ? messages.empty : messages.summary({ count: events.length })}</span>
      </FigureBody>
  );
}
