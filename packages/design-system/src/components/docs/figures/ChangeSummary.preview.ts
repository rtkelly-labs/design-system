import type { Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: 'c061d6b01273',
  entries: {
    ChangeSummary: {
      summary: 'What was added, removed and kept, with a total.',
      drawing: {
        ...FIGURE,
        success: 'M16 25H23M19.5 21.5V28.5M28 25H56M80 25H88',
        danger: 'M16 35H23M28 35H50M80 35H88',
        text: 'M28 45H52M80 45H88',
        line: 'M16 52H88',
        name: `${FIGURE.name}M28 60H46M80 60H88`,
      },
    },
  },
};
