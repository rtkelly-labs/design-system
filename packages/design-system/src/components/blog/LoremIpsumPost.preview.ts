import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '2fcc17623147',
  entries: {
    LoremIpsumPost: {
      summary: 'A full article of placeholder text, for judging a theme.',
      drawing: {
        title: 'M12 11H56M12 21H68',
        line: 'M12 29H92M12 41H92',
        accent: 'M12 35H26M32 35H44',
        box: boxes([12, 48, 80, 23]),
        secondary: `${boxes([12, 48, 80, 23])}M18 54H32`,
        text: 'M18 60H86M18 66H70',
      },
    },
  },
};
