import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Tabs, TabsList, TabsPanel, TabsTab } from './Tabs';
import type { TabsOrientation } from './Tabs';

/**
 * The keyboard assertions here are the ones `CodeTabs.test.tsx` has carried
 * since #195, moved onto the primitive they were always about rather than
 * rewritten — the point of the extraction is that the behaviour is the same
 * behaviour, and a fresh set of tests would not have shown that.
 */

function Sections({
  orientation,
  onValueChange,
  value,
}: {
  orientation?: TabsOrientation;
  onValueChange?: (value: string) => void;
  value?: string;
}) {
  return (
    <Tabs
      defaultValue="profile"
      value={value}
      onValueChange={onValueChange}
      orientation={orientation}
    >
      <TabsList label="Account settings">
        <TabsTab value="profile">Profile</TabsTab>
        <TabsTab value="notifications">Notifications</TabsTab>
        <TabsTab value="billing">Billing</TabsTab>
      </TabsList>
      <TabsPanel value="profile">Display name</TabsPanel>
      <TabsPanel value="notifications">Email digest</TabsPanel>
      <TabsPanel value="billing">Payment method</TabsPanel>
    </Tabs>
  );
}

const selectedTab = (list: HTMLElement) =>
  within(list)
    .getAllByRole('tab')
    .find((tab) => tab.getAttribute('aria-selected') === 'true');

