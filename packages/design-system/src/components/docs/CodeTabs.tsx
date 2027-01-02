'use client';

import { Children, Fragment, isValidElement } from 'react';
import type { HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { cn } from '../../lib/recipe';
import type { AccentToken } from '../../lib/theme';
import { Tabs, TabsList, TabsPanel, TabsTab } from '../Tabs';
import type { TabsVariant } from '../Tabs';
import { CodeBlock, CodeBlockAttachment, type CodeBlockProps } from './CodeBlock';
import { useTabGroup } from './codeTabsStore';
import { useMessages } from '../LocaleProvider';
import { codeTabs as codeTabsMessages } from '../../messages/en/shell';
import type { Labels } from '../../messages/messages';

/**
 * The code-block language switcher every developer documentation portal has:
 * a strip of tabs standing on a code block, one panel of the same content in
 * another form per tab.
 *
 * This is a **content switcher, not navigation** — a real `tablist` with
 * roving focus and arrow-key traversal, whose panels hold the same snippet in
 * another language or tool. That is why it is not a sidebar rotated: the
 * contract is different.
 *
 * ## It is a `Tabs` now
 *
 * The tablist this component used to hand-roll is {@link Tabs}, the public
 * primitive, and it was extracted from here rather than rewritten — same
 * markup, same classes, same keyboard model, same tests. What stays here is
 * the part that is documentation-specific and does not belong in a primitive:
 * the group store, the `CodeBlock` attachment, and reading tabs out of
 * children.
 *
 * ## `group` is what earns it
 *
 * Blocks sharing a group switch together, and the choice persists across
 * pages: a reader picks a package manager once, not once per snippet. A block
 * whose tab set does not include the group's choice falls back to its own first
 * tab rather than showing nothing.
 *
 * ## The state rule
 *
 * The selected tab is marked with an accent **fill** or a 4px accent **edge**,
 * never by swapping one surface for another. `surface.raised` against
 * `surface.base` is a few percent of lightness on the light rungs of the
 * ladder — enough to layer a strip over a page, not enough to tell a reader
 * which tab they are on. `pnpm check:contrast` asserts both devices clear 3:1
 * on every level, and reports the surface pair so nobody has to rediscover
 * why it is not an option.
 *
 * ## Usage in MDX
 *
 * ```mdx
 * <CodeTabs group="pkg">
 *   <CodeTab label="pnpm">
 *
 *     ```bash
 *     pnpm add @umbound/design-system
 *     ```
 *
 *   </CodeTab>
 *   <CodeTab label="npm">
 *
 *     ```bash
 *     npm install @umbound/design-system
 *     ```
 *
 *   </CodeTab>
 * </CodeTabs>
 * ```
 *
 * Blank lines around the fences are load-bearing — MDX only parses markdown
 * inside a JSX block that opens and closes on its own lines. The fences compile
 * to `CodeBlock`, which reads {@link CodeBlockAttachment} and drops its own top
 * rule so the seam between strip and block is one line. A `CodeTab` whose
 * children are a plain string is wrapped in a `CodeBlock` here, for `.tsx`
 * callers with no MDX pipeline.
 */

/**
 * The strip's shape. The same three the primitive declares — this alias is
 * kept because it is what existing call sites import.
 */
export type CodeTabsVariant = TabsVariant;

/**
 * `Children.toArray` stops at a `<>…</>`, so a set of tabs an author keeps in
 * a fragment — the natural way to reuse one set across several blocks — would
 * read as a single tab called "Tab 1". Unwrap fragments to any depth.
 */
function flattenFragments(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flattenFragments(child.props.children)
      : [child],
  );
}

export interface CodeTabProps {
  /** Tab text: the language, tool or filename. Read by {@link CodeTabs}. */
  label: string;
  /**
   * Language tag for the block, when `children` is a plain string and this
   * component wraps it in a `CodeBlock` itself. Fenced MDX carries its own.
   */
  language?: string;
  /** The same string as a highlighter cut it up. See `tokens` on `CodeBlock`. */
  tokens?: CodeBlockProps['tokens'];
  children: ReactNode;
}

