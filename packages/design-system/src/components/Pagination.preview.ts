import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '14fbd9dd064e',
  entries: {
    Pagination: {
      summary: 'Previous and next, with the page numbers between them.',
      drawing: {
        box: boxes([6, 30, 28, 18], [42, 30, 20, 18]),
        text: 'M12 39H28',
        name: 'M47 39H57',
        secondaryFill: boxes([70, 30, 28, 18]),
        onFill: 'M77 39H91',
      },
    },
  },
};
