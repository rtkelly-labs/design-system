/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/steps/steps.tsx
 * The local port keeps the numbered Markdown procedure and the `<Step>` child
 * API, and draws its own markers, line and progress.
 */

import type { ReactNode } from 'react';
import * as React from 'react';
import {
  childItems,
  defineAsciiItem,
  AsciiFrameBody,
  AsciiFrameProse,
  hasHost,
  itemText,
  listItems,
  paragraphsOf,
  splitDash,
  textOf,
} from './FigureFrame';
import { CheckIcon } from '../../../icons';
import { cn } from '../../../lib/recipe';
import type { Weight } from '../../../lib/theme';

export type StepState = 'done' | 'now' | 'next';

export interface StepProps {
  /** One-line title drawn beside the number. */
  title?: string;
  /**
   * How far the reader is: `done` has a tick, `now` is marked in words, `next` has a dashed box. With
   * no state on any step, the procedure is plain instructions.
   */
  state?: StepState;
  /** Drawn in the box in place of the number or the tick: an icon, or a short reference such as `A`. */
  marker?: ReactNode;
  /** Markdown body for the step. */
  children?: ReactNode;
}

export interface StepsProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name; the enclosing FigureFrame owns the caption. */
  label?: string;
  /**
   * `quiet` draws thin boxes and a thin line. `strong` draws them at 2px and fills what is done, for a
   * procedure the page is about. Left out, it follows the nearest `data-weight`, so a strong
   * `FigureFrame` has strong steps.
   */
  weight?: Weight;
  /** The words for each state. `now` is drawn beside the title; the others are read out. */
  stateLabels?: Partial<Record<StepState, string>>;
  /** Ordered Markdown list or `<Step>` content. */
  children?: ReactNode;
  /** Additional classes for the procedure. */
  className?: string;
}

/** MDX-only step item, for example `<Step title="Install">Run the CLI.</Step>`. */
export const Step = defineAsciiItem<StepProps>('Step');

const STATE_LABELS: Record<StepState, string> = { done: 'Done', now: 'Now', next: 'Next' };

function stepsOf(children: ReactNode): StepProps[] {
  const listed = listItems(children);
  if (listed.length === 0) return childItems(children, Step);
  const steps = listed.map((item) => {
    const content = (item.props as { children?: ReactNode }).children;
    const paras = paragraphsOf(content);
    const title = paras.length > 0 ? textOf((paras[0]?.props as { children?: ReactNode }).children) : splitDash(itemText(item)).label;
    const body = paras.length > 1 ? paras.slice(1) : paras.length === 0 ? splitDash(itemText(item)).rest || undefined : undefined;
    const state: StepState | undefined = hasHost(content, ['strong', 'b']) ? 'now' : hasHost(content, ['em', 'i']) ? 'next' : undefined;
    return { title, children: body, state };
  });
  // One bold or emphasised item makes the list a progress list, and then the plain ones are done.
  const tracked = steps.some((step) => step.state);
  return tracked ? steps.map((step) => ({ ...step, state: step.state ?? 'done' })) : steps;
}

const BOX: Record<StepState | 'plain', string> = {
  plain: 'border-edge-default strong:border-edge-strong text-content-primary',
  done: 'border-accent-primary text-accent-primary strong:bg-accent-primary strong:text-content-inverse',
  now: 'border-accent-primary text-accent-primary',
  next: 'border-dashed border-edge-default text-content-secondary',
};

/** A numbered procedure on one line, with or without progress. */
export const Steps = React.forwardRef<HTMLDivElement, StepsProps>(function Steps({ label = 'Steps', weight, stateLabels, children, className, ...rest }, ref) {
  const steps = stepsOf(children);
  const words = { ...STATE_LABELS, ...stateLabels };
  return (
      <AsciiFrameBody ref={ref} {...rest} data-slot="steps" data-weight={weight} className={className}>
        <ol className="flex flex-col" aria-label={`${label} procedure`}>
          {steps.map(({ title, state, marker, children: body }, index) => {
            const last = index === steps.length - 1;
            return <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3" key={`${index}-${title ?? ''}`} aria-current={state === 'now' ? 'step' : undefined}>
              <div aria-hidden="true" className="flex flex-col items-center">
                <span data-slot="steps-marker" className={cn('flex h-7 min-w-7 shrink-0 items-center justify-center border strong:border-2 px-0.5 font-bold leading-none tabular-nums', BOX[state ?? 'plain'])}>
                  {marker ?? (state === 'done' ? <CheckIcon /> : index + 1)}
                </span>
                {last ? null : <span className={cn('flex-1 border-l strong:border-l-2', state === 'done' ? 'border-accent-primary' : 'border-edge-default', state === 'now' && 'border-dashed')} />}
              </div>
              <div className={cn('flex min-w-0 flex-col gap-1', !last && 'pb-5')}>
                <p className="flex min-h-7 items-center gap-2 text-pretty font-bold text-content-primary">
                  {title}
                  {state === 'now' ? <span className="text-accent-primary">{words.now}</span> : state ? <span className="sr-only">({words[state]})</span> : null}
                </p>
                {body ? <AsciiFrameProse className="text-content-secondary">{body}</AsciiFrameProse> : null}
              </div>
            </li>;
          })}
        </ol>
        <span className="sr-only">{steps.length === 0 ? 'Empty procedure.' : `${steps.length} step${steps.length === 1 ? '' : 's'}.`}</span>
      </AsciiFrameBody>
  );
});
