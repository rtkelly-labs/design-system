'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AppShell, LinkProvider } from '@rtkelly-labs/design-system';
import type { AppShellFact, AppShellGroup, AppShellPage, AppShellPart, AppShellSection, AppShellSetting } from '@rtkelly-labs/design-system';
import { SAMPLES, SAMPLE_GROUPS } from './registry';
import type { SampleGroup } from './registry';
import { useBuildInfo } from './useBuildInfo';
import { useDesktop } from './useDesktop';
import { useEmbedded } from './useEmbedded';
import { PageSettingContext } from './usePageSetting';
import { useWeight } from './useWeight';

const HOME = 'index';

const pagesIn = (group: SampleGroup, part?: string): AppShellPage[] =>
  SAMPLES.filter((sample) => sample.group === group && sample.part === part).map((sample) => ({
    id: sample.slug,
    label: sample.short ?? sample.title,
    href: `/${sample.slug}/`,
    description: sample.lede,
    keywords: [sample.title, sample.keywords].filter(Boolean).join(' '),
  }));

const titleOf = (group: SampleGroup) => SAMPLE_GROUPS.find((one) => one.id === group)?.title ?? group;

/** The parts of a group, for one whose samples name them. */
const partsOf = (group: SampleGroup): AppShellPart[] =>
  [...new Set(SAMPLES.filter((sample) => sample.group === group).flatMap(({ part }) => part ?? []))].map((label) => ({ label, items: pagesIn(group, label) }));

/** A group that is one thing with several pages: one line in the menu, stepped into. */
const section = (group: SampleGroup, overview?: ReactNode): AppShellSection => (
  { id: `in-${group}`, label: titleOf(group), items: pagesIn(group), groups: partsOf(group), overview }
);

const GROUPS: AppShellGroup[] = [
  { label: titleOf('work'), items: pagesIn('work') },
  { label: titleOf('operate'), items: pagesIn('operate') },
  { label: titleOf('publish'), items: [...pagesIn('publish'), section('fronts'), section('blog')] },
  {
    label: titleOf('system'),
    items: [
      { id: HOME, label: 'All samples', href: '/' },
      ...pagesIn('system'),
      section('cards', (
        <p className="m-0 max-w-prose text-content-secondary">
          One choice to a frame, drawn by the system itself at 16:9, 4:5 and 1:1. <code>pnpm cards</code> exports them.
        </p>
      )),
    ],
  },
  { label: titleOf('proposals'), items: pagesIn('proposals') },
].filter((group) => group.items.length > 0);

/** How heavily a sample's parts are drawn, the open page's own setting, and what was built. The theme is in the reader's settings, which the shell offers. */
function useFooter(own: AppShellSetting | null): { settings: AppShellSetting[]; facts: AppShellFact[] } {
  const [weight, setWeight] = useWeight();
  const build = useBuildInfo();
  return {
    settings: [
      {
        label: 'Weight',
        value: weight,
        choices: [{ value: 'strong', label: 'Strong' }, { value: 'quiet', label: 'Quiet' }],
        onValueChange: setWeight,
      },
      ...(own ? [own] : []),
    ],
    facts: build
      ? [{
        label: 'Package',
        value: build.designSystem.version,
        detail: (
          <>
            Packed from {build.designSystem.source ?? 'an unrecorded source'}. Samples at <code>{build.sha.slice(0, 7)}</code>
            {build.dirty && ', with local edits'}.
          </>
        ),
      }]
      : [],
  };
}

/**
 * The site around the samples: `AppShell`, with the registry as its index.
 *
 * Under `?embed=1` (the init script sets `data-embed` on `<html>`) there is no
 * site at all: the shell's own boxes stop being boxes, so the document scrolls
 * and prints as the sample alone. In a blind trial both panes would otherwise
 * carry the same chrome, with the sample's title in it.
 *
 * The shortcut works on the index, and on the desktop, whose Start screen the
 * index is. Any other sample owns its own keyboard: the IDE searches its
 * project on the same keys.
 */
export function SamplesShell({ children }: { children: ReactNode }) {
  const slug = usePathname().split('/').find(Boolean) ?? HOME;
  const embedded = useEmbedded();
  useDesktop();
  const [own, setOwn] = useState<AppShellSetting | null>(null);
  return (
    <LinkProvider component={Link}>
      <AppShell
        label="Samples menu"
        groups={GROUPS}
        activeId={slug}
        shortcut={(slug === HOME || slug === 'desktop') && !embedded}
        {...useFooter(own)}
        className={
          '[[data-embed]_&]:contents [[data-embed]_&]:[&>[data-slot=app-shell-sheet]]:contents '
          + '[[data-embed]_&]:[&>[data-slot=app-shell-corner]]:hidden [[data-embed]_&]:[&>[data-slot=app-shell-index]]:hidden '
          + '[[data-embed]_&]:[&>[data-slot=app-shell-bar]]:hidden! '
          // A page that has the whole of a phone's screen opens the index itself. The corner is there for
          // the keyboard, and for focus to come back to.
          + '[&:has([data-own-corner])>[data-slot=app-shell-corner]:not([aria-expanded=true],:focus-visible)]:opacity-0 '
          + '[&:has([data-own-corner])>[data-slot=app-shell-corner]:not([aria-expanded=true])]:pointer-events-none '
          // A page's own content gets the index's width, as the desktop's tiles need.
          + '[&_[data-slot=app-shell-nav]>section:has([data-slot=shell-panel])]:col-span-full'
        }
      >
        {/* The samples' own links stay plain anchors: most lead nowhere, and Next would prefetch them. */}
        <LinkProvider component="a">
          <PageSettingContext value={setOwn}>{children}</PageSettingContext>
        </LinkProvider>
      </AppShell>
    </LinkProvider>
  );
}
