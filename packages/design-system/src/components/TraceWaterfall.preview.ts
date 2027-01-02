import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '1b157c7bb979',
  entries: {
    TraceWaterfall: {
      summary: "A trace's spans as bars on one time axis, nested by parent.",
      drawing: {
        line: 'M34 8V70',
        text: 'M8 15H28M12 28H28M16 41H28M16 54H28M12 67H28',
        fill: boxes([38, 11, 58, 8], [42, 24, 30, 8], [60, 50, 12, 8], [76, 63, 18, 8]),
        accentFill: boxes([46, 37, 20, 8]),
      },
    },
  },
};
