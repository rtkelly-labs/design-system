'use client';

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ElementType, HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { Menu as MenuIcon, X } from 'lucide-react';
import { accentFillClass } from '../lib/accentClasses';
import { recipe } from '../lib/recipe';
import { shapeClass } from '../lib/shape';
import { SiteLink } from './LinkProvider';

/**
 * What the index can show with a destination: its `icon` before the label, its
 * `description` under it, its status (`note`) at the end of the line.
 */
export type IndexShellDetail = 'icon' | 'description' | 'status';

/**
 * One destination in an `IndexShell`'s index. It says what is true of the
 * destination; which of that is shown, and how, is the shell's, so every entry
 * is presented the same way.
 */
export interface IndexShellItem {
  /** Unique across every group. Matched against `activeId`. */
  id: string;
  /** What the entry reads as, and what a search matches first. */
  label: string;
  /** Where it goes. Rendered through the `LinkProvider`, so a client-side router takes over as it does elsewhere. */
  href: string;
  /** What is waiting there, in a few words: a count, "1 failed". Leave it out when there is nothing to say. */
  note?: string | number;
  /** What the note means, when it needs acting on. It becomes a filled chip; leave it out and the note is plain text. */
  noteIntent?: 'info' | 'success' | 'warning' | 'danger';
  /** What it is for, in a few words. Found by search whether or not it is shown. */
  description?: string;
  /** Any component taking a `className` — a `lucide-react` icon fits. Decorative: the label names the entry. */
  icon?: ElementType<{ className?: string }>;
  /** Words that also find it: what it used to be called, what else people call it. */
  keywords?: string;
}

/** The colour of a group of destinations. Emphasis, not meaning: a status is an intent. */
export type IndexShellAccent = 'primary' | 'secondary' | 'tertiary';

/** A named group of destinations. */
export interface IndexShellGroup {
  /** The group's heading, and a word its entries are found by. Unique within the index. */
  label: string;
  /** The destinations, in order. */
  items: readonly IndexShellItem[];
  /**
   * The group's colour, and the colour the corner and the page's edge take on
   * its pages. Unset, groups take the three accents in turn, so set it where a
   * group must keep its colour however the list is reordered.
   */
  accent?: IndexShellAccent;
  /**
   * Leave the group out until a search matches it. For a set too long to list
   * unasked — every repository, every customer.
   */
  searchOnly?: boolean;
}

// A word finds an entry by any part of its label, or by the start of a word in
// its group, its description or its keywords. Starts only, there: "est" should find Estate and
// not every entry whose keywords mention "requests".
function finds(words: readonly string[], group: IndexShellGroup, item: IndexShellItem): boolean {
  const label = item.label.toLowerCase();
  const starts = `${group.label} ${item.description ?? ''} ${item.keywords ?? ''}`.toLowerCase().split(/[\s/]+/);
  return words.every((word) => label.includes(word) || starts.some((start) => start.startsWith(word)));
}

const ACCENTS: readonly IndexShellAccent[] = ['primary', 'secondary', 'tertiary'];

const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

