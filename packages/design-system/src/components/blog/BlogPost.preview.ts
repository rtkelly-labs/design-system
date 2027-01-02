import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '8b123667853d',
  entries: {
    BlogPost: {
      summary: 'A whole article page: title, byline, body and author.',
      drawing: {
        title: 'M12 13H70',
        line: 'M12 21H92M12 34H92',
        accent: 'M12 27.5H28M34 27.5H50',
        text: 'M12 42H92M12 49H78M31 67H54',
        box: boxes([12, 56, 80, 16]),
        accentFill: boxes([17, 60, 8, 8]),
        name: 'M31 61H62',
      },
    },
  },
};
