'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeftIcon, Badge, Button, ChevronLeftIcon, ChevronRightIcon, CloseIcon, CodeBlock, Inline, LEVELS, SegmentedControl, Select, Stack, Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Toolbar, cn } from '@rtkelly-labs/design-system';
import { SAID_ABOVE } from '../../samples/useEmbedded';
import { ADDRESS, CHOICES, MOST, VIEWS, WIDTHS, useAddress, writeAddress } from './address';
import type { Address, Width } from './address';
import { PATTERNS, draw, hash } from './draw';
import type { Axis, Pattern } from './draw';
import type { ComponentName } from './drawn';
import { Drawn, Stage } from './Drawing';
import { EXAMPLES } from './examples';
import { print } from './print';
import { PROPS } from './props';

type Go = (change: Partial<Address>) => void;

/** How many are drawn at once. A page is long, and a toolbar is not. */
const AT_ONCE: Record<Pattern, number> = { page: 4, table: 4, tabs: 4, toolbar: 8, metrics: 6, form: 6, record: 6, state: 6 };
/** Side by side where it does not take the width of a page to judge one. */
const NARROW = new Set<Pattern>(['form', 'record', 'state']);
const FOUND = 'sandbox-found';
/** Of the frame, in its own pixels. */
const HEIGHT = 760;
const NONE: readonly string[] = [];

const optionsOf = (values: readonly (string | boolean)[]) => values.map((value) => ({ value: String(value), label: value === true ? 'yes' : value === false ? 'no' : value }));
/** Measured over and over while a page settles, and the same nothing each time. */
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((one, i) => one === b[i]);

function useFound() {
  const [found, setFound] = useState(NONE);
  return [found, useCallback((next: readonly string[]) => setFound((was) => (same(was, next) ? was : next)), [])] as const;
}

function Found({ found }: { found: readonly string[] }) {
  if (found.length === 0) return null;
  return (
    <ul className="m-0 list-none border-l-4 border-intent-warning p-0 pl-3 text-sm">
      {found.map((one) => <li key={one}>{one}</li>)}
    </ul>
  );
}

/** One of the page's drawings, small enough to compare with the next. */
function Sketched({ address, seed, go }: { address: Address; seed: number; go: Go }) {
  const [found, setFound] = useFound();
  const { root } = draw({ ...address, seed });
  const levels = address.both ? Object.keys(LEVELS) : [undefined];
  return (
    <li className="flex min-w-0 flex-col border border-edge-default">
      <div className="flex items-center gap-3 border-b border-edge-default px-4 py-2">
        <h2 className="m-0 font-mono text-sm">{seed}</h2>
        {found.length > 0 && <Badge accent="warning">{found.length} to look at</Badge>}
        <div className="ml-auto"><Button size="xs" variant="quiet" id={openId(seed)} aria-label={`Open drawing ${seed}`} onClick={() => goTo(HEADING, () => go({ open: seed }))}>Open</Button></div>
      </div>
      <div className={cn('grid flex-1', address.both && 'lg:grid-cols-2')}>
        {levels.map((level, i) => (
          // Measured on one Level: a Level changes colour, never geometry (ADR 0004).
          // And made again when the drawing changes: a field keeps what it was first given.
          <Stage key={`${level ?? 'page'}/${hash(JSON.stringify(root))}`} piece={root} scope={`s${seed}-${i}`} level={level} onFound={i === 0 ? setFound : ignore} />
        ))}
      </div>
    </li>
  );
}
const ignore = () => {};

const HEADING = 'sandbox-drawing';
const PAGER = 'sandbox-pager';
const openId = (seed: number) => `sandbox-open-${seed}`;
/**
 * What was pressed goes with what it changed, so focus is given to what comes in
 * its place: the choice of drawings, if the one that was open is not among them.
 */
function goTo(id: string, change: () => void) {
  flushSync(change);
  (document.getElementById(id) ?? document.getElementById(PAGER))?.focus();
}

