'use client';

import { createContext, useContext, useId, useMemo, useState } from 'react';
import type {
  ButtonHTMLAttributes,
  CSSProperties,
  HTMLAttributes,
  KeyboardEvent,
  ReactNode,
  RefAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { useControllableState } from '../hooks/useControllableState';
import { focusFromKey } from '../lib/focusFromKey';
import { cn, recipe } from '../lib/recipe';
import { accentVar } from '../lib/theme';
import type { AccentToken } from '../lib/theme';
import { NerdIcon } from './NerdIcon';
import { useMessages } from './LocaleProvider';
import { tabs as tabsMessages } from '../messages/en/controls';
import type { Labels, MessagesOf } from '../messages/messages';
import { inlineKey } from '../lib/direction';
import { slotMark } from '../lib/sentence';

/**
 * The tab model this package has proven, promoted out of the one component
 * that had it.
 *
 * `CodeTabs` carried a hand-rolled tablist — roving `tabIndex`, arrow keys with
 * wrapping, `Home`/`End`, `aria-controls`/`aria-labelledby` pairing and the
 * three ARIA roles — behind ten tests, and none of it was reachable by a
 * consumer. This is that implementation, extracted rather than rewritten, so
 * the behaviour a consumer gets is the behaviour that was already asserted.
 *
 * It is deliberately **not** a wrapper over `@base-ui/react/tabs`: #163
 * proposed that migration and was closed as rejected, because Base UI does not
 * implement typeahead either and the move would have cost the `keepMounted`
 * behaviour that puts every panel in the HTML. There is one tablist in this
 * tree, and this is it.
 *
 * Typeahead is still the one genuine gap, still out of scope here, and still
 * cheapest as an addition to `moveBetweenTabs` below.
 */

/** Which way the strip runs, and therefore which arrow keys traverse it. */
export type TabsOrientation = 'horizontal' | 'vertical';

/**
 * The font style for the tabs strip: 'sans' for general UI/app navigation,
 * or 'mono' for technical/code block contexts.
 */
export type TabsFont = 'sans' | 'mono';

/**
 * The tab-strip shapes, loudest first. Named for the part rather than the
 * colour, because the accent is a separate axis. `editor` is a tool's tab
 * bar: a file strip or a panel header.
 */
export type TabsVariant = 'merged' | 'underline' | 'segmented' | 'editor';

const tabs_ = recipe({
  slots: {
    // The root owns no spacing: a page margin is the caller's decision, and
    // `CodeTabs` supplies its own `my-6`.
    // Never wider than what it is in, a wrapping row included, so that it is the strip that scrolls.
    root: 'min-w-0 max-w-full',
    strip: 'relative z-10 flex border strong:border-2 border-edge-default strong:border-edge-strong',
    caption: 'truncate type-note text-content-secondary',
    actions: 'ms-auto flex shrink-0 items-center gap-1 self-center ps-2',
    list: 'flex items-end',
    // Focus is the global outline, pulled inside: the strip scrolls, so it clips anything drawn
    // outside a tab. `!` because the global rule is unlayered and beats a plain utility.
    tab: 'inline-flex shrink-0 items-center whitespace-nowrap transition-colors focus-visible:-outline-offset-4!',
    // A closable tab: the tab and its close button side by side in one box, the
    // close drawn over the tab's trailing inset so the tab's fill runs under it. Drawn at
    // 20px, with a 24px hit area around it (`after`), the smallest target WCAG 2.5.8 allows.
    // Siblings, not nested: a button inside `role="tab"` is invalid HTML.
    frame: 'group/tab relative inline-flex shrink-0 items-stretch',
    // Above the tab it overlays: a selected `merged` tab is `relative z-10` on an opaque fill.
    close: 'absolute end-1 top-1/2 z-20 flex size-5 -translate-y-1/2 items-center justify-center text-content-muted after:absolute after:-inset-0.5 large-targets:end-0 hover:bg-surface-sunken hover:text-content-primary',
    // Square, as every mark here is: the radius is zero everywhere (DESIGN.md).
    dirty: 'size-2 bg-content-primary',
  },
  variants: {
    font: {
      sans: {
        tab: 'type-data type-strong',
        caption: 'type-label',
      },
      mono: {
        tab: 'type-code type-strong',
        caption: 'type-code type-strong',
      },
    },
    variant: {
      // The loudest: a solid accent tab standing on the panel, its bottom rule
      // dropped so the fill runs into what it labels.
      merged: {
        strip: 'items-end overflow-x-auto bg-surface-raised px-1.5 pt-1.5',
        list: 'gap-1',
        tab: '-mb-px strong:-mb-0.5 h-control border-2 px-control',
      },
      // The quietest, an IDE tab bar: no tab shapes and no frame, one rule under
      // the row, and the selected tab's 4px accent rule standing on it.
      underline: {
        strip: 'items-end overflow-x-auto bg-surface-base px-3 border-0 border-b strong:border-0 strong:border-b-2',
        list: 'gap-1',
        tab: '-mb-px strong:-mb-0.5 h-control border-b-4 px-control',
      },
      // A tool's tab bar, as IDEs draw it: the selected tab takes the ground of
      // what it labels and opens into it, marked by a 1px accent line on its top
      // edge (2px when strong). One subtle rule under the row, regular weight,
      // no padding: the strip is as tall as its tabs.
      editor: {
        strip: 'items-stretch overflow-x-auto bg-surface-raised border-0 border-b border-edge-subtle strong:border-b-2 strong:border-edge-strong',
        list: 'gap-0',
        tab: '-mb-px strong:-mb-0.5 h-control border-x border-x-transparent border-t strong:border-t-2 border-b strong:border-b-2 px-control',
      },
      // A title bar with a caption slot; the tabs are a segmented control.
      segmented: {
        strip: 'items-center justify-between gap-4 overflow-x-auto bg-surface-raised px-3 py-2.5',
        // The frame is the control's height, its border inside it, so a segmented control stands level with a button of its step.
        list: 'h-control gap-0 border strong:border-2 border-edge-default strong:border-edge-strong',
        // Height, inset and type all from the control step, so its labels match a button's beside it.
        tab: 'border-e strong:border-e-2 border-edge-default strong:border-edge-strong h-full px-control text-control last:border-e-0',
      },
    },
    /*
     * `horizontal` adds nothing on purpose.
     *
     * Every class the horizontal strip renders is the class `CodeTabs` rendered
     * before the extraction, which is what lets its committed baselines stay
     * valid. The vertical set turns the strip on its side and moves each
     * variant's edge treatment from the bottom of a tab to its trailing side.
     */
    orientation: {
      horizontal: {},
      vertical: {
        root: 'flex items-start',
        strip: 'flex-col items-stretch self-stretch overflow-x-visible',
        list: 'flex-col items-stretch',
        tab: 'w-full text-start',
      },
    },
    selected: {
      true: {},
      false: {},
    },
  },
  defaultVariants: {
    font: 'sans',
    variant: 'merged',
    orientation: 'horizontal',
    selected: false,
  },
  compoundVariants: [
    {
      variant: 'merged',
      selected: true,
      class: {
        // On the accent fill, the outline takes the label's ink.
        tab: 'relative z-10 border-edge-strong border-b-0 bg-[var(--tabs-accent)] text-content-inverse focus-visible:outline-content-inverse!',
      },
    },
    {
      variant: 'merged',
      selected: false,
      class: {
        tab: 'border-transparent text-content-muted hover:border-edge-strong hover:text-content-primary',
      },
    },
    {
      variant: 'underline',
      selected: true,
      class: { tab: 'border-b-[var(--tabs-accent)] text-content-primary' },
    },
    {
      variant: 'underline',
      selected: false,
      class: { tab: 'border-b-transparent text-content-muted hover:text-content-primary' },
    },
    // Regular weight in a tool: VS Code, Zed and JetBrains all draw tab labels
    // at their body weight.
    { variant: 'editor', class: { tab: 'type-normal' } },
    {
      variant: 'editor',
      selected: true,
      class: {
        tab: 'border-t-[var(--tabs-accent)] border-x-edge-subtle border-b-surface-base bg-surface-base text-content-primary',
      },
    },
    {
      variant: 'editor',
      selected: false,
      class: { tab: 'border-t-transparent border-b-transparent text-content-muted hover:text-content-primary' },
    },
    {
      variant: 'segmented',
      selected: true,
      class: { tab: 'bg-[var(--tabs-accent)] text-content-inverse focus-visible:outline-content-inverse!' },
    },
    {
      variant: 'segmented',
      selected: false,
      class: { tab: 'bg-surface-base text-content-muted hover:text-content-primary' },
    },

    // Vertical: the seam a variant draws along the bottom of a tab moves to its
    // trailing edge, so the strip reads as a column rather than a row that has
    // been rotated and left with a dangling rule.
    { variant: 'merged', orientation: 'vertical', class: { tab: 'mb-0 strong:mb-0 -me-px strong:-me-0.5' } },
    {
      variant: 'merged',
      orientation: 'vertical',
      selected: true,
      class: { tab: 'border-b-2 border-e-0' },
    },
    {
      variant: 'underline',
      orientation: 'vertical',
      class: { tab: 'mb-0 strong:mb-0 border-b-0 border-e-4' },
    },
    {
      variant: 'underline',
      orientation: 'vertical',
      selected: true,
      class: { tab: 'border-e-[var(--tabs-accent)]' },
    },
    {
      variant: 'underline',
      orientation: 'vertical',
      selected: false,
      class: { tab: 'border-e-transparent' },
    },
    {
      variant: 'segmented',
      orientation: 'vertical',
      class: { tab: 'border-b-2 border-e-0 last:border-b-0' },
    },
    {
      variant: 'editor',
      orientation: 'vertical',
      class: { tab: 'mb-0 strong:mb-0 border-y-0 border-x-0 border-s strong:border-s-2' },
    },
    {
      variant: 'editor',
      orientation: 'vertical',
      selected: true,
      class: { tab: 'border-s-[var(--tabs-accent)]' },
    },
    {
      variant: 'editor',
      orientation: 'vertical',
      selected: false,
      class: { tab: 'border-s-transparent' },
    },
  ],
});

interface TabsContextValue {
  value: string;
  select: (value: string) => void;
  orientation: TabsOrientation;
  variant: TabsVariant;
  font: TabsFont;
  tabId: (value: string) => string;
  panelId: (value: string) => string;
  /** The words of the tabs inside, with the root's `labels` over them. */
  messages: MessagesOf<'tabs'>;
}

const TabsContext = createContext<TabsContextValue | null>(null);

/**
 * Where the selected tab puts the close button assistive technology uses: in the strip, after the
 * `tablist`, which may own only tabs. Null until `TabsList` has mounted.
 */
const TabsCloseHostContext = createContext<HTMLElement | null>(null);

function useTabsContext(part: string): TabsContextValue {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error(`<${part}> must be rendered inside <Tabs>.`);
  }
  return context;
}

