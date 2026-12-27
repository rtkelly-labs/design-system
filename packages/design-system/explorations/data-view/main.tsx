import { StrictMode, useEffect, useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Checkbox, Pagination, SegmentedControl, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../src';
import { TablePager } from './Pager';
import type { Count } from './Pager';
import type { Weight } from '../../src/lib/theme';
import { PagerSpecimen } from './PagerChart';
import { shapeOf } from './shape';
import type { Asked } from './shape';
import { run } from './query';
import { FIELDS, NOW, RUNS } from './rows';
import { DataCount, DataMenu, DataPager, DataRows, DataSearch, DataView } from './DataView';
import type { View } from './DataView';
import { PAGES, PARTS, markup, pageOf } from './mix';
import type { Mix } from './mix';
import '../../src/styles.css';

type Ground = 'midnight' | 'sketch';

/** The reader's theme is `light` or `dark` on the root, or nothing. Here those are sketch and midnight, until the switch says otherwise. */
const dark = matchMedia('(prefers-color-scheme: dark)');
const asked = (): Ground => {
  const theme = document.documentElement.dataset.theme;
  return (theme ? theme === 'dark' : dark.matches) ? 'midnight' : 'sketch';
};
function useGround(): [Ground, (ground: Ground) => void] {
  const [chosen, setChosen] = useState<Ground | null>(null);
  const [reader, setReader] = useState(asked);
  const ground = chosen ?? reader;
  useEffect(() => {
    const follow = () => setReader(asked());
    const seen = new MutationObserver(follow);
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    dark.addEventListener('change', follow);
    return () => { seen.disconnect(); dark.removeEventListener('change', follow); };
  }, []);
  useLayoutEffect(() => { document.body.dataset.theme = ground; }, [ground]);
  return [ground, setChosen];
}
document.body.dataset.theme = asked();

const A = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} className="underline decoration-edge-default underline-offset-2 hover:decoration-accent-primary">{children}</a>;

function Section({ id, title, lead, children }: { id: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-edge-default py-10 sm:py-14">
      <h2 id={`${id}-title`} className="text-2xl font-bold sm:text-3xl">{title}</h2>
      {lead && <p className="mt-3 max-w-[68ch] text-content-secondary">{lead}</p>}
      <div className="mt-7 flex flex-col gap-8">{children}</div>
    </section>
  );
}