describe('Tabs', () => {
  it('is a tablist showing one panel, selected by defaultValue', () => {
    render(<Sections />);

    const list = screen.getByRole('tablist');
    expect(list.getAttribute('aria-label')).toBe('Account settings');
    expect(selectedTab(list)?.textContent).toBe('Profile');
    expect(screen.getByRole('tabpanel').textContent).toBe('Display name');
    // Unselected panels are not in the document at all unless asked for.
    expect(screen.queryAllByRole('tabpanel', { hidden: true })).toHaveLength(1);
  });

  it('pairs each tab with its panel by aria-controls and aria-labelledby', () => {
    render(<Sections />);

    const tab = screen.getByRole('tab', { name: 'Profile' });
    const panel = screen.getByRole('tabpanel');

    expect(tab.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    expect(tab.id).not.toBe('');
    expect(panel.id).not.toBe('');
  });

  it('keeps only the selected tab in the tab order', () => {
    render(<Sections />);
    const [profile, notifications, billing] = screen.getAllByRole('tab');

    expect(profile!.tabIndex).toBe(0);
    expect(notifications!.tabIndex).toBe(-1);
    expect(billing!.tabIndex).toBe(-1);

    fireEvent.click(billing!);
    expect(profile!.tabIndex).toBe(-1);
    expect(billing!.tabIndex).toBe(0);
  });

  it('moves selection and focus with the arrow keys, wrapping at the ends', () => {
    render(<Sections />);
    const list = screen.getByRole('tablist');
    const [profile, notifications, billing] = within(list).getAllByRole('tab');

    profile!.focus();
    fireEvent.keyDown(profile!, { key: 'ArrowRight' });
    expect(selectedTab(list)).toBe(notifications);
    expect(document.activeElement).toBe(notifications);

    fireEvent.keyDown(notifications!, { key: 'End' });
    expect(selectedTab(list)).toBe(billing);

    fireEvent.keyDown(billing!, { key: 'ArrowRight' });
    expect(selectedTab(list)).toBe(profile);

    fireEvent.keyDown(profile!, { key: 'ArrowLeft' });
    expect(selectedTab(list)).toBe(billing);

    fireEvent.keyDown(billing!, { key: 'Home' });
    expect(selectedTab(list)).toBe(profile);
    expect(document.activeElement).toBe(profile);
  });

  it('steps the way the strip is drawn, right to left', () => {
    render(<Sections />);
    const list = screen.getByRole('tablist');
    // jsdom does not take `direction` from `dir`.
    list.style.direction = 'rtl';
    const [profile, notifications, billing] = within(list).getAllByRole('tab');

    profile!.focus();
    fireEvent.keyDown(profile!, { key: 'ArrowLeft' });
    expect(selectedTab(list)).toBe(notifications);
    fireEvent.keyDown(notifications!, { key: 'ArrowRight' });
    expect(selectedTab(list)).toBe(profile);
    fireEvent.keyDown(profile!, { key: 'End' });
    expect(selectedTab(list)).toBe(billing);
  });

  it('follows the orientation: a vertical strip traverses with ArrowUp and ArrowDown', () => {
    render(<Sections orientation="vertical" />);
    const list = screen.getByRole('tablist');
    const [profile, notifications, billing] = within(list).getAllByRole('tab');

    expect(list.getAttribute('aria-orientation')).toBe('vertical');

    profile!.focus();
    fireEvent.keyDown(profile!, { key: 'ArrowDown' });
    expect(selectedTab(list)).toBe(notifications);
    expect(document.activeElement).toBe(notifications);

    fireEvent.keyDown(notifications!, { key: 'ArrowUp' });
    expect(selectedTab(list)).toBe(profile);

    fireEvent.keyDown(profile!, { key: 'ArrowUp' });
    expect(selectedTab(list)).toBe(billing);

    // The other axis is inert, so a vertical strip inside a horizontal one
    // does not move both.
    fireEvent.keyDown(billing!, { key: 'ArrowRight' });
    expect(selectedTab(list)).toBe(billing);

    fireEvent.keyDown(billing!, { key: 'Home' });
    expect(selectedTab(list)).toBe(profile);
  });

  it('leaves a horizontal strip inert on the vertical arrows', () => {
    render(<Sections />);
    const list = screen.getByRole('tablist');
    const [profile] = within(list).getAllByRole('tab');

    expect(list.getAttribute('aria-orientation')).toBeNull();

    profile!.focus();
    fireEvent.keyDown(profile!, { key: 'ArrowDown' });
    expect(selectedTab(list)).toBe(profile);
  });

  it('switches on its own when uncontrolled', () => {
    render(<Sections />);

    fireEvent.click(screen.getByRole('tab', { name: 'Billing' }));

    expect(screen.getByRole('tabpanel').textContent).toBe('Payment method');
  });

  it('renders what it is given when controlled, and reports every device', () => {
    const onValueChange = vi.fn();
    render(<Sections value="notifications" onValueChange={onValueChange} />);

    const list = screen.getByRole('tablist');
    expect(selectedTab(list)?.textContent).toBe('Notifications');

    fireEvent.click(screen.getByRole('tab', { name: 'Billing' }));
    expect(onValueChange).toHaveBeenCalledWith('billing');
    // The caller declined to move, so the strip did not move either.
    expect(selectedTab(list)?.textContent).toBe('Notifications');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Notifications' }), { key: 'End' });
    expect(onValueChange).toHaveBeenLastCalledWith('billing');
    expect(selectedTab(list)?.textContent).toBe('Notifications');
  });

  it('keeps a panel mounted and hidden when asked', () => {
    render(
      <Tabs defaultValue="one">
        <TabsList label="Kept">
          <TabsTab value="one">One</TabsTab>
          <TabsTab value="two">Two</TabsTab>
        </TabsList>
        <TabsPanel value="one" keepMounted>
          first
        </TabsPanel>
        <TabsPanel value="two" keepMounted>
          second
        </TabsPanel>
      </Tabs>,
    );

    const panels = screen.getAllByRole('tabpanel', { hidden: true });
    expect(panels).toHaveLength(2);
    expect(panels.filter((panel) => panel.hasAttribute('hidden'))).toHaveLength(1);
  });

  it('marks selection with a fill or an edge, never a surface swap', () => {
    for (const variant of ['merged', 'underline', 'segmented', 'editor'] as const) {
      const { unmount } = render(
        <Tabs defaultValue="a" variant={variant}>
          <TabsList label={variant}>
            <TabsTab value="a">a</TabsTab>
            <TabsTab value="b">b</TabsTab>
          </TabsList>
          <TabsPanel value="a">a</TabsPanel>
          <TabsPanel value="b">b</TabsPanel>
        </Tabs>,
      );
      const active = selectedTab(screen.getByRole('tablist'))!;
      const classes = active.className;
      const device =
        classes.includes('bg-[var(--tabs-accent)]') ||
        classes.includes('border-b-[var(--tabs-accent)]') ||
        classes.includes('border-t-[var(--tabs-accent)]');
      expect(device, `${variant} selected tab carries the accent`).toBe(true);
      expect(classes.includes('bg-surface-raised'), `${variant} never selects by surface`).toBe(
        false,
      );
      unmount();
    }
  });

  it('composes refs and a caller className onto every part', () => {
    const root = createRef<HTMLDivElement>();
    const list = createRef<HTMLDivElement>();
    const tab = createRef<HTMLButtonElement>();
    const panel = createRef<HTMLDivElement>();

    render(
      <Tabs defaultValue="a" ref={root} className="mt-8" data-testid="root">
        <TabsList label="Refs" ref={list} className="px-0">
          <TabsTab value="a" ref={tab} className="uppercase">
            a
          </TabsTab>
        </TabsList>
        <TabsPanel value="a" ref={panel} className="p-4">
          body
        </TabsPanel>
      </Tabs>,
    );

    expect(root.current).toBeInstanceOf(HTMLDivElement);
    expect(root.current?.dataset.testid).toBe('root');
    expect(root.current?.className).toContain('mt-8');
    expect(list.current?.className).toContain('px-0');
    expect(tab.current?.className).toContain('uppercase');
    expect(panel.current?.className).toContain('p-4');
  });

  it('renders sans-serif by default and mono when font="mono"', () => {
    const { unmount } = render(
      <Tabs defaultValue="a">
        <TabsList label="Default">
          <TabsTab value="a">a</TabsTab>
        </TabsList>
        <TabsPanel value="a">a</TabsPanel>
      </Tabs>,
    );
    const defaultTab = screen.getByRole('tab');
    expect(defaultTab.className).toContain('type-data');
    expect(defaultTab.className).not.toContain('type-code');
    unmount();

    render(
      <Tabs defaultValue="a" font="mono">
        <TabsList label="Mono">
          <TabsTab value="a">a</TabsTab>
        </TabsList>
        <TabsPanel value="a">a</TabsPanel>
      </Tabs>,
    );
    const monoTab = screen.getByRole('tab');
    expect(monoTab.className).toContain('type-code');
    // A tab is chosen, so it is in sentence case in both faces (DESIGN.md §7).
    expect(monoTab.className).not.toContain('uppercase');
  });

  it.each(['merged', 'segmented', 'underline', 'editor'] as const)(
    'draws focus inside a %s tab, in the label ink where the tab is filled',
    (variant) => {
      render(
        <Tabs defaultValue="a" variant={variant}>
          <TabsList label="Set"><TabsTab value="a">a</TabsTab><TabsTab value="b">b</TabsTab></TabsList>
        </Tabs>,
      );
      const [selected, other] = screen.getAllByRole('tab').map((t) => t.className.split(/\s+/));
      const filled = variant === 'merged' || variant === 'segmented';
      expect(selected).toContain('focus-visible:-outline-offset-4!');
      expect(selected?.includes('focus-visible:outline-content-inverse!')).toBe(filled);
      expect(other).not.toContain('focus-visible:outline-content-inverse!');
    },
  );

  it('refuses to render a part outside a Tabs', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<TabsTab value="orphan">orphan</TabsTab>)).toThrow(
      '<TabsTab> must be rendered inside <Tabs>.',
    );
    quiet.mockRestore();
  });

  it('skips a disabled tab when traversing, so a focusable tab always remains', () => {
    render(
      <Tabs defaultValue="profile">
        <TabsList label="Account settings">
          <TabsTab value="profile">Profile</TabsTab>
          <TabsTab value="notifications" disabled>
            Notifications
          </TabsTab>
          <TabsTab value="billing">Billing</TabsTab>
        </TabsList>
        <TabsPanel value="profile">Display name</TabsPanel>
        <TabsPanel value="notifications">Email digest</TabsPanel>
        <TabsPanel value="billing">Payment method</TabsPanel>
      </Tabs>,
    );

    const list = screen.getByRole('tablist');
    const profile = screen.getByRole('tab', { name: 'Profile' });
    profile.focus();
    fireEvent.keyDown(profile, { key: 'ArrowRight' });

    const billing = screen.getByRole('tab', { name: 'Billing' });
    expect(selectedTab(list)?.textContent).toBe('Billing');
    expect(document.activeElement).toBe(billing);
    expect(billing.getAttribute('tabindex')).toBe('0');

    fireEvent.keyDown(billing, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(profile);
  });

  it('gives distinct values distinct ids, even when they differ only by whitespace', () => {
    render(
      <Tabs defaultValue="billing info">
        <TabsList label="Account settings">
          <TabsTab value="billing info">Billing info</TabsTab>
          <TabsTab value="billing-info">Billing (legacy)</TabsTab>
        </TabsList>
        <TabsPanel value="billing info">New</TabsPanel>
        <TabsPanel value="billing-info">Legacy</TabsPanel>
      </Tabs>,
    );

    const [spaced, hyphenated] = screen.getAllByRole('tab');
    expect(spaced?.id).not.toBe(hyphenated?.id);
    expect(spaced?.getAttribute('aria-controls')).not.toBe(
      hyphenated?.getAttribute('aria-controls'),
    );
    // The selected tab's pairing still resolves to its own panel.
    const panel = screen.getByRole('tabpanel');
    expect(spaced?.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(spaced?.id);
  });

  it('names the tablist itself from aria-label or aria-labelledby, not the wrapper', () => {
    const { unmount } = render(
      <Tabs defaultValue="profile">
        <TabsList aria-label="Account settings">
          <TabsTab value="profile">Profile</TabsTab>
        </TabsList>
        <TabsPanel value="profile">Display name</TabsPanel>
      </Tabs>,
    );
    expect(screen.getByRole('tablist', { name: 'Account settings' })).toBeTruthy();
    unmount();

    render(
      <>
        <h2 id="settings-heading">Settings</h2>
        <Tabs defaultValue="profile">
          <TabsList aria-labelledby="settings-heading">
            <TabsTab value="profile">Profile</TabsTab>
          </TabsList>
          <TabsPanel value="profile">Display name</TabsPanel>
        </Tabs>
      </>,
    );
    const list = screen.getByRole('tablist', { name: 'Settings' });
    expect(list.parentElement?.getAttribute('aria-labelledby')).toBeNull();
  });
});

