import { boxes, type Preview } from '../../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '2f411da65c86',
  entries: {
    FileChangeTree: {
      summary: 'A set of changed files, drawn as the folders they are in.',
      drawing: {
        line: 'M23 20V11H81V20M52 11V20M13 32V57H17M13 43H17M42 32V43H46M71 32V43H75',
        box: boxes([10, 20, 26, 12], [39, 20, 26, 12], [68, 20, 26, 12]),
        name: 'M16 26H30M45 26H59M74 26H88',
        successFill: boxes([17, 40, 6, 6], [75, 40, 6, 6]),
        fill: boxes([46, 40, 6, 6], [17, 54, 6, 6]),
        text: 'M27 43H36M56 43H65M85 43H95M27 57H36',
      },
    },
  },
};
