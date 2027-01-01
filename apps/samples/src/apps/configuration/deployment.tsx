'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Badge, ErrorSummary, Input, PageState, Pipeline, Switch, useOptionalToast } from '@rtkelly-labs/design-system';
import type { ErrorSummaryError, PipelineItem } from '@rtkelly-labs/design-system';
import { SaveBar, SettingGroup } from '@/apps/settings/parts';
import { PairField, PresetField, ReadLines, VariableRows } from './fields';
import type { Line, Variable } from './fields';

interface Values {
  build: string;
  install: string;
  output: string;
  root: string;
  memory: string;
  timeout: string;
  least: string;
  most: string;
  host: string;
  path: string;
  health: boolean;
  healthPath: string;
  variables: Variable[];
}

const SAVED: Values = {
  build: 'pnpm turbo build --filter=web',
  install: 'pnpm install',
  output: 'apps/web/out',
  root: '/',
  memory: '2048',
  timeout: '45',
  least: '0',
  most: '10',
  host: 'studio.example.test',
  path: '/',
  health: true,
  healthPath: '/healthz',
  variables: [
    { id: 'var-1', name: 'NODE_ENV', value: 'production' },
    { id: 'var-2', name: 'API_URL', value: 'https://api.example.test' },
    { id: 'var-3', name: 'LOG_LEVEL', value: 'warn' },
    { id: 'var-4', name: 'STORAGE_TOKEN', value: 'sample-value-not-a-token' },
  ],
};

// The last deployment, with the settings below as they were for it.
const LATEST: PipelineItem[] = [
  { id: 'install', title: 'Install', state: 'done', steps: [
    { id: 'fetch', title: 'Fetch the code', state: 'done', detail: '4 s' },
    { id: 'packages', title: 'Install packages', state: 'done', detail: '38 s' },
  ] },
  { id: 'build', title: 'Build', state: 'done', content: '412 files, 9.6 MB.' },
  { id: 'regions', branches: [
    { id: 'eu', title: 'Ireland', stages: [{ id: 'eu-start', title: 'Start', state: 'done' }, { id: 'eu-health', title: 'Health check', state: 'done' }] },
    { id: 'us', title: 'Virginia', stages: [{ id: 'us-start', title: 'Start', state: 'done' }, { id: 'us-health', title: 'Health check', state: 'blocked', content: '/healthz answered 503 for 45 seconds.' }] },
  ] },
  { id: 'live', title: 'Take over', state: 'waiting' },
];

const BUILD: Omit<Line, 'value'>[] = [
  { key: 'build', label: 'Build command', fallback: 'npm run build', helperText: 'Runs in the root directory', presets: [{ value: 'npm run build' }, { value: 'pnpm build' }, { value: 'yarn build' }, { value: 'bun run build' }] },
  { key: 'output', label: 'Output directory', fallback: 'dist', helperText: 'What is served', presets: [{ value: 'dist' }, { value: 'build' }, { value: 'out' }, { value: 'public' }] },
  { key: 'install', label: 'Install command', fallback: 'pnpm install', helperText: 'Found from the lockfile', presets: [{ value: 'pnpm install' }, { value: 'npm ci' }, { value: 'yarn' }] },
  { key: 'root', label: 'Root directory', fallback: '/', helperText: 'Where commands run', presets: [{ value: '/' }, { value: 'apps/web' }] },
];

const MEMORY = [{ value: '512', label: '512 MB' }, { value: '1024', label: '1 GB' }, { value: '2048', label: '2 GB' }, { value: '4096', label: '4 GB' }];
const TIMEOUT = [{ value: '10', label: '10 s' }, { value: '30', label: '30 s' }, { value: '60', label: '1 min' }, { value: '300', label: '5 min' }];

const whole = (value: string) => (/^\d+$/.test(value) ? Number(value) : NaN);
const between = (value: string, least: number, most: number) => whole(value) >= least && whole(value) <= most;

function variableError(row: Variable, rows: readonly Variable[]): string | undefined {
  if (!row.name) return row.value ? 'Give this value a name' : undefined;
  if (!/^[A-Za-z_]\w*$/.test(row.name)) return 'Use letters, numbers and underscores, and do not start with a number';
  // Said on the later one: the first was there already.
  return rows.find((r) => r.name === row.name) === row ? undefined : `${row.name} is already here`;
}

function validate(v: Values): ErrorSummaryError[] {
  const out: ErrorSummaryError[] = [];
  if (!between(v.memory, 128, 8192)) out.push({ id: 'memory', message: 'Set memory between 128 and 8192 MB' });
  if (!between(v.timeout, 1, 900)) out.push({ id: 'timeout', message: 'Set the timeout between 1 and 900 seconds' });
  if (Number.isNaN(whole(v.least)) || !between(v.most, 1, 100)) out.push({ id: 'least', message: 'Use whole numbers, 100 at most' });
  else if (whole(v.least) > whole(v.most)) out.push({ id: 'least', message: 'The fewest is more than the most' });
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v.host) || !v.path.startsWith('/')) out.push({ id: 'host', message: 'Enter a domain such as example.com, and a path that starts with /' });
  if (v.health && !v.healthPath.startsWith('/')) out.push({ id: 'health-path', message: 'Start the health check path with /' });
  for (const row of v.variables) {
    const message = variableError(row, v.variables);
    if (message) out.push({ id: row.id, message });
  }
  return out;
}

const plain = (v: Values) => ({ ...v, variables: v.variables.filter((r) => r.name || r.value).map((r) => `${r.name}=${r.value}`).join('\n') });
function countDirty(a: Values, b: Values): number {
  const x = plain(a);
  const y = plain(b);
  return (Object.keys(x) as (keyof Values)[]).filter((k) => x[k] !== y[k]).length;
}