/**
 * A value can be any string a caller finds natural — `"pnpm"`, `"Billing"` —
 * and it has to become part of an `id` that `aria-controls` can reference.
 * HTML5 allows anything but whitespace in an id, but the mapping must also be
 * injective: replacing whitespace with `-` would give `"billing info"` and
 * `"billing-info"` the same id, and two tabs one `aria-controls` target.
 * `encodeURIComponent` escapes whitespace and is reversible, so distinct
 * values always get distinct ids.
 */
function idPart(value: string): string {
  return encodeURIComponent(value);
}

export interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** Words to use instead of this component's own, for these tabs alone (ADR 0024). */
  labels?: Labels<'tabs'>;
  /**
   * The selected tab's `value`, when the caller owns the selection. Supplying
   * it makes the component controlled: it renders what it is given and never
   * changes on its own, so pair it with `onValueChange`.
   */
  value?: string;
  /**
   * The tab selected on first render, when the component owns the selection.
   * There is no "first tab by default" — a tab's value is known to the tab,
   * not to the root, and inferring it would mean the root reaching into its
   * own children.
   */
  defaultValue?: string;
  /**
   * Called with the newly selected tab's `value`, whichever device selected it
   * — a click, an arrow key, `Home` or `End`. Fires in both the controlled and
   * the uncontrolled case.
   */
  onValueChange?: (value: string) => void;
  /**
   * Which way the strip runs. It decides the arrow keys as well as the layout:
   * `horizontal` traverses with `ArrowLeft`/`ArrowRight`, `vertical` with
   * `ArrowUp`/`ArrowDown`. `Home` and `End` work in both.
   */
  orientation?: TabsOrientation;
  /** The strip's shape. See {@link TabsVariant}. */
  variant?: TabsVariant;
  /**
   * The font styling family. Defaults to `'sans'` for UI navigation, or
   * `'mono'` for technical/code block contexts.
   */
  font?: TabsFont;
  /**
   * Semantic accent for the selected tab, as an `Emphasis` or an `Intent`.
   * Selection is marked by a fill or an edge in this colour (4px for
   * `underline`, 1px for `editor`, which adds the content's ground), never by
   * swapping one surface for another — the surfaces are a few percent of
   * lightness apart on the light rungs of the ladder, which is not enough to
   * tell a reader which tab they are on.
   */
  accent?: AccentToken;
  /** A `TabsList` and the `TabsPanel`s it controls, in any arrangement. */
  children: ReactNode;
  /** Merged onto the root. For placement — a margin, a width, a grid cell. */
  className?: string;
}

