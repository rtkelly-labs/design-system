import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexShell, ShellPage, ShellPageTitle, ShellPanel, useIndexShell } from './IndexShell';
import type { IndexShellGroup, IndexShellProps } from './IndexShell';
import { LinkProvider } from './LinkProvider';

const GROUPS: IndexShellGroup[] = [
  {
    label: 'Work',
    items: [
      { id: 'inbox', label: 'Inbox', href: '/inbox', note: '3 waiting', keywords: 'triage requests' },
      { id: 'jobs', label: 'Jobs', href: '/jobs', keywords: 'schedule' },
    ],
  },
  { label: 'Machine', items: [{ id: 'estate', label: 'Estate', href: '/estate' }] },
  { label: 'Repositories', searchOnly: true, items: [{ id: 'repo-rig', label: 'rig', href: '/rig' }] },
];

const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

// jsdom ships no `matchMedia`.
function mockPointer(touch: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (media: string) => ({
      matches: media.includes('coarse') && touch,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
}

beforeEach(() => mockPointer(false));
afterEach(() => {
  if (originalMatchMedia) Object.defineProperty(window, 'matchMedia', originalMatchMedia);
  else Reflect.deleteProperty(window, 'matchMedia');
});

function renderShell(props: Partial<IndexShellProps> = {}) {
  return render(
    <IndexShell label="Menu" groups={GROUPS} activeId="jobs" {...props}>
      {props.children ?? <ShellPage title="Jobs">Page body</ShellPage>}
    </IndexShell>,
  );
}

const corner = () => screen.getByRole('button', { name: /^Menu/ });
const mark = () => corner().firstElementChild!;
const searchRow = () => slot('index-shell-search').parentElement!;
const field = () => screen.getByRole('textbox', { name: 'Search Menu' });
const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`) as HTMLElement;
const entry = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="index-shell-item"]')].find((el) => el.textContent?.startsWith(label));

/** Gives the element that scrolls a window shorter than its content, and puts each group's heading at a height in it. */
function cutAt(scroller: HTMLElement, { window: room, content, headings }: { window: number; content: number; headings: readonly number[] }) {
  Object.defineProperties(scroller, {
    clientHeight: { configurable: true, value: room },
    scrollHeight: { configurable: true, value: content },
  });
  scroller.getBoundingClientRect = () => new DOMRect(0, 0, 300, room);
  scroller.querySelectorAll<HTMLElement>('[data-slot="index-shell-group"]').forEach((one, i) => {
    one.getBoundingClientRect = () => new DOMRect(0, headings[i]! - scroller.scrollTop, 100, 20);
  });
  fireEvent.scroll(scroller);
}

describe('an index longer than its window', () => {
  const more = () => slot('index-shell-more');

  it('says there is more, and names the groups that are out of view', () => {
    renderShell({ defaultOpen: true });
    expect(more()).toBeNull();
    cutAt(slot('index-shell-nav'), { window: 200, content: 400, headings: [30, 230] });
    expect(more().getAttribute('aria-label')).toBe('More below: Machine');
    expect(more().textContent).toBe('Machine');
  });

  it('says only that there is more when the last group is the one that is cut', () => {
    renderShell({ defaultOpen: true });
    cutAt(slot('index-shell-nav'), { window: 200, content: 400, headings: [30, 90] });
    expect(more().getAttribute('aria-label')).toBe('More below');
  });

  it('does not name a group whose heading is still partly in view', () => {
    renderShell({ defaultOpen: true });
    cutAt(slot('index-shell-nav'), { window: 200, content: 400, headings: [30, 190] });
    expect(more().getAttribute('aria-label')).toBe('More below');
  });

  it('is gone at the end, with only the padding out of view', () => {
    renderShell({ defaultOpen: true });
    const nav = slot('index-shell-nav');
    cutAt(nav, { window: 200, content: 400, headings: [30, 230] });
    nav.scrollTop = 180;
    fireEvent.scroll(nav);
    expect(more()).toBeNull();
  });

  it('moves on when it is pressed, and is not on the way of the Tab key', () => {
    renderShell({ defaultOpen: true });
    const nav = slot('index-shell-nav');
    nav.scrollBy = vi.fn();
    cutAt(nav, { window: 200, content: 400, headings: [30, 230] });
    expect(more().tabIndex).toBe(-1);
    fireEvent.click(more());
    expect(nav.scrollBy).toHaveBeenCalledWith({ top: 160 });
  });

  it('follows a section as well', () => {
    renderShell({
      defaultOpen: true,
      activeId: 'one',
      groups: [{ label: 'Work', items: [{ id: 'queue', label: 'Queue', items: [{ id: 'one', label: 'One', href: '/one' }] }] }],
    });
    cutAt(slot('index-shell-landing'), { window: 200, content: 400, headings: [] });
    expect(more().getAttribute('aria-label')).toBe('More below');
  });
});

describe('IndexShell', () => {
  it('names the corner for the index and the page being shown', () => {
    renderShell();
    expect(corner().getAttribute('aria-label')).toBe('Menu, Jobs');
    expect(corner().getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(corner().getAttribute('aria-controls')!)).toBe(slot('index-shell-index'));
  });

  it('opens from the corner: the page goes inert, the field takes focus, and closing gives it back', () => {
    const onOpenChange = vi.fn();
    renderShell({ onOpenChange });
    expect(slot('index-shell-sheet').hasAttribute('inert')).toBe(false);

    fireEvent.click(corner());
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(slot('index-shell-sheet').hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(field());

    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(slot('index-shell-sheet').hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(corner());
  });

  // It stays visible while it slides shut, and focus given to it then is lost when it hides.
  it('is inert whenever it is closed, so Tab cannot follow it as it closes', () => {
    renderShell();
    const index = slot('index-shell-index');
    expect(index.hasAttribute('inert')).toBe(true);
    fireEvent.click(corner());
    expect(index.hasAttribute('inert')).toBe(false);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(index.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(corner());
  });

  it('leaves focus alone on first render when closed', () => {
    renderShell();
    expect(document.activeElement).toBe(document.body);
  });

  it('keeps focus on the corner on a touch screen, so no keyboard covers the index', () => {
    mockPointer(true);
    renderShell();
    fireEvent.click(corner());
    expect(document.activeElement).toBe(corner());
  });

  it('closes on a press on the page, which is out of the tab order', () => {
    renderShell({ defaultOpen: true });
    const back = slot('index-shell-back');
    expect(back.tabIndex).toBe(-1);
    fireEvent.click(back);
    expect(slot('index-shell-back')).toBeNull();
    expect(corner().getAttribute('aria-expanded')).toBe('false');
  });

  it('toggles on Ctrl+K, and not when the shortcut is off, modified or already handled', () => {
    const { unmount } = renderShell();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(window, { key: 'k' });
    expect(corner().getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(corner().getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(corner().getAttribute('aria-expanded')).toBe('false');
    unmount();

    renderShell({ shortcut: false });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(corner().getAttribute('aria-expanded')).toBe('false');
    expect(corner().hasAttribute('aria-keyshortcuts')).toBe(false);
  });

  it('does not open from the shortcut behind a dialog', () => {
    render(
      <div aria-hidden="true">
        <IndexShell label="Menu" groups={GROUPS}>
          <ShellPage title="Jobs">Body</ShellPage>
        </IndexShell>
      </div>,
    );
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(slot('index-shell-corner').getAttribute('aria-expanded')).toBe('false');
  });

  it('does what it is told when controlled', () => {
    const onOpenChange = vi.fn();
    renderShell({ open: false, onOpenChange });
    fireEvent.click(corner());
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(corner().getAttribute('aria-expanded')).toBe('false');
  });

  it('lists every group but a search-only one, and marks the current page', () => {
    renderShell({ defaultOpen: true });
    const nav = screen.getByRole('navigation', { name: 'Menu' });
    expect(within(nav).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Work', 'Machine']);
    expect(entry('Jobs')?.getAttribute('aria-current')).toBe('page');
    expect(entry('Inbox')?.hasAttribute('aria-current')).toBe(false);
    expect(entry('Inbox')?.textContent).toContain('3 waiting');
  });

  it('finds by label anywhere, and by the start of a word in the group or keywords', () => {
    renderShell({ defaultOpen: true });
    const found = () => [...document.querySelectorAll('[data-slot="index-shell-item"]:not([tabindex="-1"])')]
      .map((el) => el.querySelector('[data-shape]')?.textContent);
    const type = (value: string) => fireEvent.change(field(), { target: { value } });

    type('ob');
    expect(found()).toEqual(['Jobs']);
    type('sched');
    expect(found()).toEqual(['Jobs']);
    // Not Inbox, whose keywords hold "requests".
    type('est');
    expect(found()).toEqual(['Estate']);
    type('repo');
    expect(found()).toEqual(['rig']);
    type('work tri');
    expect(found()).toEqual(['Inbox']);
    // Nothing leaves the list; what does not match is dimmed and skipped.
    expect(entry('Jobs')).toBeTruthy();
  });

  it('says so when nothing matches, and Enter then does nothing', () => {
    renderShell({ defaultOpen: true });
    fireEvent.change(field(), { target: { value: 'zzz' } });
    expect(screen.getByRole('status').textContent).toBe('Nothing matches “zzz”.');
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(corner().getAttribute('aria-expanded')).toBe('true');
  });

  it('opens the first match on Enter and closes, and starts the next search empty', () => {
    const visited: string[] = [];
    render(
      <LinkProvider
        component={({ href, onClick, ...rest }) => (
          // eslint-disable-next-line jsx-a11y/anchor-has-content
          <a href={href} {...rest} onClick={(event) => { event.preventDefault(); visited.push(href); onClick?.(event); }} />
        )}
      >
        <IndexShell label="Menu" groups={GROUPS} defaultOpen>
          <ShellPage title="Jobs">Body</ShellPage>
        </IndexShell>
      </LinkProvider>,
    );
    fireEvent.change(field(), { target: { value: 'estate' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(visited).toEqual(['/estate']);
    expect(corner().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(corner());
    expect((field() as HTMLInputElement).value).toBe('');
  });

  it('has already dropped the last search when the field takes focus', () => {
    renderShell();
    fireEvent.click(corner());
    fireEvent.change(field(), { target: { value: 'jobs' } });
    fireEvent.click(corner());
    let atFocus: string | undefined;
    field().addEventListener('focus', () => { atFocus = (field() as HTMLInputElement).value; });
    fireEvent.click(corner());
    expect(atFocus).toBe('');
  });

  it('walks the entries with the arrows and returns to the field', () => {
    renderShell({ defaultOpen: true });
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(entry('Inbox'));
    fireEvent.keyDown(entry('Inbox')!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(entry('Jobs'));
    fireEvent.keyDown(entry('Jobs')!, { key: 'ArrowUp' });
    fireEvent.keyDown(entry('Inbox')!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(field());
  });

  it('stays open when a link is opened in another tab, and closes when the page changes', () => {
    const { rerender } = renderShell({ defaultOpen: true });
    fireEvent.click(entry('Inbox')!, { ctrlKey: true });
    expect(corner().getAttribute('aria-expanded')).toBe('true');
    act(() => rerender(
      <IndexShell label="Menu" groups={GROUPS} activeId="inbox" defaultOpen>
        <ShellPage title="Inbox">Body</ShellPage>
      </IndexShell>,
    ));
    expect(corner().getAttribute('aria-expanded')).toBe('false');
  });

  it('colours the top bar of its mark for the group you are in, and leaves it plain when you are in none', () => {
    const coloured = (activeId: string) => {
      const { unmount } = renderShell({ activeId });
      const lead = /lead\]\]:text-accent-(\w+)/.exec(mark().getAttribute('class') ?? '')?.[1];
      unmount();
      return lead;
    };
    expect(coloured('jobs')).toBe('primary');
    expect(coloured('estate')).toBe('secondary');
    expect(coloured('nowhere')).toBeUndefined();
  });

  it('gives each group an accent in turn, unless it has its own, and the corner the current one', () => {
    const groups = GROUPS.map((group, index) => (index === 1 ? { ...group, accent: 'tertiary' as const } : group));
    const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => /border-accent-(\w+)/.exec(h.className)?.[1]);
    const { unmount } = renderShell({ defaultOpen: true });
    expect(headings()).toEqual(['primary', 'secondary']);
    expect(searchRow().className).toContain('border-accent-primary');
    unmount();
    renderShell({ defaultOpen: true, groups, activeId: 'estate' });
    expect(headings()).toEqual(['primary', 'tertiary']);
    expect(searchRow().className).toContain('border-accent-tertiary');
  });

  it('rings what has focus in the colour of its group, and never in another', () => {
    renderShell({ defaultOpen: true, activeId: 'estate' });
    const rings = (el: Element) => [...(el.getAttribute('class') ?? '').matchAll(/(?:^|\s)outline-accent-(\w+)!/g)].map((found) => found[1]);
    const all = [...document.querySelectorAll('[data-slot="index-shell-item"]')];
    expect(rings(corner())).toEqual(['secondary']);
    expect([...new Set(all.map((el) => rings(el).join()))]).toEqual(['primary', 'secondary']);
    // The field has the row's line in place of a ring. A forced palette draws the clear outline.
    expect(slot('index-shell-search').className).toContain('focus-visible:outline-transparent!');
    expect(searchRow().className).toContain('has-focus-visible:border-accent-secondary');
  });

  it('fills a note that has an intent, and leaves the rest as text', () => {
    const [work] = GROUPS;
    renderShell({
      defaultOpen: true,
      groups: [{ ...work, items: [work.items[0], { ...work.items[1], note: '1 failed', noteIntent: 'danger' }] }],
    });
    expect(screen.getByText('1 failed').className).toContain('bg-intent-danger');
    expect(screen.getByText('3 waiting').className).not.toContain('bg-');
  });

  describe('what every entry shows', () => {
    const Icon = ({ className }: { className?: string }) => <svg data-testid="icon" className={className} />;
    const [work, machine] = GROUPS;
    const groups: IndexShellGroup[] = [
      { ...work, items: [{ ...work.items[0], icon: Icon, description: 'What came in' }, work.items[1]] },
      machine,
    ];
    const details = () => [...document.querySelectorAll('[data-slot="index-shell-detail"]')].map((el) => el.textContent);

    it('is the status alone unless the shell says otherwise', () => {
      renderShell({ defaultOpen: true, groups });
      expect(details()).toEqual(['3 waiting']);
      expect(screen.queryByTestId('icon')).toBeNull();
      expect(screen.queryByText('What came in')).toBeNull();
    });

    it('is what `show` lists, with the icon column kept by an entry that has none', () => {
      renderShell({ defaultOpen: true, groups, show: ['icon', 'description'] });
      expect(details()).toEqual([]);
      expect(screen.getAllByTestId('icon')).toHaveLength(1);
      expect(screen.getByText('What came in')).toBeTruthy();
      expect(entry('Jobs')?.querySelector('[aria-hidden="true"]')).toBeTruthy();
    });

    it('is one function for every entry when there is one, in place of the status', () => {
      renderShell({ defaultOpen: true, groups, renderDetail: (item) => (item.id === 'estate' ? null : item.id.toUpperCase()) });
      expect(details()).toEqual(['INBOX', 'JOBS']);
    });

    it('is not what search is limited to', () => {
      renderShell({ defaultOpen: true, groups, show: [] });
      fireEvent.change(field(), { target: { value: 'came' } });
      expect(entry('Inbox')?.tabIndex).toBe(0);
      expect(entry('Jobs')?.tabIndex).toBe(-1);
    });
  });

  describe('sections', () => {
    const [work, machine] = GROUPS;
    const groups: IndexShellGroup[] = [
      work,
      {
        ...machine,
        items: [
          ...machine.items,
          {
            id: 'presses',
            label: 'Presses',
            href: '/presses',
            items: [
              { id: 'queue', label: 'Queue', href: '/queue' },
              { id: 'repairs', label: 'Repairs', href: '/repairs', note: '1 stopped', noteIntent: 'danger' },
            ],
            overview: <p>Two running</p>,
          },
        ],
      },
    ];
    const step = () => fireEvent.click(screen.getByRole('button', { name: /^Presses/ }));

    it('steps into a landing page with its title, its pages and its overview, and back', () => {
      renderShell({ defaultOpen: true, groups });
      expect(entry('Queue')).toBeUndefined();
      step();
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Presses' }));
      expect(within(screen.getByRole('navigation', { name: 'Presses' })).getAllByRole('link').map((a) => a.getAttribute('href')))
        .toEqual(['/presses', '/queue', '/repairs']);
      expect(screen.getByText('Two running')).toBeTruthy();
      expect(entry('Inbox')).toBeUndefined();

      fireEvent.click(screen.getByRole('button', { name: 'Machine' }));
      expect(entry('Inbox')).toBeTruthy();
      expect(document.activeElement).toBe(entry('Presses'));
    });

    it('needs no page of its own', () => {
      renderShell({
        defaultOpen: true,
        groups: [{ label: 'Machine', items: [{ id: 'floor', label: 'Floor', overview: (accent) => `Quiet today, in ${accent}` }] }],
      });
      fireEvent.click(screen.getByRole('button', { name: 'Floor' }));
      expect(screen.getByRole('heading', { name: 'Floor' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Floor' })).toBeNull();
      expect(document.body.textContent).toContain('Quiet today, in primary');
    });

    it('shows what needs acting on inside it, until it has a note of its own', () => {
      const { unmount } = renderShell({ defaultOpen: true, groups });
      expect(entry('Presses')?.textContent).toContain('1 stopped');
      unmount();
      const own = groups.map((g) => ({ ...g, items: g.items.map((i) => (i.id === 'presses' ? { ...i, note: 'Busy' } : i)) }));
      renderShell({ defaultOpen: true, groups: own });
      expect(entry('Presses')?.textContent).toContain('Busy');
      expect(entry('Presses')?.textContent).not.toContain('1 stopped');
    });

    it('is where you are when one of its pages is, in name and colour', () => {
      renderShell({ defaultOpen: true, groups, activeId: 'queue' });
      expect(corner().getAttribute('aria-label')).toBe('Menu, Queue');
      expect(searchRow().className).toContain('border-accent-secondary');
      // The index opens in the section, on its page.
      expect(entry('Queue')?.getAttribute('aria-current')).toBe('page');
      fireEvent.click(screen.getByRole('button', { name: 'Machine' }));
      expect(entry('Presses')?.getAttribute('aria-current')).toBe('true');
    });

    it('gives up its pages to a search, from inside it as well', () => {
      renderShell({ defaultOpen: true, groups });
      const found = () => [...document.querySelectorAll('[data-slot="index-shell-item"]:not([tabindex="-1"])')]
        .map((el) => el.querySelector('[data-shape]')?.textContent);
      const type = (value: string) => fireEvent.change(field(), { target: { value } });
      step();
      type('repair');
      expect(found()).toEqual(['Repairs']);
      type('presses queue');
      expect(found()).toEqual(['Queue']);
      type('machine queue');
      expect(found()).toEqual(['Queue']);
      type('machine presses');
      expect(found()).toEqual(['Presses']);
      type('presses');
      expect(found()).toEqual(['Presses']);
      fireEvent.keyDown(field(), { key: 'Enter' });
      expect(screen.getByRole('navigation', { name: 'Presses' })).toBeTruthy();
      expect((field() as HTMLInputElement).value).toBe('');
    });

    it('goes back to the search it was found by, which a search-only one needs to be there', () => {
      renderShell({ defaultOpen: true, groups: groups.map((group) => ({ ...group, searchOnly: true })) });
      fireEvent.change(field(), { target: { value: 'presses' } });
      step();
      expect((field() as HTMLInputElement).value).toBe('');
      fireEvent.click(screen.getByRole('button', { name: 'Machine' }));
      expect((field() as HTMLInputElement).value).toBe('presses');
      expect(document.activeElement).toBe(entry('Presses'));
    });

    it('is left behind when the index closes', () => {
      renderShell({ defaultOpen: true, groups });
      step();
      fireEvent.keyDown(window, { key: 'Escape' });
      fireEvent.click(corner());
      expect(entry('Inbox')).toBeTruthy();
      expect(document.activeElement).toBe(field());
    });
  });

  describe('the data decides the form', () => {
    const page = (label: string, more = {}) => ({ id: label, label, href: `/${label}`, ...more });
    const service = (region: string, label: string) => ({
      id: `${region} ${label}`,
      label,
      items: [{ id: `${region} ${label} logs`, label: 'Logs', href: '#' }, { id: `${region} ${label} alerts`, label: 'Alerts', href: '#' }],
    });
    const deep: IndexShellGroup[] = [{
      label: 'Estate',
      items: [
        page('Map'),
        { id: 'west', label: 'West', items: [service('west', 'Checkout'), service('west', 'Search')] },
        { id: 'east', label: 'East', items: [service('east', 'Checkout')] },
      ],
    }];
    const big: IndexShellGroup[] = [{
      label: 'Kit',
      items: [
        page('Overview'),
        {
          id: 'components',
          label: 'Components',
          href: '/components',
          groups: [
            { label: 'Forms', items: [page('Button', { preview: [{ label: 'Plain', content: <i>plain</i> }, { label: 'Primary', content: <i>primary</i> }] }), page('Input')] },
            { label: 'Data', items: [page('Table', { preview: <b>a table</b>, description: 'Rows and columns' }), page('Chart')] },
          ],
        },
      ],
    }];
    const key = (name: string) => fireEvent.keyDown(document.activeElement!, { key: name });
    const focused = () => document.activeElement?.querySelector('[data-shape]')?.textContent ?? document.activeElement?.getAttribute('data-part');
    const preview = () => document.querySelector('[data-slot="index-shell-preview"]');
    const heading = () => screen.getByRole('heading', { level: 2 }).textContent;
    afterEach(() => vi.useRealTimers());

    it('steps into a section in a section, and back one at a time to where each step was made', () => {
      renderShell({ defaultOpen: true, groups: deep });
      fireEvent.click(entry('West')!);
      fireEvent.click(entry('Search')!);
      expect(heading()).toBe('Search');
      fireEvent.click(screen.getByRole('button', { name: 'West' }));
      expect(focused()).toBe('Search');
      fireEvent.click(screen.getByRole('button', { name: 'Estate' }));
      expect(focused()).toBe('West');
    });

    it('opens where you are, however deep, and can be walked out of', () => {
      renderShell({ groups: deep, activeId: 'east Checkout logs' });
      fireEvent.click(corner());
      expect(heading()).toBe('Checkout');
      expect(document.activeElement).toBe(field());
      key('ArrowDown');
      expect(focused()).toBe('Logs');
      key('ArrowLeft');
      expect([heading(), focused()]).toEqual(['East', 'Checkout']);
      key('ArrowLeft');
      expect(focused()).toBe('East');
      key('ArrowRight');
      expect(heading()).toBe('East');
    });

    it('finds a page by the names it is under, and says which one it is', () => {
      renderShell({ defaultOpen: true, groups: deep });
      const found = () => [...document.querySelectorAll('[data-slot="index-shell-item"]:not([tabindex="-1"])')].map((el) => el.textContent);
      fireEvent.change(field(), { target: { value: 'logs' } });
      expect(found()).toEqual(['LogsCheckout', 'LogsSearch', 'LogsCheckout']);
      fireEvent.change(field(), { target: { value: 'west checkout logs' } });
      expect(found()).toEqual(['LogsCheckout']);
      fireEvent.change(field(), { target: { value: '' } });
      expect(entry('Map')).toBeTruthy();
    });

    it('goes first to what is called what was typed, and not to what only mentions it', () => {
      renderShell({
        defaultOpen: true,
        groups: [{ label: 'Kit', items: [page('Overview', { keywords: 'table' }), page('Table row'), { id: 't', label: 'Table', items: [page('Inside')] }] }],
      });
      fireEvent.change(field(), { target: { value: 'table' } });
      fireEvent.keyDown(field(), { key: 'Enter' });
      expect(entry('Inside')).toBeTruthy();
    });

    it('lists the parts of a section with the pages of one beside them, starting with yours', () => {
      renderShell({ defaultOpen: true, groups: big, activeId: 'Table' });
      expect(screen.getAllByRole('tab').map((tab) => [tab.textContent, tab.ariaSelected])).toEqual([['Forms2', 'false'], ['Data2', 'true']]);
      expect(within(screen.getByRole('tabpanel', { name: /Data/ })).getAllByRole('link').map((a) => a.textContent)).toEqual(['Table', 'Chart']);
      fireEvent.click(screen.getByRole('tab', { name: /Forms/ }));
      expect(within(screen.getByRole('tabpanel', { name: /Forms/ })).getAllByRole('link').map((a) => a.textContent)).toEqual(['Button', 'Input']);
    });

    it('keeps `items` beside `groups`, before them', () => {
      renderShell({ defaultOpen: true, groups: [{ label: 'Kit', items: [{ id: 'c', label: 'All', items: [page('Start')], groups: [{ label: 'Forms', items: [page('Input')] }] }] }] });
      fireEvent.click(entry('All')!);
      expect(entry('Start')).toBeTruthy();
      expect(entry('Input')).toBeTruthy();
    });

    it('goes in with right and out with left: part, page, preview', () => {
      renderShell({ defaultOpen: true, groups: big, activeId: 'Table' });
      field().focus();
      key('ArrowDown');
      expect(focused()).toBe('Table');
      key('ArrowLeft');
      expect(focused()).toBe('Data');
      key('ArrowUp');
      expect(focused()).toBe('Forms');
      key('ArrowRight');
      expect([focused(), preview()?.textContent]).toEqual(['Button', 'plainPlain1 of 2Button']);
      key('ArrowRight');
      expect([focused(), preview()?.textContent]).toEqual(['Button', 'primaryPrimary2 of 2Button']);
      key('ArrowRight');
      expect(preview()?.textContent).toContain('2 of 2');
      key('ArrowLeft');
      expect(preview()?.textContent).toContain('1 of 2');
      key('ArrowLeft');
      expect(focused()).toBe('Forms');
      key('ArrowLeft');
      expect(focused()).toBe('Components');
    });

    it('comes back out of a section to the part it was in', () => {
      const charts = { id: 'charts', label: 'Charts', items: [page('Bar')] };
      renderShell({ defaultOpen: true, groups: [{ label: 'Kit', items: [{ id: 'c', label: 'All', groups: [{ label: 'Forms', items: [page('Input')] }, { label: 'Data', items: [charts] }] }] }] });
      fireEvent.click(entry('All')!);
      fireEvent.click(screen.getByRole('tab', { name: /Data/ }));
      fireEvent.click(entry('Charts')!);
      expect(heading()).toBe('Charts');
      entry('Bar')!.focus();
      key('ArrowLeft');
      expect([screen.getByRole('tab', { selected: true }).textContent, focused()]).toEqual(['Data1', 'Charts']);
    });

    it('walks to either end, and from the first entry back to the field', () => {
      renderShell({ defaultOpen: true, groups: deep });
      field().focus();
      key('ArrowDown');
      key('End');
      expect(focused()).toBe('East');
      key('ArrowDown');
      expect(focused()).toBe('East');
      key('Home');
      expect(focused()).toBe('Map');
      key('ArrowUp');
      expect(document.activeElement).toBe(field());
    });

    it('previews your page, then whatever the pointer rests on', () => {
      vi.useFakeTimers();
      renderShell({ defaultOpen: true, groups: big, activeId: 'Table' });
      expect(preview()?.textContent).toBe('a tableTableRows and columns');
      fireEvent.click(screen.getByRole('tab', { name: /Forms/ }));
      expect(preview()?.textContent).toContain('Button');
      fireEvent.mouseEnter(entry('Input')!);
      expect(preview()?.textContent).toContain('Button');
      act(() => void vi.advanceTimersByTime(100));
      expect(preview()?.textContent).toBe('Input');
      fireEvent.mouseEnter(entry('Button')!);
      fireEvent.mouseLeave(entry('Button')!);
      act(() => void vi.advanceTimersByTime(100));
      expect(preview()?.textContent).toBe('Input');
    });

    it('steps through previews by pointer, round to the first, and keeps what is in one out of reach', () => {
      renderShell({ defaultOpen: true, groups: big, activeId: 'Button' });
      const next = screen.getByRole('button', { name: 'Next preview' });
      expect(next.tabIndex).toBe(-1);
      expect(screen.getByText('plain').closest('[inert]')).toBeTruthy();
      fireEvent.click(next);
      expect(screen.getByText('primary')).toBeTruthy();
      fireEvent.click(next);
      expect(screen.getByText('plain')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Previous preview' }));
      expect(screen.getByText('primary')).toBeTruthy();
    });

    it('previews the first match of a search, and has no panel when nothing listed has a preview', () => {
      renderShell({ defaultOpen: true, groups: big });
      expect(preview()).toBeNull();
      fireEvent.change(field(), { target: { value: 'table' } });
      expect(preview()?.textContent).toContain('a table');
      fireEvent.change(field(), { target: { value: 'input' } });
      expect(preview()).toBeNull();
    });

    it('mounts a preview only once the index is open, and lets it go after it has closed', () => {
      vi.useFakeTimers();
      const mounted = vi.fn();
      const Costly = () => {
        useEffect(() => {
          mounted();
        }, []);
        return <i>costly</i>;
      };
      renderShell({ groups: [{ label: 'Kit', items: [page('Table', { preview: <Costly /> })] }] });
      expect([preview(), mounted.mock.calls.length]).toEqual([null, 0]);
      fireEvent.click(corner());
      expect([preview()?.textContent, mounted.mock.calls.length]).toEqual(['costlyTable', 1]);
      fireEvent.click(corner());
      // The page slides back over it first.
      expect(preview()).toBeTruthy();
      act(() => vi.advanceTimersByTime(300));
      expect(preview()).toBeNull();
    });

    describe('where a panel has no room', () => {
      const tiles = () => [...document.querySelectorAll<HTMLElement>('[data-slot="index-shell-picture"]')];
      const touch = (where: string) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes(where) }));
      afterEach(() => vi.unstubAllGlobals());

      it.each(['(width < 48rem)', '(hover: none)'])('puts the previews on the entries: %s', (where) => {
        touch(where);
        renderShell({ defaultOpen: true, groups: big, activeId: 'Table' });
        expect(preview()).toBeNull();
        expect(tiles().map((tile) => tile.textContent)).toEqual(['Tablea table', 'ChartC']);
        // Looked at and not used, and no part of the name or of the link.
        const art = screen.getByText('a table');
        expect(art.closest('[inert]')).toBeTruthy();
        expect(art.closest('a')).toBeNull();
        expect(screen.getByRole('link', { name: 'Table' }).getAttribute('aria-current')).toBe('page');
      });

      it('draws the first of several, and leaves a list with none as a list', () => {
        touch('(hover: none)');
        renderShell({ defaultOpen: true, groups: big, activeId: 'Button' });
        expect(tiles().map((tile) => tile.textContent)).toEqual(['Buttonplain', 'InputI']);
        fireEvent.click(screen.getByRole('button', { name: 'Kit' }));
        expect(tiles()).toEqual([]);
        expect(entry('Overview')).toBeTruthy();
      });

      it('draws them for what a search finds, and says where each is', () => {
        touch('(hover: none)');
        renderShell({ defaultOpen: true, groups: big });
        fireEvent.change(field(), { target: { value: 'table' } });
        expect(tiles().map((tile) => tile.textContent)).toEqual(['TableDataa table']);
      });

      it('draws nothing until the index is open', () => {
        touch('(hover: none)');
        renderShell({ groups: [{ label: 'Kit', items: [page('Table', { preview: <b>a table</b> })] }] });
        expect(tiles()).toEqual([]);
        fireEvent.click(corner());
        expect(tiles()).toHaveLength(1);
      });

      it('moves along a row with left and right, comes out from its start, and goes in to a section', () => {
        touch('(hover: none)');
        renderShell({ defaultOpen: true, groups: big, activeId: 'Button' });
        field().focus();
        key('ArrowDown');
        expect(focused()).toBe('Button');
        key('ArrowRight');
        expect(focused()).toBe('Input');
        key('ArrowLeft');
        expect(focused()).toBe('Button');
        key('ArrowLeft');
        expect(focused()).toBe('Forms');
        cleanup();
        renderShell({ defaultOpen: true, groups: [{ label: 'Kit', items: [{ id: 'more', label: 'More', items: [page('Inner')] }, page('Table', { preview: <b>a table</b> })] }] });
        field().focus();
        key('ArrowDown');
        key('ArrowRight');
        expect(heading()).toBe('More');
      });
    });

    describe('in a narrow index', () => {
      beforeEach(() => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('width') })));
      afterEach(() => vi.unstubAllGlobals());
      const hidden = (role: string) => screen.getByRole(role, { hidden: true }).className.includes('max-sm:hidden');

      it('shows the parts, then the pages of one, then the parts again', () => {
        renderShell({ defaultOpen: true, groups: big });
        fireEvent.click(entry('Components')!);
        expect([hidden('tablist'), hidden('tabpanel')]).toEqual([false, true]);
        fireEvent.click(screen.getByRole('tab', { name: /Data/ }));
        expect([hidden('tablist'), hidden('tabpanel'), focused()]).toEqual([true, false, 'Table']);
        fireEvent.click(screen.getByRole('button', { name: 'Components' }));
        expect([hidden('tablist'), hidden('tabpanel'), focused()]).toEqual([false, true, 'Data']);
      });

      it('goes into a part with right, though its pages are not showing yet', () => {
        const proto = HTMLElement.prototype as { checkVisibility?: () => boolean };
        proto.checkVisibility = function visible(this: HTMLElement) {
          return this.closest('.max-sm\\:hidden') === null;
        };
        try {
          renderShell({ defaultOpen: true, groups: big });
          fireEvent.click(entry('Components')!);
          screen.getByRole('tab', { name: /Data/ }).focus();
          key('ArrowRight');
          expect([hidden('tablist'), hidden('tabpanel'), focused()]).toEqual([true, false, 'Table']);
        } finally {
          delete proto.checkVisibility;
        }
      });

      it('goes from the field to the parts when no page is showing', () => {
        const proto = HTMLElement.prototype as { checkVisibility?: () => boolean };
        proto.checkVisibility = function visible(this: HTMLElement) {
          return this.closest('.max-sm\\:hidden') === null;
        };
        try {
          // With no page of its own, the section has no link above its parts either.
          renderShell({ defaultOpen: true, groups: [{ label: 'Kit', items: [{ id: 'parts', label: 'Parts', groups: [{ label: 'Forms', items: [page('Input')] }, { label: 'Data', items: [page('Table')] }] }] }] });
          fireEvent.click(entry('Parts')!);
          field().focus();
          key('ArrowDown');
          expect(focused()).toBe('Forms');
        } finally {
          delete proto.checkVisibility;
        }
      });

      it('opens on the pages of your part', () => {
        renderShell({ defaultOpen: true, groups: big, activeId: 'Table' });
        expect([hidden('tablist'), hidden('tabpanel')]).toEqual([true, false]);
      });
    });

    it('is the same for what a page adds', () => {
      const items = [{ id: 'tree', label: 'Tree', groups: big[0].items.flatMap((item) => ('groups' in item && item.groups) || []) }];
      render(<IndexShell label="Menu" groups={GROUPS} defaultOpen><ShellPage title="Kit"><ShellPanel label="This page" items={items}>{null}</ShellPanel></ShellPage></IndexShell>);
      fireEvent.click(entry('Tree')!);
      expect(screen.getAllByRole('tab')).toHaveLength(2);
      expect(preview()).toBeTruthy();
    });
  });

  describe('footer', () => {
    const footer = (onValueChange = vi.fn()) => ({
      defaultOpen: true,
      settings: [{ label: 'Theme', value: 'night', choices: [{ value: 'day', label: 'Day' }, { value: 'night', label: 'Night' }], onValueChange }],
      facts: [{ label: 'Build', value: '0.21.0', detail: <p>Released on Tuesday</p> }, { label: 'User', value: 'Ada' }],
    });
    const bar = () => document.querySelector<HTMLElement>('[data-slot="index-shell-bar"]')!;
    const options = () => document.querySelector<HTMLElement>('[data-slot="index-shell-options"]')!;

    it('has none unless there is something to put in it', () => {
      renderShell({ defaultOpen: true });
      expect(bar()).toBeNull();
      expect(options()).toBeNull();
    });

    it('shows a setting in the bar, opens what it could be, and reports the choice', async () => {
      const onValueChange = vi.fn();
      renderShell(footer(onValueChange));
      fireEvent.click(within(bar()).getByRole('button', { name: 'Theme Night' }));
      expect((await screen.findByRole('menuitemradio', { name: 'Night' })).getAttribute('aria-checked')).toBe('true');
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Day' }));
      expect(onValueChange).toHaveBeenCalledWith('day');
    });

    it('opens a fact only when there is more to say', async () => {
      renderShell(footer());
      expect(within(bar()).queryByRole('button', { name: /Ada/ })).toBeNull();
      expect(bar().textContent).toContain('User Ada');
      fireEvent.click(within(bar()).getByRole('button', { name: 'Build 0.21.0' }));
      expect((await screen.findByRole('dialog', { name: 'Build' })).textContent).toContain('Released on Tuesday');
    });

    it('puts the same settings and facts behind one control for touch', async () => {
      const onValueChange = vi.fn();
      renderShell(footer(onValueChange));
      expect(options().textContent).toBe('Options Night');
      expect(options().className).toContain('lg:[@media(pointer:fine)]:hidden');
      fireEvent.click(options());
      const panel = await screen.findByRole('dialog', { name: 'Options' });
      expect(panel.textContent).toContain('Released on Tuesday');
      expect(panel.textContent).toContain('Ada');
      fireEvent.click(within(panel).getByRole('radio', { name: 'Day' }));
      expect(onValueChange).toHaveBeenCalledWith('day');
    });

    it('has the corner alone when the application asks for it', () => {
      renderShell({ ...footer(), footer: 'corner' });
      expect(bar()).toBeNull();
      expect(options().className).not.toContain('hidden');
    });

    it('shows what needs acting on beside the control', () => {
      renderShell({ ...footer(), facts: [{ label: 'Presses', value: '1 stopped', intent: 'danger' }, { label: 'Queue', value: '4', intent: 'info' }] });
      expect(options().textContent).toContain('1 stopped');
      expect(options().textContent).not.toContain('4');
    });

    it('keeps the index open when Escape closes what the footer opened', async () => {
      renderShell(footer());
      fireEvent.click(within(bar()).getByRole('button', { name: 'Theme Night' }));
      fireEvent.keyDown(await screen.findByRole('menu'), { key: 'Escape' });
      expect(corner().getAttribute('aria-expanded')).toBe('true');
    });
  });

  it('forwards refs, props and classes', () => {
    const ref = createRef<HTMLDivElement>();
    const page = createRef<HTMLElement>();
    renderShell({
      ref,
      id: 'app',
      className: 'h-full',
      children: <ShellPage ref={page} title="Jobs" id="page" className="p-0">Body</ShellPage>,
    } as Partial<IndexShellProps>);
    expect(ref.current?.id).toBe('app');
    expect(ref.current?.className).toContain('h-full');
    expect(ref.current?.className).not.toContain('h-dvh');
    expect(page.current?.id).toBe('page');
  });
});

describe('ShellPage', () => {
  it('is the one main landmark, named by its title, with the count beside the heading', () => {
    renderShell({ children: <ShellPage title="Jobs" count={7} actions={<button type="button">Run</button>}>Body</ShellPage> });
    const main = screen.getByRole('main', { name: 'Jobs' });
    expect(within(main).getByRole('heading', { level: 1 }).textContent).toBe('Jobs7');
    expect(within(main).getByRole('button', { name: 'Run' })).toBeTruthy();
  });

  it('has the icon alone until it is given context, and then a bar holding it', () => {
    const { rerender } = render(<ShellPage title="Trim">Body</ShellPage>);
    expect(screen.getByRole('main').dataset.chrome).toBe('icon');
    expect(slot('shell-page-context')).toBeNull();

    rerender(<ShellPage title="Trim" context="3 selected">Body</ShellPage>);
    expect(screen.getByRole('main').dataset.chrome).toBe('bar');
    expect(slot('shell-page-header').contains(slot('shell-page-context'))).toBe(true);
  });

  it('can be reached by keyboard when its bar scrolls, and is no tab stop when it does not', () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    const { rerender } = render(<ShellPage title="Trim" context="3 selected">Body</ShellPage>);
    expect(slot('shell-page-context').hasAttribute('tabindex')).toBe(false);
    expect(screen.queryByRole('region')).toBeNull();

    wide.mockReturnValue(500);
    rerender(<ShellPage title="Trim" context="3 selected, from two presses">Body</ShellPage>);
    expect(screen.getByRole('region', { name: 'Trim bar' })).toBe(slot('shell-page-context'));
    expect(slot('shell-page-context').tabIndex).toBe(0);
  });

  const panes = (context?: string) => (
    <ShellPage title="Proofs" count={5} layout="panes" titlePlacement="content" context={context}>
      <ShellPageTitle />
    </ShellPage>
  );

  // jsdom applies no stylesheet, so which title shows is read from the classes that decide it.
  it('shows the title in the content at desktop width and in the bar below it', () => {
    render(panes());
    expect(slot('shell-page-title').textContent).toBe('Proofs5');
    expect(slot('shell-page-title').className).toContain('max-lg:hidden');
    expect(slot('shell-page-header').className).toContain('lg:hidden');
  });

  it('keeps the title in the bar, and only there, once the page has context', () => {
    render(panes('Filtered'));
    expect(slot('shell-page-title')).toBeNull();
    expect(slot('shell-page-header').className).not.toContain('lg:hidden');
  });

  it('renders no title outside a page', () => {
    const { container } = render(<ShellPageTitle />);
    expect(container.childElementCount).toBe(0);
  });
});

describe('ShellPanel', () => {
  const headings = () => [...document.querySelectorAll('[data-slot="index-shell-group"]')].map((el) => el.textContent);

  it('adds what the page gives it to the top of the index, for as long as the page is there', () => {
    const page = (panel: boolean) => (
      <IndexShell label="Menu" groups={GROUPS} activeId="estate" defaultOpen>
        <ShellPage title="Estate">
          {panel && <ShellPanel label="This machine" items={[{ id: 'logs', label: 'Logs', href: '#logs' }]} />}
          Page body
        </ShellPage>
      </IndexShell>
    );
    const { rerender } = render(page(true));
    expect(headings()).toEqual(['This machine', 'Work', 'Machine']);
    expect(entry('Logs')?.getAttribute('href')).toBe('#logs');
    // The current group's colour, which here is not the first's.
    expect(slot('index-shell-group').className).toContain('border-accent-secondary');
    rerender(page(false));
    expect(headings()).toEqual(['Work', 'Machine']);
  });

  it('runs an action once the page can take focus again', () => {
    renderShell({
      defaultOpen: true,
      children: (
        <ShellPage title="Jobs">
          <button type="button" id="run">Run</button>
          <ShellPanel label="This job" items={[{ id: 'go', label: 'Go to run', onSelect: () => {
            expect(slot('index-shell-sheet').hasAttribute('inert')).toBe(false);
            document.getElementById('run')?.focus();
          } }]} />
        </ShellPage>
      ),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Go to run' }));
    expect(corner().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement?.id).toBe('run');
  });

  it('holds an action until a controlled shell has closed, then runs it once', () => {
    // It returns a promise, which React must not be handed as a cleanup.
    const onSelect = vi.fn(async () => {});
    const shell = (open: boolean) => (
      <IndexShell label="Menu" groups={GROUPS} activeId="jobs" open={open}>
        <ShellPage title="Jobs"><ShellPanel label="This job" items={[{ id: 'again', label: 'Run again', onSelect }]} /></ShellPage>
      </IndexShell>
    );
    const { rerender, unmount } = render(shell(true));
    fireEvent.click(entry('Run again') as HTMLElement);
    expect(onSelect).not.toHaveBeenCalled();
    rerender(shell(false));
    expect(onSelect).toHaveBeenCalledTimes(1);
    rerender(shell(true));
    rerender(shell(false));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(() => unmount()).not.toThrow();
  });

  it('is searched with everything else', () => {
    const onSelect = vi.fn();
    renderShell({
      defaultOpen: true,
      children: <ShellPage title="Jobs"><ShellPanel label="This job" items={[{ id: 'again', label: 'Run again', keywords: 'retry', onSelect }]} /></ShellPage>,
    });
    fireEvent.change(field(), { target: { value: 'retry' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('follows the page as it changes, and keeps its place', () => {
    function Page() {
      const [count, setCount] = useState(1);
      return (
        <ShellPage title="Jobs">
          <ShellPanel label={`First ${count}`} items={[{ id: 'more', label: 'More', onSelect: () => setCount(count + 1) }]} />
          <ShellPanel label="Second">{`Seen ${count}`}</ShellPanel>
        </ShellPage>
      );
    }
    renderShell({ defaultOpen: true, children: <Page /> });
    fireEvent.click(entry('More') as HTMLElement);
    expect(headings().slice(0, 2)).toEqual(['First 2', 'Second']);
    expect(slot('shell-panel').textContent).toBe('Seen 2');
  });

  it('draws content in the index that can put the index away', () => {
    function Close() {
      const shell = useIndexShell();
      return <button type="button" onClick={() => shell?.setOpen(false)}>{`Done, ${shell?.accent}`}</button>;
    }
    renderShell({ defaultOpen: true, children: <ShellPage title="Jobs"><ShellPanel label="This job"><Close /></ShellPanel></ShellPage> });
    const button = screen.getByRole('button', { name: 'Done, primary' });
    expect(slot('index-shell-nav').contains(button)).toBe(true);
    fireEvent.click(button);
    expect(corner().getAttribute('aria-expanded')).toBe('false');
  });

  it('does not draw a page again for its own panel arriving, though the page reads the shell', () => {
    let drawn = 0;
    function Page() {
      drawn += 1;
      useIndexShell();
      return <ShellPage title="Jobs"><ShellPanel label="This job" items={[{ id: 'log', label: 'Log', href: '#log' }]} /></ShellPage>;
    }
    renderShell({ defaultOpen: true, children: <Page /> });
    expect(entry('Log')).toBeDefined();
    expect(drawn).toBe(1);
  });

  it('draws nothing outside a shell', () => {
    const { container } = render(<ShellPanel label="Alone">Content</ShellPanel>);
    expect(container.innerHTML).toBe('');
  });

  describe('launcher', () => {
    const PICTURES: IndexShellGroup[] = [{
      label: 'Work',
      items: [
        { id: 'inbox', label: 'Inbox', href: '/inbox', icon: () => <svg data-testid="icon" />, note: 3, noteIntent: 'danger' },
        { id: 'jobs', label: 'Jobs', href: '/jobs', note: 'quiet' },
        { id: 'machine', label: 'Machine', items: [{ id: 'estate', label: 'Estate', href: '/estate' }] },
      ],
    }];

    it('draws an icon over a name, or the first letter, and a count only where something needs acting on', () => {
      renderShell({ menu: 'launcher', groups: PICTURES, defaultOpen: true });
      expect(screen.getByTestId('icon')).toBeTruthy();
      expect(screen.getByRole('link', { name: /Inbox/ }).textContent).toBe('Inbox3');
      expect(screen.getByRole('link', { name: 'Jobs' }).textContent).toBe('JJobs');
    });

    it('moves across with left and right, and to the nearest tile with up and down', () => {
      renderShell({ menu: 'launcher', groups: PICTURES, defaultOpen: true });
      const place = (name: string, left: number, top: number, height = 90) => {
        const tile = document.querySelector<HTMLElement>(`[data-id="${name}"]`)!;
        tile.getBoundingClientRect = () => ({ left, top, bottom: top + height }) as DOMRect;
        return tile;
      };
      const [inbox, jobs, machine] = [place('inbox', 0, 0), place('jobs', 100, 0), place('machine', 0, 100)];
      act(() => inbox.focus());
      fireEvent.keyDown(inbox, { key: 'ArrowRight' });
      expect(document.activeElement).toBe(jobs);
      fireEvent.keyDown(jobs, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(machine);
      fireEvent.keyDown(machine, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(inbox);
      fireEvent.keyDown(inbox, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(field());
    });

    it('goes down past a large tile, not to the second row beside it', () => {
      renderShell({ menu: 'launcher', groups: PICTURES, defaultOpen: true });
      const place = (name: string, left: number, top: number, height: number) => {
        const tile = document.querySelector<HTMLElement>(`[data-id="${name}"]`)!;
        tile.getBoundingClientRect = () => ({ left, top, bottom: top + height }) as DOMRect;
        return tile;
      };
      const [large, , below] = [place('inbox', 0, 0, 190), place('jobs', 200, 100, 90), place('machine', 0, 200, 90)];
      act(() => large.focus());
      fireEvent.keyDown(large, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(below);
      fireEvent.keyDown(below, { key: 'ArrowUp' });
      expect(document.activeElement).toBe(large);
    });

    it('sizes a tile by what it has to say, and reads its name first', () => {
      const [work] = PICTURES;
      const [inbox, jobs, machine] = work!.items;
      renderShell({
        menu: 'launcher',
        defaultOpen: true,
        groups: [{ label: 'Work', items: [{ ...inbox!, live: { figure: '3 new', text: ['One', 'Two'] } }, { ...jobs!, live: { text: 'All quiet' } }, machine!] }],
      });
      const tile = (id: string) => document.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
      expect(['inbox', 'jobs', 'machine'].map((id) => tile(id).dataset.tile)).toEqual(['large', 'wide', 'small']);
      expect(tile('inbox').textContent).toBe('Inbox3 newOneTwo3');
    });

    it('fills one tile: the most pressing, or the current page', () => {
      const groups: IndexShellGroup[] = [{
        label: 'Work',
        items: [
          { id: 'post', label: 'Post', href: '/post', note: 1, noteIntent: 'warning' },
          { id: 'inbox', label: 'Inbox', href: '/inbox', note: 3, noteIntent: 'danger' },
          { id: 'jobs', label: 'Jobs', href: '/jobs' },
        ],
      }];
      const filled = () => [...document.querySelectorAll<HTMLElement>('[data-tile][data-filled]')].map((one) => one.dataset.id);
      const props = { menu: 'launcher', groups, defaultOpen: true } as const;
      const { unmount } = renderShell(props);
      expect(filled()).toEqual(['inbox']);
      unmount();
      renderShell({ ...props, highlight: 'current' });
      expect(filled()).toEqual(['jobs']);
      // The count is there whatever is filled.
      expect(screen.getByRole('link', { name: /Inbox/ }).textContent).toBe('IInbox3');
    });

    it('finds the most pressing inside a section and in what the page adds, and not in a group only a search shows', () => {
      const warning = { id: 'post', label: 'Post', href: '/post', noteIntent: 'warning' } as const;
      const danger = { id: 'inbox', label: 'Inbox', href: '/inbox', noteIntent: 'danger' } as const;
      const props = { menu: 'launcher', defaultOpen: true } as const;
      const filled = () => document.querySelector<HTMLElement>('[data-tile][data-filled]')?.dataset.id;
      const section = { id: 'office', label: 'Office', items: [{ ...warning, id: 'later' }, danger] };
      const { unmount } = renderShell({ ...props, groups: [{ label: 'Work', items: [warning, section] }] });
      expect(filled()).toBe('office');
      unmount();
      const second = renderShell({
        ...props,
        groups: [{ label: 'Work', items: [warning] }],
        children: <ShellPage title="Jobs"><ShellPanel label="Here" items={[danger]} /></ShellPage>,
      });
      expect(filled()).toBe('inbox');
      second.unmount();
      renderShell({ ...props, groups: [{ label: 'Work', items: [warning] }, { label: 'People', items: [danger], searchOnly: true }] });
      expect(filled()).toBe('post');
    });

    it('steps into a section, which is a list', () => {
      renderShell({ menu: 'launcher', groups: PICTURES, defaultOpen: true });
      fireEvent.click(screen.getByRole('button', { name: /^MMachine|^Machine/ }));
      expect(screen.getByRole('link', { name: 'Estate' }).dataset.tile).toBeUndefined();
    });
  });

  describe('onNavigate', () => {
    it('is told the page and the link is not followed, from the menu and from the dock', () => {
      const onNavigate = vi.fn();
      renderShell({ onNavigate, dock: ['jobs'], defaultOpen: true });
      expect(fireEvent.click(entry('Jobs')!)).toBe(false);
      expect(slot('index-shell-corner').getAttribute('aria-expanded')).toBe('false');
      const dock = screen.getByRole('navigation', { name: 'Menu, main pages' });
      expect(fireEvent.click(within(dock).getByRole('link', { name: /^Jobs/ }))).toBe(false);
      expect(onNavigate.mock.calls).toEqual([['jobs'], ['jobs']]);
    });

    it('leaves a link that opens another tab, an email or a call to the browser', () => {
      const onNavigate = vi.fn();
      renderShell({ onNavigate, defaultOpen: true, groups: [...GROUPS, { label: 'Out', items: [
        { id: 'handbook', label: 'Handbook', href: 'https://example.com/handbook' },
        { id: 'help', label: 'Help', href: 'mailto:help@example.com' },
        { id: 'desk', label: 'Front desk', href: 'tel:+441632960000' },
      ] }] });
      expect(fireEvent.click(entry('Jobs')!, { ctrlKey: true })).toBe(true);
      for (const out of ['Handbook', 'Help', 'Front desk']) expect(fireEvent.click(entry(out)!)).toBe(true);
      expect(onNavigate).not.toHaveBeenCalled();
    });
  });

  describe('dock', () => {
    const dock = () => screen.queryByRole('navigation', { name: 'Menu, main pages' });

    it('holds the pages named, in that order, and marks the current one', () => {
      renderShell({ dock: ['estate', 'jobs', 'nowhere'] });
      const links = within(dock()!).getAllByRole('link');
      expect(links.map((link) => link.getAttribute('href'))).toEqual(['/estate', '/jobs']);
      expect(links[1]!.getAttribute('aria-current')).toBe('page');
    });

    it('is not there without pages, or while the menu is open', () => {
      const { rerender } = renderShell({ dock: ['nowhere'] });
      expect(dock()).toBeNull();
      rerender(<IndexShell label="Menu" groups={GROUPS} dock={['jobs']} defaultOpen><ShellPage title="Jobs">Page</ShellPage></IndexShell>);
      expect(dock()).not.toBeNull();
    });

    it('opens the menu from its last button', () => {
      renderShell({ dock: ['jobs'] });
      fireEvent.click(within(dock()!).getByRole('button', { name: 'Menu' }));
      expect(slot('index-shell-corner').getAttribute('aria-expanded')).toBe('true');
      expect(dock()).toBeNull();
    });

    it('keeps on its handle the count of what needs acting on', () => {
      const [work] = GROUPS;
      renderShell({ groups: [{ ...work!, items: [{ id: 'jobs', label: 'Jobs', href: '/jobs', note: 2, noteIntent: 'danger' }] }], dock: ['jobs'] });
      expect(slot('index-shell-handle').textContent).toBe('2');
    });

    it('shows a problem inside a section it holds, and one in a page it does not', () => {
      const groups: IndexShellGroup[] = [{
        label: 'Work',
        items: [
          { id: 'machine', label: 'Machine', href: '/machine', items: [{ id: 'estate', label: 'Estate', href: '/estate', note: 2, noteIntent: 'warning' }] },
          { id: 'office', label: 'Office', items: [{ id: 'jobs', label: 'Jobs', href: '/jobs', note: 5, noteIntent: 'danger' }, { id: 'post', label: 'Post', href: '/post' }] },
        ],
      }];
      renderShell({ groups, dock: ['machine', 'post'] });
      expect(within(dock()!).getByRole('link', { name: /Machine/ }).textContent).toContain('2');
      expect(within(dock()!).getByRole('button', { name: 'Menu. Jobs: 5' }).textContent).toContain('5');
      expect(slot('index-shell-handle').textContent).toBe('5');
    });

    it('fills the same one as the launcher', () => {
      renderShell({ dock: ['jobs'], highlight: 'current' });
      expect(within(dock()!).getByRole('link', { name: 'Jobs' }).dataset.filled).toBe('');
    });

    it('goes away on Escape while it is reached for, and comes back to Tab', () => {
      renderShell({ dock: ['jobs'] });
      act(() => within(dock()!).getByRole('link').focus());
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(slot('index-shell-dock').dataset.dismissed).toBe('');
      fireEvent.keyDown(window, { key: 'Tab' });
      expect(slot('index-shell-dock').dataset.dismissed).toBeUndefined();
    });
  });
});
