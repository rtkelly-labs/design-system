import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'b7410b01226d',
  entries: {
    Button: {
      summary: 'Starts an action. One filled button to a view; the rest are quieter.',
      drawing: {
        accentFill: boxes([22, 27, 60, 24]),
        onFill: 'M36 39H68',
      },
    },
  },
};
