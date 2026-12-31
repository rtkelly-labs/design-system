import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion, watchReducedMotion } from '../lib/reducedMotion';
import { FIXED_COLOURS } from '../theme/levels';
import { A11ySettings } from './A11ySettings';
import { A11yProvider, useA11y } from './A11yProvider';
import {
  A11Y_CHOICES,
  A11Y_DEFAULT,
  A11Y_SETTINGS,
  A11Y_STORAGE_KEY,
  a11yAttribute,
  getA11yInitScript,
  parseA11yState,
  resolveA11yAttribute,
  serialiseA11yState,
} from './a11yInitScript';
import type { A11yState } from './a11yInitScript';

const root = document.documentElement;
const applied = () => Object.fromEntries(A11Y_SETTINGS.map((setting) => [setting, root.getAttribute(a11yAttribute(setting))]));
const clear = () => A11Y_SETTINGS.forEach((setting) => root.removeAttribute(a11yAttribute(setting)));
const NOTHING = { colors: null, contrast: null, motion: null, targets: null };

/** Node ships an experimental `localStorage` that shadows jsdom's; `test-setup.ts` restores the original. */
function memoryStorage() {
  const data = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
      clear: () => data.clear(),
    },
  });
}

/** A system that asks for the queries given. Returns how to change its mind. */
function system(...asks: string[]) {
  const listeners = new Set<() => void>();
  let on = asks;
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    get matches() { return on.includes(media); },
    media,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  return (...next: string[]) => { on = next; listeners.forEach((listener) => listener()); };
}

const MORE = '(prefers-contrast: more)';
const STILL = '(prefers-reduced-motion: reduce)';
const store = (value: unknown) => window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(value));
const runScript = () => new Function(getA11yInitScript())();

beforeEach(() => { memoryStorage(); clear(); system(); });
afterEach(clear);

describe('getA11yInitScript', () => {
  it('puts nothing on the page until something is chosen', () => {
    runScript();
    expect(applied()).toEqual(NOTHING);
  });

  it('follows a system that asks for more contrast, unless the reader said standard', () => {
    system(MORE);
    runScript();
    expect(applied().contrast).toBe('high');
    clear();
    store({ contrast: 'standard' });
    runScript();
    expect(applied().contrast).toBeNull();
  });

  it('agrees with the provider for every combination, with and without the system asking', () => {
    for (const asks of [[], [MORE]]) {
      system(...asks);
      for (const colors of A11Y_CHOICES.colors)
        for (const contrast of A11Y_CHOICES.contrast)
          for (const motion of A11Y_CHOICES.motion) for (const targets of A11Y_CHOICES.targets) {
            clear();
            const state: A11yState = { colors, contrast, motion, targets };
            store(state);
            runScript();
            expect(applied()).toEqual(
              Object.fromEntries(A11Y_SETTINGS.map((s) => [s, resolveA11yAttribute(s, state[s], asks.length > 0)])),
            );
          }
    }
  });

  it.each(['{not json', '[1]', 'null', '"x"', '{"colors":"sideways","motion":4}'])('survives %s in storage', (raw) => {
    window.localStorage.setItem(A11Y_STORAGE_KEY, raw);
    runScript();
    expect(applied()).toEqual(NOTHING);
    expect(parseA11yState(raw)).toEqual(A11Y_DEFAULT);
  });

  it('survives storage that throws', () => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
    system(MORE);
    expect(runScript).not.toThrow();
    expect(applied().contrast).toBe('high');
    memoryStorage();
  });
});

it('keeps only what differs from the default', () => {
  expect(serialiseA11yState(A11Y_DEFAULT)).toBeNull();
  expect(JSON.parse(serialiseA11yState({ ...A11Y_DEFAULT, colors: 'none' })!)).toEqual({ colors: 'none' });
});

const pick = (setting: string, choice: string) =>
  fireEvent.click(within(screen.getByRole('radiogroup', { name: setting })).getByRole('radio', { name: choice }));

