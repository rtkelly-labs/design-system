import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '24c98afeec16',
  entries: {
    TokenTable: {
      summary: 'Tokens with their values and measurements side by side.',
      drawing: {
        ...FIGURE,
        line: 'M14 27H90M14 39H90M14 51H90',
        text: 'M14 21H26M48 21H60M76 21H88M59 33H69M76 33H88M59 45H69M76 45H86M59 57H69M76 57H88',
        name: `${FIGURE.name}M14 33H36M14 45H40M14 57H32`,
        inkFill: boxes([48, 30, 7, 7]),
        fill: boxes([48, 42, 7, 7]),
        tint: boxes([48, 54, 7, 7]),
      },
    },
  },
};
