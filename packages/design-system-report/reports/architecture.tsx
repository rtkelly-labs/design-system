/**
 * What the parts of an architecture drawing would show, on two sheets in the compendium's frame.
 *
 * A PROPOSAL, not a catalogue: most of these parts are not components yet, so each says what it is
 * built from or that it is not built, and the sheets stay out of the compendium, which prints only
 * what the package has. The drawings follow ADR 0018. All but Change use a real C# source generator:
 * the matrix, the size map and the circle are drawn from its data (`dependencyFixtures.ts`).
 *
 *   pnpm report reports/architecture.tsx --strict --pdf
 */

import type { ReactNode } from 'react';
import { DependencyCircle, ThemeProvider } from '../../design-system/src/index';
import { generatorFiles } from '../../design-system/src/stories/dependencyFixtures';

const PAGES = 2;

// --- Drawing ---------------------------------------------------------------

type Tone = 'plain' | 'strong' | 'selected' | 'added' | 'removed' | 'finding';
const STROKE: Record<Tone, string> = {
  plain: 'stroke-edge-default',
  strong: 'stroke-edge-strong',
  selected: 'stroke-accent-primary',
  added: 'stroke-delta-added',
  removed: 'stroke-delta-removed',
  finding: 'stroke-intent-danger',
};
const FILL: Record<Tone, string> = {
  plain: 'fill-edge-default',
  strong: 'fill-edge-strong',
  selected: 'fill-accent-primary',
  added: 'fill-delta-added',
  removed: 'fill-delta-removed',
  finding: 'fill-intent-danger',
};

function Text({ x, y, children, bold, muted, size = 10, anchor, className }: { x: number; y: number; children: ReactNode; bold?: boolean; muted?: boolean; size?: number; anchor?: 'middle' | 'end'; className?: string }) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} className={className ?? `${muted ? 'fill-content-secondary' : 'fill-content-primary'} ${bold ? 'font-bold' : ''}`}>
      {children}
    </text>
  );
}

/** A box: its name, then what it is in words. A heavier border is something inside the system. */
function Box({ x, y, w, h, name, kind, tone = 'strong', dim, raised = true }: { x: number; y: number; w: number; h: number; name?: string; kind?: string; tone?: Tone; dim?: boolean; raised?: boolean }) {
  return (
    <g opacity={dim ? 0.3 : undefined}>
      <rect x={x} y={y} width={w} height={h} strokeWidth={tone === 'plain' ? 1 : 2} className={`${raised ? 'fill-surface-raised' : 'fill-surface-base'} ${STROKE[tone]}`} />
      {name ? <Text x={x + 7} y={y + 14} bold size={10.5}>{name}</Text> : null}
      {kind ? <Text x={x + 7} y={y + 26} muted size={9}>{kind}</Text> : null}
    </g>
  );
}

/** A link with an arrowhead at its end, which is `dir` from the last point. */
function Link({ d, end, dir, tone = 'plain', width = 1.5, dashed, dim }: { d: string; end: [number, number]; dir: 'right' | 'down' | 'left' | 'up'; tone?: Tone; width?: number; dashed?: boolean; dim?: boolean }) {
  const turn = { right: 0, down: 90, left: 180, up: 270 }[dir];
  return (
    <g opacity={dim ? 0.3 : undefined}>
      <path d={d} fill="none" strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} className={STROKE[tone]} />
      <path d="M0 0L-8 -4V4Z" transform={`translate(${end[0]} ${end[1]}) rotate(${turn})`} className={FILL[tone]} />
    </g>
  );
}

// --- The twelve parts ------------------------------------------------------

interface Part {
  name: string;
  rule: string;
  /** What there is to build it from. */
  today: string;
  drawing: ReactNode;
}

