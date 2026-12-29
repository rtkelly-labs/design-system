import { boxes, type Preview } from '../../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '9a1d0fc71e8c',
  entries: {
    IndexedSection: {
      summary: 'A section with an index tab, a heading and a place for actions.',
      drawing: {
        box: boxes([8, 8, 88, 62], [81, 11, 11, 10]),
        inkFill: boxes([8, 8, 16, 16]),
        onFill: 'M12 16H20',
        name: 'M31 16H60',
        line: 'M8 24H96',
        text: 'M16 34H86M16 42H72M16 50H80M16 58H56',
      },
    },
  },
};
