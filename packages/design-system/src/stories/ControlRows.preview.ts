import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'ec5d34d06b04',
  entries: {
    'Control Rows': {
      summary: 'Buttons, fields and selects side by side, all on one height.',
      drawing: {
        box: boxes([8, 10, 34, 13], [46, 10, 26, 13], [8, 33, 20, 13], [32, 33, 20, 13], [56, 33, 40, 13], [32, 56, 64, 13]),
        accentFill: boxes([76, 10, 20, 13], [8, 56, 20, 13]),
        text: 'M13 16.5H30M51 16.5H64M13 39.5H23M37 39.5H47M61 39.5H82M37 62.5H70',
        onFill: 'M81 16.5H91M13 62.5H23',
      },
    },
  },
};