const PARTS: readonly Part[] = [
  {
    name: 'Box with its kind',
    rule: 'Its kind in words, and what it does. The border is heavier inside the system.',
    today: 'Extends the ServiceMap node',
    drawing: (
      <>
        <Box x={2} y={16} w={126} h={84} name="Emitter" kind="Component, 7 types" />
        <Text x={9} y={62}>Writes the C# that</Text>
        <Text x={9} y={75}>reads and writes a file</Text>
        <Box x={142} y={36} w={72} h={44} name="NuGet" kind="Outside" tone="plain" />
      </>
    ),
  },
  {
    name: 'Boundary',
    rule: 'A named frame that opens in place, so the rest stays put.',
    today: 'Not built',
    drawing: (
      <>
        <Box x={2} y={4} w={212} h={108} name="SourceGenerator" kind="Container" raised={false} />
        <Box x={12} y={42} w={58} h={58} name="Parser" kind="9 types" />
        <Box x={79} y={42} w={58} h={58} name="Emitter" kind="7 types" />
        <Box x={146} y={42} w={58} h={58} name="Models" kind="9 types" />
      </>
    ),
  },
  {
    name: 'Relationship',
    rule: 'A verb and an amount. The more it carries, the thicker the line.',
    today: 'Extends the ServiceMap link',
    drawing: (
      <>
        <Box x={2} y={8} w={58} h={100} name="Emitter" />
        <Box x={142} y={8} w={72} h={44} name="Components" />
        <Box x={142} y={64} w={72} h={44} name="Compound" />
        <Link d="M61 30H134" end={[141, 30]} dir="right" width={4} />
        <Link d="M61 86H134" end={[141, 86]} dir="right" width={2} />
        <Text x={98} y={21} anchor="middle">uses 14 types</Text>
        <Text x={98} y={78} anchor="middle">uses 5 types</Text>
      </>
    ),
  },
  {
    name: 'Levels and a trail',
    rule: 'Open a box to go down. The trail says where you are.',
    today: 'Extends Breadcrumbs',
    drawing: (
      <>
        <Text x={2} y={12} muted>System</Text>
        <Text x={41} y={12} muted>/</Text>
        <Text x={50} y={12} muted>SourceGenerator</Text>
        <Text x={128} y={12} muted>/</Text>
        <Text x={137} y={12} bold>Emitter</Text>
        <Box x={2} y={24} w={212} h={88} name="Emitter" kind="Component" raised={false} />
        <Box x={12} y={60} w={92} h={40} name="CodeEmitter" kind="File" tone="selected" />
        <Box x={113} y={60} w={92} h={40} name="ReadBudget" kind="File" />
      </>
    ),
  },
  {
    name: 'Focus with a depth',
    rule: 'Selecting a box fades what is more than so many steps away.',
    today: 'ServiceMap fades past one step',
    drawing: (
      <>
        <Link d="M60 25H70V48" end={[70, 56]} dir="down" />
        <Link d="M109 74H142" end={[150, 74]} dir="right" />
        <Link d="M180 40V52" end={[180, 58]} dir="down" dim />
        <Box x={2} y={8} w={58} h={32} name="Emitter" />
        <Box x={36} y={58} w={74} h={34} name="Compound" tone="selected" />
        <Box x={152} y={58} w={62} h={34} name="Models" />
        <Box x={152} y={8} w={62} h={32} name="Parser" dim />
        <Text x={2} y={111} muted size={9}>Showing 1 step</Text>
      </>
    ),
  },
  {
    name: 'Details beside the map',
    rule: 'What the selection uses, what uses it, and a link to its source.',
    today: 'Drawer and MetadataGrid',
    drawing: (
      <>
        <Box x={2} y={8} w={78} h={34} name="Compound" tone="selected" />
        <Box x={2} y={74} w={78} h={34} name="Components" />
        <Link d="M41 43V66" end={[41, 73]} dir="down" tone="selected" />
        <Box x={98} y={4} w={116} h={108} name="Compound" kind="Component, 1,665 lines" tone="plain" />
        <Text x={105} y={48} muted size={9}>Uses</Text>
        <Text x={105} y={60}>Components, Models</Text>
        <Text x={105} y={76} muted size={9}>Used by</Text>
        <Text x={105} y={88}>Emitter, Columnar</Text>
        <Text x={105} y={104} className="fill-accent-primary underline">Open the source</Text>
      </>
    ),
  },
  {
    name: 'Key',
    rule: 'Made from what is on screen, so it cannot be out of date.',
    today: 'Inside DependencyCircle',
    drawing: (
      <>
        <Box x={8} y={6} w={32} h={16} />
        <Text x={52} y={18}>Inside the system</Text>
        <Box x={8} y={32} w={32} h={16} tone="plain" />
        <Text x={52} y={44}>Outside it</Text>
        <Link d="M8 66H34" end={[40, 66]} dir="right" />
        <Text x={52} y={70}>Uses</Text>
        <Link d="M8 90H34" end={[40, 90]} dir="right" dashed />
        <Text x={52} y={94}>Not confirmed</Text>
      </>
    ),
  },
  {
    name: 'Change',
    rule: 'A sign and a word first, then the colour.',
    today: 'Extends FileChangeTree',
    drawing: (
      <>
        <Box x={2} y={12} w={96} h={40} tone="removed" />
        <Text x={10} y={37} bold size={16} className="fill-delta-removed font-bold">−</Text>
        <Text x={26} y={29} bold>RowReader</Text>
        <Text x={26} y={42} muted size={9}>Removed</Text>
        <Box x={118} y={12} w={96} h={40} tone="added" />
        <Text x={125} y={37} bold size={16} className="fill-delta-added font-bold">+</Text>
        <Text x={142} y={29} bold>BatchReader</Text>
        <Text x={142} y={42} muted size={9}>Added</Text>
        <Box x={60} y={74} w={96} h={34} name="Models" kind="Unchanged" tone="plain" />
        <Link d="M50 53V91H52" end={[59, 91]} dir="right" tone="removed" />
        <Link d="M166 53V91H164" end={[157, 91]} dir="left" tone="added" />
      </>
    ),
  },
  {
    name: 'Findings on the drawing',
    rule: 'Marked where the problem is, and said in words.',
    today: 'Extends StatusMark',
    drawing: (
      <>
        <Box x={2} y={16} w={74} h={48} name="CodeEmitter" kind="Emitter" />
        <Box x={130} y={16} w={84} h={48} name="BatchRead" kind="Columnar" />
        <Link d="M77 32H122" end={[129, 32]} dir="right" tone="finding" width={2.5} />
        <Link d="M129 49H84" end={[77, 49]} dir="left" tone="finding" width={2.5} />
        <Text x={2} y={89} className="fill-intent-danger font-bold">Use each other</Text>
        <Text x={2} y={103} muted>Neither file can change alone.</Text>
      </>
    ),
  },
  {
    name: 'Path and walkthrough',
    rule: 'How one thing reaches another, or one run told a step at a time.',
    today: 'Not built',
    drawing: (
      <>
        <Link d="M36 40V63H60" end={[68, 63]} dir="right" tone="selected" width={2.5} />
        <Link d="M108 80V97H132" end={[140, 97]} dir="right" tone="selected" width={2.5} />
        <Box x={2} y={8} w={72} h={32} name="1  Parser" />
        <Box x={69} y={47} w={78} h={32} name="2  Emitter" />
        <Box x={141} y={82} w={73} h={30} name="3  Models" />
        <Text x={86} y={20} muted>Reads the types,</Text>
        <Text x={86} y={33} muted>then writes the code</Text>
      </>
    ),
  },
  {
    name: 'Lenses',
    rule: 'Fade what does not match a tag, an owner, or a measure such as size.',
    today: 'Extends FilterBar',
    drawing: (
      <>
        <rect x={2} y={4} width={88} height={20} strokeWidth={2} className="fill-surface-raised stroke-accent-primary" />
        <Text x={10} y={18} bold>Over 2,000 lines</Text>
        <rect x={98} y={4} width={50} height={20} strokeWidth={1} className="fill-surface-raised stroke-edge-default" />
        <Text x={106} y={18}>Tested</Text>
        <Box x={2} y={38} w={102} h={32} name="Emitter" kind="4,847" />
        <Box x={112} y={38} w={102} h={32} name="Parser" kind="2,496" />
        <Box x={2} y={78} w={102} h={32} name="Components" kind="2,381" />
        <Box x={112} y={78} w={102} h={32} name="Compound" kind="1,665" dim />
      </>
    ),
  },
  {
    name: 'Find',
    rule: 'Searches every level at once, and the links too.',
    today: 'Extends Input',
    drawing: (
      <>
        <rect x={2} y={4} width={212} height={24} strokeWidth={2} className="fill-surface-raised stroke-edge-strong" />
        <Text x={10} y={20}>leaf</Text>
        <rect x={2} y={34} width={212} height={26} className="fill-surface-sunken" />
        <Text x={10} y={51} bold>LeafColumns</Text>
        <Text x={206} y={51} muted anchor="end">File in Compound</Text>
        <Text x={10} y={77}>ReadBudget uses LeafColumns</Text>
        <Text x={206} y={77} muted anchor="end">Link</Text>
        <Text x={10} y={101}>LeafColumns uses Models</Text>
        <Text x={206} y={101} muted anchor="end">Link</Text>
      </>
    ),
  },
];

