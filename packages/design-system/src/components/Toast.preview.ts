import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '7c63db4d1005',
  entries: {
    Toast: {
      summary: 'A brief message about something that has just happened, in the corner of the page.',
      drawing: {
        box: boxes([22, 8, 74, 18], [22, 30, 74, 18], [22, 52, 74, 18]),
        danger: boxes([22, 8, 74, 18]),
        warning: boxes([22, 30, 74, 18]),
        success: boxes([22, 52, 74, 18]),
        name: 'M28 14H52M28 36H48M28 58H54',
        text: 'M28 21H66M28 43H72M28 65H62',
        line: 'M86 13L91 18M91 13L86 18M86 35L91 40M91 35L86 40M86 57L91 62M91 57L86 62',
      },
    },
  },
};
