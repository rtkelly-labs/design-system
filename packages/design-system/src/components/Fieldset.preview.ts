import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '4d35ee55b83b',
  entries: {
    Fieldset: {
      summary: 'Controls that answer one question together, with one label and one error for the set.',
      drawing: {
        name: 'M10 12H40',
        box: boxes([10, 22, 12, 12], [10, 40, 12, 12], [10, 58, 12, 12]),
        accentFill: boxes([10, 22, 12, 12]),
        onFill: 'M12.5 28L15 30.5L19.5 25.5',
        text: 'M30 28H64M30 46H78M30 64H58',
      },
    },
  },
};
