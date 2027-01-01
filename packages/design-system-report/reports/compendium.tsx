/**
 * The Compendium: one plate per component of @umbound/design-system, as an A4 print document.
 *
 * Three jobs, in this order of importance: a golden artifact (the HTML is deterministic and every
 * plate and state carries stable `data-component` / `data-state` / `data-rung` attributes, so a text
 * diff localises to one component), a documentation portal, and a format agents can pass visual
 * elements through. The PDF is the human rendering; it carries a CreationDate and is never
 * byte-compared.
 *
 * Plates are generated from the stories (see compendium.registry.tsx), each shown on the `sketch`
 * and `slate` rungs inside scoped ThemeProviders. Several small plates share a sheet, packed by
 * their declared heights (compendium.layout.ts); a big one keeps a sheet. Sheets are
 * `min-h-[297mm]`, so `ds-report --pdf --strict` fails a sheet that outgrows the paper. Every value is fixed; colours
 * are roles only.
 *
 * It opens with the tour: the same chapters as Storybook's `Guides/Tour`, the whole system seen once
 * before the reference. Then the contents. How the system should look, and why, is `DESIGN.md`; the plates
 * only show it. Then the typefaces (compendium.faces.tsx), large and side by side, which is the one
 * thing no component's plate shows. Then how this document was printed (compendium.printing.tsx): the
 * `ds-report` command, what it does and its options.
 *
 * Coverage (every public component has a plate, an exemption or a backlog entry; every part is
 * exercised in its parent's plate) is compendium.test.ts's job, not this file's.
 */

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LEVELS, ThemeProvider, type ThemeLevel } from '@umbound/design-system';
import { RUNGS, blockKey, blocksOf, orderedPlates, type Block, type PlateSpec } from './compendium.registry';
import { FRONT_SHEETS, FULL, paginate } from './compendium.layout';
import { FaceSpecimen } from './compendium.faces';
import { PrintingSheet } from './compendium.printing';
import { TOUR_SHEETS } from './compendium.tour';
import { CHAPTERS, TourChapter, type ChapterId } from '../../design-system/src/stories/tour';
import { PACKAGE } from '../../design-system/src/stories/packageInfo';

/** Display only: `data-state` keeps the story export name, or the id, verbatim. */
const words = (id: string) => id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/-/g, ' ');
/** What this copy describes. No date: a report is a function of the code, and the version is the part of it a reader can look up. */
const REV = `Version ${PACKAGE.version}`;
/** Plates print at this fraction of their natural size: a component sheet is a reference, not a proof of the real size, and the scale is what keeps ~100 components near 30 sheets. Cells are wider in CSS pixels at a lower zoom, so fewer components wrap or clip. */
const PLATE_ZOOM = 0.65;

function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`type-label text-content-muted ${className}`}>{children}</span>;
}

/**
 * Fixed sheet: the report owns its page box. Two things that mean something on a screen and
 * nothing on paper are neutralised inside a cell. Viewport units (a `min-h-screen` root would fill a
 * whole sheet per cell): the component shows at its content height, which is what a static
 * document can honestly say about it. And `print:hidden`, below.
 */
