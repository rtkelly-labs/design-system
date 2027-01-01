import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Browser, Page } from 'playwright';

import { launchChromium } from './capture.ts';
import { measureDomInventory } from './inventory.ts';
import { measureShape } from './shape.ts';
import { measureStrength } from './strength.ts';

/**
 * Each measure leaves out what an ancestor clips, and each works that out for itself. An embedded page is wrapped in
 * `display: contents`, which has no box: taken for a box of no size, it hid the whole page, and every comparison read
 * as no change.
 */

let browser: Browser;
let page: Page;
before(async () => {
  browser = await launchChromium();
  page = await browser.newPage({ viewport: { width: 400, height: 300 } });
});
after(() => browser?.close());

/** A framed card with a button in it, in a wrapper with the style given. */
const draw = (wrapper: string) =>
  page.setContent(`<div style="${wrapper}"><section style="width:200px;padding:20px;border:2px solid #333"><button style="width:80px;height:30px">Save</button></section></div>`);

const MEASURES = {
  inventory: async () => (await measureDomInventory(page)).length,
  strength: async () => (await measureStrength(page)).lines,
  shape: async () => (await measureShape(page, true)).checked,
};

for (const [name, measure] of Object.entries(MEASURES)) {
  test(`${name}: a wrapper with no box hides nothing, and one with a box hides what is outside it`, async () => {
    await draw('');
    const open = await measure();
    assert.ok(open > 0, 'there is something to measure');

    await draw('display:contents;overflow:hidden');
    assert.equal(await measure(), open);

    await draw('height:0;overflow:hidden');
    assert.equal(await measure(), 0);
  });
}