function Combinations({ address, go }: { address: Address; go: Go }) {
  const { pattern, seed } = address;
  const count = AT_ONCE[pattern];
  const last = Math.min(seed + count - 1, MOST);
  const held = Object.entries(address.held);
  return (
    <Stack gap="lg">
      <Toolbar
        label="What to draw"
        controlSize="sm"
        actions={
          <Inline id={PAGER} tabIndex={-1} role="group" aria-label="Which drawings">
            <Button square variant="secondary" aria-label="The ones before" disabled={seed <= 1} onClick={() => go({ seed: Math.max(1, seed - count) })}><ChevronLeftIcon size="sm" /></Button>
            <span className="font-mono text-sm" aria-live="polite">{seed} to {last}</span>
            <Button square variant="secondary" aria-label="The next ones" disabled={seed + count > MOST} onClick={() => go({ seed: seed + count })}><ChevronRightIcon size="sm" /></Button>
            {/* From where you are, so that a page of the site never has a random number in it. */}
            <Button variant="primary" onClick={() => go({ seed: 1 + (hash(`shuffle/${seed}`) % 9999) })}>Shuffle</Button>
          </Inline>
        }
      >
        <div className="max-w-full overflow-x-auto"><SegmentedControl label="Pattern" hideLabel value={pattern} choices={PATTERNS} onValueChange={(next) => go({ pattern: next as Pattern })} /></div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 sm:mx-4"><Switch label="Keep the rules" checked={address.rules} onCheckedChange={(rules) => go({ rules })} />
          <Switch label="Both themes" checked={address.both} onCheckedChange={(both) => go({ both })} /></div>
      </Toolbar>
      {held.length > 0 && (
        <Inline>
          <span className="text-sm text-content-secondary">Held:</span>
          {held.map(([key, value]) => (
            <Button key={key} size="xs" variant="secondary" aria-label={`Let go of ${key}, ${value}`} onClick={() => goTo(PAGER, () => go({ held: Object.fromEntries(held.filter(([other]) => other !== key)) }))}>
              {key} {value} <CloseIcon />
            </Button>
          ))}
          <Button size="xs" variant="quiet" onClick={() => goTo(PAGER, () => go({ held: {} }))}>Let go of all</Button>
        </Inline>
      )}
      <ul className={cn('m-0 grid list-none gap-6 p-0', NARROW.has(pattern) && !address.both && 'lg:grid-cols-2 2xl:grid-cols-3')}>
        {Array.from({ length: last - seed + 1 }, (_, i) => seed + i).map((one) => <Sketched key={one} address={address} seed={one} go={go} />)}
      </ul>
    </Stack>
  );
}

/** No value of any axis, and not empty, which `Select` shows as nothing chosen. */
const DRAWN_VALUE = '*';

/** What is fixed about a drawing, and what it would otherwise have been. */
function AxisSelect({ axis, address, go }: { axis: Axis; address: Address; go: Go }) {
  const { [axis.key]: value, ...others } = address.held;
  const drawn = optionsOf(axis.drawn).map((one) => one.label).join(', ');
  return (
    <Select
      size="sm"
      label={axis.key}
      // The rules do not offer every value that can be held without them.
      value={value !== undefined && axis.values.some((one) => String(one) === value) ? value : DRAWN_VALUE}
      options={[{ value: DRAWN_VALUE, label: `Drawn: ${drawn}` }, ...optionsOf(axis.values)]}
      onValueChange={(next) => go({ held: next === DRAWN_VALUE ? others : { ...others, [axis.key]: next } })}
    />
  );
}

function watchLook(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme', 'data-weight'] });
  return () => observer.disconnect();
}
const readLook = () => {
  const { theme = '', weight = 'quiet' } = document.documentElement.dataset;
  // In Storybook every page is one file, and the story's id says which.
  const story = new URLSearchParams(location.search).get('id');
  return `?embed=1&level=${theme}&weight=${weight}${story ? `&id=${story}&viewMode=story` : ''}`;
};
/** The page's theme and weight, as the query that gives a frame the same. */
const useLook = () => useSyncExternalStore(watchLook, readLook, () => '');

