import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion, watchReducedMotion } from '../lib/reducedMotion';
import { FIXED_COLOURS } from '../theme/levels';
import { A11ySettings } from './A11ySettings';
import { A11yProvider, useA11y, useReaderDensity } from './A11yProvider';
import {
  A11Y_CHOICES,
  A11Y_DEFAULT,
  A11Y_SETTINGS,
  A11Y_STORAGE_KEY,
  a11yAttribute,
  getA11yInitScript,
  siteDensityOf,
  parseA11yState,
  resolveA11yAttribute,
  serialiseA11yState,
} from './a11yInitScript';
import type { A11yState } from './a11yInitScript';

const root = document.documentElement;
const applied = () => Object.fromEntries(A11Y_SETTINGS.map((setting) => [setting, root.getAttribute(a11yAttribute(setting))]));
const clear = () => A11Y_SETTINGS.forEach((setting) => root.removeAttribute(a11yAttribute(setting)));
const NOTHING = { colors: null, contrast: null, motion: null, text: null, density: null, targets: null };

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
const TOUCH = '(pointer: coarse)';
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
    for (const asks of [[], [MORE], [TOUCH], [MORE, TOUCH]]) {
      system(...asks);
      for (const colors of A11Y_CHOICES.colors)
        for (const contrast of A11Y_CHOICES.contrast)
          for (const motion of A11Y_CHOICES.motion) for (const targets of A11Y_CHOICES.targets) for (const density of A11Y_CHOICES.density) for (const text of A11Y_CHOICES.text) {
            clear();
            const state: A11yState = { colors, contrast, motion, text, density, targets };
            store(state);
            runScript();
            expect(applied()).toEqual(
              Object.fromEntries(A11Y_SETTINGS.map((s) => [s, resolveA11yAttribute(s, state[s], (query) => asks.includes(query))])),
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
    expect(back.getAttribute('aria-disabled')).toBe('true');
    pick('Colours', 'Red-green');
    pick('Motion', 'Reduced');
    expect(applied()).toEqual({ ...NOTHING, colors: 'red-green', motion: 'reduced' });
    expect(JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY)!)).toEqual({ colors: 'red-green', motion: 'reduced' });
    back.focus();
    fireEvent.click(back);
    expect(document.activeElement).toBe(back);
    expect(back.disabled).toBe(false);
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

  it('is roomy on a touch screen until the reader says otherwise, for scripts too', () => {
    const change = system();
    const Read = () => <output>{useReaderDensity()}</output>;
    render(<A11yProvider><Read /><A11ySettings /></A11yProvider>);
    const both = () => [applied().density, screen.getByRole('status').textContent];
    expect(both()).toEqual([null, 'standard']);
    act(() => change(TOUCH));
    expect(both()).toEqual(['roomy', 'roomy']);
    pick('Density', 'Compact');
    expect(both()).toEqual(['compact', 'compact']);
    pick('Density', 'Standard');
    expect(both()).toEqual([null, 'standard']);
  });

  it('is as dense as the site says until the reader says otherwise, from the first paint', () => {
    for (const asks of [[], [TOUCH]]) for (const site of ['compact', 'standard', 'roomy'] as const) for (const density of A11Y_CHOICES.density) {
      system(...asks);
      clear();
      store({ density });
      new Function(getA11yInitScript({ density: site }))();
      const painted = applied().density;
      const Read = () => <output>{useReaderDensity()}</output>;
      const { unmount } = render(<A11yProvider density={site}><Read /></A11yProvider>);
      expect(painted ?? 'standard').toBe(density === 'system' ? site : density);
      expect(applied().density).toBe(painted);
      expect(screen.getByRole('status').textContent).toBe(painted ?? 'standard');
      unmount();
    }
  });

  it('has a standard density with no provider, on any screen', () => {
    system(TOUCH);
    const Read = () => <output>{useReaderDensity()}</output>;
    render(<Read />);
    expect(screen.getByRole('status').textContent).toBe('standard');
  });

  describe('one page with text and density of its own', () => {
    const go = (path: string) => act(() => {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    const only = () => screen.getByRole('switch', { name: 'Text and density only on this page' });
    beforeEach(() => window.history.replaceState(null, '', '/inbox/'));
    afterEach(() => window.history.replaceState(null, '', '/'));

    it('goes before the site there, and nowhere else', () => {
      render(<A11yProvider><A11ySettings /></A11yProvider>);
      pick('Density', 'Roomy');
      fireEvent.click(only());
      pick('Density', 'Compact');
      pick('Text', 'Large');
      expect(applied()).toMatchObject({ density: 'compact', text: 'large' });
      go('/board/');
      expect(applied()).toMatchObject({ density: 'roomy', text: null });
      expect(only().getAttribute('aria-checked')).toBe('false');
      pick('Density', 'Standard');
      go('/inbox');
      expect(applied()).toMatchObject({ density: 'compact', text: 'large' });
      expect(JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY)!)).toEqual({ density: 'standard', pages: { '/inbox': { text: 'large', density: 'compact' } } });
      fireEvent.click(only());
      expect(applied().density).toBeNull();
      expect(JSON.parse(window.localStorage.getItem(A11Y_STORAGE_KEY)!)).toEqual({ density: 'standard' });
    });

    it('is there from the first paint, and can be standard on a touch screen', () => {
      store({
        density: 'roomy',
        pages: { '/inbox': { text: 'larger', density: 'compact' }, '/board': { density: 'standard' }, '/console': { density: 'sideways', text: 4 }, '/none': null },
      });
      const at = (path: string) => {
        clear();
        window.history.replaceState(null, '', path);
        runScript();
        const painted = applied();
        clear();
        const { unmount } = render(<A11yProvider><span /></A11yProvider>);
        expect(applied(), path).toEqual(painted);
        unmount();
        return [painted.density, painted.text];
      };
      system(TOUCH);
      // What cannot be read is what it is until a reader chooses, which on a touch screen is roomy.
      expect(['/inbox/', '/inbox', '/board/', '/console/', '/none', '/'].map(at)).toEqual([['compact', 'larger'], ['compact', 'larger'], [null, null], ['roomy', null], ['roomy', null], ['roomy', null]]);
    });

    it('goes with everything else on the way back to standard', () => {
      store({ pages: { '/board': { density: 'compact' } } });
      render(<A11yProvider><A11ySettings /></A11yProvider>);
      fireEvent.click(screen.getByRole('button', { name: 'Back to standard' }));
      expect(window.localStorage.getItem(A11Y_STORAGE_KEY)).toBeNull();
    });
  });

  describe('a page that starts at a density of its own', () => {
    const site = { density: 'standard', pageDensity: { '/board': 'compact', '/orders/*': 'roomy', '/orders/new': 'compact', '/orders/old/*': 'standard' } } as const;
    afterEach(() => window.history.replaceState(null, '', '/'));

    it('is found by its path, and then by the nearest page over it', () => {
      expect(['/board/', '/board/1', '/orders', '/orders/7', '/orders/7/edit', '/orders/new', '/orders/old/7', '/'].map((path) => siteDensityOf(site, path, false)))
        .toEqual(['compact', 'standard', 'standard', 'roomy', 'roomy', 'compact', 'standard', 'standard']);
      expect(['/', '/a/b'].map((path) => siteDensityOf({ pageDensity: { '/*': 'compact' } }, path, false))).toEqual(['compact', 'compact']);
      expect(siteDensityOf({ pageDensity: { '/board': 'compact' } }, '/', false)).toBeUndefined();
    });

    it('is the same in the script and in the provider, before and after the reader chooses', () => {
      for (const [options, touch, chosen] of [[site, false, {}], [site, true, {}], [{ pageDensity: site.pageDensity }, true, {}], [site, false, { density: 'roomy' }], [site, false, { pages: { '/board': { density: 'standard' }, '/orders/new': {} } }]] as const) {
        for (const path of ['/board/', '/orders/7/edit', '/orders/new', '/orders/old/7', '/']) {
          store(chosen);
          system(...(touch ? [TOUCH] : []));
          clear();
          window.history.replaceState(null, '', path);
          new Function(getA11yInitScript(options))();
          const painted = applied();
          clear();
          const { unmount } = render(<A11yProvider {...options}><span /></A11yProvider>);
          expect(applied(), `${path} ${JSON.stringify(chosen)}`).toEqual(painted);
          unmount();
        }
      }
    });

    it('is only where the reader has not chosen, and not on a touch screen', () => {
      const change = system();
      window.history.replaceState(null, '', '/board');
      render(<A11yProvider {...site}><A11ySettings /></A11yProvider>);
      expect(applied().density).toBe('compact');
      pick('Density', 'Roomy');
      expect(applied().density).toBe('roomy');
      pick('Density', 'Auto');
      expect(applied().density).toBe('compact');
      act(() => change(TOUCH));
      expect(applied().density).toBeNull();
    });
  });

  it('follows a choice made in another tab', () => {
    render(<A11yProvider><span /></A11yProvider>);
    store({ density: 'compact', contrast: 'high' });
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: A11Y_STORAGE_KEY })));
    expect(applied()).toEqual({ ...NOTHING, density: 'compact', contrast: 'high' });
  });

  it('renders the default on the server, whatever is stored', () => {
    store({ colors: 'none' });
    expect(renderToString(<A11yProvider><A11ySettings /></A11yProvider>)).toMatch(/aria-disabled="true"[^>]*>[^]*Back to standard/);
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
    expect(within(host).getByRole<HTMLButtonElement>('button', { name: 'Back to standard' }).getAttribute('aria-disabled')).toBeNull();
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
