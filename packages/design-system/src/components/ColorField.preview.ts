import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'f91c7fcd790c',
  entries: {
    ColorField: {
      summary: 'A colour, to type, to choose, or to pick off the screen.',
      drawing: {
        name: 'M8 20H34',
        box: boxes([32, 28, 44, 20], [80, 28, 16, 20]),
        accentFill: boxes([8, 28, 20, 20]),
        text: 'M39 38H62M8 57H40',
        line: 'M84 42L91 35M89 33L93 37',
      },
    },
  },
};