// --- The other three drawings ----------------------------------------------

/** Lines in each file, from the same commit as `generatorFiles`. */
const LINES: Readonly<Record<string, number>> = {
  ParquetIncrementalGenerator: 166,
  DiagnosticDescriptors: 331,
  ArrowBridgeEmitter: 1101,
  CodeEmitter: 2397,
  ColumnHelpersComponent: 503,
  ReadBudget: 44,
  ReadBuilderComponent: 379,
  RowGroupPruningComponent: 423,
  BatchReadComponent: 579,
  ColumnarBatchComponent: 1033,
  AllocationBudgetComponent: 103,
  ArrowMappingComponent: 327,
  BatchValidationComponent: 28,
  BufferPoolComponent: 311,
  DecompressionGuardComponent: 18,
  DictionaryPageComponent: 157,
  EmittedText: 63,
  IndentedWriter: 129,
  PropertyMappingComponent: 367,
  RowGroupLayoutComponent: 138,
  SchemaComponent: 558,
  StringDeduplicatorComponent: 182,
  CompoundBuffers: 289,
  CompoundMapping: 872,
  CompoundSchema: 85,
  LeafColumns: 419,
  DiagnosticInfo: 81,
  EquatableArray: 106,
  GeneratorConfiguration: 68,
  PropertyModel: 146,
  SortKeyEligibility: 97,
  TargetClassModel: 21,
  CompoundKinds: 32,
  ParquetApiLevel: 24,
  TargetParser: 2440,
};
const groupIds = generatorFiles.groups!.map((group) => group.id);
const groupOf = new Map(generatorFiles.nodes.map((node) => [node.id, node.group!]));
const links = (from: string, to: string) => generatorFiles.edges.filter((edge) => groupOf.get(edge.from) === from && groupOf.get(edge.to) === to).length;

