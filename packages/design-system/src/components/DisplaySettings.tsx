'use client';

import { forwardRef, useId, useRef } from 'react';
import type { HTMLAttributes } from 'react';
import { recipe } from '../lib/recipe';
import { a11yChanged } from './A11ySettings';
import { useA11y } from './A11yProvider';
import { A11Y_DEFAULT } from './a11yInitScript';
import type { A11ySetting } from './a11yInitScript';
import type { AppShellSetting } from './AppShell';
import { Button } from './Button';
import { OTHER_SETTINGS, QUICK_SETTINGS, SettingRows, WORDS } from './displaySettingRows';
import { Input } from './Input';
import { SiteLink } from './LinkProvider';
import { SegmentedControl } from './SegmentedControl';
import { Switch } from './Switch';
import { TimeSeriesChart } from './TimeSeriesChart';
import { DiffView } from './review/DiffView';

const displaySettings = recipe({
  slots: {
    root: '@container min-w-0 type-body text-content-primary',
    body: 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @4xl:items-start @4xl:[&>*]:col-start-1',
    section: 'grid min-w-0 content-start gap-5 border-edge-subtle not-first:border-t-2 not-first:pt-5',
    head: 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2',
    title: 'm-0 type-heading-3',
    rows: 'grid min-w-0 content-start gap-5',
    row: 'flex-wrap justify-between type-body type-strong text-content-primary',
    // Beside every setting, and in view for all of them. With no room for that it is under the ones it is most for.
    sample: 'grid min-w-0 content-start gap-4 border border-edge-default bg-surface-raised p-4 @4xl:sticky @4xl:top-6 @4xl:col-start-2! @4xl:row-span-4 @4xl:row-start-1',
    note: 'm-0 type-data text-content-secondary',
    pages: 'm-0 grid list-none gap-0 border-y border-edge-subtle p-0 divide-y divide-edge-subtle',
    page: 'flex flex-wrap items-center gap-x-4 gap-y-1 py-2',
    name: 'min-w-0 flex-1 underline underline-offset-2 hover:decoration-2 [overflow-wrap:anywhere]',
  },
});

const HOUR = Date.UTC(2026, 0, 5, 12);
const line = (id: string, label: string, values: readonly number[]) => ({ id, label, points: values.map((value, at) => [HOUR + at * 300_000, value] as const) });
const LINES = [line('p50', 'p50', [12, 14, 13, 16, 15, 17, 16]), line('p95', 'p95', [28, 30, 27, 36, 33, 31, 34]), line('p99', 'p99', [44, 41, 52, 60, 55, 48, 51])];
const DIFF = [{
  header: '@@ -1,2 +1,2 @@',
  lines: [
    { kind: 'context', oldNumber: 1, newNumber: 1, text: 'retries:' },
    { kind: 'removed', oldNumber: 2, text: '  limit: 3' },
    { kind: 'added', newNumber: 2, text: '  limit: 5' },
  ],
}] as const;

/** Something for each setting to change: code, a diff, lines that cross, and things to press. */
function Sample({ className }: { className: string }) {
  return (
    <div role="group" aria-label="Sample" data-slot="display-settings-sample" className={className}>
      <pre className="m-0 overflow-x-auto border border-edge-subtle bg-code-ground p-3 type-code">
        <span className="text-syntax-comment">{'// One retry, then give up.'}</span>
        {'\n'}
        <span className="text-syntax-keyword">const</span> job: <span className="text-syntax-type">Job</span> = <span className="text-syntax-function">retry</span>(<span className="text-syntax-string">{"'sync'"}</span>, <span className="text-syntax-constant">1</span>);
      </pre>
      <DiffView path="config.yaml" hunks={DIFF.map((hunk) => ({ ...hunk, lines: [...hunk.lines] }))} collapsible={false} />
      <TimeSeriesChart title="Latency" showTitle={false} series={LINES} density="compact" height={140} unit="ms" zoomable={false} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1"><Input label="Retries" defaultValue="5" /></div>
        <Button>Run now</Button>
      </div>
      <Switch label="Page the owner" defaultChecked />
    </div>
  );
}

