import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'bdc0150d21ae',
  entries: {
    Tabs: {
      summary: 'Several panels in one place, one shown at a time.',
      drawing: {
        box: boxes([8, 14, 88, 50]),
        line: 'M8 31H96',
        accentFill: boxes([8, 14, 28, 17]),
        onFill: 'M14 22.5H30',
        text: 'M42 22.5H60M68 22.5H86M16 43H80M16 52H62',
      },
    },
  },
};
