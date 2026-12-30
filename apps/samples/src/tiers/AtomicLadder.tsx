'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  LEVELS,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useTheme,
} from '@rtkelly-labs/design-system';
import { COMPONENT_TIERS, TIERS, type TierId } from './manifest';

const KEYS = [
  { name: 'Nightly export', kind: 'secret', accent: 'tertiary', token: 'sk_live_••••••••4f2a', used: '2 hours ago' },
  { name: 'Docs search', kind: 'publishable', accent: 'secondary', token: 'pk_live_••••••••91c0', used: '5 days ago' },
  { name: 'CI smoke test', kind: 'restricted', accent: 'primary', token: 'rk_test_••••••••7d3e', used: 'never' },
] as const;

type Key = (typeof KEYS)[number];

/** The roles the key row reads, each as the custom property a component would address. */
const ROW_TOKENS = [
  ['surface.raised', '--ds-surface-raised'],
  ['text.primary', '--ds-text-primary'],
  ['text.muted', '--ds-text-muted'],
  ['border.strong', '--ds-border-strong'],
  ['accent.tertiary', '--ds-accent-tertiary'],
  ['intent.danger', '--ds-intent-danger'],
] as const;

function Tier({ id, children }: { id: TierId; children: ReactNode }) {
  const index = TIERS.findIndex((t) => t.id === id);
  const tier = TIERS[index];
  return (
    <section aria-labelledby={`tier-${id}`} className="grid gap-4 border-t-2 border-edge-default strong:border-edge-strong pt-6 lg:grid-cols-[16rem_1fr] lg:gap-8">
      <div>
        <p className="m-0 font-mono text-xs font-bold uppercase tracking-widest text-content-muted">Tier {index}</p>
        <h2 id={`tier-${id}`} className="m-0 font-display text-2xl font-extrabold">
          {tier.title}
        </h2>
        <p className="m-0 mt-2 text-sm">
          <strong>Knows:</strong> {tier.knows}
        </p>
        <p className="m-0 mt-1 text-sm text-content-secondary">{tier.rule}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="m-0 mt-3 max-w-3xl text-sm text-content-secondary">{children}</p>;
}

/** The molecule: one key, and the one thing you can do to it. */
function KeyRow({ k }: { k: Key }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-2 border-edge-default strong:border-edge-strong bg-surface-raised px-4 py-3">
      <span className="min-w-40 flex-1 font-bold">{k.name}</span>
      <Badge accent={k.accent}>{k.kind}</Badge>
      <code className="font-mono text-sm text-content-muted">{k.token}</code>
      <span className="text-sm text-content-muted">Used {k.used}</span>
      <Button size="sm" variant="danger">
        Revoke
      </Button>
    </div>
  );
}