export interface DisplaySettingsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> {
  /** Settings of your own, first under Appearance. */
  settings?: readonly AppShellSetting[];
  /** What to call a page that has settings of its own, from its path. The path itself by default. */
  pageName?: (path: string) => string;
  /** Merged into the root's classes. */
  className?: string;
}

/**
 * Every setting a reader has, as the body of a page: the look of the site, what makes it easier to read and use beside
 * a sample that shows it, and the pages with settings of their own. Each takes effect as it is chosen, so there is
 * nothing to save.
 *
 * Put it under a title at an address of its own and give that address to the `A11yProvider` as `settingsHref`: the
 * panels behind a button then hold a few quick options and a link here.
 *
 * @example
 * ```tsx
 * <PageHeader title="Display" />
 * <DisplaySettings />
 * ```
 */
export const DisplaySettings = forwardRef<HTMLDivElement, DisplaySettingsProps>(function DisplaySettings(
  { settings: own = [], pageName = (path) => path, className, ...props },
  ref,
) {
  const { state, replace, reset } = useA11y();
  const id = useId();
  const pagesTitle = useRef<HTMLHeadingElement>(null);
  const styles = displaySettings();
  const pages = Object.entries(state.pages ?? {}).sort(([a], [b]) => a.localeCompare(b));

  /** A heading, with a button that puts back the settings under it. */
  const head = (name: string, group: readonly A11ySetting[]) => (
    <div className={styles.head()}>
      <h2 id={`${id}-${name}`} className={styles.title()}>{name}</h2>
      <Button
        size="sm"
        variant="quiet"
        aria-label={`${name} back to standard`}
        disabled={group.every((setting) => state[setting] === A11Y_DEFAULT[setting])}
        onClick={() => replace({ ...state, ...Object.fromEntries(group.map((setting) => [setting, A11Y_DEFAULT[setting]])) })}
      >
        Back to standard
      </Button>
    </div>
  );

  return (
    <div ref={ref} data-slot="display-settings" className={styles.root({ class: className })} {...props}>
      <div className={styles.body()}>
        <section aria-labelledby={`${id}-Appearance`} className={styles.section()}>
          {head('Appearance', QUICK_SETTINGS)}
          <div className={styles.rows()}>
            {own.map((setting) => <SegmentedControl key={setting.label} {...setting} data-control-size="sm" className={styles.row()} />)}
            <SettingRows only={QUICK_SETTINGS} perPage={false} />
          </div>
        </section>
        <section aria-labelledby={`${id}-Accessibility`} className={styles.section()}>
          {head('Accessibility', OTHER_SETTINGS)}
          <div className={styles.rows()}><SettingRows only={OTHER_SETTINGS} theme={false} /></div>
        </section>
        <Sample className={styles.sample()} />
        <section aria-labelledby={`${id}-pages`} className={styles.section()}>
          <h2 id={`${id}-pages`} ref={pagesTitle} tabIndex={-1} className={styles.title()}>Pages with their own settings</h2>
          {pages.length === 0 ? (
            <p className={styles.note()}>None. Turn on “Text and density only on this page” in the settings of any page to give it its own.</p>
          ) : (
            <ul className={styles.pages()}>
              {pages.map(([path, { text, density }]) => (
                <li key={path} className={styles.page()}>
                  <SiteLink href={path} className={styles.name()}>{pageName(path)}</SiteLink>
                  <span className="text-content-secondary">{WORDS.text.choices[text]} text, {WORDS.density.choices[density].toLowerCase()} density</span>
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      const { [path]: _, ...others } = state.pages ?? {};
                      replace({ ...state, pages: others });
                      pagesTitle.current?.focus();
                    }}
                    aria-label={`Remove the settings of ${pageName(path)}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <Button className="justify-self-start" disabled={!a11yChanged(state)} onClick={reset}>Everything back to standard</Button>
      </div>
    </div>
  );
});

DisplaySettings.displayName = 'DisplaySettings';