/**
 * A configuration page that would otherwise be a wall of text boxes. Each group
 * asks in the way that suits what it holds:
 *
 * - Build is checked far more than it is changed, so it is lines to read.
 * - Memory and the timeout have usual answers, so those fill a field that can
 *   still be typed over.
 * - Instances, and the address, are two fields that are one answer.
 * - The health check is on or off, and its path is asked for only when it is on.
 * - Variables are names and values, as many as there are.
 */
export default function DeploymentConfiguration() {
  const [saved, setSaved] = useState(SAVED);
  const [values, setValues] = useState(SAVED);
  const [attempt, setAttempt] = useState(0);
  const [tried, setTried] = useState(false);
  // The summary is of the last attempt; the fields' own messages follow what is typed.
  const [summary, setSummary] = useState<ErrorSummaryError[]>([]);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useOptionalToast();
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const set = (change: Partial<Values>) => setValues((v) => ({ ...v, ...change }));
  const errors = tried ? validate(values) : [];
  const errorFor = (id: string) => errors.find((e) => e.id === id)?.message;
  const dirty = countDirty(values, saved);

  function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const found = validate(values);
    setTried(found.length > 0);
    setSummary(found);
    setAttempt((n) => n + 1);
    if (found.length > 0) return;
    setSaving(true);
    timer.current = setTimeout(() => {
      setSaved(values);
      setSaving(false);
      toast?.show({ intent: 'success', title: 'Configuration saved', description: 'It is used by the next deployment.' });
    }, 400);
  }

  function discard() {
    setValues(saved);
    setTried(false);
    setSummary([]);
  }

  return (
    <main data-type-set="dense" id="main-content" aria-label="Deployment configuration" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-6 lg:pt-12">
      <header className="flex flex-col gap-2 border-b-2 border-edge-strong pb-6 lg:pb-8">
        <p className="m-0 font-mono text-sm text-content-secondary">studio / media-transcoder</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <h1 className="m-0 font-display text-4xl leading-none font-bold text-content-primary uppercase sm:text-5xl lg:text-6xl">Deployment</h1>
          <Badge status accent="secondary">Production</Badge>
        </div>
      </header>
      <PageState intent="danger" headline="The last deployment did not go live" className="pt-6 lg:pt-8">
        Virginia failed its health check. The version before it is still serving.
      </PageState>
      <form noValidate onSubmit={save}>
        {summary.length > 0 ? <div className="pt-10"><ErrorSummary key={attempt} errors={summary} /></div> : null}
        <SettingGroup title="Last deployment" lede="Stopped at 14:05, before it took over.">
          {() => <Pipeline density="compact" label="Last deployment" stages={LATEST} />}
        </SettingGroup>
        <SettingGroup title="Build" lede="How the code becomes a site.">
          {() => (
            <ReadLines
              lines={BUILD.map((line) => ({ ...line, value: values[line.key as 'build'] }))}
              onValueChange={(key, value) => set({ [key]: value })}
            />
          )}
        </SettingGroup>
        <SettingGroup title="Runtime" lede="How much it may use. Billed by the second.">
          {() => (
            <div className="flex flex-col gap-8">
              <PresetField id="memory" label="Memory, MB" inputMode="numeric" value={values.memory} onValueChange={(memory) => set({ memory })} presets={MEMORY} error={errorFor('memory')} helperText="Any amount from 128 to 8192" />
              <PresetField id="timeout" label="Timeout, seconds" inputMode="numeric" value={values.timeout} onValueChange={(timeout) => set({ timeout })} presets={TIMEOUT} error={errorFor('timeout')} helperText="A request is stopped after this, 900 at most" />
              <PairField
                name="Instances"
                narrow
                helperText="0 lets it sleep when idle"
                error={errorFor('least')}
                parts={[
                  { id: 'least', label: 'Fewest instances', inputMode: 'numeric', value: values.least, onValueChange: (least) => set({ least }) },
                  { id: 'most', label: 'Most instances', inputMode: 'numeric', value: values.most, onValueChange: (most) => set({ most }) },
                ]}
              />
            </div>
          )}
        </SettingGroup>
        <SettingGroup title="Network" lede="How it is reached and watched.">
          {() => (
            <div className="flex flex-col gap-8">
              <PairField
                name="Address"
                uneven
                error={errorFor('host')}
                parts={[
                  { id: 'host', label: 'Domain', value: values.host, onValueChange: (host) => set({ host }) },
                  { id: 'path', label: 'Path', value: values.path, onValueChange: (path) => set({ path }) },
                ]}
              />
              <div className="flex flex-col gap-4">
                <Switch label="Health check" helperText="A new version takes over only once it answers 200" checked={values.health} onCheckedChange={(health) => set({ health })} />
                {values.health ? (
                  <div className="max-w-sm border-l-2 border-edge-strong pl-5">
                    <Input id="health-path" label="Path to ask" value={values.healthPath} error={errorFor('health-path')} onChange={(event) => set({ healthPath: event.target.value })} />
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </SettingGroup>
        <SettingGroup title="Variables" lede="Read by the build and the running site.">
          {() => (
            <VariableRows
              rows={values.variables}
              onRowsChange={(variables) => set({ variables })}
              errorFor={(row) => (tried ? variableError(row, values.variables) : undefined)}
            />
          )}
        </SettingGroup>
        {dirty > 0 ? <SaveBar dirtyCount={dirty} onDiscard={discard} saving={saving} /> : null}
      </form>
    </main>
  );
}
