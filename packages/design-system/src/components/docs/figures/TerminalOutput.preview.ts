import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '44e15dfede43',
  entries: {
    TerminalOutput: {
      summary: 'Terminal output printed in a document. Nothing in it runs.',
      drawing: {
        ...FIGURE,
        box: boxes([15, 22, 74, 38]),
        accent: `${FIGURE.accent}M21 28L25 31L21 34`,
        name: 'M31 31H62',
        text: 'M21 41H68',
        success: 'M21 51L24 54L29 48M34 51H60',
      },
    },
  },
};