// The index's width, and so how far the page moves. Percentages of the shell,
// not the viewport, so an embedded shell measures itself. The page keeps at
// least 72px on screen: something to come back to, and to press.
const shell = recipe({
  slots: {
    root: 'group/shell relative h-dvh w-full overflow-hidden bg-surface-sunken font-sans text-content-primary',
    /*
     * 44px, centred on the 56px corner square a bar has. The icon's centre is
     * the same point with and without a bar, so moving between pages that
     * differ never moves the control; only the frame round it comes and goes.
     */
    corner:
      'absolute top-1.5 left-1.5 z-top flex size-11 cursor-pointer items-center justify-center '
      + 'border-2 border-transparent text-content-inverse transition-transform motion-reduce:transition-none '
      + 'hover:bg-content-primary hover:before:bg-content-primary '
      + 'lg:border-edge-strong lg:shadow-hard-md lg:active:translate-0.5 lg:active:shadow-none '
      // With a bar the fill reaches the bar's edges: the whole corner square.
      + 'before:absolute before:-inset-2 before:-z-10 lg:before:hidden '
      + 'lg:group-has-data-[chrome=bar]/shell:before:block '
      + 'lg:group-has-data-[chrome=bar]/shell:border-transparent '
      + 'lg:group-has-data-[chrome=bar]/shell:shadow-none '
      + 'lg:group-has-data-[chrome=bar]/shell:active:translate-none',
    index: 'absolute inset-y-0 left-0 flex w-[min(100%-4.5rem,44rem)] flex-col',
    searchRow: 'flex h-14 shrink-0 items-center pr-12 pl-16',
    search:
      'h-full w-full border-0 bg-transparent font-display text-2xl font-bold text-content-primary '
      + 'caret-accent-primary placeholder:text-content-muted focus-visible:outline-none!',
    nav: 'grid min-h-0 flex-1 content-start gap-x-4 gap-y-8 overflow-y-auto py-6 pr-9 pl-13 sm:grid-cols-2',
    // The groups follow the sheet across, one after another.
    group:
      'transition-transform duration-(--ds-duration-considered) ease-brutalist '
      + 'nth-2:delay-75 nth-3:delay-150 nth-[n+4]:delay-200 motion-reduce:transition-none',
    heading: 'mb-2 px-3 py-1 font-display text-base font-bold text-content-inverse',
    list: 'm-0 list-none p-0',
    entry:
      'flex min-h-11 items-baseline gap-3 px-3 py-1 font-display text-2xl font-bold '
      + 'text-content-primary no-underline hover:text-content-inverse! focus-visible:text-content-inverse!',
    icon: 'mt-1.5 size-5 shrink-0 self-start',
    label: 'min-w-0 flex-1',
    description: 'block font-sans text-sm font-normal',
    detail: 'shrink-0 font-sans text-sm font-medium tabular-nums',
    chip: 'px-2 py-0.5 font-bold',
    status: 'pr-12 pl-16 text-sm text-content-secondary not-empty:pb-6',
    footer: 'flex min-h-11 shrink-0 items-center gap-6 pr-12 pl-16 text-sm text-content-secondary',
    sheet:
      'absolute inset-0 bg-surface-base transition-transform duration-(--ds-duration-considered) ease-brutalist '
      + 'motion-reduce:transition-none',
    // The sheet's edge, out of view until the sheet moves. A lit band on
    // `midnight`, hatched in pen on `sketch` (ADR 0007).
    edge:
      'absolute inset-y-0 -left-6 w-6 border-x-2 border-edge-strong bg-surface-base midnight:bg-current '
      + 'sketch:bg-[repeating-linear-gradient(135deg,currentColor_0_3px,transparent_3px_9px)]',
    back: 'absolute inset-y-0 right-0 left-[min(100%-4.5rem,44rem)] z-overlay cursor-pointer border-0 bg-transparent',
  },
  variants: {
    open: {
      true: { sheet: 'translate-x-[min(100%-4.5rem,44rem)]' },
      // Hidden only once the sheet is back over it, and shown at once: a
      // field that is still `visibility: hidden` cannot take focus.
      false: { group: '-translate-x-8', index: 'invisible transition-[visibility] duration-(--ds-duration-considered) motion-reduce:transition-none' },
    },
    accent: {
      primary: {
        corner: 'bg-accent-primary before:bg-accent-primary',
        heading: 'bg-accent-primary',
        entry: 'aria-[current=page]:text-accent-primary hover:bg-accent-primary focus-visible:bg-accent-primary',
        edge: 'text-accent-primary',
      },
      secondary: {
        corner: 'bg-accent-secondary before:bg-accent-secondary',
        heading: 'bg-accent-secondary',
        entry: 'aria-[current=page]:text-accent-secondary hover:bg-accent-secondary focus-visible:bg-accent-secondary',
        edge: 'text-accent-secondary',
      },
      tertiary: {
        corner: 'bg-accent-tertiary before:bg-accent-tertiary',
        heading: 'bg-accent-tertiary',
        entry: 'aria-[current=page]:text-accent-tertiary hover:bg-accent-tertiary focus-visible:bg-accent-tertiary',
        edge: 'text-accent-tertiary',
      },
    },
    found: {
      first: {},
      yes: {},
      no: { entry: 'opacity-30' },
    },
  },
  compoundVariants: [
    { found: 'first', accent: 'primary', class: { entry: 'bg-accent-primary text-content-inverse!' } },
    { found: 'first', accent: 'secondary', class: { entry: 'bg-accent-secondary text-content-inverse!' } },
    { found: 'first', accent: 'tertiary', class: { entry: 'bg-accent-tertiary text-content-inverse!' } },
  ],
});

