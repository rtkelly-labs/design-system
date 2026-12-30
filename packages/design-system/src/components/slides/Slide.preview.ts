import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '3be6ed1020ae',
  entries: {
    Slide: {
      summary: 'One slide: a title, its content and a footer.',
      drawing: {
        box: boxes([6, 6, 92, 66]),
        title: 'M16 22H76',
        line: 'M16 31H88M16 54H88',
        text: 'M16 42H70',
        accent: 'M62 62H88',
      },
    },
  },
};
