import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '9c55419f2328',
  entries: {
    DocPager: {
      summary: 'The previous and next pages, at the foot of this one.',
      drawing: {
        line: 'M8 20H96',
        box: boxes([8, 28, 42, 30], [54, 28, 42, 30]),
        secondary: 'M24 37H15M19 33L15 37L19 41M80 37H89M85 33L89 37L85 41',
        name: 'M15 49H40M64 49H89',
      },
    },
  },
};