/**
 * The drawing in a window as wide as the one asked for, so that what changes with
 * the window changes here. It is told of a new address rather than loaded again.
 */
function Frame({ look, address, onFound }: { look: string; address: Address; onFound: (found: readonly string[]) => void }) {
  const query = writeAddress({ ...address, only: true }, look);
  const [first] = useState(query);
  const frame = useRef<HTMLIFrameElement>(null);
  // Until it has read its address, a frame shows what the page does without one.
  const [ready, setReady] = useState(false);
  const tell = useCallback(() => {
    const inside = frame.current?.contentWindow;
    // Not until it has a page: `onLoad` calls this again when it does.
    if (!inside || inside.location.pathname !== location.pathname || inside.location.search === query) return;
    inside.history.replaceState(null, '', query);
    inside.dispatchEvent(new Event(ADDRESS));
  }, [query]);
  useEffect(tell, [tell]);
  const attach = useCallback((element: HTMLIFrameElement | null) => {
    frame.current = element;
    if (!element) return undefined;
    const listen = (event: Event) => {
      setReady(true);
      onFound((event as CustomEvent<readonly string[]>).detail);
    };
    element.addEventListener(FOUND, listen);
    return () => element.removeEventListener(FOUND, listen);
  }, [onFound]);
  const { px } = WIDTHS.find((one) => one.value === address.width)!;
  // A window wider than there is room for is drawn smaller, not cut off.
  const [room, setRoom] = useState<number>(px);
  const fit = useCallback((element: HTMLDivElement) => {
    const observer = new ResizeObserver(() => setRoom(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = Math.min(1, room / px);
  return (
    <div ref={fit} style={{ height: HEIGHT * scale }} className="overflow-hidden outline outline-edge-default">
      <iframe ref={attach} title={`Drawing ${address.open}`} src={first} onLoad={tell} style={{ width: px, height: HEIGHT, scale }} className={cn('block max-w-none origin-top-left border-0', !ready && 'opacity-0')} />
    </div>
  );
}

function One({ address, seed, go }: { address: Address; seed: number; go: Go }) {
  const [found, setFound] = useFound();
  const { root, axes } = draw({ ...address, seed });
  const look = useLook();
  return (
    <Stack gap="lg">
      <Toolbar
        label="This drawing"
        controlSize="sm"
        actions={<SegmentedControl label="Window" value={address.width} choices={WIDTHS} onValueChange={(next) => go({ width: next as Width })} />}
      >
        <Button variant="secondary" onClick={() => goTo(openId(seed), () => go({ open: null }))}><ArrowLeftIcon size="sm" /> All drawings</Button>
        <h2 id={HEADING} tabIndex={-1} className="m-0 font-mono text-base">{PATTERNS.find((one) => one.value === address.pattern)!.label} {seed}</h2>
        <Button square variant="quiet" aria-label="The drawing before" disabled={seed <= 1} onClick={() => go({ open: seed - 1 })}><ChevronLeftIcon size="sm" /></Button>
        <Button square variant="quiet" aria-label="The next drawing" disabled={seed >= MOST} onClick={() => go({ open: seed + 1 })}><ChevronRightIcon size="sm" /></Button>
      </Toolbar>
      <Found found={found} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Stack gap="lg">
          {/* A page reads its look before it is first painted, so another look is another frame. */}
          <Frame key={look} look={look} address={{ ...address, open: seed }} onFound={setFound} />
          <CodeBlock title={`${address.pattern}-${seed}.tsx`} language="tsx" copyable><code>{print(root)}</code></CodeBlock>
        </Stack>
        <section aria-label="What was drawn" className="min-w-0">
          <h3 className="m-0 mb-1 text-base font-bold">What was drawn</h3>
          <p className="m-0 mb-4 text-sm text-content-secondary">Choose a value to hold it, here and in every drawing after.</p>
          <Stack gap="sm">{axes.map((axis) => <AxisSelect key={axis.key} axis={axis} address={address} go={go} />)}</Stack>
        </section>
      </div>
    </Stack>
  );
}

/** Two props of one component against each other: every value of both. */
function Component({ address, go }: { address: Address; go: Go }) {
  const { component, across, down } = address;
  const props: Readonly<Record<string, readonly (string | boolean)[]>> = PROPS[component];
  const names = Object.keys(props).map((name) => ({ value: name, label: name }));
  const example = EXAMPLES[component]!;
  const rows = down === across ? [undefined] : props[down]!;
  const said = (name: string, value: string | boolean) => `${name} ${optionsOf([value])[0]!.label}`;
  return (
    <Stack gap="lg">
      <Inline align="field" controlSize="sm">
        <div className="w-44"><Select label="Component" value={component} options={CHOICES.map((name) => ({ value: name, label: name }))} onValueChange={(next) => go({ component: next as ComponentName, across: '', down: '' })} /></div>
        <div className="w-44"><Select label="Across" value={across} options={names} onValueChange={(next) => go({ across: next, down: next === down ? across : down })} /></div>
        {names.length > 1 && <div className="w-44"><Select label="Down" value={down} options={names} onValueChange={(next) => go({ down: next, across: next === across ? down : across })} /></div>}
      </Inline>
      <Table label={`${component}, ${across} by ${down}`} appearance="grid">
        <TableHeader>
          <TableRow>
            <TableHead><span className="sr-only">{down}</span></TableHead>
            {props[across]!.map((value) => <TableHead key={String(value)}>{said(across, value)}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, r) => (
            <TableRow key={String(row)}>
              <TableHead scope="row">{row === undefined ? '' : said(down, row)}</TableHead>
              {props[across]!.map((value, c) => (
                <TableCell key={String(value)} className="min-w-40 align-top">
                  <Drawn piece={{ ...example, name: component, props: { ...example.props, [across]: value, ...(row !== undefined && { [down]: row }) } }} scope={`c${r}-${c}`} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Stack>
  );
}

/** What the page has in its frame: the drawing, and word to the page of what was found. */
function Only({ address }: { address: Address }) {
  const seed = address.open ?? address.seed;
  const { root } = draw({ ...address, seed });
  const tell = useCallback((found: readonly string[]) => {
    document.documentElement.dataset.found = JSON.stringify(found);
    window.frameElement?.dispatchEvent(new CustomEvent(FOUND, { detail: found }));
  }, []);
  // Made again rather than changed, or it is measured with its sizes halfway from one drawing to the next.
  // For each number too: two that are the same drawing are each told of.
  return <main id="main-content"><Stage key={`${seed}/${hash(JSON.stringify(root))}`} piece={root} scope="only" className="min-h-dvh sm:p-8" onFound={tell} /></main>;
}

/**
 * The package's components in combinations nobody wrote down, drawn from a
 * number: the same number is the same drawing, for whoever is sent the link.
 */
export default function Sandbox() {
  const [address, go] = useAddress();
  if (address.only) return <Only address={address} />;
  return (
    <main id="main-content" className="mx-auto flex max-w-screen-2xl flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={cn('m-0 mb-2 font-display text-4xl font-extrabold', SAID_ABOVE)}>Sandbox</h1>
          <p className="m-0 text-content-secondary">Combinations of the components, drawn from a number. Hold what you want to keep, and take the code.</p>
        </div>
        <SegmentedControl label="Show" hideLabel value={address.view} choices={VIEWS} onValueChange={(next) => go({ view: next as Address['view'], open: null })} />
      </div>
      {address.view === 'component' ? <Component address={address} go={go} /> : address.open === null ? <Combinations address={address} go={go} /> : <One address={address} seed={address.open} go={go} />}
    </main>
  );
}
