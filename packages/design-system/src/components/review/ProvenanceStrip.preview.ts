import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'f43417730e1c',
  entries: {
    ProvenanceStrip: {
      summary: 'Where a result came from: what was compared, with what, and by which tool.',
      drawing: {
        line: 'M8 10H96M8 68H96',
        text: 'M8 20H22M40 20H58M72 20H86M8 44H20M40 44H62M72 44H90',
        name: 'M8 29H32M40 29H60M72 29H96M72 55H92',
        box: boxes([40, 50, 22, 11]),
        accent: boxes([8, 50, 22, 11]),
      },
    },
  },
};
