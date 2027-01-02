import { recipe } from './recipe';

/** What a chart is made of around its drawing. Each chart extends it with what is its own, so they cannot come to differ by accident. */
export const chartParts = recipe({
  slots: {
    root: 'flex min-w-0 flex-col gap-1 type-note tabular-nums text-content-primary',
    title: 'type-label text-content-secondary',
    frame: 'w-full min-w-0',
    chart: 'block max-w-full overflow-visible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
    footer: 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1',
    // As high as a line, so that the chart stays where it is when there is something to read.
    readout: 'm-0 min-h-[1.5em] text-content-secondary',
    empty: 'm-0 border border-dashed border-edge-default px-3 py-6 text-center text-content-muted',
  },
});
