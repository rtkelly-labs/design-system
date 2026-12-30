import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ba714dc1c69a',
  entries: {
    Pagination: {
      summary: 'Previous and next, with the page numbers between them.',
      drawing: {
        box: boxes([6, 30, 22, 18], [47, 32, 10, 14], [60, 32, 10, 14]),
        text: 'M11 39H23',
        name: 'M50 39H54M63 39H67',
        secondaryFill: boxes([34, 32, 10, 14], [76, 30, 22, 18]),
        onFill: 'M37 39H41M81 39H93',
      },
    },
  },
};
