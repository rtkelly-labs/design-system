import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '0d96a5c8cdae',
  entries: {
    TickerTape: {
      summary: 'Short dispatches shown one at a time, each replaced by the next and never scrolled.',
      drawing: {
        box: boxes([6, 28, 92, 22]),
        name: 'M12 39H27',
        accentFill: boxes([32, 36, 5, 6]),
        shade: boxes([40, 36, 5, 6], [48, 36, 5, 6]),
        text: 'M58 39H77',
        line: 'M83 28V50M88 34L94 39L88 44Z',
      },
    },
  },
};
