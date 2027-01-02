import { boxes, type Preview } from '../../../lib/preview.ts';
import { FIGURE } from './FigureFrame.preview.ts';

export const preview: Preview = {
  reviewed: '9029989093a4',
  entries: {
    MetricStrip: {
      summary: 'A row of headline figures, to read before the detail.',
      drawing: {
        ...FIGURE,
        title: 'M15 35H28M43 35H58',
        successFill: boxes([73, 31, 9, 8]),
        line: 'M36 25V58M67 25V58',
        text: 'M15 49H30M43 49H60M73 49H89',
      },
    },
  },
};
