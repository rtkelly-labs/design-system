import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: '029582e47f30',
  entries: {
    DiffView: {
      summary: "One file's changes, line by line.",
      drawing: {
        box: boxes([8, 8, 88, 62]),
        line: 'M8 20H96M22 20V70',
        name: 'M14 14H50',
        successFill: boxes([78, 12, 8, 4]),
        dangerFill: boxes([86, 12, 5, 4]),
        text: 'M12 28H18M28 28H76M12 55H18M28 55H70M12 63H18M28 63H84',
        danger: 'M12 37H18M28 37H80',
        success: 'M12 46H18M15 43V49M28 46H88',
      },
    },
  },
};
