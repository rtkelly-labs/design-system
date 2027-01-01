import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';

import { waitForStoryRendered } from './story-ready';

/** One picture of each story for each side, for `pnpm review:visual` to compare. See `playwright.review.config.ts`. */

const root = process.env.REVIEW_DIR ?? '';
const level = process.env.REVIEW_LEVEL ?? 'slate';
const ids = JSON.parse(readFileSync(`${root}/stories.json`, 'utf8')) as string[];

/** The stories a side has. One that is new has no "before", and one that was deleted has no "after". */
const has = (side: string) => new Set(Object.keys((JSON.parse(readFileSync(`${root}/storybook-${side}/index.json`, 'utf8')) as { entries: object }).entries));
const stories = { before: has('before'), after: has('after') };

for (const id of ids) {
  test(id, async ({ page }, { project }) => {
    test.skip(!stories[project.name as keyof typeof stories].has(id), 'This side does not have the story.');
    await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=level:${level}`);
    await waitForStoryRendered(page, id);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${root}/${project.name}/${id}.png`, animations: 'disabled', fullPage: true });
  });
}
