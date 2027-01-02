'use client';

import { useCallback, useId, useRef, type HTMLAttributes, type ReactNode, type RefAttributes } from 'react';
import { ArrowLeftIcon, CheckIcon } from '../icons';
import { cn, recipe } from '../lib/recipe';
import { wizard as wizardMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';
import { Button } from './Button';
import { useMessages } from './LocaleProvider';

export interface WizardStep {
  id: string;
  /** One or two words: what the step is about, not what to do in it. */
  label: string;
  /** What was answered, in a few words, once it has been. It is shown beside the step and is the way back to it. */
  answer?: string;
}

export interface WizardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Accessible name for the list of steps, such as `Apply for a licence`. */
  label: string;
  /** Every step, in order. */
  steps: readonly WizardStep[];
  /** The id of the step on screen. */
  current: string;
  /** Called with the step to show when Back or a step in the list is pressed. Moving on is `next`'s. */
  onStepChange: (id: string) => void;
  /** The question this step asks, or the thing it is for. Focus goes here when the step changes. */
  title: string;
  /** A sentence or two under the title. */
  lead?: ReactNode;
  /** The one thing to press to go on. Leave it out while choosing something on the step is itself the way on. */
  next?: ReactNode;
  /** The question's fields, or the things to choose from. */
  children: ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'wizard'>;
}

const wizard = recipe({
  slots: {
    root: '@container text-content-primary',
    grid: 'grid gap-6 @3xl:grid-cols-[14rem_minmax(0,1fr)] @3xl:gap-12',
    list: 'm-0 flex list-none gap-1 p-0 @3xl:flex-col @3xl:gap-0',
    item: 'flex-1 border-t-4 @3xl:flex-none @3xl:border-t-0 @3xl:border-s-4',
    row: 'flex w-full items-start gap-3 px-0 py-3 text-start @3xl:px-4',
    words: 'sr-only @3xl:not-sr-only @3xl:block',
    main: 'flex min-w-0 flex-col',
    // Scrolled to on each step, and it stops below a fixed header.
    title: 'm-0 self-start scroll-mt-(--docs-header-height) type-heading-2',
    foot: 'mt-8 flex items-center justify-between gap-4 border-t border-edge-subtle bg-surface-base py-4',
  },
  variants: {
    going: { true: { foot: 'sticky bottom-0 z-10' } },
    state: {
      done: { item: 'border-accent-primary' },
      now: { item: 'border-accent-primary' },
      next: { item: 'border-edge-subtle', row: 'text-content-muted' },
    },
  },
});

/**
 * One question at a time, for something a person does once: an application, a booking, setting something up.
 *
 * The list of steps keeps every answer in view and is the way back to it. A step can be opened once every step before
 * it has an answer, so nobody lands on a question that depends on one they have not seen. It holds nothing: you own the
 * answers, and can leave out a step whose answer you already know by giving it one.
 *
 * For a few fields that fit on one screen, use a form. For views a person moves between freely, use `Tabs`.
 */
export function Wizard({ ref, label, steps, current, onStepChange, title, lead, next, children, labels, className, ...props }: WizardProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('wizard', wizardMessages, labels);
  const at = Math.max(0, steps.findIndex((step) => step.id === current));
  const shown = useRef(current);
  const titleId = useId();
  // Called again for each step, so a new question is focused, and the first is left alone.
  const heading = useCallback((node: HTMLHeadingElement | null) => {
    if (!node || shown.current === current) return;
    shown.current = current;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest' });
  }, [current]);
  const styles = wizard();

  return (
    <div ref={ref} data-slot="wizard" {...props} className={styles.root({ class: className })}>
      <div className={styles.grid()}>
        <nav aria-label={label}>
          <p className="m-0 mb-2 type-note text-content-muted @3xl:hidden">{messages.position({ step: at + 1, steps: steps.length, name: steps[at]?.label ?? '' })}</p>
          <ol className={styles.list()}>
            {steps.map((step, i) => {
              const state = i === at ? 'now' : step.answer === undefined ? 'next' : 'done';
              const open = i !== at && steps.slice(0, i).every((before) => before.answer !== undefined);
              const Row = open ? 'button' : 'div';
              return (
                <li key={step.id} className={wizard({ state }).item()} aria-current={i === at ? 'step' : undefined}>
                  <Row {...(open ? { type: 'button' as const, onClick: () => onStepChange(step.id) } : {})} className={wizard({ state }).row({ class: cn('border-0 bg-transparent type-body', open ? 'cursor-pointer hover:bg-surface-raised' : undefined) })}>
                    <span className={styles.words()}>
                      <span className={cn('flex items-center gap-2', i === at ? 'type-strong' : undefined)}>{step.label}{state === 'done' ? <CheckIcon size="sm" label={messages.answered} className="text-accent-primary" /> : null}</span>
                      {step.answer === undefined || i === at ? null : <span className="block break-words type-note text-content-muted">{step.answer}</span>}
                    </span>
                  </Row>
                </li>
              );
            })}
          </ol>
        </nav>
        <section aria-labelledby={titleId} className={styles.main()}>
          <h2 ref={heading} id={titleId} tabIndex={-1} className={styles.title()}>{title}</h2>
          {lead ? <div className="mt-2 max-w-[65ch] text-content-secondary">{lead}</div> : null}
          <div className="mt-6">{children}</div>
          {at > 0 || next ? (
            <div className={wizard({ going: Boolean(next) }).foot()}>
              {at > 0 ? <Button type="button" onClick={() => onStepChange(steps[at - 1]!.id)}><ArrowLeftIcon size="sm" aria-hidden /> {messages.back}</Button> : <span />}
              {next}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
