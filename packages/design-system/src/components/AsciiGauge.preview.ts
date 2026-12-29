import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '35aafb650f80',
  entries: {
    AsciiGauge: {
      summary: 'A meter drawn in monospace characters, for a level inside a line of text.',
      drawing: {
        line: 'M14 31H10V47H14M76 31H80V47H76',
        accentFill: boxes([17, 34, 9, 10], [28, 34, 9, 10], [39, 34, 9, 10]),
        tint: boxes([50, 34, 9, 10], [61, 34, 9, 10]),
        name: 'M85 39H97',
      },
    },
  },
};