describe('TabsList actions', () => {
  it('renders actions at the strip end, outside the tablist and its tab order', () => {
    const { container } = render(
      <Tabs defaultValue="a" variant="underline">
        <TabsList label="Panel" actions={<button type="button">Close panel</button>}>
          <TabsTab value="a">A</TabsTab>
        </TabsList>
      </Tabs>,
    );
    const actions = container.querySelector('[data-slot="tabs-actions"]');
    expect(actions).not.toBeNull();
    expect(within(actions as HTMLElement).getByRole('button', { name: 'Close panel' })).toBeTruthy();
    expect(within(screen.getByRole('tablist')).queryByRole('button', { name: 'Close panel' })).toBeNull();
  });

  it('draws the underline strip as one rule, not a frame', () => {
    const { container } = render(
      <Tabs defaultValue="a" variant="underline">
        <TabsList label="Panel"><TabsTab value="a">A</TabsTab></TabsList>
      </Tabs>,
    );
    const strip = (container.querySelector('[data-slot="tabs-list"]') as HTMLElement).className.split(/\s+/);
    expect(strip).toContain('border-0');
    expect(strip).toContain('border-b');
  });
});

describe('the editor variant', () => {
  it.each([['sans', 'type-data'], ['mono', 'type-code']] as const)('keeps the %s face it was given, at regular weight', (font, role) => {
    render(
      <Tabs defaultValue="a" variant="editor" font={font}>
        <TabsList label="Open editors">
          <TabsTab value="a">a.ts</TabsTab>
        </TabsList>
      </Tabs>,
    );
    const roles = screen.getByRole('tab', { name: 'a.ts' }).className.split(' ').filter((c) => c.startsWith('type-'));
    expect(roles).toEqual([role, 'type-normal']);
  });

  it('opens the selected tab into its content: the content ground, a 1px accent top, regular weight', () => {
    render(
      <Tabs defaultValue="a" variant="editor">
        <TabsList label="Open editors">
          <TabsTab value="a">a.ts</TabsTab>
          <TabsTab value="b">b.ts</TabsTab>
        </TabsList>
      </Tabs>,
    );
    const [a, b] = screen.getAllByRole('tab').map((t) => t.className.split(/\s+/));
    expect(a).toEqual(expect.arrayContaining(['bg-surface-base', 'border-t', 'border-t-[var(--tabs-accent)]', 'type-normal']));
    expect(a).not.toContain('type-strong');
    expect(b).toContain('border-t-transparent');
    expect(b).not.toContain('bg-surface-base');
  });

  it('draws one subtle rule under the strip, not a frame', () => {
    const { container } = render(
      <Tabs defaultValue="a" variant="editor">
        <TabsList label="Panel"><TabsTab value="a">A</TabsTab></TabsList>
      </Tabs>,
    );
    const strip = (container.querySelector('[data-slot="tabs-list"]') as HTMLElement).className.split(/\s+/);
    expect(strip).toEqual(expect.arrayContaining(['border-0', 'border-b', 'border-edge-subtle']));
  });
});

