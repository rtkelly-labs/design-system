/**
 * Every exported component, with props it renders from. Both are found, not listed: `analyse()`
 * classifies the exports, and the props come from the component's stories or its fixture in
 * `src/slots/fixtures.tsx`. A new component is held to the contract by having a story.
 */

import { isValidElement, useEffect } from 'react';
import type { ComponentProps, ComponentType, ReactNode } from 'react';
import * as ds from '../index';
import { A11yProvider } from '../components/A11yProvider';
import { ThemeProvider } from '../components/ThemeProvider';
import { TimeRangeProvider } from '../components/TimeRange';
import { analyse } from '../slots/exports';
import { FIXTURES } from '../slots/fixtures';
import { storyNames } from '../slots/render';

export type Props = Record<string, unknown>;
export interface Subject {
  name: string;
  Component: ComponentType<Props>;
  /** Props to try, most specific first. */
  candidates: Props[];
}

/** An area with the right button pressed on it, since that is all that opens a `ContextMenu`. */
function Pressed(props: ComponentProps<'p'>) {
  useEffect(() => {
    document.querySelector('[data-pressed]')?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  }, []);
  return <p {...props} data-pressed="" />;
}

/**
 * For a component every story draws through a `render` function, where the props cannot be read
 * back, and for one `analyse()` files as a part of another though it stands alone.
 */
const PROPS: Record<string, Props> = {
  ActivityGrid: { data: [{ date: '2026-01-05', count: 2 }] },
  ComparisonPoint: { kind: 'merge-base', commit: { id: 'b' }, base: { id: 'a' } },
  CommitGraph: { commits: [{ id: 'b', parents: ['a'], subject: 'Second' }, { id: 'a', subject: 'First' }] },
  GanttChart: { items: [{ label: 'Build', start: '2026-01-05', end: '2026-01-09' }] },
  TextArea: { label: 'Notes' },
  ContextMenu: { label: 'Row', trigger: <Pressed />, children: 'x' },
  DisplayPanel: { trigger: <button type="button">Display</button>, defaultOpen: true },
  MobileNav: { label: 'Site', children: 'x', defaultOpen: true },
  ResourceState: { state: { data: 'ready' }, children: String },
};

/** What a component may expect above it. */
export function Frame({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <A11yProvider persist={false}>
        <TimeRangeProvider now={0}>{children}</TimeRangeProvider>
      </A11yProvider>
    </ThemeProvider>
  );
}

export async function subjects(): Promise<Subject[]> {
  const { exports, storyModules } = await analyse();
  return exports
    .filter((entry) => entry.class === 'component' || entry.name in PROPS)
    .map(({ name }) => {
      const Component = (ds as unknown as Record<string, ComponentType<Props>>)[name]!;
      const fixture = FIXTURES[name]?.();
      const fromStories = (storyModules.get(name) ?? []).flatMap((mod) => {
        const meta = mod.default as { args?: Props };
        return storyNames(mod).map((story) => ({ ...meta.args, ...(mod[story] as { args?: Props }).args }));
      });
      return {
        name,
        Component,
        candidates: [
          ...(PROPS[name] ? [PROPS[name]] : []),
          ...(isValidElement<Props>(fixture) && fixture.type === Component ? [fixture.props] : []),
          ...fromStories,
          { children: 'x' },
        ],
      };
    });
}