const STATIC_CSS =
  // `print:hidden` is how navigation chrome (DocsSidebar, SiteFooter) opts out of paper; a plate shows the screen rendering, so it is undone in a cell.
  '@media print { @page { size: A4; margin: 0; } [data-component] .print\\:hidden { display: revert !important; } [data-component] .docs-header.print\\:hidden { display: flex !important; } [data-component] .docs-pager.print\\:hidden { display: grid !important; } }' +
  '[data-component] :is(.min-h-screen,.min-h-dvh,.h-screen,[class*="vh]"]){min-height:0!important;height:auto!important}' +
  // A scrollable code region cannot scroll on paper, so it wraps instead of cutting the line off at the cell edge.
  '[data-component] pre[role="region"]{white-space:pre-wrap!important;overflow:visible!important;overflow-wrap:anywhere}' +
  // `truncate` and `line-clamp-*` cut a string off with an ellipsis, which a reference sheet reads as lost text (and the PDF drops the cut words): a plate shows the whole string, wrapped.
  '[data-component] .truncate{overflow:visible!important;text-overflow:clip!important;white-space:normal!important;overflow-wrap:anywhere}' +
  '[data-component] [class*="line-clamp-"]{display:block!important;overflow:visible!important;-webkit-line-clamp:unset!important}' +
  // The blog-grid card is `md:w-1/2` of its container, and `md` is always true at paper width: in a cell it fills the cell instead of squeezing to 40% of it.
  '[data-component="Card"] [data-slot="card"]{width:100%!important}' +
  // The space a block keeps from the prose around it (`my-8`, the pager's `margin-top`). In a cell there is no prose, so at the edge it is an empty band. Between blocks it stays. Two deep, for a story's own wrapper.
  '[data-component]>[data-theme]>:first-child,[data-component]>[data-theme]>:first-child>:first-child{margin-top:0!important}' +
  '[data-component]>[data-theme]>:last-child,[data-component]>[data-theme]>:last-child>:last-child{margin-bottom:0!important}' +
  // The same for a code block, whose fill is a child of its border: the frame again, on top, less the edge an attached block leaves to its host.
  '[data-component] .docs-codeblock{position:relative}' +
  '[data-component] .docs-codeblock::after{content:"";position:absolute;inset:-2px;border:2px solid var(--ds-border-strong);pointer-events:none;z-index:2}' +
  '[data-component] .docs-codeblock[data-attached]::after{top:0;border-top-width:0}' +
  '[data-component] .docs-codeblock-bar{position:relative;z-index:1}' +
  // A page-scale template (whole-page padding, `py-24`) shows its content, not its margins.
  '[data-fit]>*{padding-block:1.5rem!important}';
function PageBox() {
  return <style>{STATIC_CSS}</style>;
}

const PLATES = orderedPlates();
const PAGING = paginate(blocksOf(PLATES));
const PAGES = PAGING.total;
/** The tour opens the report, the contents follow it, then the typefaces, then how the report is printed. */
const TOUR_FROM = 1;
const CONTENTS_SHEET = TOUR_FROM + TOUR_SHEETS.length;
const FACES_SHEET = CONTENTS_SHEET + 1;
const PRINTING_SHEET = FRONT_SHEETS;
const INDEX_FROM = PAGES - PAGING.index.length + 1;
/** "12", or "12–13" for a plate whose two rungs are on different sheets. */
const pagesOf = (block: Block) => [...new Set(RUNGS.map((r) => PAGING.pageOf.get(blockKey(block.plate, r))))].join('–');

function Sheet({ n, head, children }: { n: number; head: string; children: ReactNode }) {
  return (
    <section data-page={n} id={`page-${n}`} className={n === PAGES ? '' : 'break-after-page'}>
      <ThemeProvider scoped defaultLevel="sketch" className="flex min-h-[297mm] flex-col bg-surface-base px-[14mm] pb-[9mm] pt-[10mm] text-content-primary">
        <header className="flex items-center justify-between border-b-2 border-edge-strong pb-2">
          <Kicker className="text-content-primary">Compendium</Kicker>
          <Kicker>{head}</Kicker>
        </header>
        <div className="flex flex-1 flex-col gap-[5mm] py-2">{children}</div>
        <footer className="flex items-center justify-between border-t-2 border-edge-strong pt-2">
          <Kicker>DS-CMPD-01 · {REV}</Kicker>
          <Kicker>
            {String(n).padStart(2, '0')} / {String(PAGES).padStart(2, '0')}
          </Kicker>
        </footer>
      </ThemeProvider>
    </section>
  );
}

/** Whole-page and whole-band templates: their own page padding is trimmed, so the plate sizes to the content shown. */
const FIT = new Set(['NotFoundPage', 'ServerErrorPage', 'StatusPage', 'Hero', 'FeatureGrid', 'PricingGrid', 'CTASection']);

/**
 * One state of one component on one rung. This is the unit a diff localises to.
 *
 * The frame is drawn twice, the second time over its contents (`after:`). Zoomed out, some PDF viewers round a fill
 * outwards to whole pixels, and a fill painted after a thin border then covers it: a box loses an edge.
 */
