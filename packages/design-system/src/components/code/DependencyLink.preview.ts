import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'c3a9addd939e',
  entries: {
    DependencyLink: {
      summary: 'One link of a drawing, and the lines of code that make it.',
      drawing: {
        box: boxes([6, 8, 32, 18], [66, 8, 32, 18]),
        name: 'M12 17H32M72 17H92M6 38H58',
        accent: 'M38 17H60M56 12L61 17L56 22',
        line: 'M6 47H98M6 71H98',
        text: 'M12 55H17M12 64H17M22 55H34M56 55H80M22 64H46M68 64H90',
        accentFill: boxes([37, 53.5, 16, 3], [49, 62.5, 16, 3]),
      },
    },
  },
};