describe('A11yProvider and A11ySettings', () => {
  it('applies a choice at once, keeps it, and goes back to standard', () => {
    render(<A11yProvider><A11ySettings /></A11yProvider>);
    const back = screen.getByRole<HTMLButtonElement>('button', { name: 'Back to standard' });
    expect(back.disabled).toBe(true);
    pick('Colours', 'Red-green');
    pick('Motion', 'Reduced');
    expect(applied()).toEqual({ ...NOTHING, colors: 'red-green', motion: 'reduced' });
    expect(JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY)!)).toEqual({ colors: 'red-green', motion: 'reduced' });
    fireEvent.click(back);
    expect(applied()).toEqual(NOTHING);
    expect(window.localStorage.getItem(A11Y_STORAGE_KEY)).toBeNull();
  });

  it('reads what was kept, and writes nothing with persist off', () => {
    store({ motion: 'reduced' });
    const { unmount } = render(<A11yProvider><A11ySettings /></A11yProvider>);
    expect(applied().motion).toBe('reduced');
    unmount();
    // It takes its attributes with it, so nothing is left for the next page.
    expect(applied()).toEqual(NOTHING);
    render(<A11yProvider persist={false}><A11ySettings /></A11yProvider>);
    expect(applied()).toEqual(NOTHING);
    pick('Motion', 'Full');
    pick('Motion', 'System');
    expect(JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY)!)).toEqual({ motion: 'reduced' });
  });

  it('keeps choices with a store of your own', () => {
    const write = vi.fn();
    render(<A11yProvider storage={{ read: () => ({ colors: 'blue-yellow' }), write }}><A11ySettings /></A11yProvider>);
    expect(applied().colors).toBe('blue-yellow');
    pick('Contrast', 'High');
    expect(write).toHaveBeenCalledWith({ ...A11Y_DEFAULT, colors: 'blue-yellow', contrast: 'high' });
  });

  it('answers a system that starts asking for more contrast', () => {
    const change = system();
    render(<A11yProvider><span /></A11yProvider>);
    act(() => change(MORE));
    expect(applied().contrast).toBe('high');
  });

  it('renders the default on the server, whatever is stored', () => {
    store({ colors: 'none' });
    expect(renderToString(<A11yProvider><A11ySettings /></A11yProvider>)).toMatch(/disabled=""[^>]*>[^]*Back to standard/);
  });

  it('hydrates to what is stored, and leaves what the init script put there', async () => {
    store({ colors: 'none' });
    const page = <A11yProvider><A11ySettings /></A11yProvider>;
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = renderToString(page);
    runScript();
    const removed = vi.spyOn(root, 'removeAttribute');
    const complained = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = await act(async () => hydrateRoot(host, page));
    expect(removed).not.toHaveBeenCalledWith('data-a11y-colors');
    expect(complained).not.toHaveBeenCalled();
    expect(applied().colors).toBe('none');
    expect(within(host).getByRole<HTMLButtonElement>('button', { name: 'Back to standard' }).disabled).toBe(false);
    removed.mockRestore();
    complained.mockRestore();
    act(() => app.unmount());
    host.remove();
  });

  it('throws without a provider', () => {
    const Lost = () => { useA11y(); return null; };
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Lost />)).toThrow(/A11yProvider/);
    quiet.mockRestore();
  });
});

describe('motion drawn by a script', () => {
  it('follows the page first, then the system', () => {
    expect(prefersReducedMotion()).toBe(false);
    system(STILL);
    expect(prefersReducedMotion()).toBe(true);
    root.setAttribute('data-a11y-motion', 'full');
    expect(prefersReducedMotion()).toBe(false);
    system();
    root.setAttribute('data-a11y-motion', 'reduced');
    expect(prefersReducedMotion()).toBe(true);
  });

  it('hears either one change, until it stops', async () => {
    const change = system();
    const heard = vi.fn();
    const stop = watchReducedMotion(heard);
    change(STILL);
    root.setAttribute('data-a11y-motion', 'full');
    await Promise.resolve();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    change();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe('the generated stylesheet', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/theme.css'), 'utf8');

  it('keeps a slate value off a paper page', () => {
    // `:root[…]` alone also matches a paper document, and slate changes tokens paper does not.
    const style = document.createElement('style');
    style.textContent = [...css.matchAll(/^:root\[data-a11y-contrast="high"\][^{]*\{[^}]*\}/gm)].map(([rule]) => rule).join('\n');
    document.head.append(style);
    root.setAttribute('data-a11y-contrast', 'high');
    const strong = () => getComputedStyle(root).getPropertyValue('--ds-border-strong').trim();
    const before = root.getAttribute('data-theme');
    root.setAttribute('data-theme', 'slate');
    expect(strong()).toBe(FIXED_COLOURS.white);
    root.setAttribute('data-theme', 'sketch');
    expect(strong()).toBe('');
    root.removeAttribute('data-theme');
    expect(strong()).toBe(FIXED_COLOURS.white);
    if (before !== null) root.setAttribute('data-theme', before);
    style.remove();
  });
});