function Cell({ plate, state, rung, node }: { plate: PlateSpec; state: string; rung: ThemeLevel; node: ReactNode }) {
  return (
    <div data-component={plate.component} data-state={state} data-rung={rung} className="relative flex min-w-0 flex-col border-2 border-edge-strong after:pointer-events-none after:absolute after:-inset-0.5 after:z-2 after:border-2 after:border-edge-strong after:content-['']">
      <div className="relative z-1 flex items-center justify-between gap-2 border-b border-edge-default bg-surface-raised px-2.5 py-1 text-content-primary">
        <Kicker>{LEVELS[rung].label}</Kicker>
        {/* A name tells one box from another. The only box of an entry is the entry. */}
        {plate.states.length > 1 && <Kicker>{words(state)}</Kicker>}
      </div>
      <ThemeProvider scoped defaultLevel={rung} className="min-w-0 flex-1 bg-surface-base p-3 text-content-primary">
        {FIT.has(plate.component) ? <div data-fit>{node}</div> : node}
      </ThemeProvider>
    </div>
  );
}

/** The plate's cells: a header, which names the group only on a sheet that holds more than one, then each state on each rung, in a grid of `columns` cells. */
function PlateBody({ block, namesGroup }: { block: Block; namesGroup: boolean }) {
  const { plate } = block;
  // Two rungs next to each other for a `side` plate; one cell a row for a `stack` plate. A block
  // with a single rung has no twin to sit beside, so a `side` plate's states take the columns.
  const columns = plate.layout === 'side' ? 2 : 1;
  const note = [namesGroup && plate.group, plate.split ? LEVELS[block.rungs[0]!].label : block.rungs.length === 1 && `${LEVELS[block.rungs[0]!].label} only`].filter(Boolean);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4 border-b border-edge-default pb-2">
        <h2 className={`m-0 font-display font-bold leading-none tracking-tight ${plate.height >= FULL ? 'text-[2.5rem]' : 'text-[1.5rem]'}`}>{plate.component}</h2>
        {note.length > 0 && <Kicker>{note.join(' · ')}</Kicker>}
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {plate.states.flatMap((s) => block.rungs.map((rung) => <Cell key={`${s.id}/${rung}`} plate={plate} state={s.id} rung={rung} node={s.render()} />))}
      </div>
    </div>
  );
}

/**
 * Each plate is rendered as its OWN React root, then inlined. `useId` derives its ids from a
 * component's position in the tree, so in one shared tree adding a plate renumbers every id after
 * it (measured: removing one id-free plate changed 36 of 42 ids), and the text diff stops
 * localising to a component. A root per plate with the component name as `identifierPrefix` makes
 * a plate's ids a function of that plate alone, wherever pagination puts it.
 */
