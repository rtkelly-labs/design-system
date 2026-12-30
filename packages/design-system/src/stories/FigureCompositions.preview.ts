import { boxes, type Preview } from '../lib/preview.ts';
import { FIGURE } from '../components/docs/figures/FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '378b699bd509',
  entries: {
    FigureCompositions: {
      summary: 'Several figures sharing one frame.',
      drawing: {
        ...FIGURE,
        inkFill: boxes([16, 21, 5, 5]),
        accentFill: boxes([16, 33, 5, 5], [16, 51, 5, 11], [23, 51, 5, 11], [37, 51, 5, 11], [44, 51, 5, 11], [58, 51, 5, 11]),
        tint: boxes([30, 51, 5, 11]),
        dangerFill: boxes([51, 51, 5, 11]),
        line: 'M18.5 27V32M16 44H88',
        text: 'M28 23.5H38M46 23.5H78M28 35.5H38',
        name: `${FIGURE.name}M46 35.5H72M70 56.5H86`,
      },
    },
  },
};
