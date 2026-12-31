import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { formatForDisplay } from '@tanstack/react-hotkeys';
import { SlideDeck, SLIDE_DECK_HOTKEYS } from '../components/slides/SlideDeck';
import { Slide } from '../components/slides/Slide';
import { TLDR } from '../components/TLDR';
import { Badge } from '../components/Badge';
import { contourBackground } from '../lib/backgrounds/generators/contour';
import { ridgelineBackground } from '../lib/backgrounds/generators/ridgeline';

const meta: Meta<typeof SlideDeck> = {
  title: 'Presentation/SlideDeck',
  tags: ['autodocs', 'experimental'],
  component: SlideDeck,
  // Framed on the docs page: every deck listens for the same keys, and only the one in use should move.
  parameters: { docs: { story: { inline: false, height: '40rem' } } },
};

export default meta;
type Story = StoryObj<typeof SlideDeck>;

/** Three slides and the control bar. Arrow keys and Space page through them; F fills the screen. */
export const DefaultDeck: Story = {
  render: () => (
    <SlideDeck>
      <Slide title="Welcome to the slide deck" subtitle="For talks, reviews and lobby screens">
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '1.25rem' }}>
            Use the arrow keys or the space bar to move between slides
          </p>
          <div style={{ marginTop: '2rem' }}>
            <p>Press F for full screen</p>
          </div>
        </div>
      </Slide>

      <Slide title="Dual-mode presentations" subtitle="Slides follow every level of the theme ladder">
        <TLDR>
          Presentations rendered with @rtkelly/design-system read perfectly on high-brightness projectors as well as OLED terminal displays.
        </TLDR>
      </Slide>

      <Slide title="System complete" subtitle="Ready for ryankelly.dev talks">
        <div style={{ textAlign: 'center', fontFamily: 'var(--ds-font-mono)' }}>
          <p>End of Presentation</p>
        </div>
      </Slide>
    </SlideDeck>
  ),
};

/**
 * One generated background for the whole deck. It loops slowly and carries on from slide to slide, so
 * nothing jumps when you page. A slide can bring its own, or say `background={false}`. The wave control,
 * or `M`, holds it still.
 */
export const WithBackground: Story = {
  render: () => (
    <SlideDeck background={contourBackground}>
      <Slide title="What we learned" subtitle="The deck's background, moving slowly">
        <ul className="text-[1.5rem] leading-[1.8]">
          <li>Fewer releases, and each one smaller</li>
          <li>Support questions fell by a third</li>
          <li>Two things to stop doing</li>
        </ul>
      </Slide>
      <Slide title="The same drawing" subtitle="It did not start again when you paged">
        <p className="text-[1.5rem]">Nothing on the slide has to know about it.</p>
      </Slide>
      <Slide title="A section of its own" subtitle="This slide brings its own background" background={ridgelineBackground}>
        <p className="text-[1.5rem]">Useful for a title or a break.</p>
      </Slide>
      <Slide title="A plain one" subtitle="background={false}" background={false}>
        <p className="text-[1.5rem]">For a dense table or a screenshot.</p>
      </Slide>
    </SlideDeck>
  ),
};

/**
 * Driven from outside: the index is a prop and the presenter affordances are
 * off. This is the shape a router, a docs page, or a frame renderer wants — and
 * the reason a deck can now be shown at a chosen slide at all.
 */
export const ControlledChromeless: Story = {
  render: () => (
    <SlideDeck slide={1} chrome={false}>
      <Slide title="First" subtitle="not shown — the deck is on slide 1">
        <div />
      </Slide>
      <Slide title="Driven from outside" subtitle="slide={1} chrome={false}">
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--ds-font-mono)', fontSize: '1.1rem', color: 'var(--ds-accent-secondary)' }}>
            No control bar, no arrow keys, no fullscreen.
          </p>
          <div style={{ marginTop: '2rem' }}>
            <Badge accent="primary">The caller owns the index</Badge>
          </div>
        </div>
      </Slide>
    </SlideDeck>
  ),
};

/**
 * `autoPlayInterval` in milliseconds offers a play control that advances the
 * deck on its own, wrapping at the end — right for a kiosk or a lobby screen,
 * wrong for a talk, where the presenter owns the pacing. At `0`, the default,
 * the control is not rendered at all, so a deck that does not want autoplay
 * gains no chrome from the prop existing.
 */
export const Autoplay: Story = {
  render: () => (
    <SlideDeck autoPlayInterval={3000}>
      <Slide title="Slide one"><p>Advances after three seconds.</p></Slide>
      <Slide title="Slide two"><p>And again.</p></Slide>
      <Slide title="Slide three"><p>Then wraps back to the first.</p></Slide>
    </SlideDeck>
  ),
};

/**
 * Presenter notes. Press **`N`** — or the notes control that has appeared in
 * the bar, which no other deck on this page has — to open the panel below the
 * frame; it follows the current slide, and the third slide deliberately has no
 * notes so the empty case is visible too.
 *
 * Notes live on the `Slide`, not on the deck. An array of notes indexed by
 * position would put the two halves of one fact in different places and
 * misalign the moment a slide is inserted.
 *
 * Off by default and below the viewport rather than over it: a deck mirrored to
 * a projector shows the audience the slide and nothing else.
 */
export const WithSpeakerNotes: Story = {
  render: () => (
    <SlideDeck>
      <Slide
        title="Adopt, do not manage"
        subtitle="Import before the first apply"
        speakerNotes="Open on the incident: a plan proposed deleting a live domain because the resource was declared but never imported. Nobody applied it — but nobody could tell at a glance that they shouldn't."
      >
        <p>Adoption cannot delete what it does not own.</p>
      </Slide>

      <Slide
        title="One stack, three modes"
        subtitle="Declared once, resolved per environment"
        speakerNotes="Don't read the table out. The only number worth saying aloud is that this replaced three per-repo copies."
      >
        <p>Identity, domains and env vars live in one place; repos own how they build.</p>
      </Slide>

      <Slide title="Questions">
        <p>No notes on this one — the panel says so rather than disappearing.</p>
      </Slide>
    </SlideDeck>
  ),
};

/**
 * The keys the deck actually binds, rendered from `SLIDE_DECK_HOTKEYS` —
 * the same array the deck registers through `useHotkeys` at mount. A binding
 * changed in one is a binding changed in the other, because there is one.
 */
export const KeyboardCheatsheet: Story = {
  render: () => (
    <div className="w-full max-w-2xl">
      <SlideDeck>
        <Slide title="Arrow keys page this deck">
          <p>The legend below is generated from the deck&apos;s own binding table.</p>
        </Slide>
        <Slide title="The second slide">
          <p>Wraps at both ends, like always.</p>
        </Slide>
      </SlideDeck>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-2 border-edge-strong bg-surface-base p-4 font-mono text-sm">
        {SLIDE_DECK_HOTKEYS.map((binding) => (
          <React.Fragment key={String(binding.hotkey)}>
            <dt className="text-accent-primary">{formatForDisplay(binding.hotkey)}</dt>
            <dd className="text-content-muted">{binding.description}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  ),
};
