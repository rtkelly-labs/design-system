/**
 * The frames a post is drawn in.
 *
 * `width` and `height` are the size the post is laid out at, in CSS pixels. A
 * post for a feed is laid out at a phone's own width, 360px, because that is
 * how wide it is when somebody reads it: 14px type here is 14px in their hand.
 * `scale` is how many pixels each of those becomes in the file, which is what
 * the networks ask for. Never lay out at the file's size: the package's type is
 * sized for reading, and at 1080px wide it comes out a third of the size.
 */
export const POST_FORMATS = {
  story: { label: 'Story 9:16', shape: 'tall', width: 360, height: 640, scale: 3, safe: { top: 84, bottom: 116 } },
  portrait: { label: 'Feed 4:5', shape: 'upright', width: 360, height: 450, scale: 3, safe: { top: 24, bottom: 24 } },
  square: { label: 'Square 1:1', shape: 'upright', width: 360, height: 360, scale: 3, safe: { top: 24, bottom: 24 } },
  link: { label: 'Link preview', shape: 'wide', width: 600, height: 315, scale: 2, safe: { top: 24, bottom: 24 } },
  video: { label: 'Video 16:9', shape: 'wide', width: 960, height: 540, scale: 2, safe: { top: 48, bottom: 48 } },
} as const satisfies Record<string, PostFrameSize>;

export interface PostFrameSize {
  label: string;
  /** Which layout a post draws. */
  shape: 'tall' | 'upright' | 'wide';
  width: number;
  height: number;
  scale: number;
  /**
   * What to keep clear at the top and bottom, in layout pixels. A story is shown
   * under the app's own header and reply bar, about an eighth and a fifth of the
   * frame: a drawing can run under them, and words cannot.
   */
  safe: { top: number; bottom: number };
}

export type PostFormat = keyof typeof POST_FORMATS;

export const POST_FORMAT_IDS = Object.keys(POST_FORMATS) as PostFormat[];

export function isPostFormat(value: unknown): value is PostFormat {
  return typeof value === 'string' && Object.hasOwn(POST_FORMATS, value);
}
