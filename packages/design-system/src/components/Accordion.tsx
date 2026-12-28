'use client';

import { createContext, forwardRef, useContext } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { ChevronDown } from 'lucide-react';
import { recipe } from '../lib/recipe';

// Ruled, not boxed: a rule above each item and one under the last. A stack of
// frames would be as many boxes as there are questions (ADR 0010).
const accordion = recipe({
  slots: {
    root: 'flex w-full flex-col border-b border-edge-default strong:border-b-2 strong:border-edge-strong text-content-primary',
    item: 'border-t border-edge-default strong:border-t-2 strong:border-edge-strong',
    heading: 'm-0',
    trigger:
      'group flex min-h-control w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-0 py-2 text-left '
      + 'type-body type-strong text-control text-content-primary [@media(any-pointer:coarse)]:min-h-11 hover:text-accent-primary '
      + 'data-[disabled]:cursor-not-allowed data-[disabled]:text-content-muted',
    icon: 'size-control-glyph shrink-0 group-data-[panel-open]:rotate-180',
    // The padding is on the inside: a panel hidden `until-found` keeps its own box.
    body: 'pb-4 type-body text-content-secondary',
  },
});

type HeadingLevel = 2 | 3 | 4 | 5 | 6;
const HeadingLevelContext = createContext<HeadingLevel>(3);

export interface AccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'className'> {
  /** `AccordionItem`s, in order. */
  children: ReactNode;
  /** Let several be open at once. Off by default: opening one closes the last. */
  multiple?: boolean;
  /** The `value`s of the open items. Supplying it makes the accordion controlled; pair it with `onValueChange`. */
  value?: readonly string[];
  /** The `value`s of the items open at first, uncontrolled. */
  defaultValue?: readonly string[];
  /** Called with the `value`s of the open items whenever one opens or closes. */
  onValueChange?: (value: string[]) => void;
  /** The level of each item's heading, one below the heading the accordion is under. `3` by default. */
  headingLevel?: HeadingLevel;
  /** Merged into the root's classes. */
  className?: string;
}

/**
 * Sections stacked under headings that open and close them.
 *
 * For content most readers skip and some need: questions and answers, the
 * advanced half of a form. Where every reader needs it, leave it open on the
 * page, and to show one of several views at a time use `Tabs`.
 *
 * Built on Base UI's accordion. Each heading holds a button, reached with Tab
 * and pressed with Enter or Space. Closed content stays in the page, so the
 * browser's find-in-page opens the section that holds the words where the
 * browser can, and a search engine reads it all.
 *
 * ```tsx
 * <Accordion defaultValue={['refunds']}>
 *   <AccordionItem value="refunds" title="Can I get a refund?">Within 30 days.</AccordionItem>
 *   <AccordionItem value="seats" title="How are seats counted?">By active user.</AccordionItem>
 * </Accordion>
 * ```
 */
export const Accordion = forwardRef<HTMLDivElement, AccordionProps>(function Accordion(
  { children, multiple = false, value, defaultValue, onValueChange, headingLevel = 3, className, ...props },
  ref,
) {
  return (
    <HeadingLevelContext.Provider value={headingLevel}>
      <BaseAccordion.Root<string>
        ref={ref}
        data-slot="accordion"
        multiple={multiple}
        value={value as string[] | undefined}
        defaultValue={defaultValue as string[] | undefined}
        onValueChange={onValueChange ? (next) => onValueChange(next) : undefined}
        hiddenUntilFound
        className={accordion().root({ class: className })}
        {...props}
      >
        {children}
      </BaseAccordion.Root>
    </HeadingLevelContext.Provider>
  );
});

export interface AccordionItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'className'> {
  /** What identifies it in the accordion's `value`. */
  value: string;
  /** The heading, and the name of the button that opens it. */
  title: ReactNode;
  /** What it shows when open. */
  children: ReactNode;
  /** Shown, and cannot be opened or closed. */
  disabled?: boolean;
  /** Merged into the item's classes. */
  className?: string;
}

/** One section of an {@link Accordion}. */
export const AccordionItem = forwardRef<HTMLDivElement, AccordionItemProps>(function AccordionItem(
  { value, title, children, disabled, className, ...props },
  ref,
) {
  const styles = accordion();
  const Heading = `h${useContext(HeadingLevelContext)}` as const;
  return (
    <BaseAccordion.Item
      ref={ref}
      value={value}
      disabled={disabled}
      data-slot="accordion-item"
      className={styles.item({ class: className })}
      {...props}
    >
      <BaseAccordion.Header data-slot="accordion-item-heading" className={styles.heading()} render={<Heading />}>
        <BaseAccordion.Trigger data-slot="accordion-item-trigger" className={styles.trigger()}>
          {title}
          <ChevronDown aria-hidden="true" strokeWidth={2.5} className={styles.icon()} />
        </BaseAccordion.Trigger>
      </BaseAccordion.Header>
      <BaseAccordion.Panel data-slot="accordion-item-panel">
        <div data-slot="accordion-item-body" className={styles.body()}>
          {children}
        </div>
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  );
});
