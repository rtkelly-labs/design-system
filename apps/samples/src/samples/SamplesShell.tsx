'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IndexShell, LEVELS, LinkProvider, ShellOption, ShellStatus, useTheme } from '@rtkelly-labs/design-system';
import type { IndexShellGroup, IndexShellPage, ThemeLevel } from '@rtkelly-labs/design-system';
import { SAMPLES } from './registry';
import type { SampleGroup } from './registry';
import { useBuildInfo } from './useBuildInfo';
import { useWeight } from './useWeight';

const HOME = 'index';

const pagesIn = (group: SampleGroup): IndexShellPage[] =>
  SAMPLES.filter((sample) => sample.group === group).map((sample) => ({
    id: sample.slug,
    label: sample.title.replace(/^Card: (.)/, (_, first: string) => first.toUpperCase()),
    href: `/${sample.slug}/`,
    description: sample.lede,
  }));

const PROPOSALS = pagesIn('proposals');

const GROUPS: IndexShellGroup[] = [
  { label: 'Pages', items: [{ id: HOME, label: 'All samples', href: '/' }, ...pagesIn('pages')] },
  {
    label: 'System',
    items: [
      ...pagesIn('tiers'),
      {
        id: 'cards',
        label: 'Design choices',
        items: pagesIn('cards'),
        overview: (
          <p className="m-0 max-w-prose text-content-secondary">
            One choice to a frame, drawn by the system itself at 16:9, 4:5 and 1:1. <code>pnpm cards</code> exports them.
          </p>
        ),
      },
    ],
  },
  ...(PROPOSALS.length > 0 ? [{ label: 'Proposals', items: PROPOSALS }] : []),
];

/** The two axes every sample is judged on, the Level and how heavily its parts are drawn, and what was built. */
function Options() {
  const theme = useTheme();
  const [weight, setWeight] = useWeight();
  const build = useBuildInfo();
  return (
    <>
      <ShellOption
        label="Theme"
        value={theme.level}
        choices={theme.levels.map((value) => ({ value, label: LEVELS[value].label }))}
        onValueChange={(next) => theme.setLevel(next as ThemeLevel)}
      />
      <ShellOption
        label="Weight"
        value={weight}
        choices={[{ value: 'strong', label: 'Strong' }, { value: 'quiet', label: 'Quiet' }]}
        onValueChange={setWeight}
      />
      {build && (
        <ShellStatus label="Package" value={build.designSystem.version}>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-content-secondary">Packed from</dt>
            <dd className="m-0">{build.designSystem.source ?? 'Not recorded'}</dd>
            <dt className="text-content-secondary">Samples at</dt>
            <dd className="m-0">
              <code>{build.sha.slice(0, 7)}</code>
              {build.dirty && ', with local edits'}
            </dd>
          </dl>
        </ShellStatus>
      )}
    </>
  );
}

/**
 * The site around the samples: `IndexShell`, with the registry as its index.
 *
 * Under `?embed=1` (the init script sets `data-embed` on `<html>`) there is no
 * site at all: the shell's own boxes stop being boxes, so the document scrolls
 * and prints as the sample alone. In a blind trial both panes would otherwise
 * carry the same chrome, with the sample's title in it.
 *
 * The shortcut works on the index only. A sample owns its own keyboard: the
 * editor has a command palette on the same keys.
 */
export function SamplesShell({ children }: { children: ReactNode }) {
  const slug = usePathname().split('/').find(Boolean) ?? HOME;
  return (
    <LinkProvider component={Link}>
      <IndexShell
        label="Samples menu"
        groups={GROUPS}
        activeId={slug}
        shortcut={slug === HOME}
        footer={<Options />}
        className={
          '[[data-embed]_&]:contents [[data-embed]_&]:[&>[data-slot=index-shell-sheet]]:contents '
          + '[[data-embed]_&]:[&>[data-slot=index-shell-corner]]:hidden [[data-embed]_&]:[&>[data-slot=index-shell-index]]:hidden'
        }
      >
        {/* The samples' own links stay plain anchors: most lead nowhere, and Next would prefetch them. */}
        <LinkProvider component="a">{children}</LinkProvider>
      </IndexShell>
    </LinkProvider>
  );
}