export interface IndexShellProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  /**
   * What the index is called — "Rig menu". The accessible name of the corner
   * control and of the navigation it opens.
   */
  label: string;
  /** Every destination in the application. The index is its only navigation. */
  groups: readonly IndexShellGroup[];
  /** The entry for the current page. Marked `aria-current="page"`, and read out with the corner control's name. */
  activeId?: string;
  /** The page — a `ShellPage`. */
  children: ReactNode;
  /** Under the index: the environment, a theme switch, an account. */
  footer?: ReactNode;
  /**
   * What every entry shows with its label. `['status']` by default; `[]` for
   * labels alone. One choice for the whole index, not one per entry: an entry
   * with nothing to show for a part leaves it empty.
   */
  show?: readonly IndexShellDetail[];
  /**
   * Draws the end of every entry's line instead of its status: a shortcut, an
   * owner, a sparkline. Called for each entry with the same rules, so look up
   * what is needed by `item.id`; return `null` for nothing. Keep it to text and
   * marks, because the entry around it is a link.
   */
  renderDetail?: (item: IndexShellItem) => ReactNode;
  /** The search field's prompt. */
  searchPlaceholder?: string;
  /** Whether the index is showing, controlled. Leave it unset and the shell keeps its own state. */
  open?: boolean;
  /** Show the index on first render, uncontrolled. */
  defaultOpen?: boolean;
  /** Called with the next state: the corner control, the shortcut, Escape, a press on the page, a choice. */
  onOpenChange?: (open: boolean) => void;
  /** Open and close on Ctrl+K, or Command+K on an Apple device. On by default; turn it off if the application uses it. */
  shortcut?: boolean;
  /** Merged into the root's classes. */
  className?: string;
}

/**
 * The application layout with no permanent chrome.
 *
 * The page is a sheet lying on an index of everywhere else. One control stays
 * in the top left corner; it moves the page aside, and the index is what was
 * under it. The page stays in view and one press away, so this is a
 * disclosure rather than a dialog: nothing is stacked over the work.
 *
 * ## The page decides how much chrome it gets
 *
 * There is no setting on the shell for "bar" or "icon". A `ShellPage` with
 * nothing to keep on screen gets the icon alone, floating in the page's own
 * margin, and its title scrolls away with the rest of it. A page that passes
 * `context` gets a bar to hold it. Below desktop width there is no margin to
 * float in, so every page has the bar. The control is in the same place in
 * all three, and never over the page's content.
 *
 * ## Colour says where you are
 *
 * Each group has an accent. The corner and the page's edge wear the current
 * group's, so the section is readable from the page without opening anything.
 *
 * Reach for `AppShell` instead when navigation should always be visible.
 *
 * @example
 * ```tsx
 * <IndexShell label="Rig menu" activeId="jobs" groups={groups}>
 *   <ShellPage title="Jobs" actions={<Button size="sm">RUN DUE JOBS</Button>}>…</ShellPage>
 * </IndexShell>
 * ```
 */
