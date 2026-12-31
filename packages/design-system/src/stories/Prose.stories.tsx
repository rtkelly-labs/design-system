import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { Prose } from '../components/docs/Prose';

const meta: Meta<typeof Prose> = {
  title: 'Docs/Content/Prose',
  component: Prose,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Prose>;

/**
 * Styles raw HTML by element, which is what MDX output is — so the story uses
 * bare tags deliberately rather than the component equivalents.
 */
export const Default: Story = {
  render: () => (
    <Prose>
      <h2>Composition</h2>
      <p>
        The host reads the composed Storybook&rsquo;s index in the browser, which is why the
        composed origin has to send CORS headers.
      </p>
      <ul>
        <li>Production aliases and custom domains serve publicly</li>
        <li>Per-deployment URLs redirect to SSO</li>
      </ul>
      <blockquote>A ref that cannot be reached renders as a permanently erroring entry.</blockquote>
      <p>
        Inline <code>index.json</code> and a <a href="#link">link to the registry</a> for contrast.
      </p>
    </Prose>
  ),
};

/**
 * Every kind of text an article has. Each is a type role: the four heading levels, `body`, `data` in a
 * table and `note` under a figure. So `--ds-role-heading-2-size` on the page, or a font setting, changes it here too.
 */
function Article() {
  return (
    <Prose>
      <h1>Setting up the press</h1>
      <p>
        A press is set up once for each job. Most of the time goes on the first sheet, and almost none on the ten
        thousand after it, so the order of the steps matters more than how fast each one is done.
      </p>
      <h2>Before the first sheet</h2>
      <p>
        Check the <a href="#stock">paper stock</a> against the order, then run <code>press check --dry</code>. It
        measures the pile and stops if the sheets are not the ones asked for.
      </p>
      <ol>
        <li>Clean the rollers, and leave them to dry.</li>
        <li>Load two hundred sheets. More will slip.</li>
      </ol>
      <h3>When the paper will not feed</h3>
      <p>Fan the pile and turn it over. Paper cut in damp weather curls towards the wire side.</p>
      <h4>A counterrevolutionary misregistration</h4>
      <p>One colour lies beside another and not on it. Move the sheet guide, not the plate.</p>
      <table>
        <thead>
          <tr><th>Paper</th><th>Weight</th><th>Sheets an hour</th></tr>
        </thead>
        <tbody>
          <tr><td>Bond</td><td>90 gsm</td><td>9,000</td></tr>
          <tr><td>Card</td><td>300 gsm</td><td>4,500</td></tr>
        </tbody>
      </table>
      <figure>
        <svg viewBox="0 0 320 60" role="img" aria-label="Two sheets, one shifted" className="w-full max-w-80">
          <path d="M20 10h90v40H20zM150 10h90v40h-90zM156 16h90v40h-90z" className="fill-none stroke-current" />
        </svg>
        <figcaption>On the left the colours meet. On the right the second is two millimetres out.</figcaption>
      </figure>
    </Prose>
  );
}

/** Every kind of text an article has, and four heading levels that each look different. */
export const WholeArticle: Story = {
  render: () => <Article />,
  play: async ({ canvas }) => {
    const size = (name: string) => parseFloat(getComputedStyle(canvas.getByRole('heading', { name })).fontSize);
    const sizes = ['Setting up the press', 'Before the first sheet', 'When the paper will not feed', 'A counterrevolutionary misregistration'].map(size);
    await expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    await expect(new Set(sizes).size).toBe(4);
  },
};

/** The same article on a page people work in: `data-type-set="dense"`, set on the page round it, makes all of it smaller. */
export const DensePage: Story = {
  render: () => <div data-type-set="dense"><Article /></div>,
};

/** `brutalist={false}` drops the house typography, which shows what the colour roles do by themselves. */
export const TokensAlone: Story = {
  render: () => (
    <Prose brutalist={false}>
      <h2>Composition</h2>
      <p>
        The same bare tags, with <code>index.json</code> and a <a href="#cors">link to another section</a>.
      </p>
      <blockquote>Colour still comes from the level. Shape and type are the plugin&rsquo;s.</blockquote>
    </Prose>
  ),
};