/**
 * One tab inside a {@link CodeTabs}. A marker component: `CodeTabs` reads its
 * `label` and renders its children into a panel. Rendered on its own it is
 * just its children, so a tab that ends up outside a `CodeTabs` still shows
 * its code rather than vanishing.
 */
export function CodeTab({ children }: CodeTabProps) {
  return <>{children}</>;
}

// The group decides which tab is selected, so the root takes no value of its own.
export interface CodeTabsProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className' | 'defaultValue' | 'onChange'> {
  /** `CodeTab` children. Anything else is ignored. */
  children: ReactNode;
  /** Blocks sharing a group switch together, and the choice persists. */
  group?: string;
  /** How the strip is drawn: `merged`, `underline` or `segmented`. Defaults to `merged`. */
  variant?: CodeTabsVariant;
  /**
   * Semantic accent for the selected tab. Accepts an `Emphasis` or an
   * `Intent`; the legacy hue names still resolve to the same values.
   */
  accent?: AccentToken;
  /**
   * Caption for the `segmented` variant — a filename or a title. Also the
   * accessible name of the tab list, ahead of `group`.
   */
  label?: string;
  /** Added to the box around the strip and the code. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'codeTabs'>;
}

/**
 * What a tab without a label is known by. In English whatever the tab says: a change of language must not lose the
 * selection, nor one a group has saved. Another tab can be labelled the same, and then this one gives way.
 */
function unlabelledId(position: number, labels: readonly string[]): string {
  let id = codeTabsMessages.tab({ position });
  while (labels.includes(id)) id += '*';
  return id;
}

/**
 * One snippet in several forms, one tab each: a package manager, a language, a shell. Every form
 * stays in the page, and blocks sharing a `group` switch together.
 */
export function CodeTabs(
  { ref, children, group, variant = 'merged', accent = 'primary', label, className = '', labels, ...props }: CodeTabsProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('codeTabs', codeTabsMessages, labels);
  const given = flattenFragments(children).filter(isValidElement<CodeTabProps>);
  const tabs = given.map((child, index) => ({
    id: child.props.label || unlabelledId(index + 1, given.map((each) => each.props.label)),
    label: child.props.label || messages.tab({ position: index + 1 }),
    language: child.props.language,
    tokens: child.props.tokens,
    body: child.props.children,
  }));

  const [selected, select] = useTabGroup(group, tabs[0]?.id ?? '');

  // A group can be shared by blocks with different tab sets — `pnpm | npm` in
  // one and `pnpm | npm | yarn` in another. Fall back rather than showing an
  // empty block when the group's choice is not on offer here.
  const active = tabs.some((tab) => tab.id === selected)
    ? selected
    : (tabs[0]?.id ?? '');

  const name = label ?? group;

  return (
    // Controlled, because the selection lives in the group store rather than
    // in the strip: two blocks sharing a group have one selection between them.
    <Tabs
      ref={ref}
      {...props}
      value={active}
      onValueChange={select}
      variant={variant}
      font="mono"
      accent={accent}
      className={cn('my-6', className)}
    >
      <TabsList
        label={name ?? messages.label}
        caption={variant === 'segmented' ? (name ?? messages.caption) : undefined}
      >
        {tabs.map((tab) => (
          <TabsTab key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTab>
        ))}
      </TabsList>

      <CodeBlockAttachment value={true}>
        {tabs.map((tab) => (
          // Hidden panels stay in the document rather than unmounting, so
          // every variant of a snippet is in the HTML for a crawler and a
          // switch costs no re-render of the code. That is what `keepMounted`
          // is for, and it is why this did not become a Base UI tablist.
          <TabsPanel key={tab.id} value={tab.id} keepMounted>
            {typeof tab.body === 'string' ? (
              <CodeBlock language={tab.language} tokens={tab.tokens}>{tab.body}</CodeBlock>
            ) : (
              tab.body
            )}
          </TabsPanel>
        ))}
      </CodeBlockAttachment>
    </Tabs>
  );
}