/**
 * A tab set: one strip of tabs, one panel visible at a time.
 *
 * This is a **content switcher, not navigation**. The panels hold alternative
 * views of the same thing — a settings section, a dashboard slice, a snippet in
 * another language — and the browser's history is not involved. Links that
 * change the page are a nav, and they look like tabs in far too many systems.
 *
 * The keyboard model is the whole reason this is a component rather than a
 * pair of `div`s: arrow keys traverse the strip and wrap at its ends, `Home`
 * and `End` jump to the first and last tab, and only the selected tab is in the
 * tab order, so `Tab` moves past the strip rather than through it. Selection
 * follows focus, which is what the ARIA practices recommend for panels that are
 * cheap to render.
 *
 * ```tsx
 * <Tabs defaultValue="profile" accent="primary">
 *   <TabsList label="Account settings">
 *     <TabsTab value="profile">Profile</TabsTab>
 *     <TabsTab value="billing">Billing</TabsTab>
 *   </TabsList>
 *   <TabsPanel value="profile">…</TabsPanel>
 *   <TabsPanel value="billing">…</TabsPanel>
 * </Tabs>
 * ```
 *
 * Selection is uncontrolled with `defaultValue` and controlled with
 * `value` + `onValueChange`; `CodeTabs` is the worked example of the
 * controlled form, driving the strip from a store shared across the page.
 */
