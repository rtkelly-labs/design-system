import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'a290783a7d40',
  entries: {
    CodeTabs: {
      summary: 'The same code in several languages or tools, one shown at a time.',
      drawing: {
        box: boxes([8, 14, 88, 50]),
        line: 'M8 30H96',
        accentFill: boxes([8, 14, 26, 16]),
        onFill: 'M14 22H28',
        text: 'M41 22H55M64 22H78',
        name: 'M16 47H36',
        accent: 'M42 47H78',
      },
    },
  },
};
