import type { Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '02371bbdc774',
  entries: {
    FlowDiagram: {
      summary: 'A short sequence of steps, joined by arrows.',
      drawing: {
        ...FIGURE,
        text: 'M15 31H27M47 31H59M79 31H89M15 49H27M79 49H89',
        line: 'M31 31H42M38 27L42 31L38 35M63 31H74M70 27L74 31L70 35M31 49H42M38 45L42 49L38 53M63 49H74M70 45L74 49L70 53',
        accent: `${FIGURE.accent}M47 49H59`,
      },
    },
  },
};