/** The organism: a section that could move to another page. It owns the heading, the list and its empty state. */
function KeyList({ keys }: { keys: readonly Key[] }) {
  return (
    <div className="border-2 border-edge-default strong:border-edge-strong bg-surface-raised strong:shadow-hard-md">
      <div className="flex items-center justify-between gap-3 border-b-2 border-edge-default strong:border-edge-strong px-4 py-3">
        <span className="font-display text-lg font-extrabold whitespace-nowrap">API keys</span>
        <Button size="sm" variant="primary">
          Create key
        </Button>
      </div>
      {keys.length === 0 ? (
        <div className="p-4">
          <EmptyState title="No keys yet" headingLevel={3} description="Create a key to call the API from a script or a build." />
        </div>
      ) : (
        <Table label="API keys" density="compact" appearance="quiet">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Name</TableHead>
              <TableHead scope="col">Kind</TableHead>
              <TableHead scope="col">Key</TableHead>
              <TableHead scope="col">Last used</TableHead>
              <TableHead scope="col">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {keys.map((k) => (
              <TableRow key={k.name}>
                <TableCell className="font-bold">{k.name}</TableCell>
                <TableCell>
                  <Badge accent={k.accent}>{k.kind}</Badge>
                </TableCell>
                <TableCell className="font-mono text-content-muted">{k.token}</TableCell>
                <TableCell className="text-content-muted">{k.used}</TableCell>
                <TableCell>
                  <Button size="xs" variant="danger" aria-label={`Revoke ${k.name}`}>
                    Revoke
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

/** The template: where things go, with nothing in them. */
function SettingsTemplate() {
  return (
    <div className="grid border-2 border-edge-default strong:border-edge-strong sm:grid-cols-[12rem_1fr]" aria-label="Settings template, without content">
      <div className="flex flex-col gap-3 border-b-2 border-edge-default strong:border-edge-strong bg-surface-sunken p-4 sm:border-r-2 sm:border-b-0">
        <Skeleton shape="heading" />
        <Skeleton shape="text" />
        <Skeleton shape="text" />
        <Skeleton shape="text" />
      </div>
      <div className="flex flex-col gap-4 p-4">
        <Skeleton shape="heading" />
        <Skeleton shape="text" />
        <div className="border-2 border-dashed border-edge-default p-4">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-content-muted">Organism slot</span>
          <div className="mt-3">
            <Skeleton shape="block" />
          </div>
        </div>
        <div className="border-2 border-dashed border-edge-default p-4">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-content-muted">Organism slot</span>
          <div className="mt-3">
            <Skeleton shape="block" />
          </div>
        </div>
      </div>
    </div>
  );
}

const never = () => () => {};
const isStrong = () => document.documentElement.getAttribute('data-weight') === 'strong';

export default function AtomicLadder() {
  const { level } = useTheme();
  // The page weight, here to flip: it starts from `?weight=` (written on the document
  // element before paint) and is declared on <main>, so every tier follows the nearest
  // declaration — the package's atoms and this page's own frames alike.
  const fromUrl = useSyncExternalStore(never, isStrong, () => false);
  const [picked, setStrong] = useState<boolean | null>(null);
  const strong = picked ?? fromUrl;
  return (
    // No declaration until the switch is used: the page inherits `?weight=` from the root, which the
    // pre-paint script sets, so a strong URL draws strong from the first paint rather than after hydration.
    <main
      id="main-content"
      data-weight={picked === null ? undefined : picked ? 'strong' : 'quiet'}
      className="mx-auto flex max-w-6xl flex-col gap-8 px-4 pt-8 pb-16 md:px-6">
      <header>
        <h1 className="m-0 font-display text-4xl font-extrabold uppercase">Atomic ladder</h1>
        <p className="mt-3 max-w-3xl text-content-secondary">
          One small thing, a row in a list of API keys, followed from the colours it reads to the page it ends up on. Each
          tier is built only from the tier below, and is defined by what it is allowed to know.
        </p>
        <div className="mt-4">
          <Switch id="ladder-weight" label="Strong" checked={strong} onCheckedChange={setStrong} />
        </div>
        <p className="m-0 mt-1 max-w-3xl text-sm text-content-secondary">
          Quiet is the default. Strong is drawn on opt-in, and every tier below follows the switch.
        </p>
      </header>

      <Tier id="tokens">
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
          {ROW_TOKENS.map(([role, property]) => (
            <li key={role} className="flex items-center gap-3 border-2 border-edge-default strong:border-edge-strong bg-surface-raised p-2">
              <span className="block size-9 shrink-0 border-2 border-edge-default strong:border-edge-strong" style={{ background: `var(${property})` }} />
              <span className="min-w-0 font-mono text-xs">
                <span className="block truncate font-bold">{role}</span>
                <span className="block truncate text-content-muted">{property}</span>
              </span>
            </li>
          ))}
        </ul>
        <Caption>
          The six colour roles the row reads, as {LEVELS[level].label} answers them. Change the Level in the bar and these
          change; nothing above this tier is edited.
        </Caption>
      </Tier>

      <Tier id="atoms">
        <div className="flex flex-wrap items-end gap-4">
          <Button size="sm" variant="danger">
            Revoke
          </Button>
          <Button size="sm" variant="primary">
            Create key
          </Button>
          <Badge accent="tertiary">secret</Badge>
          <Badge accent="secondary">publishable</Badge>
          <div className="w-56">
            <Input id="ladder-name" label="Name" placeholder="Nightly export" />
          </div>
          <Switch id="ladder-switch" label="Read only" />
        </div>
        <Caption>
          A button, a badge, a field, a switch. None of them knows what an API key is: the words are props. This is the tier
          a design system is mostly made of.
        </Caption>
      </Tier>

      <Tier id="molecules">
        <KeyRow k={KEYS[0]} />
        <Caption>
          Three atoms and two pieces of text, arranged for one job: show a key and let someone revoke it. It is the first
          tier with a name from the product, which is why it lives in the application and not in the package.
        </Caption>
      </Tier>

      <Tier id="organisms">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[5fr_3fr]">
          <KeyList keys={KEYS} />
          <KeyList keys={[]} />
        </div>
        <Caption>
          The list owns its heading, its action and its empty state, so it can be drawn with three keys or none. It would
          make sense on a different page, which is the test for an organism.
        </Caption>
      </Tier>

      <Tier id="templates">
        <SettingsTemplate />
        <Caption>
          The layout with every word removed: a navigation column, a title, and slots. A template is right when it still
          reads as a settings screen like this.
        </Caption>
      </Tier>

      <Tier id="pages">
        <Link
          href="/settings/"
          className="flex flex-col gap-2 border-2 border-edge-default strong:border-edge-strong bg-surface-raised p-5 text-content-primary no-underline strong:shadow-hard-md hover:text-accent-primary"
        >
          <span className="font-display text-xl font-extrabold">Settings →</span>
          <span className="text-content-secondary">
            The template with real content: repository settings, this key list, webhooks and a danger zone.
          </span>
        </Link>
        <Caption>
          Pages are what the blind trials in this repo compare. A change to a token or an atom is judged here, where a
          person would meet it.
        </Caption>
      </Tier>

      <section aria-labelledby="inventory" className="border-t-2 border-edge-default strong:border-edge-strong pt-6">
        <h2 id="inventory" className="m-0 font-display text-2xl font-extrabold">
          What the package holds, by tier
        </h2>
        <p className="mt-2 mb-5 max-w-3xl text-sm text-content-secondary">
          A first classification of the package&apos;s exports, kept in <code>src/tiers/manifest.ts</code> and checked
          against the installed package by the type checker. Where a component sits is a judgement; the borderline ones
          are worth arguing about.
        </p>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {(Object.keys(COMPONENT_TIERS) as (keyof typeof COMPONENT_TIERS)[]).map((tier) => (
            <div key={tier}>
              <h3 className="m-0 mb-2 font-mono text-xs font-bold uppercase tracking-widest">
                {tier} · {COMPONENT_TIERS[tier].length}
              </h3>
              <ul className="m-0 list-none p-0 font-mono text-xs leading-relaxed text-content-secondary">
                {COMPONENT_TIERS[tier].map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