function Plate({ block, namesGroup }: { block: Block; namesGroup: boolean }) {
  const { plate } = block;
  const html = renderToStaticMarkup(<PlateBody block={block} namesGroup={namesGroup} />, { identifierPrefix: block.key.replace('#', '-') });
  return <div data-plate={plate.component} data-block={block.key} data-group={plate.group} data-height={block.height} id={block.rungs[0] === RUNGS[0] ? `plate-${plate.component}` : undefined} className="break-inside-avoid" style={{ zoom: PLATE_ZOOM }} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A tour chapter, as its own React root for the reason a plate is one. */
function Chapter({ id }: { id: ChapterId }) {
  const html = renderToStaticMarkup(<TourChapter chapter={CHAPTERS.find((c) => c.id === id)!} />, { identifierPrefix: `tour-${id}` });
  return <div data-chapter={id} className="break-inside-avoid" style={{ zoom: PLATE_ZOOM }} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function Compendium() {
  return (
    <main className="w-full bg-surface-base font-sans text-content-primary">
      <PageBox />
      {TOUR_SHEETS.map((ids, i) => (
        <Sheet key={`tour-${i}`} n={TOUR_FROM + i} head="Tour">
          {ids.map((id) => (
            <Chapter key={id} id={id} />
          ))}
        </Sheet>
      ))}
      <Sheet n={CONTENTS_SHEET} head="Contents">
        <div className="flex flex-col gap-3">
          <h1 className="m-0 font-display text-[3rem] font-bold uppercase leading-[0.9] tracking-[-0.02em]">Compendium</h1>
          <p className="m-0 font-sans text-sm leading-snug text-content-secondary">
            Every component, from its own stories and grouped by use. The index on page {INDEX_FROM} lists them by name.
          </p>
        </div>
        <nav aria-label="Contents" className="flex flex-1 flex-col justify-between">
          <a href={`#page-${TOUR_FROM}`} className="grid grid-cols-[1fr_auto] gap-x-6 border-t border-edge-default pt-0.5">
            <span className="font-display text-base font-bold leading-tight">Tour</span>
            <span className="font-display text-base font-bold leading-tight tabular-nums">{TOUR_FROM}</span>
          </a>
          <a href={`#page-${FACES_SHEET}`} className="grid grid-cols-[1fr_auto] gap-x-6 border-t border-edge-default pt-0.5">
            <span className="font-display text-base font-bold leading-tight">Typefaces</span>
            <span className="font-display text-base font-bold leading-tight tabular-nums">{FACES_SHEET}</span>
          </a>
          <a href={`#page-${PRINTING_SHEET}`} className="grid grid-cols-[1fr_auto] gap-x-6 border-t border-edge-default pt-0.5">
            <span className="font-display text-base font-bold leading-tight">Printing</span>
            <span className="font-display text-base font-bold leading-tight tabular-nums">{PRINTING_SHEET}</span>
          </a>
          {PAGING.contents.map((entry) => (
            <a key={entry.group} href={`#page-${entry.page}`} className="grid break-inside-avoid grid-cols-[8.5rem_1fr_auto] items-baseline gap-x-6 border-t border-edge-default pt-0.5">
              <span className="font-display text-base font-bold leading-tight">{entry.group}</span>
              <span className="type-note text-content-secondary">{entry.plates.map((block) => block.component).join(', ')}</span>
              <span className="font-display text-base font-bold leading-tight tabular-nums">{entry.page}</span>
            </a>
          ))}
          <a href={`#page-${INDEX_FROM}`} className="grid grid-cols-[1fr_auto] gap-x-6 border-t border-edge-default pt-0.5">
            <span className="font-display text-base font-bold leading-tight">Index</span>
            <span className="font-display text-base font-bold leading-tight tabular-nums">{INDEX_FROM}</span>
          </a>
        </nav>
      </Sheet>
      <div id="faces">
        <Sheet n={FACES_SHEET} head="Typefaces">
          <FaceSpecimen />
        </Sheet>
      </div>
      <div id="printing">
        <Sheet n={PRINTING_SHEET} head="Printing">
          <PrintingSheet />
        </Sheet>
      </div>
      {PAGING.sheets.map((plates, i) => (
        <Sheet key={`sheet-${i}`} n={FRONT_SHEETS + 1 + i} head={[...new Set(plates.map((p) => p.group))].join(' · ')}>
          {plates.map((block) => (
            <Plate key={block.key} block={block} namesGroup={new Set(plates.map((p) => p.group)).size > 1} />
          ))}
        </Sheet>
      ))}
      {PAGING.index.map((rows, i) => (
        <Sheet key={`index-${i}`} n={INDEX_FROM + i} head={i === 0 ? 'Index' : 'Index (continued)'}>
          <nav aria-label="Index" className="columns-4 gap-5">
            {rows.map((row) =>
              row.kind === 'letter' ? (
                <div key={row.letter} className="mt-2 break-after-avoid break-inside-avoid border-t-2 border-edge-strong pb-0.5 pt-1 first:mt-0">
                  <Kicker>{row.letter}</Kicker>
                </div>
              ) : (
                <a key={row.plate.key} href={`#plate-${row.plate.component}`} className="type-note grid break-inside-avoid grid-cols-[1fr_auto] gap-2 py-px leading-snug text-content-primary">
                  <span>{row.plate.component}</span>
                  {/* Nowrap: a range like "19–20" must stay on one line, whatever the width. */}
                  <span className="whitespace-nowrap text-right tabular-nums">{pagesOf(row.plate)}</span>
                </a>
              ),
            )}
          </nav>
        </Sheet>
      ))}
    </main>
  );
}
