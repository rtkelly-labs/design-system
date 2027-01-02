'use client';

import { useEffect, useImperativeHandle, useRef } from 'react';
import type { ElementType, HTMLAttributes, ReactNode, RefAttributes } from 'react';
import { AccessibilityIcon, CloseIcon, MenuIcon, PaletteIcon, SearchIcon } from '../../icons';
import { DocsLink } from './DocsLinkProvider';
import { DisplayPanel } from '../A11ySettings';
import { useOptionalA11y } from '../A11yProvider';
import { useOptionalTheme } from '../ThemeProvider';
import { LEVELS, isThemeLevel } from '../../theme/levels';
import { cn } from '../../lib/recipe';
import { Menu, MenuRadioGroup, MenuRadioItem } from '../Menu';
import { useMessages } from '../LocaleProvider';
import { docsHeader as docsHeaderMessages } from '../../messages/en/shell';
import type { Labels } from '../../messages/messages';

export interface DocsNavItem {
  label: string;
  href: string;
  /** Marks the item active. Callers own route matching. */
  active?: boolean;
  external?: boolean;
}

export interface DocsHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Brand text, rendered in capitals. */
  title: string;
  /** Href the brand links to. Defaults to the site root. */
  titleHref?: string;
  /** Optional icon before the brand. */
  icon?: ElementType<{ className?: string }>;
  /** Top-level sections, shown inline on desktop only. */
  nav?: readonly DocsNavItem[];
  /** Invoked by the search button. Omit to hide the button entirely. */
  onSearch?: () => void;
  /** Keyboard hint rendered inside the search button. */
  searchShortcut?: string;
  /** Controls the mobile sidebar toggle. Omit to hide it. */
  onToggleSidebar?: () => void;
  /** Whether the drawer the toggle controls is open. */
  sidebarOpen?: boolean;
  /** Extra trailing content — version switcher, repo link, and so on. */
  children?: ReactNode;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'docsHeader'>;
}

/**
 * The persistent top bar for a docs site.
 *
 * Beyond navigation it owns one piece of cross-cutting state: it measures its
 * own rendered height and publishes it as `--docs-header-height` on the root
 * element. A sticky header silently swallows anchor targets — jump to
 * `#some-section` and the heading lands underneath the bar — so the offset has
 * to reach `scroll-margin-top` in `prose.css` and the scroll-spy reading line
 * in `useActiveHeading`. Measuring rather than hard-coding keeps all three
 * correct when the bar wraps on narrow screens or a consumer restyles it.
 */
export function DocsHeader({
  ref: forwardedRef,
  title,
  titleHref = '/',
  icon: Icon,
  nav = [],
  onSearch,
  searchShortcut = '⌘K',
  onToggleSidebar,
  sidebarOpen = false,
  children,
  className,
  labels,
  ...props
}: DocsHeaderProps & RefAttributes<HTMLElement>) {
  const messages = useMessages('docsHeader', docsHeaderMessages, labels);
  const ref = useRef<HTMLElement>(null);
  useImperativeHandle(forwardedRef, () => ref.current!, []);
  /*
   * `useOptionalTheme`, not `useTheme`. A docs header is chrome, and ADR 0004
   * says a consumer may theme with the `data-theme` attribute alone and never
   * mount a provider — developer themes consume colour only, the host owns the
   * geometry and the clock. The strict hook throws, so requiring it here takes
   * the whole page down rather than degrading.
   *
   * This component *adapts* to the level rather than requiring it: with no
   * provider there is no level to choose, so the control is omitted and the rest
   * of the header renders.
   */
  const theme = useOptionalTheme();
  // The same arrangement: offered where there is a provider to keep the choice.
  const a11y = useOptionalA11y();

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    const publish = () => {
      document.documentElement.style.setProperty(
        '--docs-header-height',
        `${Math.round(el.getBoundingClientRect().height)}px`,
      );
    };

    publish();

    // ResizeObserver is absent in older jsdom-based test environments; the
    // initial measurement above is still correct there.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', publish);
      return () => window.removeEventListener('resize', publish);
    }

    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <header data-slot="docs-header" ref={ref} className={cn('not-prose docs-header print:hidden', className)} {...props}>
      <div className="docs-header-left">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="docs-header-icon-btn docs-header-sidebar-toggle"
            aria-label={sidebarOpen ? messages.closeNavigation : messages.openNavigation}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <CloseIcon size="md" /> : <MenuIcon size="md" />}
          </button>
        )}

        <DocsLink href={titleHref} className="docs-header-brand type-heading-4 large-targets:min-h-11">
          {Icon && <Icon className="docs-header-brand-icon" />}
          <span>{title}</span>
        </DocsLink>
      </div>

      {nav.length > 0 && (
        <nav className="docs-header-nav" aria-label={messages.nav}>
          {nav.map((item) => (
            <DocsLink
              key={item.href}
              href={item.href}
              // The line under the current page stays by its word, so the press area goes round it.
              className="docs-header-nav-link type-label large-targets:relative large-targets:min-w-11 large-targets:text-center large-targets:after:absolute large-targets:after:inset-x-0 large-targets:after:top-1/2 large-targets:after:mt-px large-targets:after:h-11 large-targets:after:-translate-y-1/2"
              {...(item.active ? { 'aria-current': 'page' as const } : {})}
            >
              {item.label}
            </DocsLink>
          ))}
        </nav>
      )}

      <div className="docs-header-right">
        {children}

        {onSearch && (
          <button
            type="button"
            onClick={onSearch}
            className="docs-header-search type-label"
            aria-label={searchShortcut ? messages.searchNameShortcut({ shortcut: searchShortcut }) : messages.searchName}
          >
            <SearchIcon size="sm" />
            <span className="docs-header-search-label">{messages.search}</span>{' '}
            {searchShortcut && (
              <kbd dir="ltr" className="docs-header-kbd type-note">{searchShortcut}</kbd>
            )}
          </button>
        )}

        {/*
          * A menu of the levels, not a button that cycles through them (#166).
          * Cycling made the choice a guess: nothing said what the next press
          * would pick, and reaching the last of N levels took N-1 presses.
          * The menu names every level, marks the current one, and closes on
          * a choice — the choice is the whole point of opening it. The accessibility
          * settings hold the theme too, so with them there is no menu.
          */}
        {theme && !a11y && (
          <Menu
            align="end"
            trigger={
              <button
                type="button"
                className="docs-header-icon-btn"
                aria-label={messages.themeLevel({ current: LEVELS[theme.level].label })}
              >
                <PaletteIcon size="md" />
              </button>
            }
          >
            <MenuRadioGroup
              label={messages.level}
              value={theme.level}
              onValueChange={(next) => {
                if (isThemeLevel(next)) theme.setLevel(next);
              }}
            >
              {theme.levels.map((level) => (
                <MenuRadioItem key={level} value={level} closeOnClick>
                  {LEVELS[level].label}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </Menu>
        )}
        {a11y && (
          <DisplayPanel
            align="end"
            trigger={
              <button type="button" className="docs-header-icon-btn" aria-label={messages.display}>
                <AccessibilityIcon size="md" />
              </button>
            }
          />
        )}
      </div>
    </header>
  );
}