export const IndexShell = forwardRef<HTMLDivElement, IndexShellProps>(function IndexShell(
  {
    label,
    groups,
    activeId,
    children,
    footer,
    show = ['status'],
    renderDetail,
    searchPlaceholder = 'Go to…',
    open: controlledOpen,
    defaultOpen = false,
    onOpenChange,
    shortcut = true,
    className,
    ...props
  },
  ref,
) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const open = controlledOpen ?? ownOpen;
  const [text, setText] = useState('');
  // Cleared in the render that opens the index, not in an effect after it: the
  // field has focus by then, and the first keys would land on the last search.
  const [openBefore, setOpenBefore] = useState(open);
  if (open !== openBefore) {
    setOpenBefore(open);
    if (open) setText('');
  }
  const id = useId();
  const corner = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const nav = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  // Read at call time, so the listeners below keep one identity however the
  // caller writes its callback.
  const latest = useRef({ open, controlled: controlledOpen !== undefined, onOpenChange });
  useEffect(() => {
    latest.current = { open, controlled: controlledOpen !== undefined, onOpenChange };
  });
  const setOpen = useCallback((next: boolean) => {
    if (latest.current.open === next) return;
    if (!latest.current.controlled) setOwnOpen(next);
    latest.current.onOpenChange?.(next);
  }, []);

  // `inert` through the DOM: React 18, which the peer range allows, does not
  // know the boolean.
  const wasOpen = useRef(false);
  useEffect(() => {
    sheet.current?.toggleAttribute('inert', open);
    if (open) {
      // On a touch screen the field would raise the keyboard over the index.
      const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      (touch ? corner : field).current?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      corner.current?.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && latest.current.open) {
        setOpen(false);
        return;
      }
      const command = isApple() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (!shortcut || !command || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      // A dialog open over the shell hides it from assistive technology, and
      // keeps the page until it is closed.
      if (corner.current?.closest('[aria-hidden="true"], [inert]')) return;
      event.preventDefault();
      setOpen(!latest.current.open);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setOpen, shortcut]);

  // Back and forward change the page under an open index, so it goes.
  const lastActive = useRef(activeId);
  useEffect(() => {
    if (lastActive.current !== activeId) setOpen(false);
    lastActive.current = activeId;
  }, [activeId, setOpen]);

  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const matches = searching
    ? groups.flatMap((group) => group.items.filter((item) => finds(words, group, item)))
    : [];
  const matched = new Set(matches.map((item) => item.id));
  // Every listed group stays where it is while searching; what does not match
  // dims. Only a group that was never listed joins in.
  const coloured = groups.map((group, index) => ({ ...group, accent: group.accent ?? ACCENTS[index % ACCENTS.length] }));
  const shown = coloured
    .map((group) => (group.searchOnly
      ? { ...group, items: group.items.filter((item) => matched.has(item.id)) }
      : group))
    .filter((group) => group.items.length > 0);
  const section = coloured.find((group) => group.items.some((item) => item.id === activeId));
  const active = section?.items.find((item) => item.id === activeId);
  // The colour of where you are.
  const styles = shell({ open, accent: section?.accent ?? 'primary' });

  const foundState = (item: IndexShellItem) => {
    if (!searching) return undefined;
    if (item.id === matches[0]?.id) return 'first' as const;
    return matched.has(item.id) ? ('yes' as const) : ('no' as const);
  };
  const detailOf = (item: IndexShellItem) => {
    const content = renderDetail ? renderDetail(item) : show.includes('status') ? item.note : undefined;
    if (content == null || content === false) return null;
    const chip = !renderDetail && item.noteIntent && [styles.chip(), accentFillClass(item.noteIntent)];
    return <span data-slot="index-shell-detail" className={styles.detail({ class: chip })}>{content}</span>;
  };
  const choose = (event: MouseEvent) => {
    // A modified click opens another tab; this one stays as it is.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setOpen(false);
  };
  // Up and down walk the entries from the field and back to it.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const links = [...(nav.current?.querySelectorAll<HTMLAnchorElement>('a[href]:not([tabindex="-1"])') ?? [])];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = links.indexOf(document.activeElement as HTMLAnchorElement) + (event.key === 'ArrowDown' ? 1 : -1);
      if (next < 0) field.current?.focus();
      else links[Math.min(next, links.length - 1)]?.focus();
    } else if (event.key === 'Enter' && event.target === field.current && matches[0]) {
      event.preventDefault();
      links[0]?.click();
    }
  };

  return (
    <div ref={ref} data-slot="index-shell" className={styles.root({ class: className })} {...props}>
      <button
        ref={corner}
        type="button"
        data-slot="index-shell-corner"
        className={styles.corner()}
        aria-label={active ? `${label}, ${active.label}` : label}
        aria-expanded={open}
        aria-controls={id}
        aria-keyshortcuts={shortcut ? 'Control+K Meta+K' : undefined}
        title={shortcut ? `${label} (Ctrl K or ⌘ K)` : label}
        onClick={() => setOpen(!open)}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <MenuIcon className="size-5" aria-hidden="true" />}
      </button>

      <div id={id} data-slot="index-shell-index" className={styles.index()}>
        <div className={styles.searchRow()}>
          {/* Not `type="search"`: there the first Escape clears the text, and one press should close the index. */}
          <input
            ref={field}
            type="text"
            data-slot="index-shell-search"
            className={styles.search()}
            aria-label={`Search ${label}`}
            placeholder={searchPlaceholder}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        {/* The keys are a convenience over links that all work without them. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <nav ref={nav} data-slot="index-shell-nav" aria-label={label} className={styles.nav()} onKeyDown={onKeyDown}>
          {shown.map((group) => (
            <section
              key={group.label}
              aria-label={group.label}
              className={styles.group({ class: group.searchOnly && 'sm:col-span-full' })}
            >
              <h2 data-slot="index-shell-group" className={shell({ open, accent: group.accent }).heading()}>{group.label}</h2>
              <ul className={styles.list()}>
                {group.items.map((item) => {
                  const found = foundState(item);
                  return (
                    <li key={item.id}>
                      <SiteLink
                        href={item.href}
                        current={item.id === activeId}
                        data-slot="index-shell-item"
                        tabIndex={found === 'no' ? -1 : undefined}
                        className={shell({ open, found, accent: group.accent }).entry()}
                        onClick={choose}
                      >
                        {/* Without an icon of its own an entry keeps the space, so the labels line up. */}
                        {show.includes('icon') && (
                          <span aria-hidden="true" className={styles.icon()}>
                            {item.icon && <item.icon className="size-full" />}
                          </span>
                        )}
                        <span className={styles.label()}>
                          <span data-shape="label" className={shapeClass('label')}>{item.label}</span>
                          {show.includes('description') && item.description && (
                            <span className={styles.description()}>{item.description}</span>
                          )}
                        </span>
                        {detailOf(item)}
                      </SiteLink>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
        <p role="status" className={styles.status()}>
          {searching && matches.length === 0 ? `Nothing matches “${text.trim()}”.` : ''}
        </p>
        {footer != null && <div data-slot="index-shell-footer" className={styles.footer()}>{footer}</div>}
      </div>

      <div ref={sheet} data-slot="index-shell-sheet" className={styles.sheet()}>
        <div aria-hidden="true" className={styles.edge()} />
        {children}
      </div>
      {/* The page itself is the way back. The keyboard has Escape and the corner, so this is no tab stop. */}
      {open && (
        <button
          type="button"
          tabIndex={-1}
          data-slot="index-shell-back"
          aria-label="Back to the page"
          className={styles.back()}
          onClick={() => setOpen(false)}
        />
      )}
    </div>
  );
});

