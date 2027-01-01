import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeProvider';
import { getThemeInitScript, THEME_ATTRIBUTE, THEME_STORAGE_KEY } from './themeInitScript';
import { DEFAULT_LEVEL, SYSTEM_LEVEL, THEME_LEVELS } from '../theme/levels';
import type { ThemeLevel } from '../theme/levels';

function Probe() {
  const { level, polarity, cycleLevel, setLevel, levels } = useTheme();

  return (
    <>
      <output data-testid="level">{level}</output>
      <output data-testid="polarity">{polarity}</output>
      <output data-testid="levels">{levels.join(',')}</output>
      <button type="button" onClick={cycleLevel}>
        Next
      </button>
      <button type="button" onClick={() => setLevel('slate')}>
        Slate
      </button>
    </>
  );
}

/** A `localStorage` of the test's own, put back by `afterEach`. */
function stubStorage(stored?: string) {
  const store = new Map<string, string>(stored ? [[THEME_STORAGE_KEY, stored]] : []);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  return store;
}

describe('ThemeProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() => {
    document.documentElement.removeAttribute(THEME_ATTRIBUTE);
    document.documentElement.className = '';
  });

  it('serialises the current ladder and system mapping into the init script', () => {
    const script = getThemeInitScript({ defaultLevel: 'sketch', followSystem: false });

    expect(script).toContain(JSON.stringify(THEME_LEVELS));
    expect(script).toContain(JSON.stringify(SYSTEM_LEVEL));
    expect(script).toContain(JSON.stringify(THEME_STORAGE_KEY));
    expect(script).toContain(JSON.stringify('sketch'));
  });

  it('provides level state and cycles through the ladder', async () => {
    render(
      <ThemeProvider defaultLevel="slate" persist={false} followSystem={false}>
        <Probe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('level').textContent).toBe('slate');
    expect(screen.getByTestId('polarity').textContent).toBe('dark');
    expect(screen.getByTestId('levels').textContent).toBe(THEME_LEVELS.join(','));

    screen.getByRole('button', { name: 'Next' }).click();
    await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('sketch'));
    expect(screen.getByTestId('polarity').textContent).toBe('light');

    screen.getByRole('button', { name: 'Slate' }).click();
    await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('slate'));
  });

  it('keeps the stored level under StrictMode (issue 395)', async () => {
    // StrictMode mounts, unmounts and remounts. The first pass must not write the
    // default to the document or storage, or the remount trusts it over the stored level.
    const store = new Map<string, string>([[THEME_STORAGE_KEY, 'slate']]);
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      },
    });
    try {
      render(
        <StrictMode>
          <ThemeProvider defaultLevel="sketch" followSystem={false}>
            <Probe />
          </ThemeProvider>
        </StrictMode>,
      );

      await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('slate'));
      expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe('slate');
      expect(store.get(THEME_STORAGE_KEY)).toBe('slate');
    } finally {
      if (original) Object.defineProperty(window, 'localStorage', original);
      else Reflect.deleteProperty(window, 'localStorage');
    }
  });

  it('hydrates markup of the default level, and never puts the document back on it', async () => {
    stubStorage('sketch');
    // What the init script leaves before React arrives.
    document.documentElement.setAttribute(THEME_ATTRIBUTE, 'sketch');
    const page = <StrictMode><ThemeProvider defaultLevel="slate"><Probe /></ThemeProvider></StrictMode>;
    const host = document.createElement('div');
    host.innerHTML = renderToString(page);
    document.body.append(host);
    expect(host.querySelector('[data-testid="level"]')?.textContent).toBe('slate');

    const shown: (string | null)[] = [];
    const watch = new MutationObserver(() => shown.push(document.documentElement.getAttribute(THEME_ATTRIBUTE)));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: [THEME_ATTRIBUTE] });
    const mismatches: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => { root = hydrateRoot(host, page, { onRecoverableError: (error) => mismatches.push(error) }); });

    expect(host.querySelector('[data-testid="level"]')?.textContent).toBe('sketch');
    expect(new Set(shown)).toEqual(new Set(['sketch']));
    expect(mismatches).toEqual([]);
    watch.disconnect();
    act(() => root?.unmount());
    host.remove();
  });

  it('stores a level the reader picks, and not one it resolved for them', async () => {
    const store = stubStorage();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    await waitFor(() => expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe(SYSTEM_LEVEL.dark));
    expect(store.has(THEME_STORAGE_KEY)).toBe(false);

    // Picking the level already shown is still a choice.
    screen.getByRole('button', { name: 'Slate' }).click();
    await waitFor(() => expect(store.get(THEME_STORAGE_KEY)).toBe('slate'));

    screen.getByRole('button', { name: 'Next' }).click();
    await waitFor(() => expect(store.get(THEME_STORAGE_KEY)).toBe('sketch'));
  });

  it('leaves the stored level alone on a page that pins another', async () => {
    const store = stubStorage('slate');
    document.documentElement.setAttribute(THEME_ATTRIBUTE, 'sketch');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    await waitFor(() => expect(document.documentElement.classList.contains('sketch')).toBe(true));
    expect(store.get(THEME_STORAGE_KEY)).toBe('slate');
  });

  describe('when another tab changes the stored level', () => {
    const changeElsewhere = (store: Map<string, string>, level: string, key = THEME_STORAGE_KEY) =>
      act(() => {
        store.set(key, level);
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: level }));
      });

    it('follows it, and does not write it back', async () => {
      const store = stubStorage('slate');
      const setItem = vi.spyOn(window.localStorage, 'setItem');
      render(<ThemeProvider><Probe /></ThemeProvider>);
      await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('slate'));

      changeElsewhere(store, 'sketch');

      expect(screen.getByTestId('level').textContent).toBe('sketch');
      expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe('sketch');
      expect(setItem).not.toHaveBeenCalled();
    });

    it('takes what is stored now over an event that is late', async () => {
      const store = stubStorage('sketch');
      render(<ThemeProvider><Probe /></ThemeProvider>);
      await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('sketch'));

      act(() => void window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'slate' })));

      expect(store.get(THEME_STORAGE_KEY)).toBe('sketch');
      expect(screen.getByTestId('level').textContent).toBe('sketch');
    });

    it('ignores another key, and a value that is not a level', async () => {
      const store = stubStorage('slate');
      render(<ThemeProvider><Probe /></ThemeProvider>);
      await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('slate'));

      // Stored without its own event, so that only reading at the wrong time would find it.
      store.set(THEME_STORAGE_KEY, 'sketch');
      changeElsewhere(store, 'sketch', 'something-else');
      expect(screen.getByTestId('level').textContent).toBe('slate');

      changeElsewhere(store, 'solarized');

      expect(screen.getByTestId('level').textContent).toBe('slate');
    });

    it.each([['scoped', { scoped: true }], ['not persisted', { persist: false }]])('stays as it is when %s', (_, props) => {
      const store = stubStorage();
      render(<ThemeProvider defaultLevel="slate" followSystem={false} {...props}><Probe /></ThemeProvider>);

      changeElsewhere(store, 'sketch');

      expect(screen.getByTestId('level').textContent).toBe('slate');
    });
  });

  it('uses the system mapping when no stored level or document level exists', async () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: true }) as MediaQueryList),
    });

    render(
      <ThemeProvider persist={false} followSystem>
        <Probe />
      </ThemeProvider>,
    );

    await waitFor(() =>
      expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe(SYSTEM_LEVEL.dark),
    );
    expect(screen.getByTestId('level').textContent).toBe(SYSTEM_LEVEL.dark);
  });

  it('themes a scoped subtree without changing the document or persisting', async () => {
    document.documentElement.setAttribute(THEME_ATTRIBUTE, 'slate');
    render(
      <ThemeProvider
        defaultLevel="sketch"
        persist
        followSystem={false}
        scoped
        className="mt-4"
      >
        <Probe />
      </ThemeProvider>,
    );

    const wrapper = screen.getByTestId('level').parentElement as HTMLElement;
    expect(wrapper.getAttribute(THEME_ATTRIBUTE)).toBe('sketch');
    expect(wrapper.className).toContain('mt-4');
    expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe('slate');
    await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('sketch'));
  });

  it('never reads or writes storage when persistence is disabled', async () => {
    // Replace the ambient storage with an explicit spy surface: jsdom's
    // `localStorage` is per-environment and asserting against its emptiness
    // proves nothing if a host ever swaps it out.
    const store = new Map<string, string>([[THEME_STORAGE_KEY, 'slate']]);
    const getItem = vi.fn((key: string) => store.get(key) ?? null);
    const setItem = vi.fn((key: string, value: string) => store.set(key, value));
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: { getItem, setItem },
    });

    try {
      render(
        <ThemeProvider defaultLevel="sketch" persist={false} followSystem={false}>
          <Probe />
        </ThemeProvider>,
      );

      await waitFor(() => expect(screen.getByTestId('level').textContent).toBe('sketch'));

      screen.getByRole('button', { name: 'Next' }).click();
      await waitFor(() =>
        expect(screen.getByTestId('level').textContent).not.toBe('sketch'),
      );

      expect(getItem).not.toHaveBeenCalled();
      expect(setItem).not.toHaveBeenCalled();
      expect(store.get(THEME_STORAGE_KEY)).toBe('slate');
    } finally {
      if (original) {
        Object.defineProperty(window, 'localStorage', original);
      } else {
        Reflect.deleteProperty(window, 'localStorage');
      }
    }
  });

  describe('given a level this version does not have', () => {
    // What a page outside the type check does after a rename: `midnight` became `slate`.
    const unknown = 'midnight' as ThemeLevel;

    it('draws the page on the default level and says why', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <ThemeProvider defaultLevel={unknown} persist={false} followSystem={false}>
          <Probe />
        </ThemeProvider>,
      );

      expect(screen.getByTestId('level').textContent).toBe(DEFAULT_LEVEL);
      expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe(DEFAULT_LEVEL);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toContain('no theme level "midnight"');
      warn.mockRestore();
    });

    it('falls back from setLevel too', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const Pick = () => {
        const { setLevel } = useTheme();
        return (
          <button type="button" onClick={() => setLevel(unknown)}>
            Pick
          </button>
        );
      };
      render(
        <ThemeProvider defaultLevel="sketch" persist={false} followSystem={false}>
          <Probe />
          <Pick />
        </ThemeProvider>,
      );
      screen.getByRole('button', { name: 'Pick' }).click();

      await waitFor(() => expect(screen.getByTestId('level').textContent).toBe(DEFAULT_LEVEL));
      warn.mockRestore();
    });

    it('never writes the unknown name into the init script', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const script = getThemeInitScript({ defaultLevel: unknown, followSystem: false });

      expect(script).not.toContain('midnight');
      expect(script).toContain(`v=${JSON.stringify(DEFAULT_LEVEL)}`);
      warn.mockRestore();
    });
  });
});
