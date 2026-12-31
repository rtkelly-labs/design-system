import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '11d94c8fcc29',
  entries: {
    Input: {
      summary: 'A single line of text, with its label, help and error.',
      drawing: {
        name: 'M12 20H42',
        box: boxes([12, 28, 80, 21]),
        text: 'M19 38.5H52M12 58H62',
      },
    },
  },
};