interface ShellPageContextValue {
  title: string;
  count?: number;
  actions?: ReactNode;
  /** At desktop width the title is in the page's content, so a `ShellPageTitle` there shows it. */
  titleInContent: boolean;
}

const ShellPageContext = createContext<ShellPageContextValue | null>(null);

const page = recipe({
  slots: {
    root: 'h-full',
    header: 'z-raised flex h-14 shrink-0 items-center gap-4 border-b-2 border-edge-strong bg-surface-base pr-6 pl-16',
    title: 'min-w-0 truncate font-display text-xl font-bold text-content-primary',
    count: 'ml-2 text-base font-normal text-content-muted tabular-nums',
    // One line, scrolled sideways when it does not fit: a second line would cover the page.
    context: 'flex min-w-0 flex-1 items-center gap-3 self-stretch overflow-x-auto whitespace-nowrap *:shrink-0',
    actions: 'ml-auto flex shrink-0 items-center gap-2',
    body: '',
  },
  variants: {
    chrome: {
      bar: {},
      // Only from `lg`: below it every page has the bar.
      icon: { header: 'lg:h-auto lg:min-h-14 lg:border-b-0 lg:bg-transparent' },
    },
    // The width decides which of the two titles shows, in CSS, so a page
    // rendered on a server has it in the right place before any script runs.
    titleInContent: { true: { header: 'lg:hidden' } },
    layout: {
      flow: { root: 'overflow-y-auto', header: 'sticky top-0', body: 'flex flex-col gap-6 p-6' },
      panes: { root: 'flex flex-col overflow-hidden', body: 'flex min-h-0 flex-1' },
    },
  },
  compoundVariants: [
    {
      chrome: 'icon',
      layout: 'flow',
      class: {
        // The title goes with the page, and the page leaves the icon a margin
        // of its own all the way down. That margin is what nothing scrolls
        // under; without it the icon would cover whatever passed.
        header: 'lg:static lg:pl-20',
        title: 'lg:text-4xl',
        body: 'lg:ml-14',
      },
    },
    { chrome: 'icon', layout: 'panes', class: { title: 'lg:text-2xl' } },
  ],
});

