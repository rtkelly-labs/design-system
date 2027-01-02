import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '5fea10deea6c',
  entries: {
    LogViewer: {
      summary: 'A log tail, one line to an entry. Each opens to its fields.',
      drawing: {
        box: boxes([8, 8, 88, 62]),
        text: 'M14 17H28M34 17H84M14 27H28M34 27H70M14 47H28M34 47H88M14 57H28M34 57H64',
        danger: 'M14 37H28M34 37H78',
      },
    },
  },
};
