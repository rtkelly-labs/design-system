import { useState } from 'react';
import type { FormEvent, ReactNode, RefCallback } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { A11yMenu, A11ySettings, DisplayPanel, describeA11y } from './A11ySettings';
import { A11yProvider } from './A11yProvider';
import { A11Y_DEFAULT } from './a11yInitScript';
import { DocsHeader } from './docs/DocsHeader';
import { AppShell } from './AppShell';
import { ThemeProvider } from './ThemeProvider';
import { THEME_STORAGE_KEY } from './themeInitScript';
import { ToastProvider } from './Toast';

describe('where the settings are offered', () => {
  const header = <DocsHeader title="Docs" />;
  const shell = <AppShell label="Menu" groups={[]} defaultOpen shortcut={false}>page</AppShell>;

  it('is in a docs header and an index only where there is a provider', () => {
    const { rerender } = render(<>{header}{shell}</>);
    expect(screen.queryByRole('button', { name: /Display/ })).toBeNull();
    rerender(<A11yProvider persist={false}>{header}{shell}</A11yProvider>);
    // The header's, and the index's for touch, which is hidden where its bar is.
    expect(screen.getAllByRole('button', { name: 'Display' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Display Standard' })).toBeTruthy();
  });

  it('is left out of an index whose page offers it already', () => {
    render(<A11yProvider persist={false}><AppShell label="Menu" groups={[]} defaultOpen shortcut={false} accessibility={false}>page</AppShell></A11yProvider>);
    expect(screen.queryByRole('button', { name: /Display/ })).toBeNull();
    expect(document.querySelector('[data-slot="app-shell-bar"], [data-slot="app-shell-options"]')).toBeNull();
  });

  it('opens from its button', async () => {
    render(<A11yProvider persist={false}><A11yMenu /></A11yProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Display' }));
    expect(await screen.findByRole('dialog', { name: 'Display' })).toBeTruthy();
    expect(screen.getAllByRole('radiogroup')).toHaveLength(6);
  });

  it('says what was changed', () => {
    expect(describeA11y(A11Y_DEFAULT)).toBe('Standard');
    expect(describeA11y({ ...A11Y_DEFAULT, contrast: 'high' })).toBe('High contrast');
    expect(describeA11y({ ...A11Y_DEFAULT, contrast: 'high', motion: 'reduced' })).toBe('2 changed');
    expect(describeA11y({ ...A11Y_DEFAULT, pages: { '/inbox': { text: 'standard', density: 'compact' } } })).toBe('Changed by page');
  });
});

describe('the theme', () => {
  const both = (page: ReactNode) => render(<ThemeProvider scoped defaultLevel="slate"><A11yProvider persist={false}>{page}</A11yProvider></ThemeProvider>);
  const level = () => document.querySelector('[data-slot="theme-provider"]')?.getAttribute('data-theme');
  const themes = () => screen.getByRole('radiogroup', { name: 'Theme' });

  it('is the first setting, takes effect at once, and is not undone by going back to standard', () => {
    both(<A11ySettings />);
    expect(screen.getAllByRole('radiogroup')[0]).toBe(themes());
    fireEvent.click(within(themes()).getByRole('radio', { name: 'Sketch' }));
    expect(level()).toBe('sketch');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Back to standard' }).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'High' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to standard' }));
    expect(level()).toBe('sketch');
  });

  it('is left out with no provider to keep it', () => {
    render(<A11yProvider persist={false}><A11ySettings /></A11yProvider>);
    expect(screen.queryByRole('radiogroup', { name: 'Theme' })).toBeNull();
  });

  it('is in one place in a docs header', async () => {
    both(<DocsHeader title="Docs" />);
    expect(screen.queryByRole('button', { name: /Theme level/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Display' }));
    expect(await screen.findByRole('radiogroup', { name: 'Theme' })).toBeTruthy();
  });

  it('is in the footer of an index', async () => {
    both(<AppShell label="Menu" groups={[]} defaultOpen shortcut={false}>page</AppShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Display Standard' }));
    await screen.findByRole('dialog', { name: 'Display' });
    fireEvent.click(within(themes()).getByRole('radio', { name: 'Sketch' }));
    expect(level()).toBe('sketch');
  });
});

describe('the panel', () => {
  afterEach(() => vi.unstubAllGlobals());
  const onPhone = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('width'), media: query, addEventListener: () => {}, removeEventListener: () => {} }));

  function Page() {
    const [weight, setWeight] = useState('quiet');
    return (
      <ThemeProvider scoped defaultLevel="slate">
        <A11yProvider persist={false}>
          <ToastProvider>
            <DisplayPanel
              trigger={<button type="button">Look</button>}
              settings={[{ label: 'Weight', value: weight, choices: [{ value: 'strong', label: 'Strong' }, { value: 'quiet', label: 'Quiet' }], onValueChange: setWeight }]}
            />
          </ToastProvider>
        </A11yProvider>
      </ThemeProvider>
    );
  }
  it.each([['a popover', () => {}], ['a phone\'s dialog', onPhone]])('names the button that closes %s with its own labels', (_, setUp) => {
    setUp();
    render(<DisplayPanel defaultOpen trigger={<button type="button">Look</button>} labels={{ close: 'Schließen' }} />);
    expect(screen.getByRole('button', { name: 'Schließen' })).toBeTruthy();
  });

  it.each([['a popover', () => {}], ['a phone\'s dialog', onPhone]])('gives focus to its button when %s that was open from the start closes', async (_, setUp) => {
    setUp();
    render(<DisplayPanel defaultOpen trigger={<button type="button">Look</button>} labels={{ close: 'Shut' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Shut' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Look' })));
  });

  const Before = ({ gone = false }) => (
    <>
      {gone ? null : <button type="button" ref={(node) => node?.focus()}>Before</button>}
      <DisplayPanel defaultOpen trigger={<button type="button">Look</button>} labels={{ close: 'Shut' }} />
    </>
  );
  it.each([['a popover', () => {}], ['a phone\'s dialog', onPhone]])('gives focus back to what had it before %s that was open from the start', async (_, setUp) => {
    setUp();
    render(<Before />);
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Shut' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Before' })));
  });

  it('gives focus to the button there is now when it was replaced while a phone\'s dialog was open', async () => {
    onPhone();
    const panel = (key: string) => <DisplayPanel defaultOpen trigger={<button key={key} type="button">Look</button>} labels={{ close: 'Shut' }} />;
    const { rerender } = render(panel('one'));
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    rerender(panel('two'));
    fireEvent.click(screen.getByRole('button', { name: 'Shut' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Look' })));
  });

  it('gives focus to its button when what had it is gone, and the next time it is opened', async () => {
    onPhone();
    const { rerender } = render(<Before />);
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    rerender(<Before gone />);
    fireEvent.click(screen.getByRole('button', { name: 'Shut' }));
    const look = await screen.findByRole('button', { name: 'Look' });
    await waitFor(() => expect(document.activeElement).toBe(look));
    // Safari does not focus a button that is pressed.
    look.blur();
    fireEvent.click(look);
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Shut' }));
    await waitFor(() => expect(document.activeElement).toBe(look));
  });

  const pick = (group: string, choice: string) => fireEvent.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: choice }));
  const look = () => [
    document.querySelector('[data-slot="theme-provider"]')!.getAttribute('data-theme'),
    document.documentElement.getAttribute('data-a11y-density'),
    document.documentElement.getAttribute('data-a11y-contrast'),
  ];

  it.each([['a popover', 'popover', 'Close'], ['a dialog on a phone', 'modal', 'Done']])('is %s, and undoes everything done in it with one press', async (_, slot, close) => {
    if (slot === 'modal') onPhone();
    render(<Page />);
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Look' }));
    open();
    expect((await screen.findByRole('dialog', { name: 'Display' })).dataset.slot).toBe(slot);
    pick('Density', 'Compact');
    fireEvent.click(screen.getByRole('button', { name: close }));
    expect(await screen.findByText('Density changed')).toBeTruthy();
    open();
    await screen.findByRole('dialog', { name: 'Display' });
    pick('Theme', 'Sketch');
    pick('Weight', 'Strong');
    pick('Density', 'Roomy');
    pick('Contrast', 'High');
    expect(look()).toEqual(['sketch', 'roomy', 'high']);
    fireEvent.click(screen.getByRole('button', { name: close }));
    expect(await screen.findByText('4 settings changed')).toBeTruthy();
    expect(screen.queryByText('Density changed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo', hidden: true }));
    expect(look()).toEqual(['slate', 'compact', null]);
    open();
    await screen.findByRole('dialog', { name: 'Display' });
    expect(within(screen.getByRole('radiogroup', { name: 'Weight' })).getByRole('radio', { name: 'Quiet' }).getAttribute('aria-checked')).toBe('true');
  });

  it('leaves the theme to the system when only something else is undone', async () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    render(
      <ThemeProvider>
        <A11yProvider persist={false}>
          <ToastProvider><DisplayPanel trigger={<button type="button">Look</button>} defaultOpen /></ToastProvider>
        </A11yProvider>
      </ThemeProvider>,
    );
    await screen.findByRole('dialog', { name: 'Display' });
    pick('Density', 'Compact');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo', hidden: true }));
    expect(document.documentElement.getAttribute('data-a11y-density')).toBeNull();
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it.each([['a desktop', false], ['a phone', true]])('does not send the form it is in, on %s', (_, phone) => {
    if (phone) onPhone();
    const sent = vi.fn((event: FormEvent) => event.preventDefault());
    render(<form onSubmit={sent}><DisplayPanel trigger={<button>Look</button>} /></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Look' }));
    expect(sent).not.toHaveBeenCalled();
  });

  it('runs the cleanup that the ref of its button gave back, on a phone', () => {
    onPhone();
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const { unmount } = render(<DisplayPanel trigger={<button ref={ref}>Look</button>} />);
    unmount();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(ref).not.toHaveBeenCalledWith(null);
  });

  it('clears a ref of its button that gave back something other than a cleanup, on a phone', () => {
    onPhone();
    const seen: unknown[] = [];
    // As an arrow without braces does in JavaScript: what it assigned is what it returns.
    const ref = ((node: HTMLButtonElement | null) => { seen.push(node); return node; }) as unknown as RefCallback<HTMLButtonElement>;
    const { unmount } = render(<DisplayPanel trigger={<button ref={ref}>Look</button>} />);
    unmount();
    expect(seen).toEqual([expect.any(HTMLButtonElement), null]);
  });

  it('says nothing when it is closed as it was opened', async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: 'Look' }));
    await screen.findByRole('dialog', { name: 'Display' });
    pick('Density', 'Compact');
    pick('Density', 'Auto');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(/changed/)).toBeNull();
  });
});
