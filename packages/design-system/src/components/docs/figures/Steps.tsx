/**
 * Adapted from mdxcn by Keshav Bagaade, MIT licensed.
 * Source: https://github.com/keshav-exe/mdxcn/blob/2928126ba146ebbae9c2351deca27d27bb40e744/registry/default/steps/steps.tsx
 * The local port keeps the numbered Markdown procedure and the `<Step>` child
 * API, and draws its own markers, line and progress.
 */

import type { ReactNode } from 'react';
import type * as React from 'react';
import {
  childItems,
  defineFigureItem,
  FigureBody,
  FigureProse,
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
import { steps as stepsMessages } from '../../../messages/en/figures';
import { withLabels } from '../../../messages/messages';
import type { Labels } from '../../../messages/messages';

export type StepState = 'done' | 'now' | 'next';

export interface StepProps {
  /** One-line title drawn beside the number. */
  title?: string;
  /**
   * How far the reader is. `now` is marked in words, and the line after it is dashed, so what is left
   * shows without colour. With no state on any step, the procedure is plain instructions.
   */
  state?: StepState;
  /** Drawn in place of the number or the tick: an icon, or a short reference such as `A`. */
  marker?: ReactNode;
  /** Markdown body for the step. */
  children?: ReactNode;
}

export interface StepsProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible name; the enclosing FigureFrame owns the caption. */
  label?: string;
  /**
   * `quiet` draws numbers on a thin line. `strong` draws each in a box, with a tick in what is done, for
   * a procedure the page is about. Left out, it follows the nearest `data-weight`, so a strong
   * `FigureFrame` has strong steps.
   */
  weight?: Weight;
  /** The words for each state. `now` is drawn beside the title; the others are read out. */
  stateLabels?: Partial<Record<StepState, string>>;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'steps'>;
  /** Ordered Markdown list or `<Step>` content. */
  children?: ReactNode;
  /** Additional classes for the procedure. */
  className?: string;
}

/** MDX-only step item, for example `<Step title="Install">Run the CLI.</Step>`. */
export const Step = defineFigureItem<StepProps>('Step');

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
  plain: 'strong:border-edge-strong text-content-primary',
  done: 'text-content-primary strong:border-accent-primary strong:bg-accent-primary strong:text-content-inverse',
  now: 'text-accent-primary strong:border-accent-primary',
  next: 'text-content-secondary strong:border-dashed strong:border-edge-default',
};

/** A numbered procedure on one line, with or without progress. */
export function Steps({ ref, label, weight, stateLabels, children, className, labels, ...rest }: StepsProps & React.RefAttributes<HTMLDivElement>) {
  const messages = withLabels(stepsMessages, labels);
  const steps = stepsOf(children);
  const words: Record<StepState, string> = { done: messages.done, now: messages.now, next: messages.next, ...stateLabels };
  return (
      <FigureBody ref={ref} {...rest} data-slot="steps" data-weight={weight} className={className}>
        <ol className="flex flex-col" aria-label={messages.procedure({ label: label ?? messages.label })}>
          {steps.map(({ title, state, marker, children: body }, index) => {
            const last = index === steps.length - 1;
            return <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3" key={`${index}-${title ?? ''}`} aria-current={state === 'now' ? 'step' : undefined}>
              <div aria-hidden="true" className="flex flex-col items-center">
                <span data-slot="steps-marker" className={cn('flex h-7 min-w-7 shrink-0 items-center justify-center px-0.5 leading-none tabular-nums strong:border-2 strong:type-strong', BOX[state ?? 'plain'])}>
                  {marker ?? (state === 'done' ? <><span className="strong:hidden">{index + 1}</span><CheckIcon className="quiet:hidden" /></> : index + 1)}
                </span>
                {last ? null : <span className={cn('flex-1 border-s border-edge-default quiet:my-1 strong:border-s-2', state === 'done' && 'strong:border-accent-primary', (state === 'now' || state === 'next') && 'border-dashed')} />}
              </div>
              <div className={cn('flex min-w-0 flex-col gap-1', !last && 'pb-5')}>
                <p className="flex min-h-7 items-center gap-2 text-pretty text-content-primary strong:type-strong">
                  {title}
                  {state === 'now' ? <span className="type-strong text-accent-primary">{words.now}</span> : state ? <span className="sr-only">({words[state]})</span> : null}
                </p>
                {body ? <FigureProse className="text-content-secondary">{body}</FigureProse> : null}
              </div>
            </li>;
          })}
        </ol>
        <span className="sr-only">{steps.length === 0 ? messages.empty : messages.summary({ count: steps.length })}</span>
      </FigureBody>
  );
}