describe('a closable tab', () => {
  function Files({ onClose = vi.fn(), dirty = false }: { onClose?: () => void; dirty?: boolean }) {
    return (
      <Tabs defaultValue="a" variant="editor">
        <TabsList label="Open editors">
          <TabsTab value="a" onClose={onClose} dirty={dirty} closeLabel="Close a.ts">a.ts</TabsTab>
          <TabsTab value="b">b.ts</TabsTab>
        </TabsList>
      </Tabs>
    );
  }

  it('puts the close button beside the tab, never inside it, out of the tab order and hidden from assistive technology', () => {
    const { container } = render(<Files />);
    const tab = screen.getByRole('tab', { name: 'a.ts' });
    const close = container.querySelector('[data-slot="tabs-close"]') as HTMLButtonElement;
    expect(close).not.toBeNull();
    expect(tab.contains(close)).toBe(false);
    expect(close.tabIndex).toBe(-1);
    expect(close.getAttribute('aria-hidden')).toBe('true');
    expect(close.title).toBe('Close a.ts');
    expect(tab.getAttribute('aria-keyshortcuts')).toBe('Delete');
  });

  it('closes on a click without selecting, and on Delete from the focused tab', () => {
    const onClose = vi.fn();
    const { container } = render(<Files onClose={onClose} />);
    fireEvent.click(container.querySelector('[data-slot="tabs-close"]') as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole('tab', { name: 'a.ts' }), { key: 'Delete' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('hands focus to the next tab before Delete closes the focused one', () => {
    render(<Files />);
    const tab = screen.getByRole('tab', { name: 'a.ts' });
    tab.focus();
    fireEvent.keyDown(tab, { key: 'Delete' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'b.ts' }));
  });

  it('gives the 20px close button a 24px hit area that the tab\'s trailing inset clears', () => {
    const { container } = render(<Files />);
    const close = (container.querySelector('[data-slot="tabs-close"]') as HTMLElement).className.split(/\s+/);
    // 20px, and 2px more on every side. `pe-7` (28px) clears it: 4px of `end-1`, less 2, plus 24.
    expect(close).toEqual(expect.arrayContaining(['size-5', 'end-1', 'after:absolute', 'after:-inset-0.5']));
    expect(screen.getByRole('tab', { name: 'a.ts' }).className.split(/\s+/)).toContain('pe-7');
  });

  it.each([
    ['unselected', { value: 'b' }, false],
    ['unselected with unsaved changes', { value: 'b', dirty: true }, false],
    ['selected', { value: 'a' }, true],
    ['selected with unsaved changes', { value: 'a', dirty: true }, true],
  ])('%s tab: the close button takes a tap only when the tab is selected', (_, tab, live) => {
    const { container } = render(
      <Tabs defaultValue="a">
        <TabsList label="Open files">
          <TabsTab {...tab} onClose={vi.fn()} closeLabel="Close">file.ts</TabsTab>
        </TabsList>
      </Tabs>,
    );
    const close = (container.querySelector('[data-slot="tabs-close"]') as HTMLElement).className.split(/\s+/);
    // Classes, because the test DOM does no hit testing.
    expect(close.includes('pointer-events-none')).toBe(!live);
    // A mouse or the keyboard shows an unselected tab's button, and makes it live with it.
    for (const wake of ['group-hover/tab:pointer-events-auto', 'group-focus-within/tab:pointer-events-auto']) {
      expect(close.includes(wake)).toBe(!live);
    }
  });

  it('stacks the close button above a selected merged tab, which is raised on an opaque fill', () => {
    const { container } = render(
      <Tabs defaultValue="a">
        <TabsList label="Open files">
          <TabsTab value="a" onClose={vi.fn()} closeLabel="Close a.ts">a.ts</TabsTab>
        </TabsList>
      </Tabs>,
    );
    const close = (container.querySelector('[data-slot="tabs-close"]') as HTMLElement).className.split(/\s+/);
    expect(screen.getByRole('tab', { name: 'a.ts' }).className.split(/\s+/)).toContain('z-10');
    expect(close).toContain('z-20');
  });

  it('leaves a tab without onClose unwrapped and inert on Delete', () => {
    const { container } = render(<Files />);
    const plain = screen.getByRole('tab', { name: 'b.ts' });
    expect(plain.parentElement?.getAttribute('data-slot')).not.toBe('tabs-tab-frame');
    expect(plain.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(container.querySelectorAll('[data-slot="tabs-close"]')).toHaveLength(1);
  });

  it('marks unsaved changes in the close slot and in the name, in content ink rather than warning', () => {
    const { container } = render(<Files dirty />);
    const mark = container.querySelector('[data-slot="tabs-dirty"]') as HTMLElement;
    expect(mark).not.toBeNull();
    expect(mark.className).toContain('bg-content-primary');
    expect(mark.className).not.toMatch(/intent-warning/);
    expect(screen.getByRole('tab', { name: 'a.ts, unsaved changes' })).toBeTruthy();
  });

  it('says unsaved changes when the caller names the tab, which replaces its text', () => {
    render(
      <>
        <span id="readme-name">README, root</span>
        <Tabs defaultValue="a" variant="editor">
          <TabsList label="Open editors">
            <TabsTab value="a" dirty aria-label="a.ts, src">a.ts</TabsTab>
            <TabsTab value="b" dirty aria-labelledby="readme-name">README</TabsTab>
            <TabsTab value="c" aria-label="c.ts, src">c.ts</TabsTab>
          </TabsList>
        </Tabs>
      </>,
    );
    expect(screen.getByRole('tab', { name: 'a.ts, src, unsaved changes' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /^README, root ?, unsaved changes$/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'c.ts, src' })).toBeTruthy();
  });

  it('gives assistive technology a named close for the selected tab, outside the tablist and the tab order', () => {
    const onClose = vi.fn();
    render(<Files onClose={onClose} />);
    const close = screen.getByRole('button', { name: 'Close a.ts' });
    // A tablist may own only tabs, so the button a screen reader or voice control finds is beside it.
    expect(screen.getByRole('tablist').contains(close)).toBe(false);
    expect(close.tabIndex).toBe(-1);
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'b.ts' }));
  });

  it('names that close after the tab when closeLabel is not given, and follows the selection', () => {
    render(
      <Tabs defaultValue="a" variant="editor">
        <TabsList label="Open editors">
          <TabsTab value="a" onClose={vi.fn()}>a.ts</TabsTab>
          <TabsTab value="b" onClose={vi.fn()}>b.ts</TabsTab>
          <TabsTab value="c">c.ts</TabsTab>
        </TabsList>
      </Tabs>,
    );
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('data-slot'))).toEqual(['tabs-close-action']);
    expect(screen.getByRole('button', { name: 'Close a.ts' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'b.ts' }));
    expect(screen.getByRole('button', { name: 'Close b.ts' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'c.ts' }));
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('the name of a tab\'s close, from its message', () => {
  const close = (closeTab: (values: { tab: string }) => string) => render(
    <Tabs defaultValue="a" labels={{ closeTab }}>
      <TabsList label="Open editors"><TabsTab value="a" onClose={vi.fn()}><strong>a.ts</strong></TabsTab></TabsList>
    </Tabs>,
  );

  it.each([
    ['after the tab', ({ tab }: { tab: string }) => `${tab} schließen`, 'a.ts schließen'],
    ['around the tab', ({ tab }: { tab: string }) => `Fermer ${tab} maintenant`, 'Fermer a.ts maintenant'],
    ['without the tab', () => 'Fermer', 'Fermer'],
  ])('puts the words %s', (_, closeTab, name) => {
    close(closeTab);
    expect(screen.getByRole('button', { name })).toBeTruthy();
  });
});

describe('segmented tabs on the control scale', () => {
  it('take the control step for type as well as height, over the font setting', () => {
    render(
      <Tabs defaultValue="a" variant="segmented" font="mono">
        <TabsList label="View"><TabsTab value="a">A</TabsTab></TabsList>
      </Tabs>,
    );
    const tokens = screen.getByRole('tab', { name: 'A' }).className.split(/\s+/);
    expect(tokens).toContain('text-control');
    expect(tokens).not.toContain('text-xs');
  });
});
