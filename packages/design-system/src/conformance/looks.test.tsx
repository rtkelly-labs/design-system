/**
 * What each component sets on the element its `className` lands on, which is what an app must not write over (ADR 0025).
 *
 * `api/looks.txt` is the committed list, and `ds-lint` reads it. `pnpm looks:update` rewrites it. A component is drawn with
 * every set of props on hand, because a look that only a variant has is still the component's. A part, such as `TableCell`,
 * is only drawn inside its parent, where a story may have given it a class, so a part sets what all of it has.
 */

import { cleanup, render } from '@testing-library/react';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { expectedSlot } from '../../scripts/slot-contract.mjs';
import { looksOf } from '../lib/looks';
import type { Look } from '../lib/looks';
import { analyse } from '../slots/exports';
import { FIXTURES } from '../slots/fixtures';
import { renderStory, storyNames } from '../slots/render';
import { Frame, subjects } from './subjects';
import type { Subject } from './subjects';

const INVENTORY = path.resolve(__dirname, '../../api/looks.txt');

/** A cell's words are the app's own, as a paragraph's are, so their colour and role are too. */
const CONTENT: Record<string, readonly Look[]> = { TableCell: ['ink', 'type'] };

const looksOn = (element: Element | null) => new Set([...(element?.classList ?? [])].flatMap(looksOf));

function ofComponent({ Component, candidates }: Subject): Set<Look> {
  const looks = new Set<Look>();
  for (const props of candidates) {
    try {
      render(<Frame><Component {...props} className="looks-at-this" /></Frame>);
      for (const look of looksOn(document.querySelector('.looks-at-this'))) looks.add(look);
    } catch {
      // Not props it renders from. `conformance.test.tsx` fails when there are none.
    } finally {
      cleanup();
    }
  }
  return looks;
}

/** Every story and fixture, as one document that is never attached. */
async function everything(): Promise<Document> {
  const { storyModules } = await analyse();
  const pages = [
    ...[...storyModules.values()].flat().flatMap((mod) => storyNames(mod).map((story) => renderStory(mod, story) ?? '')),
    ...Object.values(FIXTURES).map((fixture) => {
      try {
        return renderToStaticMarkup(<Frame>{fixture()}</Frame>);
      } catch {
        return '';
      }
    }),
  ];
  return new DOMParser().parseFromString(pages.join(''), 'text/html');
}

function ofPart(name: string, page: Document): Set<Look> {
  const [first, ...rest] = [...page.querySelectorAll(`[data-slot="${expectedSlot(name)}"]`)].map(looksOn);
  return new Set([...(first ?? [])].filter((look) => rest.every((one) => one.has(look))));
}

afterEach(() => vi.restoreAllMocks());

it('api/looks.txt is what each component sets', { timeout: 60_000 }, async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const components = (await subjects()).map((subject) => [subject.name, ofComponent(subject)] as const);
  const known = new Set(components.map(([name]) => name));
  const page = await everything();
  const { byClass } = await analyse();
  const parts = byClass.part.filter((name) => !known.has(name)).map((name) => [name, ofPart(name, page)] as const);

  const lines = [...components, ...parts]
    .map(([name, looks]) => [name, [...looks].filter((look) => !CONTENT[name]?.includes(look)).sort()] as const)
    .filter(([, looks]) => looks.length)
    .map(([name, looks]) => `${name}\t${looks.join(' ')}`);
  const text = `${lines.sort().join('\n')}\n`;
  if (process.env.UPDATE_LOOKS) writeFileSync(INVENTORY, text);
  expect(text, 'api/looks.txt is stale: run `pnpm looks:update` and commit the change').toBe(readFileSync(INVENTORY, 'utf8'));
});
