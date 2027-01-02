import type { Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '6e87da2bfac0',
  entries: {
    Steps: {
      summary: 'A numbered procedure, with the current step marked.',
      drawing: {
        ...FIGURE,
        text: 'M14 24H19M26 31H70M26 48H78M14 58H19M26 65H62',
        name: `${FIGURE.name}M26 24H48M26 41H50M26 58H50`,
        accent: 'M14 41H19M55 41H64',
        line: 'M16.5 28V37M16.5 45V54',
      },
    },
  },
};
