import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '5ccbfadb14f0',
  entries: {
    ToolCall: {
      summary: 'One tool an agent used, in a line that opens to show the detail.',
      drawing: {
        box: boxes([8, 14, 88, 50]),
        line: 'M8 30H96M16 19L20 22L16 25',
        name: 'M27 22H58',
        text: 'M16 40H80M16 48H64M16 56H72',
        accentFill: boxes([82, 19, 7, 7]),
      },
    },
  },
};
