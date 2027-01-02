import type { Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '2165119a6e07',
  entries: {
    TermGrid: {
      summary: 'The words a page depends on, each explained.',
      drawing: {
        ...FIGURE,
        line: 'M52 20V62M16 41H88',
        name: `${FIGURE.name}M16 25H34M59 25H74M16 49H38M59 49H72`,
        text: 'M16 33H45M59 33H86M16 57H41M59 57H88',
      },
    },
  },
};