function Grid({ label, head, rows }: { label: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <Table label={label} appearance="quiet" className="min-w-[44rem]">
      <TableHeader><TableRow>{head.map((h) => <TableHead key={h} className="px-3 first:pl-0">{h}</TableHead>)}</TableRow></TableHeader>
      <TableBody>
        {rows.map((row, i) => (
          <TableRow key={i}>
            {row.map((cell, j) => j === 0
              ? <TableHead key={j} scope="row" className="px-3 py-2.5 pl-0 align-top">{cell}</TableHead>
              : <TableCell key={j} className="px-3 py-2.5 align-top">{cell}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const SLOWEST = [...RUNS].sort((x, y) => y.duration - x.duration);

function BeforeAfter() {
  const [page, setPage] = useState(7);
  const [size, setSize] = useState(25);
  const props = { page, pageSize: size, count: { rows: RUNS.length, as: 'exact' }, noun: 'runs', onPageChange: setPage } as const;
  return (
    <div className="grid gap-px border border-edge-default bg-edge-default">
      {(['midnight', 'sketch'] as const).map((level) => (
        <div key={level} data-theme={level} className="flex min-w-0 flex-col gap-10 bg-surface-base px-4 py-6 text-content-primary sm:px-6">
          <div>
            <p className="text-sm text-content-secondary">Today</p>
            <Pagination totalPages={Math.ceil(RUNS.length / size)} currentPage={page} onPageChange={setPage} className="pt-2 pb-0" />
          </div>
          <div>
            <p className="pb-4 text-sm text-content-secondary">Quiet</p>
            <TablePager {...props} label={`Quiet pages, ${level}`} />
          </div>
          <div>
            <p className="pb-4 text-sm text-content-secondary">Loud, with the slowest runs first</p>
            <TablePager {...props} weight="strong" shape={shapeOf(SLOWEST, { size, sort: { field: 'duration', dir: 'desc' }, fields: FIELDS, noun: 'runs' })} onPageSizeChange={(s, p) => { setSize(s); setPage(p); }} label={`Loud pages, ${level}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Case({ weight, title, note, count, start = 3, busy, last, panel }: { weight: Weight; title: string; note: string; count: Count; start?: number; busy?: boolean; last?: number; panel?: boolean }) {
  const [page, setPage] = useState(start);
  return (
    <div className={panel ? 'flex max-w-[24rem] flex-col gap-3 border border-edge-default p-4' : 'grid gap-x-8 gap-y-3 border-b border-edge-subtle py-6 first:pt-0 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-center'}>
      <div><h3 className="font-semibold">{title}</h3><p className="text-sm text-content-secondary">{note}</p></div>
      <TablePager weight={weight} page={page} pageSize={25} count={count} hasNext={last === undefined || page < last} busy={busy} noun="runs" onPageChange={setPage} label={title} />
    </div>
  );
}

const inOrder = (sort: Asked['sort'], across?: Asked['across']) => shapeOf(run(RUNS, { clauses: [], sort }, FIELDS, NOW), { size: 25, sort, across, fields: FIELDS, noun: 'runs' });
const CHARTS = [
  { title: 'Sorted by a number', chart: 'Profile', d: 'The value at each page. It shows where the long tail starts, and how far down you have to go.', shape: inOrder({ field: 'duration', dir: 'desc' }), start: 7 },
  { title: 'Sorted by a date', chart: 'Histogram', d: 'Rows in each day. It shows busy days and gaps, and a page is a thin slice of one of them.', shape: inOrder(undefined), start: 14 },
  { title: 'Sorted by a category', chart: 'Blocks', d: 'Where each value starts and ends, like the tabs on a dictionary. Names with too many values are cut at their first letter.', shape: inOrder({ field: 'status', dir: 'asc' }), start: 8 },
  { title: 'A number, spaced by its value', chart: 'Distribution', d: 'Rows at each step of the number. It shows where most of them are, which the profile hides.', shape: inOrder({ field: 'duration', dir: 'desc' }, 'values'), start: 20 },
];
const MANY: ReactNode[][] = [
  ['What changes most', 'Which other columns go with this order?', 'Tests every number and every value of every category against the order, and draws up to four that beat chance. If none do, it says so'],
  ['Every value of one column', 'How does the mix shift?', 'A row for each value, on one shared scale'],
  ['Compare', 'What is different about this part?', 'Press Compare to start with the part that differs most, or drag across the rows under the chart. It lists what those runs have more of, and each category can be pressed to search for it'],
];
const ELASTIC: ReactNode[][] = [
  ['Breakdown in Discover', <><A href="https://www.elastic.co/docs/explore-analyze/discover/discover-get-started">The histogram over the table can be split by the top values of a field</A>.</>, 'Every value of one column, in rows rather than stacked colours'],
  ['Log rate analysis', <><A href="https://www.elastic.co/observability-labs/blog/error-spike-root-cause-kibana-logs">Compares one window with a baseline, and ranks the field and value pairs that explain the difference</A>.</>, 'Compare, and the ranking behind “what changes most”'],
  ['Metrics in Discover', <><A href="https://www.elastic.co/docs/solutions/observability/infra-and-hosts/discover-metrics">Draws a grid with a chart for each metric it finds</A>, and folds the table away.</>, 'Pick the charts for the reader. The table stays'],
  ['Field statistics', <><A href="https://www.elastic.co/docs/explore-analyze/discover/show-field-statistics">Lowest, median, highest and a distribution for each field</A>, in a view of its own.</>, 'Medians for numbers, shares for categories, beside the rows'],
  ['SPARKLINE in ES|QL', <><A href="https://www.elastic.co/search-labs/blog/esql-sparkline-function">A query can return a small series as a value</A>. It is a technical preview.</>, 'One request can bring the page and its chart'],
];
const LEFT_OUT: ReactNode[][] = [
  ['Scatter plot', 'It has no order of rows, so no page has a place on it'],
  ['Stacked colours', 'Only the bottom band has a flat base. Past three or four values the colours are hard to tell apart'],
  ['Two scales on one chart', 'Where the lines cross depends on the scales, not the data. A row for each column avoids it'],
  ['Heat map', 'Good past about eight rows, but a shade is harder to read than a height. Worth adding if a table needs it'],
  ['Parallel lines or radar', 'They compare a few items across many columns. That is a selection, not a pager'],
];

const PAGING: ReactNode[][] = [
  ['Cloudscape', <>Next stays live when the end is unknown (<code>openEnd</code>). A compact form reads “3 of 12+”. Has a go-to-page field.</>, 'Open end, compact form, go to page'],
  ['Carbon', <>Rows per page, the row range with the total, and a page select, in one bar at the foot of the table. <A href="https://v10.carbondesignsystem.com/components/data-table/usage/">The bar is as tall as a table row</A>, in most sizes.</>, 'One foot bar, sized by the table'],
  ['MUI X Data Grid', <>Separate settings for an exact count, an estimate, and only “is there a next page”.</>, 'How well the count is known is part of the data'],
  ['Primer', <>A table’s pager must be given an accessible name, and drops its numbers on narrow screens.</>, 'A named landmark'],
  ['Polaris', <>Previous and next only, with a text label between them.</>, 'Not taken: no way to reach page 40'],
  ['Retool', <><A href="https://docs.retool.com/apps/guides/data/table/pagination">Shows numbers only when a total is supplied</A>.</>, 'Never invent a last page'],
];

const SEARCH: ReactNode[][] = [
  ['Cloudscape', <>Chips made of field, operator and value, with one level of grouping. <A href="https://cloudscape.design/patterns/general/filter-patterns/">For more than two properties it recommends one combined filter</A> over separate selects.</>, 'The chip model, and the case for one box'],
  ['GitHub Issues', <><A href="https://github.blog/changelog/2026-04-02-improved-search-for-github-issues-is-now-generally-available/">Plain language gets semantic matching. Filters and quoted text stay exact</A>.</>, 'Quotes always mean the exact words'],
  ['Sentry', <><A href="https://sentry.io/changelog/ai-query-assistant-ux-improvements/">Turns a sentence into search syntax, which you can regenerate or dismiss</A>.</>, 'Show the reading as an editable query'],
  ['Linear', <>Offers a natural-language filter from its filter menu, and <A href="https://linear.app/docs/filters">warns that it can be unpredictable</A>.</>, 'Rules first, so the same words always give the same rows'],
  ['Datadog', <><A href="https://docs.datadoghq.com/logs/explorer/search/">Suggests fields, values ordered by how common they are, recent searches and saved views</A>.</>, 'Counts, recent searches and views in one list'],
  ['Stripe', <><A href="https://docs.stripe.com/search">Its search API does not allow AND and OR in one search</A>.</>, 'No nested groups'],
];

const TABLE: ReactNode[][] = [
  ['New search or sort', 'FilterBar and DataTable are not connected', 'Go to page 1. Keep the last view for Undo'],
  ['Rows per page', 'Sends you back to page 1', 'Keep the first row on screen where it is'],
  ['Server paging', 'No page event, and no pager when you pass your own table', 'Page, size, count and “is there more” are props'],
  ['Selection', 'Selects one page. No way to take every match', 'One page first, then “Select all 212 that match”. Says how many selected rows the search hides'],
  ['No matches', 'One line of text', 'Name each condition, and what dropping it leaves'],
  ['Loading a page', 'Nothing', 'Keep the old rows. One moving mark, beside the count'],
  ['Columns and row height', 'Code only', 'A View menu'],
  ['Narrow space', 'Follows the window, so a side panel gets the wide layout', 'Follows the table’s own width'],
  ['Sharing', 'Filters can be written as text. Sort and page cannot', 'Search, sort, page and size have a text form that can go in the URL'],
];

const DIRECTIONS: ReactNode[][] = [
  ['Search', 'A ruled line. Conditions are underlined words, and the cross waits for the pointer', 'A framed block. Conditions are plates: a stamped field and a large value'],
  ['Count', 'One line of text', 'The biggest figure on the screen. It turns into the number selected'],
  ['Table', 'Hairlines. Row numbers turn into checkboxes under the pointer', 'A heavy frame, an ink header and roomier rows'],
  ['Status', 'A small mark beside the word', 'Failed and needs you are filled stamps. The others stay as they were'],
  ['Sorted column', 'An arrow in its header', 'Bold, and drawn as bars when it is a number'],
  ['Pager', 'Numbers hang from the table’s bottom rule. The current page is a thicker piece of it', 'The page is a figure, Next is the one filled button, and the chart is tall. Either weight can have a chart or go without'],
];

const BUILD: Array<[string, string, string]> = [
  ['Fix what is wrong now', 'Two values for one field match either. Comparisons such as duration>5 are read. Rows per page keeps your place.', 'Written and tested on main. Not merged'],
  ['Pager', 'The quiet strip, go to page, and icons from the new set.', 'After the icon PR, #639. Changes how it looks and its margins'],
  ['Table foot', 'Row range, rows per page, and the four kinds of count. The loud foot is the strong weight of it. DataTable uses it, and reports page changes.', 'Closes part of #347'],
  ['Chart in the pager', 'Profile, histogram and blocks first, from data the app passes in. Then the rows under it, and Compare last.', 'New. Compare could wait until a real table asks for it'],
  ['Search box', 'The reading rules move to lib and the box replaces FilterBar. The icon set gains eight glyphs across these six.', 'Settles #345. Breaking'],
  ['The view and its parts', 'DataView holds search, sort, page, columns and selection, and reads and writes the URL. The parts inside it take a weight each. The View menu, count line and empty state.', 'Closes the rest of #347'],
];

function Page() {
  const [ground, setGround] = useGround();
  const kept = (window as { claude?: { hot?: { data?: { view?: View; mix?: Mix }; snapshot?: (f: () => unknown) => void } } }).claude?.hot;
  const [mix, setMix] = useState<Mix>(kept?.data?.mix ?? PAGES.find((p) => p.key === 'explore')!.mix);
  const [view, setView] = useState<View | undefined>(kept?.data?.view);
  useEffect(() => kept?.snapshot?.(() => ({ view, mix })), [kept, view, mix]);
  return (
    <main className="mx-auto max-w-[76rem] px-4 pb-16 font-sans text-base leading-normal text-content-primary sm:px-8">
      <header className="pt-8 pb-6 sm:pt-12">
        <h1 className="text-3xl font-bold sm:text-4xl">Table search and paging</h1>
        <p className="mt-3 max-w-[68ch] text-content-secondary">
          A table page made of parts, and each part can be quiet or loud. Pick a kind of page, or tick the parts you want loud. The parts share one search, one order and one place, so nothing is lost when you change the mix. Try <q>faield or cancelled on oxbow over 10m</q>. Or clear the search, sort by Started, and press Compare under the chart.
        </p>
      </header>
      <div className="top-0 z-raised -mx-4 mb-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-b border-edge-default bg-surface-base px-4 py-2.5 sm:-mx-8 sm:px-8 lg:sticky" data-control-size="sm">
        <SegmentedControl label="Kind of page" hideLabel value={pageOf(mix)?.key ?? ''} onValueChange={(v) => setMix(PAGES.find((p) => p.key === v)!.mix)} choices={PAGES.map((p) => ({ value: p.key, label: p.label }))} />
        <div role="group" aria-label="Loud parts" className="grid grid-cols-[auto_auto_auto] gap-x-5 gap-y-1 sm:flex">
          {PARTS.map((part) => <div key={part.key} className="whitespace-nowrap"><Checkbox label={part.label} checked={mix[part.key] === 'strong'} onCheckedChange={(on) => setMix({ ...mix, [part.key]: on ? 'strong' : 'quiet' })} /></div>)}
        </div>
        <SegmentedControl label="Theme" hideLabel className="lg:ml-auto" value={ground} onValueChange={(v) => setGround(v as Ground)} choices={[{ value: 'sketch', label: 'Sketch' }, { value: 'midnight', label: 'Midnight' }]} />
      </div>
      <DataView initial={kept?.data?.view} onView={setView}>
        <DataSearch weight={mix.search}><DataMenu /></DataSearch>
        <DataCount weight={mix.count} />
        <DataRows weight={mix.table} statusWeight={mix.status} sortedWeight={mix.sorted} />
        <DataPager weight={mix.pager} chart={mix.chart} />
      </DataView>
      <p className="mt-4 pb-12 text-sm text-content-muted">The 1,284 runs are made up, with a broken smoke test planted on 8 to 12 December so there is something to find. The clock is fixed at 23 December 2026.</p>

      <Section id="charts" title="The sort picks the chart" lead="A pager already has an axis: the order of the rows. Whatever you sort by is what the axis means, so each kind of column gets its own chart. Drag any of these to turn its page.">
        <ul className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {CHARTS.map((c) => (
            <li key={c.title} className="flex min-w-0 flex-col gap-3">
              <div><h3 className="font-semibold">{c.title}: {c.chart.toLowerCase()}</h3><p className="text-sm text-content-secondary">{c.d}</p></div>
              <div className="mt-auto"><PagerSpecimen shape={c.shape} pages={Math.ceil(RUNS.length / 25)} start={c.start} label={`${c.title}, pages`} /></div>
            </li>
          ))}
        </ul>
        <div>
          <h3 className="text-xl font-bold">Many columns at once</h3>
          <p className="mt-2 max-w-[72ch] text-content-secondary">Every other column can be drawn along the same axis, one thin row each, so you read down to see what goes together. Statisticians call this <A href="https://rdrr.io/cran/tabplot/">a tableplot</A>. Sort the runs above by duration and the docs runs collect at the quick end, regression runs at the slow end. A row is a share of the page for a category and the median for a number. Each has its own scale, and its value on this page is at the end.</p>
        </div>
        <Grid label="Three ways to read many columns" head={['Mode', 'The question', 'What it does']} rows={MANY} />
        <div>
          <h3 className="mb-3 text-xl font-bold">What I took from Elastic</h3>
          <Grid label="Elastic’s charts beside tables" head={['Elastic', 'What it does', 'What I took']} rows={ELASTIC} />
          <p className="mt-4 max-w-[72ch] text-content-secondary">The difference is what the chart is for. In Discover it sits over the table and sets the time range, and the table <A href="https://www.elastic.co/docs/explore-analyze/discover/document-explorer">loads 500 rows by default, then offers more</A>. Here the chart is the pager, so a place on the chart is a page. I read Elastic’s docs through search results, not a running Kibana.</p>
        </div>
        <Grid label="Charts left out" head={['Left out', 'Why']} rows={LEFT_OUT} />
        <div>
          <h3 className="text-lg font-bold">What a server has to send</h3>
          <p className="mt-2 max-w-[72ch] text-content-secondary">At most 72 bars, each with its number of rows and one value for each row under it. Spaced by value, that is an ordinary histogram query, and adding up the counts gives the page each bar starts on. It also gives a cursor API somewhere to jump to. Spaced by page is dearer, because the server has to rank every row. Finding what changes most is dearer still, so it should run when asked for. This prototype has every row in the browser, so none of that cost shows.</p>
        </div>
      </Section>

      <Section id="mix" title="Each kind of page gets its own mix" lead="Loud works by contrast. Two or three loud parts say what a page is for, and the quiet ones leave room to hear it. When all six are loud, only the size of the screen can justify it.">
        <Grid label="A mix for each kind of page" head={['Mix', 'The page', 'Loud parts', 'Pager chart', 'What they say']} rows={PAGES.map((p) => [p.label, p.page, PARTS.filter(({ key }) => p.mix[key] === 'strong').map(({ label }) => label).join(', ') || 'None', { none: 'None', one: 'Sorted column', many: 'Several columns' }[p.mix.chart], p.why])} />
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <h3 className="text-lg font-bold">How you would write it</h3>
            <p className="mt-2 text-content-secondary">The view holds the state and sets the weight. A part can set its own, the same way a control in a row can set its own size. Leave a part out, move it, or put your own between them. This is the mix chosen above.</p>
          </div>
          {/* Scrolls sideways on a phone, so it takes focus. */}
          <pre tabIndex={0} role="region" aria-label="The mix above, as code" className="overflow-x-auto border border-edge-default bg-code-ground p-4 font-mono text-sm leading-relaxed"><code>{markup(mix)}</code></pre>
        </div>
      </Section>

      <Section id="directions" title="What quiet and loud mean for each part" lead="Today’s pager is loud by accident: three accents, a frame on everything, and the brightest marks on the least useful parts. Here both weights spend one accent, on what you came for.">
        <Grid label="The two weights" head={['Part', 'Quiet', 'Loud']} rows={DIRECTIONS} />
        <p className="max-w-[72ch] text-content-secondary">Loud is the <code className="font-mono text-sm">weight=&quot;strong&quot;</code> the system already has. Two written rules need a line added: table headers are never strong, and figures do not go in a hero. I would allow both only inside a <code className="font-mono text-sm">DataView</code>, so an ordinary table cannot do it.</p>
      </Section>

      <Section id="pager" title="The same pager, three ways" lead="Previous and Next are filled in two different accents today and pushed to opposite edges, and nothing says which rows you are looking at. Turn a page in any of these and the others follow.">
        <BeforeAfter />
        <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {[
            ['Nothing moves as you turn pages.', 'The quiet cells are as wide as the longest number. The loud bars and buttons stay put as the figure changes.'],
            ['You can go to any page.', 'Press the gap in the quiet strip, or the big figure in the loud one, and type a number. Today the gap is three typed dots that do nothing.'],
            ['The loud bars are data.', 'They show the sorted column, so you can see where the long tail starts and drag to it. Without data from the server they are one height.'],
            ['The margins go.', 'The pager adds its own space above and below, so it cannot sit in a panel’s foot. The container should own that.'],
          ].map(([t, d]) => <li key={t}><b className="font-semibold">{t}</b> <span className="text-content-secondary">{d}</span></li>)}
        </ul>
      </Section>

      <Section id="counts" title="Some servers cannot say how many pages there are" lead="Today the last page is required, so a cursor API has to make one up. How well the count is known becomes part of the data, and the pager offers only what is true. These follow the Pager choice at the top.">
        <div>
          <Case weight={mix.pager} title="Exact" note="Every page, and go to page" count={{ rows: 1284, as: 'exact' }} start={14} />
          <Case weight={mix.pager} title="At least" note="The server stopped counting at 10,000" count={{ rows: 10000, as: 'at-least' }} start={4} />
          <Case weight={mix.pager} title="About" note="An estimate, such as a planner’s row count" count={{ rows: 48000, as: 'about' }} start={2} />
          <Case weight={mix.pager} title="Unknown" note="A cursor. Next turns off at page 5" count="unknown" start={3} last={5} />
          <Case weight={mix.pager} title="Loading" note="The old rows stay until the new ones arrive" count={{ rows: 1284, as: 'exact' }} busy start={6} />
        </div>
        <Case weight={mix.pager} panel title="In a side panel" note="Below 672px of its own width, the pager folds" count={{ rows: 1284, as: 'exact' }} start={14} />
      </Section>

      <Section id="search" title="The box shows what it understood before it acts" lead="Plain words are matched against the table’s own fields, by rules. No model and no request, so it answers as you type and the same words always give the same rows.">
        <ol className="grid gap-6 md:grid-cols-3">
          {[
            ['Type', 'slowest failed regression runs on oxbow last week', 'Any order. Values, other words for them, amounts with units, dates, and orders such as “slowest”.'],
            ['Check', 'status:failed workflow:regression repo:oxbow started:last-week sort:-duration', 'The reading appears with its row count. Unused words, corrected spelling and anything it cannot do are listed under it.'],
            ['Change', 'Status is failed', 'Each condition becomes a chip. Press one for a small editor with counts. Backspace turns the last chip back into text.'],
          ].map(([t, code, d]) => (
            <li key={t} className="flex flex-col gap-2 border-t-2 border-edge-strong pt-3">
              <h3 className="text-lg font-bold">{t}</h3>
              <code className="bg-surface-sunken px-2 py-1.5 font-mono text-sm">{code}</code>
              <p className="text-sm text-content-secondary">{d}</p>
            </li>
          ))}
        </ol>
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="text-lg font-bold">When it is not sure</h3>
            <p className="mt-2 text-content-secondary">“Over 5” could be minutes or dollars, and “docs” is both a repo and a workflow, so it asks. A spelling is corrected only when one value is a single letter away. “Failed or oxbow” is refused with the reason, because conditions on different fields always combine with and.</p>
          </div>
          <div>
            <h3 className="text-lg font-bold">Where a model could fit later</h3>
            <p className="mt-2 text-content-secondary">An app could pass a function that reads what the rules left over. Its answer would appear in the same list, as a reading to accept, and never run by itself. I would leave it out of the first version.</p>
          </div>
        </div>
      </Section>

      <Section id="table" title="Search, table and pager need to share one state" lead="Most of what feels poor is between the parts. DataTable, FilterBar and Pagination each work alone, and nothing says what one does when another changes.">
        <Grid label="What the parts do together" head={['When', 'Today', 'Proposed']} rows={TABLE} />
      </Section>

      <Section id="others" title="What other systems do, and what I took" lead={<>Paging behaviour is from each system’s published npm package. Search behaviour is from their docs and changelogs, read through search results because this session could not open the sites. Nielsen Norman’s table research is the frame: <A href="https://www.nngroup.com/articles/data-tables/">people find, compare, open and act on rows</A>, and filters should be quick to find and visibly on.</>}>
        <Grid label="Paging in other systems" head={['Paging', 'What it does', 'What it gives us']} rows={PAGING} />
        <Grid label="Search in other systems" head={['Search', 'What it does', 'What it gives us']} rows={SEARCH} />
        <p className="max-w-[68ch] text-content-secondary">I left out infinite scroll. <A href="https://baymard.com/blog/external-load-more-vs-pagination-vs-infinite-scrolling">The evidence for it is from shopping sites</A>, where people browse. In a work table people come back to a row, so its position needs an address. Long lists that should scroll already have <code className="font-mono text-sm">virtualize</code>.</p>
      </Section>

      <Section id="build" title="Build it in six pull requests">
        <ol className="flex flex-col">
          {BUILD.map(([t, d, w]) => (
            <li key={t} className="grid gap-x-8 gap-y-1 border-b border-edge-subtle py-4 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)_18rem]">
              <h3 className="font-semibold">{t}</h3><p>{d}</p><p className="text-content-secondary">{w}</p>
            </li>
          ))}
        </ol>
        <div>
          <h3 className="text-lg font-bold">Three decisions left</h3>
          <ol className="mt-3 flex max-w-[72ch] list-decimal flex-col gap-3 pl-5">
            <li><b className="font-semibold">Replace FilterBar, or keep both?</b> I recommend replacing it before 1.0. Two search boxes with different grammars would be worse than either.</li>
            <li><b className="font-semibold">Leave out nested groups?</b> I recommend yes. Any of several values in a field, and all fields together, covers the searches here and fits on one line of chips.</li>
            <li><b className="font-semibold">Let a strong table have a strong header?</b> I recommend yes, inside a <code className="font-mono text-sm">DataView</code> only.</li>
          </ol>
        </div>
      </Section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
