import { boxes, type Preview } from '../../lib/preview.ts';

export const preview: Preview = {
  reviewed: 'a582f99bcfc4',
  entries: {
    LandingPage: {
      summary: "A product's landing page, made of the marketing parts.",
      drawing: {
        accent: boxes([40, 5, 24, 8]),
        title: 'M20 21H84',
        line: 'M8 29H96',
        secondaryFill: boxes([24, 35, 26, 11]),
        accentFill: boxes([54, 35, 26, 11]),
        onFill: 'M30 40.5H44M60 40.5H74',
        box: boxes([8, 52, 88, 22]),
        inkFill: boxes([8, 52, 88, 6]),
        success: 'M14 63.5H54M14 69.5H66',
      },
    },
  },
};
