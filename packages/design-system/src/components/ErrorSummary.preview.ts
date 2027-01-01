import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '213b6bad5937',
  entries: {
    ErrorSummary: {
      summary: "A form's errors gathered at the top, each a link to its field.",
      drawing: {
        box: boxes([8, 10, 88, 58]),
        name: 'M16 22H58',
        danger: `${boxes([8, 10, 88, 58])}M16 36H64M16 47H52M16 58H60`,
      },
    },
  },
};
