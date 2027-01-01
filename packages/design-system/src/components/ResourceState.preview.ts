import { boxes, type Preview } from '../lib/preview.ts';

export const preview: Preview = {
  reviewed: '172432da47cb',
  entries: {
    ResourceState: {
      summary: "The loading, failed and stale states around a panel's data.",
      drawing: {
        box: boxes([8, 8, 88, 18], [8, 30, 88, 18], [8, 52, 88, 18]),
        shade: boxes([13, 13, 60, 8]),
        danger: 'M15 39H52',
        warning: 'M15 61H46',
        text: 'M68 39H88M68 61H88',
      },
    },
  },
};
