/**
 * What the compendium diff calls a change. The first half is arithmetic. The second drives Chromium
 * over two small documents with a compendium's markup, and is skipped without one.
 */

import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { countPdfPages } from '../src/pdf';
import { compareCompendiums, printChangedSheets, slots, summarise, type Unit } from './compendium.compare';

const unit = (name: string, detail: string, page: number, markup = ''): Unit => ({ key: `${name}/${detail}`, name, detail, page, width: 100, height: 40, markup });
const doc = (units: Unit[], order = ['Contents', 'Forms']) => ({ units, order, contents: 1 });

describe('compendium diff: what is reported', () => {
  it('gives a cell one place in both documents, as tall as the taller', () => {
    const places = slots([{ key: 'a', height: 500 }, { key: 'gone', height: 50 }], [{ key: 'a', height: 20 }, { key: 'b', height: 700 }], 1000);
    expect([...places]).toEqual([
      ['a', { shot: 0, top: 0 }],
      ['b', { shot: 1, top: 0 }],
      ['gone', { shot: 1, top: 708 }],
    ]);
  });

  it('groups cells by entry, with the sheets the changed ones are on', () => {
    const before = doc([unit('Button', 'sizes', 4), unit('Button', 'states', 5), unit('Old', 'x', 6)]);
    const after = doc([unit('Button', 'sizes', 7), unit('Button', 'states', 8), unit('New', 'x', 9)]);
    const diff = summarise(before, after, [{ key: 'Button/states', before: 'a', after: 'b' }, { key: 'New/x', after: 'c' }, { key: 'Old/x', before: 'd' }]);
    expect(diff.compared).toBe(3);
    expect(diff.entries.map(({ name, kind, pages, cells, units }) => [name, kind, pages.before, pages.after, cells, units.length])).toEqual([
      ['Button', 'changed', [5], [8], 2, 1],
      ['New', 'added', [], [9], 1, 1],
      ['Old', 'removed', [6], [], 1, 1],
    ]);
  });

  it('counts a cell that is gone among the cells of its entry', () => {
    const diff = summarise(doc([unit('Button', 'sizes', 1), unit('Button', 'old', 1)]), doc([unit('Button', 'sizes', 1)]), [{ key: 'Button/sizes', before: 'a', after: 'b' }, { key: 'Button/old', before: 'c' }]);
    expect(diff.entries.map(({ kind, cells, units }) => [kind, cells, units.length])).toEqual([['changed', 2, 2]]);
  });

  it('names an entry whose markup alone is different, and a new order', () => {
    const diff = summarise(doc([unit('Button', 'x', 1, '<a>')]), doc([unit('Button', 'x', 1, '<b>')], ['Forms', 'Contents']), []);
    expect(diff.entries).toEqual([]);
    expect(diff.markupOnly).toEqual(['Button']);
    expect(diff.order).toEqual({ before: ['Contents', 'Forms'], after: ['Forms', 'Contents'], contents: 1 });
  });
});

const executablePath = process.env.DS_REPORT_CHROMIUM || undefined;

/** A sheet of a compendium: a cell is a label, then the component on its rung. */
const sheet = (n: number, cells: [name: string, body: string][], label = 'Sketch') =>
  `<section data-page="${n}" class="break-after-page"><div style="box-sizing:border-box;padding:20px;min-height:297mm"><header><span>Compendium</span><span>Forms</span></header>${cells
    .map(([name, body]) => `<div data-plate="${name}" data-group="Forms" style="zoom:0.65"><div data-component="${name}" data-state="Default" data-rung="sketch" class="frame"><div>${label}</div><div>${body}</div></div></div>`)
    .join('')}</div></section>`;
const html = (sheets: string[], ink = 'rgb(0, 0, 0)') =>
  `<!doctype html><style>@media print{@page{size:A4;margin:0}}body{margin:0}.break-after-page{break-after:page}.frame{border:2px solid}.ink{color:${ink}}.box{border:1px solid;border-radius:9px}</style><main>${sheets.join('')}</main>`;
const line = '<p class="ink">One line</p>';
const round = '<div class="box">A curve, which is smoothed</div>';

describe.skipIf(!existsSync(executablePath ?? chromium.executablePath()))('compendium diff: what looks different (needs a local Chromium)', () => {
  let browser: Browser;
  const names = async (before: string, after: string) => (await compareCompendiums(browser, before, after)).entries.map(({ name, kind }) => `${name} ${kind}`);
  const pdf = path.resolve('.compendium-diff-test.pdf');

  beforeAll(async () => {
    browser = await chromium.launch({ executablePath });
  });
  afterAll(async () => {
    await browser.close();
    rmSync(pdf, { force: true });
  });

  it('finds nothing between a document and itself', async () => {
    const same = html([sheet(1, [['A', line], ['B', round]])]);
    expect(await names(same, same)).toEqual([]);
  });

  it('finds a colour that only the stylesheet changed, however little', async () => {
    const sheets = [sheet(1, [['A', line], ['B', round]])];
    expect(await names(html(sheets), html(sheets, 'rgb(6, 0, 0)'))).toEqual(['A changed']);
  });

  it('does not blame a cell for what grew above it, for the sheet it moved to, or for the label over it', async () => {
    const before = html([sheet(1, [['A', line], ['B', round], ['C', round]])]);
    const after = html([sheet(1, [['A', line + line], ['B', round]], 'Paper'), sheet(2, [['C', round]], 'Paper')]);
    expect(await names(before, after)).toEqual(['A changed']);
  });

  it('keeps a component that takes its height from the window off its neighbours', async () => {
    const tall = '<div style="min-height:80vh">Shell</div>';
    expect(await names(html([sheet(1, [['A', tall]]), sheet(2, [['B', round]])]), html([sheet(1, [['A', tall]]), sheet(2, [['B', round], ['C', line]])]))).toEqual(['C added']);
  });

  it('knows the dark theme by the name it had before', async () => {
    const dark = (name: string) => html([sheet(1, [['A', line]]).replace('data-rung="sketch"', `data-rung="${name}"`)]);
    expect(await names(dark('midnight'), dark('slate'))).toEqual([]);
  });

  it('photographs a chapter, which has its own zoom, at the size it is printed', async () => {
    const chapter = (body: string) => html([`<section data-page="1"><div><header><span>Compendium</span><span>Tour</span></header><div data-chapter="Type" style="zoom:0.5"><div style="width:400px;height:200px">${body}</div></div></div></section>`]);
    const [entry] = (await compareCompendiums(browser, chapter('one'), chapter('two'))).entries;
    const png = Buffer.from(entry!.units[0]!.after!.split(',')[1]!, 'base64');
    // The height in a PNG's header: 200px at half size, photographed at two pixels each.
    expect(png.readUInt32BE(20)).toBe(200);
  });

  it('prints only the later sheets that changed', async () => {
    const after = html([sheet(1, [['A', line]]), sheet(2, [['B', line]]), sheet(3, [['C', line]])]);
    const diff = await compareCompendiums(browser, html([sheet(1, [['A', line]]), sheet(2, [['B', round]]), sheet(3, [['C', line]]), sheet(4, [['D', line]])]), after);
    expect(diff.entries.map(({ name, kind }) => `${name} ${kind}`)).toEqual(['B changed', 'D removed']);
    expect(await printChangedSheets(browser, after, diff, pdf)).toEqual([2]);
    expect(countPdfPages(readFileSync(pdf))).toBe(1);
  });

  it('refuses a file that is no compendium', async () => {
    await expect(names('<main></main>', html([sheet(1, [['A', line]])]))).rejects.toThrow('earlier file has no compendium cells');
  });
});
