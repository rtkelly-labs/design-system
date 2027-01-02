import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '874ca2668598',
  entries: {
    BoxPlot: {
      summary: 'How numbers are spread out for each name, and the ones that are far out.',
      drawing: {
        text: 'M6 16H22M6 38H18M6 60H24',
        line: 'M34 16H92M34 12V20M92 12V20M30 38H60M30 34V42M60 34V42M48 60H84M48 56V64M84 56V64',
        secondaryFill: boxes([46, 10, 32, 12], [36, 32, 14, 12], [58, 54, 18, 12]),
        name: 'M58 8V24M42 30V46M68 52V68',
        inkFill: boxes([74, 36, 4, 4], [90, 36, 4, 4]),
      },
    },
  },
};