export function Tabs(
  {
    ref,
    value,
    defaultValue,
    onValueChange,
    orientation = 'horizontal',
    variant = 'merged',
    font = 'sans',
    accent = 'primary',
    children,
    className,
    style,
    labels,
    ...props
  }: TabsProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('tabs', tabsMessages, labels);
  const uid = useId();
  const [selected, select] = useControllableState(value, defaultValue ?? '', onValueChange);

  const context = useMemo<TabsContextValue>(
    () => ({
      value: selected,
      select,
      orientation,
      variant,
      font,
      tabId: (v) => `${uid}-tab-${idPart(v)}`,
      panelId: (v) => `${uid}-panel-${idPart(v)}`,
      messages,
    }),
    [selected, select, orientation, variant, font, uid, messages],
  );

  const styles = tabs_({ variant, orientation, font });

  // The accent is a runtime value, so it travels as a custom property that the
  // fill and edge utilities read — a utility cannot be assembled at build time
  // from a prop, because Tailwind's scanner reads source text.
  const accented = { '--tabs-accent': accentVar(accent), ...style } as CSSProperties;

  return (
    <TabsContext.Provider value={context}>
      <div
        ref={ref}
        {...props}
        data-slot="tabs"
        data-orientation={orientation}
        className={cn(styles.root(), className)}
        style={accented}
      >
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export interface TabsListProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * The tab list's accessible name, read before the selected tab. Name the set
   * — "Account settings" — rather than repeating the tabs.
   */
  label?: string;
  /**
   * Shown in the strip beside the tabs, for the `segmented` variant's title
   * bar: a filename, a section name. Omit for none.
   */
  caption?: ReactNode;
  /**
   * Shown at the strip's trailing end, centred on the tab row: the panel's own
   * actions (close, maximise, clear), as an IDE's panel header holds them. The
   * strip's rule runs under them. Usually `Button variant="bare" square`, which
   * takes the strip's control step. Omit for none.
   */
  actions?: ReactNode;
  /** The `TabsTab`s. Anything else in here is not in the tab order. */
  children: ReactNode;
  /** Merged onto the strip — the bordered bar, not the `tablist` inside it. */
  className?: string;
}

/**
 * Arrow-key traversal for one tab set.
 *
 * Bound on each tab rather than on the `tablist`: a tablist is not itself
 * focusable, and a key handler on an element that never takes focus is what
 * `jsx-a11y/interactive-supports-focus` rejects. It is still one function, and
 * it walks the DOM from the tab's own tablist, so the traversal order is the
 * DOM order a reader actually sees, with no registry to fall out of step.
 * Disabled tabs are skipped: a native disabled button cannot take focus, so
 * landing on one would select it and leave no tab with `tabIndex={0}`. Which
 * keys traverse follows the orientation set on `Tabs`; `Home` and `End` always
 * work.
 */
function moveBetweenTabs(
  event: KeyboardEvent<HTMLButtonElement>,
  orientation: TabsOrientation,
  select: (value: string) => void,
) {
  const current = event.currentTarget;
  const tablist = current.closest('[role="tablist"]');
  if (!tablist) return;

  const strip = tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)');
  const list = Array.from(strip);
  const index = list.indexOf(current);
  if (index === -1) return;

  const [back, forward] =
    orientation === 'vertical' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
  const last = list.length - 1;
  const key = inlineKey(event);
  const next =
    key === forward
      ? index === last
        ? 0
        : index + 1
      : key === back
        ? index === 0
          ? last
          : index - 1
        : key === 'Home'
          ? 0
          : key === 'End'
            ? last
            : null;

  if (next === null) return;
  event.preventDefault();
  const target = list[next];
  if (!target) return;
  const value = target.dataset.value;
  if (value !== undefined) select(value);
  focusFromKey(target);
}

