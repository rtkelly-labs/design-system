'use client';

import { useId, useRef } from 'react';
import type { HTMLAttributes, RefAttributes } from 'react';
import { recipe } from '../lib/recipe';
import { a11yChanged } from './A11ySettings';
import { useA11y } from './A11yProvider';
import { A11Y_DEFAULT } from './a11yInitScript';
import type { A11ySetting } from './a11yInitScript';
import type { AppShellSetting } from './AppShell';
import { Button } from './Button';
import { ResetButton } from './ResetButton';
import { OTHER_SETTINGS, QUICK_SETTINGS, SettingRows } from './displaySettingRows';
import { Input } from './Input';
import { SiteLink } from './LinkProvider';
import { SegmentedControl } from './SegmentedControl';
import { Switch } from './Switch';
import { TimeSeriesChart } from './TimeSeriesChart';
import { DiffView } from './review/DiffView';
import { a11ySettings as a11ySettingsMessages, displaySettings as displaySettingsMessages } from '../messages/en/controls';
import type { Labels, MessagesOf } from '../messages/messages';
import { useMessages } from './LocaleProvider';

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
/** The sample of code, in pieces: the colour of each, and what it says. */
const CODE: readonly (readonly [colour: string | null, code: string])[] = [
  ['text-syntax-keyword', 'const'], [null, ' job: '], ['text-syntax-type', 'Job'], [null, ' = '], ['text-syntax-function', 'retry'],
  [null, '('], ['text-syntax-string', "'sync'"], [null, ', '], ['text-syntax-constant', '1'], [null, ');'],
];

function Sample({ className, messages }: { className: string; messages: MessagesOf<'displaySettings'> }) {
  return (
    <div role="group" aria-label={messages.sample} data-slot="display-settings-sample" className={className}>
      {/* Larger text on a phone makes it scroll, which the keyboard can only do from inside it. */}
      <pre role="region" tabIndex={0} aria-label={messages.sampleCode} className="m-0 overflow-x-auto border border-edge-subtle bg-code-ground p-3 type-code">
        <span className="text-syntax-comment">{messages.sampleComment}</span>
        {'\n'}
        {CODE.map(([colour, code], at) => (colour ? <span key={at} className={colour}>{code}</span> : code))}
      </pre>
      <DiffView path="config.yaml" hunks={DIFF.map((hunk) => ({ ...hunk, lines: [...hunk.lines] }))} collapsible={false} />
      <TimeSeriesChart title={messages.sampleChart} showTitle={false} series={LINES} density="compact" height={140} unit="ms" zoomable={false} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1"><Input label={messages.sampleField} defaultValue="5" /></div>
        <Button>{messages.sampleButton}</Button>
      </div>
      <Switch label={messages.sampleSwitch} defaultChecked />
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
  /** Words to use instead of this component's own and the settings' inside it, for this one alone (ADR 0024). */
  labels?: Labels<'displaySettings'> & Labels<'a11ySettings'>;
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
export function DisplaySettings(
  { ref, settings: own = [], pageName = (path) => path, className, labels, ...props }: DisplaySettingsProps & RefAttributes<HTMLDivElement>,
) {
  const messages = useMessages('displaySettings', displaySettingsMessages, labels);
  const rows = useMessages('a11ySettings', a11ySettingsMessages, labels);
  const { state, replace, reset } = useA11y();
  const id = useId();
  const pagesTitle = useRef<HTMLHeadingElement>(null);
  const styles = displaySettings();
  const pages = Object.entries(state.pages ?? {}).sort(([a], [b]) => a.localeCompare(b));

  /** A heading, with a button that puts back the settings under it. */
  const head = (key: string, name: string, group: readonly A11ySetting[]) => (
    <div className={styles.head()}>
      <h2 id={`${id}-${key}`} className={styles.title()}>{name}</h2>
      <ResetButton
        size="sm"
        variant="quiet"
        aria-label={messages.groupResetLabel(name)}
        unchanged={group.every((setting) => state[setting] === A11Y_DEFAULT[setting])}
        onClick={() => replace({ ...state, ...Object.fromEntries(group.map((setting) => [setting, A11Y_DEFAULT[setting]])) })}
      >
        {messages.groupReset}
      </ResetButton>
    </div>
  );

  return (
    <div ref={ref} data-slot="display-settings" className={styles.root({ class: className })} {...props}>
      <div className={styles.body()}>
        <section aria-labelledby={`${id}-Appearance`} className={styles.section()}>
          {head('Appearance', messages.appearance, QUICK_SETTINGS)}
          <div className={styles.rows()}>
            {own.map((setting) => <SegmentedControl key={setting.label} {...setting} data-control-size="sm" className={styles.row()} />)}
            <SettingRows labels={labels} only={QUICK_SETTINGS} perPage={false} />
          </div>
        </section>
        <section aria-labelledby={`${id}-Accessibility`} className={styles.section()}>
          {head('Accessibility', messages.accessibility, OTHER_SETTINGS)}
          <div className={styles.rows()}><SettingRows labels={labels} only={OTHER_SETTINGS} theme={false} /></div>
        </section>
        <Sample className={styles.sample()} messages={messages} />
        <section aria-labelledby={`${id}-pages`} className={styles.section()}>
          <h2 id={`${id}-pages`} ref={pagesTitle} tabIndex={-1} className={styles.title()}>{messages.pages}</h2>
          {pages.length === 0 ? (
            <p className={styles.note()}>{messages.noPages(rows.onlyThisPage)}</p>
          ) : (
            <ul className={styles.pages()}>
              {pages.map(([path, { text, density }]) => (
                <li key={path} className={styles.page()}>
                  <SiteLink href={path} className={styles.name()}>{pageName(path)}</SiteLink>
                  <span className="text-content-secondary">{messages.pageSummary(rows.choice('text', text), rows.choice('density', density))}</span>
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      const { [path]: _, ...others } = state.pages ?? {};
                      replace({ ...state, pages: others });
                      pagesTitle.current?.focus();
                    }}
                    aria-label={messages.removePageLabel(pageName(path))}
                  >
                    {messages.removePage}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <ResetButton className="justify-self-start" unchanged={!a11yChanged(state)} onClick={reset}>{messages.resetAll}</ResetButton>
      </div>
    </div>
  );
}
