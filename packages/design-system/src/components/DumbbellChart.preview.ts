import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '21aad22bd292',
  entries: {
    DumbbellChart: {
      summary: 'Two numbers for each name, and how far apart they are, such as before and after.',
      drawing: {
        text: 'M6 14H24M6 32H20M6 50H26M6 68H18',
        line: 'M44 14H84M52 32H74M70 50H92M46 68H54',
        box: boxes([80, 10, 8, 8], [70, 28, 8, 8], [88, 46, 8, 8], [42, 64, 8, 8]),
        accentFill: boxes([40, 10, 8, 8], [48, 28, 8, 8], [66, 46, 8, 8], [52, 64, 8, 8]),
      },
    },
  },
};
