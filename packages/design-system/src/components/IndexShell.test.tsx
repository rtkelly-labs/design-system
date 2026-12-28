import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexShell, ShellPage, ShellPageTitle, ShellPanel, useIndexShell } from './IndexShell';
import type { IndexShellGroup, IndexShellProps } from './IndexShell';
import { LinkProvider } from './LinkProvider';
import { ThemeProvider } from './ThemeProvider';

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
const mark = () => corner().firstElementChild as HTMLElement;
const field = () => screen.getByRole('textbox', { name: 'Search Menu' });
const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`) as HTMLElement;
const entry = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="index-shell-item"]')].find((el) => el.textContent?.startsWith(label));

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
      const bars = [...mark().children].map((el) => /border-accent-(\w+)/.exec(el.className)?.[1]);
      unmount();
      return bars;
    };
    expect(coloured('jobs')).toEqual(['primary', undefined, undefined]);
    expect(coloured('estate')).toEqual(['secondary', undefined, undefined]);
    expect(coloured('nowhere')).toEqual([undefined, undefined, undefined]);
  });

  it('gives each group an accent in turn, unless it has its own, and the corner the current one', () => {
    const groups = GROUPS.map((group, index) => (index === 1 ? { ...group, accent: 'tertiary' as const } : group));
    const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => /border-accent-(\w+)/.exec(h.className)?.[1]);
    const { unmount } = renderShell({ defaultOpen: true });
    expect(headings()).toEqual(['primary', 'secondary']);
    expect(mark().innerHTML).toContain('border-accent-primary');
    unmount();
    renderShell({ defaultOpen: true, groups, activeId: 'estate' });
    expect(headings()).toEqual(['primary', 'tertiary']);
    expect(mark().innerHTML).toContain('border-accent-tertiary');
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
      expect(mark().innerHTML).toContain('border-accent-secondary');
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

    describe('under a ThemeProvider', () => {
      const themed = (props: Partial<IndexShellProps> = {}) =>
        render(
          <ThemeProvider scoped defaultLevel="slate">
            <IndexShell label="Menu" groups={GROUPS} defaultOpen {...props}><ShellPage title="Jobs">Page body</ShellPage></IndexShell>
          </ThemeProvider>,
        );
      const level = () => document.querySelector('[data-slot="theme-provider"]')?.getAttribute('data-theme');

      it('offers the theme with nothing passed, and sets it', async () => {
        themed();
        fireEvent.click(within(bar()).getByRole('button', { name: 'Theme Slate' }));
        fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Sketch' }));
        expect(level()).toBe('sketch');
      });

      it('puts the theme before the application’s own settings, in the corner as well', async () => {
        themed({ settings: [{ label: 'Rows', value: 'roomy', choices: [{ value: 'roomy', label: 'Roomy' }, { value: 'snug', label: 'Snug' }], onValueChange: vi.fn() }] });
        expect(options().textContent).toBe('Options Slate, Roomy');
        fireEvent.click(options());
        const panel = await screen.findByRole('dialog', { name: 'Options' });
        expect(within(panel).getAllByRole('radiogroup')).toHaveLength(2);
        fireEvent.click(within(panel).getByRole('radio', { name: 'Sketch' }));
        expect(level()).toBe('sketch');
      });

      it('leaves it out where the page offers it elsewhere', () => {
        themed({ accessibility: false });
        expect(bar()).toBeNull();
        expect(options()).toBeNull();
      });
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
});
