import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '6b7781bae2d1',
  entries: {
    CodeBlock: {
      summary: 'A block of code with a copy button and, if wanted, a file name.',
      drawing: {
        box: boxes([8, 10, 88, 58]),
        secondary: 'M15 22H29M15 56H25',
        text: 'M34 22H56M22 33H40M22 44H34M58 44H74',
        accent: 'M61 22H86M45 33H80M39 44H53',
      },
    },
  },
};
