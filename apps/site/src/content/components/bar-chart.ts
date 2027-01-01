import type { ComponentPageDef } from '../types';

export const barChart: ComponentPageDef = {
  slug: 'bar-chart',
  name: 'BarChart',
  lede:
    'A categorical bar chart drawn with visx. Its SVG is deterministic, with 2px edges, fills taken from roles, and mono axis labels. It redraws for the level through CSS custom properties, so switching the theme needs no re-render.',
  props: ['BarChart'],
  keywords: 'chart graph bars visx svg data visualisation visualization horizontal responsive accent grouped stacked series target',
  examples: [
    {
      id: 'basic',
      title: 'Basic usage',
      description:
        '`data` is a list of `{ label, value }`. `width` and `height` set the SVG\'s coordinate space, and the chart scales down to fit narrower containers. Always write an `ariaLabel` that says what is measured and in what unit. The default only counts the categories.',
      file: 'bar-chart/basic.tsx',
    },
    {
      id: 'horizontal',
      title: 'Horizontal bars',
      description:
        '`orientation="horizontal"` suits long category names and ranked lists. Sort the data yourself, because the chart keeps your order. Widen the left `margin` to fit the longest label.',
      file: 'bar-chart/horizontal.tsx',
    },
    {
      id: 'per-bar-accent',
      title: 'Colour by meaning',
      description:
        'Each datum can take its own `accent`. Use an intent when the colour means something, such as a region over its latency objective. Say it in text as well, because colour alone is not an accessible encoding.',
      file: 'bar-chart/per-bar-accent.tsx',
    },
    {
      id: 'series',
      title: 'Several bars for each name',
      description:
        'Give each bar a `series`. Side by side, the bars are easy to compare with each other. With `stacked` the totals are, and the parts less so. Past four series side by side, or six in a pile, use a table.',
      file: 'bar-chart/series.tsx',
    },
    {
      id: 'colors',
      title: 'What the colours say',
      description:
        '`colorStrategy` is `categorical` for different things, `ordered` for steps of one thing, such as low to high, and `emphasis` for one series that matters. Every set can be told apart without its hues, and gains lines while a reader colour set is on where hue does the telling. For a series that is good or bad, give its bars an intent as their `accent`.',
      file: 'bar-chart/colors.tsx',
    },
    {
      id: 'target',
      title: 'A target',
      description:
        '`target` draws a line across every bar and names it in the key. The axis grows to reach it, unless you set `valueDomain`, so a target that nothing reaches still shows.',
      file: 'bar-chart/target.tsx',
    },
    {
      id: 'responsive',
      title: 'Responsive, in tabs',
      description:
        '`responsive` tracks the parent\'s width, with `height` fixed. Here it sits in `Tabs`, which switches the time window. Only the selected panel is laid out, so its chart measures its own width. For now the parent also needs the chart\'s height: without it the chart collapses to nothing (issue 306).',
      file: 'bar-chart/responsive-tabs.tsx',
      wide: true,
    },
    {
      id: 'inspect',
      title: 'Inspecting a bar',
      description:
        '`onBarClick` receives the datum and its index. Setting it turns each bar into a button named "LABEL: VALUE": the chart becomes one tab stop, the arrow keys move between bars, and Enter or Space inspects the focused one.',
      file: 'bar-chart/inspect.tsx',
    },
  ],
  accessibility: {
    notes: [
      'Without `onBarClick` the SVG is one `role="img"` with an accessible name. Screen readers read the `ariaLabel`, not the bars, so put the takeaway in the label or in nearby text.',
      'Next to a chart whose exact values matter, provide the same data as a `DataTable`. A chart shows the shape of the data. A table gives the numbers.',
      'The value labels on the bars (`showValues`) are the only non-colour encoding of each value. Keep them on unless the same values are printed nearby.',
      'With `onBarClick` the SVG becomes a `role="group"` of bar buttons, reachable by keyboard: Tab enters on one bar, ←/→ (or ↑/↓, Home, End) move, Enter or Space activates.',
    ],
  },
};