function Matrix() {
  const size = 25;
  const x0 = 108;
  return (
    <svg viewBox="0 12 334 226" className="block w-full">
      {groupIds.map((from, row) => (
        <g key={from}>
          <Text x={x0 - 8} y={36 + row * size + 17} anchor="end">{`${from}  ${row + 1}`}</Text>
          <Text x={x0 + row * size + size / 2} y={26} anchor="middle">{row + 1}</Text>
          {groupIds.map((to, column) => {
            const n = from === to ? 0 : links(from, to);
            const both = n > 0 && links(to, from) > 0;
            return (
              <g key={to}>
                <rect x={x0 + column * size} y={36 + row * size} width={size} height={size} strokeWidth={1} className={`stroke-edge-subtle ${from === to ? 'fill-surface-sunken' : 'fill-surface-raised'}`} />
                {both ? <rect x={x0 + column * size + 2} y={38 + row * size} width={size - 4} height={size - 4} strokeWidth={2} className="fill-none stroke-intent-danger" /> : null}
                {n ? <Text x={x0 + column * size + size / 2} y={36 + row * size + 17} anchor="middle" className={both ? 'fill-intent-danger font-bold' : 'fill-content-primary'}>{n}</Text> : null}
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

interface Rect { x: number; y: number; w: number; h: number }

/** Splits a rectangle by area, halving the list each time so that pieces stay near square. */
function split<T>(items: readonly T[], area: (item: T) => number, rect: Rect): { item: T; rect: Rect }[] {
  if (items.length <= 1) return items.map((item) => ({ item, rect }));
  const total = items.reduce((sum, item) => sum + area(item), 0);
  let head = 0;
  let cut = 0;
  while (cut < items.length - 1 && (cut === 0 || head + area(items[cut]!) / 2 < total / 2)) head += area(items[cut++]!);
  const share = head / total;
  const [a, b] = rect.w >= rect.h
    ? [{ ...rect, w: rect.w * share }, { ...rect, x: rect.x + rect.w * share, w: rect.w * (1 - share) }]
    : [{ ...rect, h: rect.h * share }, { ...rect, y: rect.y + rect.h * share, h: rect.h * (1 - share) }];
  return [...split(items.slice(0, cut), area, a), ...split(items.slice(cut), area, b)];
}

/** Room for a group's name at the top of its rectangle, when the rectangle is wide enough to hold it. */
const HEADING = 14;
const holds = (rect: Rect, label: string) => rect.w > label.length * 5.4 + 10 && rect.h > HEADING * 2;
const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** How many files use each file: the shade of the size map. */
const usedBy = (id: string) => generatorFiles.edges.filter((edge) => edge.to === id).length;
const SHADES = [{ from: 10, opacity: 0.6, label: '10 or more' }, { from: 5, opacity: 0.35, label: '5 to 9' }, { from: 0, opacity: 0.08, label: 'under 5' }];

function SizeMap() {
  const files = Object.keys(LINES);
  const sum = (ids: readonly string[]) => ids.reduce((total, id) => total + LINES[id]!, 0);
  const groups = groupIds.map((id) => ({ id, files: files.filter((file) => groupOf.get(file) === id).sort((a, b) => LINES[b]! - LINES[a]!) })).sort((a, b) => sum(b.files) - sum(a.files));
  return (
    <svg viewBox="0 12 334 226" className="block w-full">
      {split(groups, (group) => sum(group.files), { x: 1, y: 13, w: 332, h: 204 }).map(({ item: group, rect }) => {
        // The parent is the biggest rectangle on the map, so its name is not repeated.
        const label = group.id.replace('Emitter.', '');
        const named = holds(rect, label);
        return (
        <g key={group.id}>
          <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} className="fill-surface-base" />
          {named ? <Text x={rect.x + 5} y={rect.y + 11} size={9.5} bold>{label}</Text> : null}
          {split(group.files, (file) => LINES[file]!, named ? { ...rect, y: rect.y + HEADING, h: rect.h - HEADING } : rect).map(({ item: file, rect: r }) => (
            <g key={file}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} className="fill-surface-raised" />
              <rect x={r.x} y={r.y} width={r.w} height={r.h} strokeWidth={1} fillOpacity={SHADES.find((shade) => usedBy(file) >= shade.from)!.opacity} className="fill-edge-default stroke-edge-default" />
              {r.w > file.length * 5 + 10 && r.h > 16 ? <Text x={r.x + 5} y={r.y + 13} size={9}>{file}</Text> : null}
              {r.w > file.length * 5 + 10 && r.h > 30 ? <Text x={r.x + 5} y={r.y + 25} size={9} muted>{thousands(LINES[file]!)}</Text> : null}
            </g>
          ))}
          <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} strokeWidth={2} className="fill-none stroke-edge-strong" />
        </g>
        );
      })}
      <Text x={1} y={234} muted>Used by</Text>
      {SHADES.map((shade, index) => (
        <g key={shade.label}>
          <rect x={48 + index * 84} y={224} width={14} height={12} strokeWidth={1} fillOpacity={shade.opacity} className="fill-edge-default stroke-edge-default" />
          <Text x={67 + index * 84} y={234}>{shade.label}</Text>
        </g>
      ))}
    </svg>
  );
}

// --- The sheets ------------------------------------------------------------

function Sheet({ n, head, title, lede, children }: { n: number; head: string; title: string; lede: string; children: ReactNode }) {
  return (
    <section className={n === PAGES ? '' : 'break-after-page'}>
      <ThemeProvider scoped defaultLevel="sketch" className="flex min-h-[297mm] flex-col bg-surface-base px-[14mm] pb-[9mm] pt-[10mm] font-sans text-content-primary">
        <header className="flex items-center justify-between border-b-2 border-edge-strong pb-2 text-caption font-semibold">
          <span>Drawing architecture</span>
          <span className="text-content-muted">{head}</span>
        </header>
        <div className="flex flex-1 flex-col gap-4 pb-2 pt-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="m-0 font-display text-display font-bold leading-none tracking-tight">{title}</h1>
            <p className="m-0 text-sm text-content-secondary">{lede}</p>
          </div>
          {children}
        </div>
        <footer className="flex items-center justify-between border-t-2 border-edge-strong pt-2 text-caption font-semibold text-content-muted">
          <span>Proposal, not in the compendium</span>
          <span>{n} / {PAGES}</span>
        </footer>
      </ThemeProvider>
    </section>
  );
}

function Entry({ name, rule, today, children }: { name: string; rule: string; today: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1">
      <h2 className="m-0 border-t-2 border-edge-strong pt-1.5 font-display text-base font-bold leading-tight">{name}</h2>
      {children}
      <p className="m-0 text-caption leading-snug text-content-secondary">{rule}</p>
      <p className="m-0 mt-auto text-caption font-semibold leading-snug">{today}</p>
    </section>
  );
}

export default function Architecture() {
  return (
    <main className="w-full bg-surface-base font-sans text-content-primary">
      <style>{'@page{size:A4;margin:0}'}</style>
      <Sheet n={1} head="Parts" title="Twelve parts" lede="Shown on a real C# source generator, each with what it can be built from.">
        <div className="grid flex-1 grid-cols-3 content-between gap-x-5 gap-y-3">
          {PARTS.map(({ drawing, ...part }) => (
            <Entry key={part.name} {...part}>
              <svg viewBox="0 0 216 116" className="block w-full">{drawing}</svg>
            </Entry>
          ))}
        </div>
      </Sheet>
      <Sheet n={2} head="Drawings" title="Three other drawings" lede="The same 35 files, for when a map of boxes holds too much.">
        <Entry name="Circle" rule="Every file on a rim beside its namespace. Shows tangles, and what one file touches." today="Built: DependencyCircle">
          {/* About the compendium's plate zoom, so the component is laid out at the width of a page. */}
          <div style={{ zoom: 0.61 }}>
            <DependencyCircle graph={generatorFiles} selectedId="CompoundBuffers" title="Files of the source generator" />
          </div>
        </Entry>
        <div className="grid grid-cols-2 gap-5">
          <Entry name="Matrix" rule="A row uses a column, by so many links. Two that use each other make a pair across the diagonal." today="Not built">
            <Matrix />
          </Entry>
          <Entry name="Size map" rule="Area is lines of code. Shade is how many files use it. Shows where the weight is." today="Not built">
            <SizeMap />
          </Entry>
        </div>
      </Sheet>
    </main>
  );
}
