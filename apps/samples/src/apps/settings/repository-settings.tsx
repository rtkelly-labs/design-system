'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  ErrorSummary,
  Fieldset,
  Input,
  Radio,
  RadioGroup,
  Select,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TextArea,
  cn,
  useOptionalToast,
} from '@umbound/design-system';
import type { ErrorSummaryError } from '@umbound/design-system';
import { useWords } from '../../languages/useWords';
import { STRIP, StripArrows, useScrollCue } from '../scroll-cue';
import { ApiKeys } from './api-keys';
import { DangerZone } from './danger-zone';
import { SaveBar, SettingGroup, SettingRow } from './parts';
import { settingsWords } from './words';

interface Values {
  name: string;
  description: string;
  website: string;
  branch: string;
  visibility: (typeof VISIBILITY)[number];
  issues: boolean;
  wiki: boolean;
  discussions: boolean;
  projects: boolean;
  squash: boolean;
  rebase: boolean;
  mergeCommit: boolean;
  autoDelete: boolean;
}

const SAVED: Values = {
  name: 'media-transcoder',
  description: 'Batch transcoding for the studio queue. Wraps ffmpeg, adds retries.',
  website: '',
  branch: 'main',
  visibility: 'private',
  issues: true,
  wiki: false,
  discussions: false,
  projects: true,
  squash: true,
  rebase: true,
  mergeCommit: false,
  autoDelete: true,
};

const SECTIONS = ['general', 'features', 'keys', 'danger'] as const;
const VISIBILITY = ['public', 'internal', 'private'] as const;
const FEATURES = ['issues', 'wiki', 'discussions', 'projects'] as const;
/** The most a description may be long. */
const LONGEST = 120;

const BRANCHES = ['main', 'develop', 'release/2026.10', 'legacy-ffmpeg-6'].map((b) => ({ value: b, label: b }));

function isValidWebsite(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.');
  } catch {
    return false;
  }
}

const countDirty = (a: Values, b: Values) =>
  (Object.keys(a) as (keyof Values)[]).filter((k) => a[k] !== b[k]).length;

/**
 * A repository settings page. The repository's name leads, because the first
 * question here is which one you are about to change. Under it a tab for each
 * section, and in a section each group's name and reason beside its controls.
 * A save bar is pinned while the form is dirty, and an error summary takes
 * focus on a failed save. Developer keys (Stripe's shape) and the destructive
 * actions have sections of their own.
 */
