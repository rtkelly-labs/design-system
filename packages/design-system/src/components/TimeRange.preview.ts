import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ca3c6d859f19',
  entries: {
    TimeRangePicker: {
      summary: 'Picks the window a dashboard shows, from preset lengths.',
      drawing: {
        box: boxes([6, 30, 62, 18]),
        accentFill: boxes([18.5, 30, 12, 18]),
        line: 'M30.5 30V48M43 30V48M55.5 30V48',
        text: 'M9.5 39H15.5M34 39H40M46.5 39H52.5M59 39H65M74 39H98',
        onFill: 'M21.5 39H27.5',
      },
    },
  },
};
