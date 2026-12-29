import type { Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '1ef9bd81a296',
  entries: {
    TreeDiagram: {
      summary: 'A nested tree, such as files in folders.',
      drawing: {
        ...FIGURE,
        accent: `${FIGURE.accent}M16 25H34`,
        line: 'M19 30V55H28M19 41H28',
        text: 'M33 41H68M33 55H60M79 41H89M79 55H89',
      },
    },
  },
};
