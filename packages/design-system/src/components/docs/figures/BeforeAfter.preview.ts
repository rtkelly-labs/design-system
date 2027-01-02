import type { Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '2d2cf9aaea7d',
  entries: {
    BeforeAfter: {
      summary: 'Pairs of values, before and after.',
      drawing: {
        ...FIGURE,
        text: 'M16 32H28M42 32H54M16 50H28M42 50H54',
        line: 'M60 32H70M66 28L70 32L66 36M60 50H70M66 46L70 50L66 54',
        name: `${FIGURE.name}M76 32H89M76 50H89`,
      },
    },
  },
};
