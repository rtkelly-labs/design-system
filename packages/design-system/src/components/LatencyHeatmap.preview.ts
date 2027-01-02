import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'def47c4c67a6',
  entries: {
    LatencyHeatmap: {
      summary: 'How latency was spread over time, stronger where more requests landed.',
      drawing: {
        tint: boxes([10, 10, 14, 14], [24, 24, 14, 14], [38, 10, 14, 14], [66, 24, 14, 14], [80, 10, 14, 14], [10, 52, 14, 14], [52, 24, 14, 14], [80, 38, 14, 14]),
        fill: boxes([10, 38, 14, 14], [24, 52, 14, 14], [38, 38, 14, 14], [52, 52, 14, 14], [66, 52, 14, 14], [80, 52, 14, 14]),
        accentFill: boxes([24, 38, 14, 14], [38, 52, 14, 14], [66, 38, 14, 14]),
      },
    },
  },
};
