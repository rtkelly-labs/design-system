/**
 * What every component promises, checked once for all of them.
 *
 * A caller composes with a component through its root: a ref to it, props on it, a class that wins
 * over the component's own. Those are one contract, not a feature of each component, so they are
 * tested here and not in the component's own test file. That file is for what only it does.
 *
 * The components are found, not listed (`subjects.tsx`), so a new one is covered when it is
 * exported. `scripts/check-component-contract.mjs` asks some of the same questions of the source.
 * It stays, because it answers for React 18, where a component that only spreads its props drops
 * the ref; this suite runs on React 19, where the ref is one of the props.
 */

import { cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Frame, subjects } from './subjects';
import type { Props, Subject } from './subjects';

type Rule =
  /** Something on hand renders it. */
  | 'renders'
  /** The ref receives an element. */
  | 'ref'
  /** A prop it does not know reaches the DOM. */
  | 'props'
  /** The caller's class reaches the DOM, clears the component's own where the two conflict, and leaves the rest. */
  | 'className'
  /** The caller's inline style reaches the DOM. */
  | 'style'
  /** All of them land on the same element. */
  | 'one root'
  /** No warning or error from React, under StrictMode. */
  | 'quiet'
  /** The server's markup is what the client draws first. */
  | 'hydrates';

/** Whole pages and demos, which take content and not composition, and a few older components. */
const CLOSED: Rule[] = ['ref', 'props', 'className', 'style'];
/** Takes a class, and drops a ref and any prop it does not name. */
const CLASS_ONLY: Rule[] = ['ref', 'props', 'style'];

/**
 * What does not hold yet. The list only shrinks: fixing a component fails its test until its entry
 * goes too, and a new component does not get one.
 */
const KNOWN_GAPS: Record<string, Rule[]> = {
  BlogPost: CLOSED,
  DesignSandbox: CLOSED,
  ExperimentsView: CLOSED,
  LoremIpsumPost: CLOSED,
  NoteBlock: CLOSED,
  SaasLandingPage: CLOSED,
  Slide: CLOSED,
  SlideDeck: CLOSED,
  TLDR: CLOSED,

  Breadcrumbs: CLASS_ONLY,
  CodeTabs: CLASS_ONLY,
  DataTable: CLASS_ONLY,
  DocPager: CLASS_ONLY,
  DocsHeader: CLASS_ONLY,
  DocsLayout: CLASS_ONLY,
  DocsSidebar: CLASS_ONLY,
  PageHeader: CLASS_ONLY,
  SectionContainer: CLASS_ONLY,
  StatCard: CLASS_ONLY,
  TableOfContents: CLASS_ONLY,

  Tag: ['props', 'style'],
  // Its `card` form puts the caller's style on the box inside the root.
  Card: ['one root'],
  // The class goes to the frame, and the ref and props to the `<pre>` in it.
  CodeBlock: ['one root'],
};

/** The first set of props that puts a component's elements in the document. */
function mountable({ Component, candidates }: Subject): Props | undefined {
  return candidates.find((props) => {
    try {
      render(<Frame><Component {...props} /></Frame>);
      return document.querySelector('[data-slot]') !== null;
    } catch {
      return false;
    } finally {
      cleanup();
    }
  });
}

const isPadding = (name: string) => /^p[xytrbl]?-/.test(name);

const complaints = () => {
  const said: string[] = [];
  const listen = (...args: unknown[]) => { said.push(args.map(String).join(' ')); };
  vi.spyOn(console, 'error').mockImplementation(listen);
  vi.spyOn(console, 'warn').mockImplementation(listen);
  return said;
};

function broken(subject: Subject): { rules: Rule[]; said: string[] } {
  const said = complaints();
  const props = mountable(subject);
  if (!props) return { rules: ['renders'], said };
  said.length = 0;

  const { Component } = subject;
  const rules: Rule[] = [];
  let node: unknown = null;
  const ref = (element: unknown) => { if (element) node = element; };
  render(
    <StrictMode>
      <Frame><Component {...props} ref={ref} className="conformance p-[13px]" style={{ outlineWidth: 13 }} data-conformance="" /></Frame>
    </StrictMode>,
  );
  const spread = document.querySelector('[data-conformance]');
  const classed = document.querySelector('.conformance');
  const styled = document.querySelector('[style*="outline-width: 13px"]');
  const classes = [...(classed?.classList ?? [])];
  if (!(node instanceof Element)) rules.push('ref');
  if (!spread) rules.push('props');
  if (classes.filter(isPadding).join() !== 'p-[13px]') rules.push('className');
  if (!styled) rules.push('style');
  if (new Set([node, spread, classed, styled].filter(Boolean)).size > 1) rules.push('one root');
  if (said.length) rules.push('quiet');
  cleanup();

  const container = document.body.appendChild(document.createElement('div'));
  const element = <Frame><Component {...props} data-conformance="" /></Frame>;
  container.innerHTML = renderToString(element);
  // React reports a mismatch it recovers from here, and one it leaves, such as an attribute, to the console.
  const mismatches: unknown[] = [];
  const saidBefore = said.length;
  render(element, { container, hydrate: true, onRecoverableError: (error) => mismatches.push(error) });
  if (mismatches.length || said.length > saidBefore) rules.push('hydrates');
  said.push(...mismatches.map(String));
  const own = [...(document.querySelector('[data-conformance]')?.classList ?? [])].filter((name) => !isPadding(name));
  if (!rules.includes('className') && !own.every((name) => classes.includes(name))) rules.push('className');
  cleanup();
  container.remove();
  return { rules, said };
}

const all = await subjects();

describe('component conformance', () => {
  it.each(all)('$name', (subject) => {
    const { rules, said } = broken(subject);
    expect(rules, said.join('\n')).toEqual(KNOWN_GAPS[subject.name] ?? []);
  });

  it('lists gaps only for components that exist', () => {
    const names = new Set(all.map(({ name }) => name));
    expect(Object.keys(KNOWN_GAPS).filter((name) => !names.has(name))).toEqual([]);
  });
});
