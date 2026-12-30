/**
 * The three places a front page leads to. Colour is place: each keeps one accent wherever it is met.
 * `block` and `shape` are one colour, as a ground and in a drawing. On paper it is stepped.
 */
export const PLACES = [
  {
    id: 'docs',
    title: 'Docs',
    text: 'text-accent-primary',
    rule: 'border-accent-primary',
    block: 'bg-accent-primary text-content-inverse',
    shape: 'fill-accent-primary',
  },
  {
    id: 'components',
    title: 'Components',
    text: 'text-accent-secondary',
    rule: 'border-accent-secondary',
    block: 'bg-accent-secondary sketch:bg-accent-secondary/55 slate:text-content-inverse sketch:text-content-primary',
    shape: 'fill-accent-secondary sketch:fill-accent-secondary/55',
  },
  {
    id: 'examples',
    title: 'Examples',
    text: 'text-accent-tertiary',
    rule: 'border-accent-tertiary',
    block: 'bg-accent-tertiary sketch:bg-accent-tertiary/25 slate:text-content-inverse sketch:text-content-primary',
    shape: 'fill-accent-tertiary sketch:fill-accent-tertiary/25',
  },
] as const;

export type Place = (typeof PLACES)[number];
