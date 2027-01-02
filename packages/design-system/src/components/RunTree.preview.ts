import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '86121c7de057',
  entries: {
    RunTree: {
      summary: "An agent and the agents it started, with each one's state, cost and time.",
      drawing: {
        box: boxes([6, 7, 92, 64]),
        line: 'M6 19H98M6 35H98M6 53H98M13 35V71',
        name: 'M12 13H26M12 27H40M20 44H44M20 62H38',
        warning: boxes([58, 23, 16, 8]),
        success: boxes([58, 40, 16, 8], [58, 58, 16, 8]),
        text: 'M82 27H92M82 44H92M82 62H92',
      },
    },
  },
};