export default function RepositorySettings() {
  const words = useWords(settingsWords);
  const uid = useId();
  const [section, setSection] = useState('general');
  const [saved, setSaved] = useState<Values>(SAVED);
  const [values, setValues] = useState<Values>(SAVED);
  const [errors, setErrors] = useState<ErrorSummaryError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useOptionalToast();
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const id = (k: string) => `${uid}${k}`;
  const dirty = countDirty(values, saved);
  const sectionErrors = errors.filter((error) => (section === 'features') === (error.id === id('merge')));
  const otherSection = section === 'features' ? 'general' : 'features';
  const otherErrorCount = errors.length - sectionErrors.length;
  const errorFor = (k: string) => errors.find((e) => e.id === id(k))?.message;
  const set = <K extends keyof Values>(k: K, v: Values[K]) => setValues((c) => ({ ...c, [k]: v }));

  function validate(): ErrorSummaryError[] {
    const out: ErrorSummaryError[] = [];
    if (!values.name.trim()) out.push({ id: id('name'), message: words.nameMissing });
    else if (!/^[A-Za-z0-9._-]+$/.test(values.name)) out.push({ id: id('name'), message: words.nameWrong });
    if (values.description.length > LONGEST) out.push({ id: id('description'), message: words.descriptionLong(LONGEST) });
    if (values.website && !isValidWebsite(values.website)) out.push({ id: id('website'), message: words.websiteWrong });
    if (!values.squash && !values.rebase && !values.mergeCommit) out.push({ id: id('merge'), message: words.mergingNone });
    return out;
  }

  function save(event?: FormEvent) {
    event?.preventDefault();
    if (saving) return;
    const next = validate();
    setErrors(next);
    setAttempt((n) => n + 1);
    if (next.length) {
      setSection(next.some((e) => e.id === id('merge')) && next.length === 1 ? 'features' : 'general');
      return;
    }
    setSaving(true);
    timer.current = setTimeout(() => {
      setSaved(values);
      setSaving(false);
      toast?.show({ intent: 'success', title: words.saved, description: values.name });
    }, 400);
  }

  function discard() {
    setValues(saved);
    setErrors([]);
  }

  const problems = errors.length === 0 ? null : (
    <div className="flex flex-col gap-4 pt-10">
      <ErrorSummary key={`${attempt}-${section}`} errors={sectionErrors} />
      {otherErrorCount > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="tertiary" onClick={() => setSection(otherSection)}>
            {words.reviewErrors(otherErrorCount)}
          </Button>
          <span className="type-data text-content-secondary">{words.errorsIn(words.tab[otherSection])}</span>
        </div>
      ) : null}
    </div>
  );
  const saveBar = dirty > 0 ? <SaveBar dirtyCount={dirty} onDiscard={discard} saving={saving} /> : null;

  const stripRef = useRef<HTMLDivElement>(null);
  const cue = useScrollCue(() => stripRef.current?.querySelector('[role=tablist]')?.closest<HTMLElement>('.overflow-x-auto') ?? null);

  return (
    <main data-type-set="dense" id="main-content" aria-label={words.page} className="mx-auto w-full max-w-6xl px-4 pt-8 pb-16 sm:px-6 lg:pt-12">
      <header className="mb-6 flex flex-col gap-2 lg:mb-8">
        <p className="m-0 type-data text-content-secondary"><bdi dir="ltr">studio /</bdi></p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <h1 className="m-0 min-w-0 font-display text-4xl leading-none font-bold break-words text-content-primary sm:text-5xl lg:text-6xl">
            {saved.name}
          </h1>
          <Badge status accent="secondary">{words[saved.visibility].state}</Badge>
        </div>
      </header>
      {/* The section's mark: lit on `slate`, hatched in pen on `sketch`.
          Once on a page, and on few pages: see the design-taste skill. */}
      <div
        aria-hidden="true"
        className={cn(
          'h-4 border-2 border-b-0 slate:bg-current sketch:bg-[repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_8px)]',
          section === 'danger' ? 'border-intent-danger text-intent-danger' : 'border-accent-primary text-accent-primary',
        )}
      />
      <Tabs value={section} onValueChange={setSection} accent={section === 'danger' ? 'danger' : 'primary'}>
        <div ref={stripRef} className={STRIP}>
          <StripArrows cue={cue} />
          <TabsList label={words.sections}>
            {SECTIONS.map((id) => <TabsTab key={id} value={id}>{words.tab[id]}</TabsTab>)}
          </TabsList>
        </div>
        <TabsPanel value="general">
          <form noValidate onSubmit={save}>
            {problems}
            <SettingGroup title={words.repository} lede={words.repositoryLede}>
              {(titleId) => (
                <Fieldset aria-labelledby={titleId} className="gap-6">
                  <Input id={id('name')} name="name" label={words.name} required value={values.name} onChange={(e) => set('name', e.target.value)} error={errorFor('name')} helperText={words.nameHelp} />
                  <TextArea id={id('description')} name="description" dir="auto" label={words.description} rows={2} value={values.description} onChange={(e) => set('description', e.target.value)} error={errorFor('description')} helperText={words.descriptionHelp(values.description.length, LONGEST)} />
                  <Input id={id('website')} name="website" type="url" dir="ltr" label={words.website} placeholder="https://" value={values.website} onChange={(e) => set('website', e.target.value)} error={errorFor('website')} />
                  <Select id={id('branch')} name="branch" label={words.branch} options={BRANCHES} value={values.branch} onValueChange={(v) => set('branch', v)} helperText={words.branchHelp} />
                </Fieldset>
              )}
            </SettingGroup>
            <SettingGroup title={words.visibility} lede={words.visibilityLede}>
              {(titleId) => (
                <div className="flex flex-col gap-6">
                  <RadioGroup aria-labelledby={titleId} name="visibility" value={values.visibility} onValueChange={(v) => set('visibility', v as Values['visibility'])}>
                    <div className="border strong:border-2 border-edge-default strong:border-edge-strong">
                      {VISIBILITY.map((v) => (
                        <div key={v} className="relative border-b strong:border-b-2 border-edge-default strong:border-edge-strong py-4 pe-4 ps-6 before:absolute before:inset-y-0 before:start-0 before:w-2 last:border-b-0 has-data-checked:bg-surface-raised has-data-checked:before:bg-accent-primary [&_label]:cursor-pointer [&_label]:after:absolute [&_label]:after:inset-0">
                          <Radio value={v} label={words[v].label} helperText={words[v].help} />
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                  <p className="m-0 type-data text-content-secondary">
                    {words.visibilityNote}
                  </p>
                </div>
              )}
            </SettingGroup>
            {saveBar}
          </form>
        </TabsPanel>
        <TabsPanel value="features">
          <form noValidate onSubmit={save}>
            {problems}
            <SettingGroup title={words.features} lede={words.featuresLede}>
              {(titleId) => (
                <Fieldset aria-labelledby={titleId}>
                  <div className="flex flex-col">
                    {FEATURES.map((f) => (
                      <SettingRow key={f} id={id(f)} label={words[f].label} helperText={words[f].help} checked={values[f]} onCheckedChange={(v) => set(f, v)} />
                    ))}
                  </div>
                </Fieldset>
              )}
            </SettingGroup>
            <SettingGroup title={words.merging} lede={words.mergingLede}>
              {(titleId) => (
                <Fieldset aria-labelledby={titleId} error={errorFor('merge')}>
                  <div id={id('merge')} tabIndex={-1} className="flex flex-col gap-4">
                    <Checkbox label={words.squash} helperText={words.squashHelp} checked={values.squash} onCheckedChange={(v) => set('squash', v)} />
                    <Checkbox label={words.rebase} helperText={words.rebaseHelp} checked={values.rebase} onCheckedChange={(v) => set('rebase', v)} />
                    <Checkbox label={words.mergeCommit} helperText={words.mergeCommitHelp} checked={values.mergeCommit} onCheckedChange={(v) => set('mergeCommit', v)} />
                    <div className="border-t border-edge-subtle pt-4">
                      <Checkbox label={words.autoDelete} checked={values.autoDelete} onCheckedChange={(v) => set('autoDelete', v)} />
                    </div>
                  </div>
                </Fieldset>
              )}
            </SettingGroup>
            {saveBar}
          </form>
        </TabsPanel>
        {/* Kept mounted: their keys and completed actions live in their own
            state, and leaving the section must not undo them. */}
        <TabsPanel value="keys" keepMounted>
          <ApiKeys />
        </TabsPanel>
        <TabsPanel value="danger" keepMounted>
          <DangerZone />
        </TabsPanel>
      </Tabs>
    </main>
  );
}
