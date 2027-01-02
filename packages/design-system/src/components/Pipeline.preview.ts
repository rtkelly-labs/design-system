import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '2cefd2966abe',
  entries: {
    Pipeline: {
      summary: 'Work moving through stages, and where it has stopped.',
      drawing: {
        accent: 'M14 12V52M14 19H70V41H14M42 19V41',
        accentFill: boxes([10, 6, 8, 8], [10, 26, 8, 8], [38, 26, 8, 8], [66, 26, 8, 8], [10, 48, 8, 8]),
        danger: 'M14 56V64',
        dangerFill: boxes([10, 63, 8, 8]),
        name: 'M24 10H50M24 52H62M24 67H54',
        text: 'M23 30H33M51 30H61M79 30H92',
      },
    },
  },
};