export interface ShellPageProps extends Omit<HTMLAttributes<HTMLElement>, 'className' | 'title'> {
  /** The page's name: its `<h1>`, and the `<main>` landmark's accessible name. */
  title: string;
  /** How many things the page is about, beside the title. */
  count?: number;
  /** What can be done to the page as a whole. They scroll away with the title unless the page has a bar. */
  actions?: ReactNode;
  /**
   * What must stay on screen however far the page scrolls: a selection and the
   * button that acts on it, the filter a long list is read through. Passing it
   * is what gives the page a bar; leaving it out leaves the page the icon.
   *
   * Decide it for the page, not from its state. A bar that comes and goes
   * moves everything under it.
   */
  context?: ReactNode;
  /**
   * `flow`, the default, is one column that scrolls as a whole. `panes` fills
   * the window and does not scroll; its parts do.
   */
  layout?: 'flow' | 'panes';
  /**
   * Where the title goes on a page with no bar. `content` hides the header, so
   * a pane can reach the top of the window; put a `ShellPageTitle` at the top
   * of the leftmost one. Everywhere there is a bar, the title is in it. The
   * title and `actions` are then in the document twice, one of them hidden, so
   * give no `id` to anything in `actions`.
   */
  titlePlacement?: 'header' | 'content';
  /** The page. */
  children: ReactNode;
  /** Merged into the `<main>`'s classes. */
  className?: string;
}

/**
 * One page of an `IndexShell`, and its `<main>` landmark.
 *
 * Every page has the same first line, and in it the corner is left for the
 * shell's control. What varies is said by the page: `layout` for how it fills
 * the window, `context` for what it needs kept on screen.
 *
 * @example
 * ```tsx
 * <ShellPage title="Trim" context={<Button size="sm">TRIM 3 SELECTED</Button>}>
 *   <DataTable … />
 * </ShellPage>
 * ```
 */
export const ShellPage = forwardRef<HTMLElement, ShellPageProps>(function ShellPage(
  { title, count, actions, context, layout = 'flow', titlePlacement = 'header', children, className, ...props },
  ref,
) {
  const hasContext = context != null && context !== false;
  const chrome = hasContext ? 'bar' : 'icon';
  const titleInContent = titlePlacement === 'content' && !hasContext;
  const styles = page({ chrome, layout, titleInContent });
  const value = useMemo(
    () => ({ title, count, actions, titleInContent }),
    [title, count, actions, titleInContent],
  );

  return (
    <ShellPageContext.Provider value={value}>
      <main
        ref={ref}
        aria-label={title}
        data-slot="shell-page"
        data-chrome={chrome}
        data-layout={layout}
        className={styles.root({ class: className })}
        {...props}
      >
        <header data-slot="shell-page-header" className={styles.header()}>
          <h1 className={styles.title()}>
            <span data-shape="title" className={shapeClass('title')}>{title}</span>
            {count !== undefined && <span className={styles.count()}>{count}</span>}
          </h1>
          {hasContext && <div data-slot="shell-page-context" className={styles.context()}>{context}</div>}
          {actions != null && <div data-slot="shell-page-actions" className={styles.actions()}>{actions}</div>}
        </header>
        <div data-slot="shell-page-body" className={styles.body()}>{children}</div>
      </main>
    </ShellPageContext.Provider>
  );
});

export interface ShellPageTitleProps extends Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'> {
  /** Merged into the row's classes. */
  className?: string;
}

/**
 * The title, count and actions of a `ShellPage` with
 * `titlePlacement="content"`, for the top of its leftmost pane. It leaves the
 * corner for the shell's control. Where the page has a bar the title is there
 * already, and this one does not show.
 */
export const ShellPageTitle = forwardRef<HTMLElement, ShellPageTitleProps>(function ShellPageTitle(
  { className, ...props },
  ref,
) {
  const context = useContext(ShellPageContext);
  if (!context?.titleInContent) return null;
  const styles = page({ chrome: 'icon', layout: 'panes' });
  return (
    <header ref={ref} data-slot="shell-page-title" className={styles.header({ class: ['max-lg:hidden', className] })} {...props}>
      <h1 className={styles.title()}>
        <span data-shape="title" className={shapeClass('title')}>{context.title}</span>
        {context.count !== undefined && <span className={styles.count()}>{context.count}</span>}
      </h1>
      {context.actions != null && <div data-slot="shell-page-actions" className={styles.actions()}>{context.actions}</div>}
    </header>
  );
});
