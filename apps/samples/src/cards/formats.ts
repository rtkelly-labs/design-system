/**
 * The frames a card is drawn in, in CSS pixels. `pnpm cards` captures each at
 * twice this, which gives the sizes the networks ask for: 1600x900, 1080x1350
 * and 1080x1080.
 */
export const CARD_FORMATS = {
  landscape: { label: '16:9', width: 800, height: 450 },
  portrait: { label: '4:5', width: 540, height: 675 },
  square: { label: '1:1', width: 540, height: 540 },
} as const;

export type CardFormat = keyof typeof CARD_FORMATS;

export const CARD_FORMAT_IDS = Object.keys(CARD_FORMATS) as CardFormat[];

export function isCardFormat(value: unknown): value is CardFormat {
  return typeof value === 'string' && Object.hasOwn(CARD_FORMATS, value);
}