/**
 * Moves focus off a tab that is about to close, which would otherwise drop it to the body: to the
 * next enabled tab, or the previous one at the end. The last tab closing leaves focus to the caller.
 */
function focusNeighbour(tab: HTMLElement, focus = (node?: HTMLElement) => node?.focus()) {
  const list = Array.from(
    tab.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled)') ?? [],
  );
  const index = list.indexOf(tab);
  focus(list[index + 1] ?? list[index - 1]);
}

/**
 * The strip a tab set's tabs stand in, holding the `tablist` whose DOM order is
 * the keyboard traversal order (see `moveBetweenTabs`).
 *
 * The tablist's name comes from `label`, or from `aria-label` /
 * `aria-labelledby` passed here: those two are forwarded to the element that
 * carries `role="tablist"`, not left on the wrapper, where they would name
 * nothing a screen reader announces.
 */
export function TabsList(
  {
    ref,
    label,
    caption,
    actions,
    children,
    className,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    ...props
  }: TabsListProps & RefAttributes<HTMLDivElement>,
) {
  const { orientation, variant, font } = useTabsContext('TabsList');
  const [closeHost, setCloseHost] = useState<HTMLElement | null>(null);
  const styles = tabs_({ variant, orientation, font });

  return (
    <div
      ref={ref}
      {...props}
      data-slot="tabs-list"
      className={cn(styles.strip(), className)}
    >
      {caption ? (
        <span data-slot="tabs-caption" className={styles.caption()}>
          {caption}
        </span>
      ) : null}
      <div
        role="tablist"
        aria-label={label ?? ariaLabel}
        aria-labelledby={ariaLabelledBy}
        // Only stated when it is not the default: an `aria-orientation` of
        // `horizontal` on a tablist says nothing a screen reader did not
        // already assume.
        aria-orientation={orientation === 'vertical' ? 'vertical' : undefined}
        data-orientation={orientation}
        className={styles.list()}
      >
        <TabsCloseHostContext.Provider value={closeHost}>{children}</TabsCloseHostContext.Provider>
      </div>
      <span ref={setCloseHost} className="contents" />
      {actions ? (
        <div data-slot="tabs-actions" className={styles.actions()}>
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export interface TabsTabProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  /**
   * Identifies the tab, and pairs it with the `TabsPanel` carrying the same
   * value. Unique within one tab set; it also becomes part of the element ids
   * the ARIA pairing is built from.
   */
  value: string;
  /** The tab's label. Short — the strip scrolls rather than wraps. */
  children: ReactNode;
  /**
   * Makes the tab closable, as an editor's file tab is. A close button sits
   * inside the tab's trailing edge, shown on the selected tab and on hover or
   * focus, and `Delete` on the focused tab calls this too. The button is out of
   * the tab order: the key is the keyboard's route, and the tab announces it
   * with `aria-keyshortcuts`. A screen reader or voice control finds the
   * selected tab's close beside the `tablist`, named by `closeLabel`.
   *
   * `Delete` moves focus to the next tab, or the previous one at the end. When
   * the closed tab was selected, select that same tab, so focus and selection
   * stay together.
   */
  onClose?: () => void;
  /**
   * The close button's tooltip and its accessible name, so name the tab: `Close index.ts`. Without
   * it the tooltip is the `close` message, `Close`, and the name is the `closeTab` message, with the tab's own in it.
   */
  closeLabel?: string;
  /**
   * Unsaved changes. With `onClose`, a square mark takes the close button's place
   * until the tab is hovered or focused, and the tab's name says so, one given by
   * `aria-label` or `aria-labelledby` included. The mark
   * is content ink, not a warning: unsaved is not an error. (IDEs draw a dot;
   * the radius here is zero.)
   */
  dirty?: boolean;
  /** Merged onto the tab. */
  className?: string;
}

/** Stands for the tab's name in the `closeTab` message. Never drawn: the message is split at it. */
const TAB_NAME = slotMark(0);

/**
 * One tab in a {@link TabsList}.
 *
 * Only the selected tab is in the tab order — a roving `tabIndex`, so `Tab`
 * enters the strip once and leaves it, and the arrow keys move within it. The
 * selected tab is marked by the accent fill or edge its variant declares, and
 * never by a surface swap: `pnpm check:contrast` asserts both devices clear 3:1
 * on every rung of the ladder and reports the surface pair that does not.
 */
export function TabsTab(
  { ref, value, children, className, onClick, onKeyDown, onClose, closeLabel, dirty = false, ...props }: TabsTabProps & RefAttributes<HTMLButtonElement>,
) {
  const context = useTabsContext('TabsTab');
  const { messages } = context;
  const closeHost = useContext(TabsCloseHostContext);
  const uid = useId();
  const dirtyId = `${uid}-dirty`;
  const closeId = `${uid}-close`;
  const selected = context.value === value;
  const styles = tabs_({
    variant: context.variant,
    orientation: context.orientation,
    font: context.font,
    selected,
  });

  const tab = (
    <button
      ref={ref}
      {...props}
      // Either one replaces the tab's text, and the unsaved changes in it.
      aria-label={dirty && props['aria-label'] ? messages.unsavedName({ name: props['aria-label'] }) : props['aria-label']}
      aria-labelledby={
        dirty && props['aria-labelledby'] ? `${props['aria-labelledby']} ${dirtyId}` : props['aria-labelledby']
      }
      type="button"
      role="tab"
      id={context.tabId(value)}
      data-slot="tabs-tab"
      // Read back by `moveBetweenTabs`, which walks the DOM
      // rather than a registry: the tabs a reader can arrow between are exactly
      // the ones rendered, with no bookkeeping to fall out of step.
      data-value={value}
      aria-selected={selected}
      aria-controls={context.panelId(value)}
      tabIndex={selected ? 0 : -1}
      onClick={(event) => {
        onClick?.(event);
        context.select(value);
      }}
      aria-keyshortcuts={onClose ? 'Delete' : undefined}
      data-dirty={dirty || undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (onClose && event.key === 'Delete') {
          event.preventDefault();
          focusNeighbour(event.currentTarget, focusFromKey);
          onClose();
          return;
        }
        moveBetweenTabs(event, context.orientation, context.select);
      }}
      // A closable tab keeps its trailing inset clear for the close button.
      className={cn(styles.tab(), onClose && 'pe-7 large-targets:pe-12', className)}
    >
      {children}
      {dirty ? <span id={dirtyId} className="sr-only">{messages.unsaved}</span> : null}
    </button>
  );

  if (!onClose) return tab;

  // A tab can hold anything, so its name is pointed at and not copied. These are the words each side of it.
  const closeName = messages.closeTab({ tab: TAB_NAME }).split(TAB_NAME);

  // Shown when the tab is selected, hovered or focused; otherwise a dirty tab
  // shows its mark in the same place and a clean one shows nothing.
  const showClose = selected && !dirty
    ? 'opacity-100'
    : 'opacity-0 group-hover/tab:opacity-100 group-focus-within/tab:opacity-100';
  // Out of sight it lets a tap through to the tab, which a touch screen could not tell it from.
  // A selected tab's is always live, unsaved changes or not: touch has no hover, and iOS Safari
  // does not focus a tapped button, so nothing else would bring it back.
  const closeTarget = selected
    ? undefined
    : 'pointer-events-none group-hover/tab:pointer-events-auto group-focus-within/tab:pointer-events-auto';
  return (
    <span data-slot="tabs-tab-frame" className={styles.frame()}>
      {tab}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        title={closeLabel ?? messages.close}
        data-slot="tabs-close"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        className={cn(styles.close(), closeTarget)}
      >
        {dirty ? (
          <span
            data-slot="tabs-dirty"
            className={cn(styles.dirty(), 'group-hover/tab:hidden group-focus-within/tab:hidden')}
          />
        ) : null}
        <span className={cn('flex', showClose, dirty && 'hidden group-hover/tab:flex group-focus-within/tab:flex')}>
          <NerdIcon name="close" size="xs" />
        </span>
      </button>
      {/* The button above is the pointer's: it is inside the `tablist`, which may own only tabs, so it
          is hidden from assistive technology. This is the same action for a screen reader or voice
          control, outside the list. Out of the tab order, where `Delete` closes the tab. */}
      {selected && closeHost
        ? createPortal(
            <button
              type="button"
              tabIndex={-1}
              aria-label={closeLabel}
              aria-labelledby={closeLabel ? undefined : closeName.map((_, at) => `${closeId}-${at}`).join(` ${context.tabId(value)} `)}
              data-slot="tabs-close-action"
              className="sr-only"
              onClick={(event) => {
                event.stopPropagation();
                const closing = event.currentTarget.ownerDocument.getElementById(context.tabId(value));
                if (closing) focusNeighbour(closing);
                onClose();
              }}
            >
              {closeLabel ? null : closeName.map((words, at) => <span key={at} id={`${closeId}-${at}`}>{words}</span>)}
            </button>,
            closeHost,
          )
        : null}
    </span>
  );
}

export interface TabsPanelProps extends HTMLAttributes<HTMLDivElement> {
  /** The {@link TabsTab} value this panel belongs to. */
  value: string;
  /**
   * Keep the panel in the document when another tab is selected, `hidden`
   * rather than unmounted.
   *
   * Off by default, because a panel that is expensive to render should not be
   * rendered while nobody is looking at it. `CodeTabs` turns it on deliberately
   * — every variant of a snippet is then in the HTML for a crawler, and a
   * switch costs no re-render of the code.
   */
  keepMounted?: boolean;
  /** The panel's content. */
  children: ReactNode;
  /** Merged onto the panel. */
  className?: string;
}

/**
 * The content one tab selects.
 *
 * Paired with its tab by `aria-controls` and `aria-labelledby`, so a screen
 * reader moving into the panel is told which tab it belongs to. It carries no
 * styling of its own: what a panel looks like is the surface it holds, and a
 * primitive that padded it would be wrong for half its uses.
 */
export function TabsPanel(
  { ref, value, keepMounted = false, children, className, ...props }: TabsPanelProps & RefAttributes<HTMLDivElement>,
) {
  const context = useTabsContext('TabsPanel');
  const selected = context.value === value;

  if (!selected && !keepMounted) return null;

  const classes = cn(className);

  return (
    <div
      ref={ref}
      {...props}
      role="tabpanel"
      id={context.panelId(value)}
      data-slot="tabs-panel"
      aria-labelledby={context.tabId(value)}
      hidden={!selected}
      className={classes || undefined}
    >
      {children}
    </div>
  );
}
