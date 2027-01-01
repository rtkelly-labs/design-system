import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, type Language } from '../src/conformance/languages';
import { waitForStoryRendered } from './story-ready';

/**
 * Every component draws in every test language, and fits where it fits in English (ADR 0024).
 *
 * `src/conformance/languages.test.tsx` says that no message throws or loses a value. This says what only a browser can:
 * that the words, in their own script and direction, do not push a page sideways or run out of their own box. One story for each component, which is
 * the visual suite's own list, on a phone and on a desk.
 *
 * It compares with English because some stories are wider than a phone by themselves, and that is not the translation's
 * doing.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ids = [...new Set([...readFileSync(path.join(ROOT, 'tests/visual.spec.ts'), 'utf8').matchAll(/id: '([a-z0-9-]+--[a-z0-9-]+)'/g)].map((m) => m[1]!))];

const SIZES = { phone: { width: 375, height: 800 }, desk: { width: 1280, height: 800 } };

/** Puts the open story into a language from Storybook's own switch, as a reader of it does, and waits for the page to say so. */
async function speak(page: Page, language: string, direction: string) {
  await page.evaluate((globals) => {
    const { __STORYBOOK_PREVIEW__: preview } = window as unknown as { __STORYBOOK_PREVIEW__: { channel: { emit: (event: string, data: unknown) => void } } };
    preview.channel.emit('updateGlobals', { globals });
  }, { language, direction });
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await expect(page.locator('html')).toHaveAttribute('dir', direction);
}

/** What does not fit, on a phone and on a desk: the page past its side, and each text that runs out of its own box. */
async function misfits(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const size of ['desk', 'phone'] as const) {
    await page.setViewportSize(SIZES[size]);
    const here = await page.evaluate(async () => {
      // Twice: the first draw asks for the face of a new script, and a component that measures itself draws again after it.
      for (let i = 0; i < 2; i += 1) {
        await new Promise(requestAnimationFrame);
        await document.fonts.ready;
      }
      await new Promise(requestAnimationFrame);
      const root = document.documentElement;
      const out = root.scrollWidth > root.clientWidth ? ['the page'] : [];
      for (const element of document.querySelectorAll<HTMLElement>('#storybook-root *')) {
        // The gap beside a box takes this much, and the side bearing of a letter is often a pixel or two.
        if (element.scrollWidth <= element.clientWidth + 4 || element.clientWidth < 3) continue;
        const style = getComputedStyle(element);
        if (style.overflowX !== 'visible' || style.display === 'inline' || style.visibility === 'hidden') continue;
        if (![...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) continue;
        out.push(`the text of ${element.dataset.slot ?? element.closest<HTMLElement>('[data-slot]')?.dataset.slot ?? element.tagName}`);
      }
      return out;
    });
    found.push(...here.map((what) => `${what}, ${size}`));
  }
  return [...new Set(found)];
}

test.describe('Languages', () => {
  for (const id of ids) {
    // It sets its own widths, so the mobile project would only do it again.
    test(id, { tag: '@chromium-only' }, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.setViewportSize(SIZES.desk);
      await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=language:en;direction:ltr`);
      await waitForStoryRendered(page, id);
      const english = new Set(await misfits(page));
      const wrong: string[] = [];
      for (const language of Object.keys(LANGUAGES) as Language[]) {
        await speak(page, language, language === 'ar' ? 'rtl' : 'ltr');
        wrong.push(...(await misfits(page)).filter((what) => !english.has(what)).map((what) => `${LANGUAGES[language].name}: ${what}`));
      }
      await expect(page.locator('body'), 'it throws').toHaveClass(/sb-show-main/);
      expect(errors, 'it throws').toEqual([]);
      expect(wrong, 'it does not fit, where English does').toEqual([]);
    });
  }
});
