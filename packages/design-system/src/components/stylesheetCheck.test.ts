import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LEVELS } from '../theme/levels';

const MARKER = ':root { --ds-stylesheet: loaded; }';
const GROUND = LEVELS.slate.surface.base;
const TOKENS = `:root { --ds-surface-base: ${GROUND}; }`;
const UTILITY = `.bg-surface-base { background-color: ${GROUND}; }`;

function addStyles(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
}

describe('checkStylesheet', () => {
  let error: ReturnType<typeof vi.spyOn>;
  let checkStylesheet: () => void;

  beforeEach(async () => {
    error = vi.spyOn(console, 'error').mockImplementation(() => {});
    // The check runs once per page, so each case needs a module of its own.
    vi.resetModules();
    ({ checkStylesheet } = await import('./stylesheetCheck'));
  });

  afterEach(() => {
    error.mockRestore();
    document.head.querySelectorAll('style').forEach((style) => style.remove());
  });

  it('reports tokens without utilities, once', () => {
    addStyles(TOKENS);
    checkStylesheet();
    checkStylesheet();

    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[0]).toContain('Add Tailwind CSS v4');
  });

  it('reports styles.css whose imports were never resolved, so it has no tokens', () => {
    addStyles(MARKER);
    checkStylesheet();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('is silent when the utilities are there', () => {
    addStyles(TOKENS + UTILITY);
    checkStylesheet();
    expect(error).not.toHaveBeenCalled();
  });

  it('is silent when no stylesheet is loaded, as in a unit test', () => {
    checkStylesheet();
    expect(error).not.toHaveBeenCalled();
  });

  it('leaves nothing in the page', () => {
    addStyles(TOKENS);
    checkStylesheet();
    expect(document.body.childElementCount).toBe(0);
  });

  it('reads a marker that styles.css really sets', () => {
    expect(readFileSync('src/styles.css', 'utf8')).toContain('--ds-stylesheet: loaded;');
  });
});
