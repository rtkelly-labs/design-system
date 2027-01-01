import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '97d5e5704614',
  entries: {
    Combobox: {
      summary: 'One choice from a long list, or several, found by typing.',
      drawing: {
        name: 'M12 9H40M19 24H34',
        box: boxes([12, 15, 80, 18], [12, 37, 80, 34]),
        shade: boxes([12, 37, 80, 12]),
        accent: 'M38 19V29M19 43H34',
        text: 'M38 43H60M19 54H56M19 64H64',
        line: 'M79 22L83 26L87 22',
      },
    },
  },
};
