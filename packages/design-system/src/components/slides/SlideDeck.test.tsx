import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { contourBackground } from '../../lib/backgrounds/generators/contour';
import { ridgelineBackground } from '../../lib/backgrounds/generators/ridgeline';
import { SlideDeck } from './SlideDeck';
import { Slide } from './Slide';

/**
 * `SlideDeck` had no tests, and could not usefully have had any: it owned the
 * slide index in state and advanced it on a timer, so the only way to observe
 * slide 3 was to press a button twice. Every assertion below depends on the
 * index being addressable — which is the point of the change, stated as tests.
 */

const deck = (props: Record<string, unknown> = {}) =>
  render(
    <SlideDeck {...props}>
      <div>ALPHA</div>
      <div>BETA</div>
      <div>GAMMA</div>
    </SlideDeck>,
  );

const shown = () => {
  for (const label of ['ALPHA', 'BETA', 'GAMMA']) {
    if (screen.queryByText(label)) return label;
  }
  return null;
};

describe('SlideDeck — uncontrolled (the existing behaviour)', () => {
  it('starts on the first slide', () => {
    deck();
    expect(shown()).toBe('ALPHA');
  });

  it('advances and wraps at the end', () => {
    deck();
    fireEvent.click(screen.getByText(/Next/));
    expect(shown()).toBe('BETA');
    fireEvent.click(screen.getByText(/Next/));
    expect(shown()).toBe('GAMMA');
    fireEvent.click(screen.getByText(/Next/));
    expect(shown()).toBe('ALPHA');
  });

  it('goes back, wrapping to the last slide from the first', () => {
    deck();
    fireEvent.click(screen.getByText(/Prev/));
    expect(shown()).toBe('GAMMA');
  });

  it('still reports where it moved to', () => {
    const onSlideChange = vi.fn();
    deck({ onSlideChange });
    fireEvent.click(screen.getByText(/Next/));
    expect(onSlideChange).toHaveBeenCalledWith(1);
  });

  it('is driven by the arrow keys', () => {
    deck();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(shown()).toBe('BETA');
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(shown()).toBe('ALPHA');
  });
});

describe('SlideDeck — controlled', () => {
  it('renders the slide it is given, without any navigation', () => {
    // The assertion that was previously impossible: slide 2, directly.
    deck({ slide: 2 });
    expect(shown()).toBe('GAMMA');
  });

  it('does not move itself — the caller owns the index', () => {
    const onSlideChange = vi.fn();
    deck({ slide: 0, onSlideChange });

    fireEvent.click(screen.getByText(/Next/));

    expect(onSlideChange).toHaveBeenCalledWith(1);
    expect(shown()).toBe('ALPHA');
  });

  it('follows the prop when it changes', () => {
    const { rerender } = deck({ slide: 0 });
    expect(shown()).toBe('ALPHA');
    rerender(
      <SlideDeck slide={1}>
        <div>ALPHA</div>
        <div>BETA</div>
        <div>GAMMA</div>
      </SlideDeck>,
    );
    expect(shown()).toBe('BETA');
  });

  it('reports a wrapped index rather than an out-of-range one', () => {
    const onSlideChange = vi.fn();
    deck({ slide: 2, onSlideChange });
    fireEvent.click(screen.getByText(/Next/));
    expect(onSlideChange).toHaveBeenCalledWith(0);
  });
});

describe('SlideDeck — chrome', () => {
  it('renders the control bar by default', () => {
    deck();
    expect(screen.queryByText(/Next/)).not.toBeNull();
    expect(screen.queryByText(/Slide 01/)).not.toBeNull();
  });

  it('drops the control bar when chrome is off, keeping the slide', () => {
    deck({ chrome: false, slide: 1 });
    expect(shown()).toBe('BETA');
    expect(screen.queryByText(/Next/)).toBeNull();
    expect(screen.queryByText(/Slide/)).toBeNull();
  });

  it('leaves arrow keys to a focused text input', () => {
    // The behaviour the hand-rolled `window` switch got wrong: typing an
    // answer into a field must not page the deck behind it.
    const onSlideChange = vi.fn();
    const view = deck({ onSlideChange });
    const input = document.createElement('input');
    view.container.appendChild(input);
    input.focus();

    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(onSlideChange).not.toHaveBeenCalled();

    input.blur();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(onSlideChange).toHaveBeenCalledWith(1);
  });

  it('stops listening for arrow keys when chrome is off', () => {
    // A deck embedded in a page that owns its own keyboard must not also
    // silently consume the arrow keys.
    const onSlideChange = vi.fn();
    deck({ chrome: false, onSlideChange });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(onSlideChange).not.toHaveBeenCalled();
    expect(shown()).toBe('ALPHA');
  });
});

describe('SlideDeck — keys a focused control keeps', () => {
  /** Press `key` on `html`, inside a slide. Says whether the deck moved, and whether it took the key. */
  const press = (html: string, key: string) => {
    const onSlideChange = vi.fn();
    render(
      <SlideDeck onSlideChange={onSlideChange}>
        <div data-testid="slide" />
        <div>BETA</div>
      </SlideDeck>,
    );
    screen.getByTestId('slide').innerHTML = html;
    const control = screen.getByTestId('slide').firstElementChild as HTMLElement;
    // `fireEvent` returns false when the default action was prevented.
    const taken = !fireEvent.keyDown(control, { key });
    return { moved: onSlideChange.mock.calls.length > 0, taken };
  };

  it.each([
    ['Space', ' ', '<button>Run</button>'],
    ['Space', ' ', '<a href="#x">Read</a>'],
    ['Space', ' ', '<summary>More</summary>'],
    ['Space', ' ', '<input type="button" value="Run">'],
    ['Space', ' ', '<span role="button" tabindex="0">Run</span>'],
    ['Space', ' ', '<pre tabindex="0">code</pre>'],
    ['→', 'ArrowRight', '<pre tabindex="0">code</pre>'],
    ['→', 'ArrowRight', '<button role="tab">Tab</button>'],
    ['→', 'ArrowRight', '<span role="slider" tabindex="0"></span>'],
    ['→', 'ArrowRight', '<div role="menuitem" tabindex="-1">Item</div>'],
    ['→', 'ArrowRight', '<div role="option" tabindex="-1">Option</div>'],
    ['→', 'ArrowRight', '<button role="tab" tabindex="-1">Tab</button>'],
  ])('leaves %s to it (%#)', (_name, key, html) => {
    expect(press(html, key)).toEqual({ moved: false, taken: false });
  });

  it.each([
    ['a button', '<button>Run</button>'],
    ['a link', '<a href="#x">Read</a>'],
    ['a container focused by script', '<div tabindex="-1">Body</div>'],
    ['a region focused by script', '<div role="region" tabindex="-1">Body</div>'],
    ['a group focused by script', '<div role="group" tabindex="-1">Body</div>'],
  ])('still pages on → from %s', (_name, html) => {
    expect(press(html, 'ArrowRight')).toEqual({ moved: true, taken: true });
  });

  it.each([
    ['Space', ' ', 'a button', '<button>Run</button>'],
    ['→', 'ArrowRight', 'a slider', '<span role="slider" tabindex="0"></span>'],
  ])('leaves %s (%j) to %s inside an open shadow root', (_name, key, _control, html) => {
    const onSlideChange = vi.fn();
    deck({ onSlideChange });
    const root = screen.getByText('ALPHA').attachShadow({ mode: 'open' });
    root.innerHTML = html;
    // `composed`, as a real key press is: that is what carries it out of the shadow root.
    expect(fireEvent.keyDown(root.firstElementChild!, { key, composed: true })).toBe(true);
    expect(onSlideChange).not.toHaveBeenCalled();
  });

  it('leaves Space to its own Prev button, which it used to answer with the next slide', () => {
    const onSlideChange = vi.fn();
    deck({ slide: 1, onSlideChange });
    expect(fireEvent.keyDown(screen.getByRole('button', { name: /Prev/ }), { key: ' ' })).toBe(true);
    expect(onSlideChange).not.toHaveBeenCalled();
  });

  it('still pages on Space with nothing focused, and stops the page scrolling', () => {
    deck();
    expect(fireEvent.keyDown(document.body, { key: ' ' })).toBe(false);
    expect(shown()).toBe('BETA');
  });

  it('leaves N to a widget that may search by letter', () => {
    deckWithNotes();
    const widget = document.createElement('div');
    widget.setAttribute('role', 'listbox');
    widget.tabIndex = 0;
    screen.getByText('First').append(widget);
    fireEvent.keyDown(widget, { key: 'n' });
    expect(screen.queryByText(/Notes for the first slide/)).toBeNull();
  });
});

describe('SlideDeck — announcing the slide', () => {
  const status = () => screen.getByRole('status').textContent;

  it('is silent until the deck moves, then says where it is and the title', () => {
    deckWithNotes();
    expect(status()).toBe('');
    fireEvent.click(screen.getByText(/Next/));
    expect(status()).toBe('Slide 2 of 3: TWO');
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(status()).toBe('Slide 1 of 3: ONE');
  });

  it('gives the position alone when a slide has no title', () => {
    deck();
    fireEvent.click(screen.getByText(/Next/));
    expect(status()).toBe('Slide 2 of 3');
  });

  it('is quiet while autoplay moves the deck, and speaks once it is paused', () => {
    vi.useFakeTimers();
    try {
      deck({ autoPlayInterval: 1000 });
      fireEvent.click(screen.getByRole('button', { name: 'Start autoplay' }));
      act(() => vi.advanceTimersByTime(1000));
      expect(shown()).toBe('BETA');
      expect(status()).toBe('');
      fireEvent.click(screen.getByRole('button', { name: 'Pause autoplay' }));
      expect(status()).toBe('Slide 2 of 3');
    } finally {
      vi.useRealTimers();
    }
  });

  it('has no status when the page owns the navigation', () => {
    deck({ chrome: false });
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('SlideDeck — edges', () => {
  it('survives an empty deck', () => {
    // Previously `prevSlide` sent the index to -1 here, which indexed nothing.
    const onSlideChange = vi.fn();
    render(<SlideDeck onSlideChange={onSlideChange}>{[]}</SlideDeck>);
    fireEvent.click(screen.getByText(/Prev/));
    expect(onSlideChange).not.toHaveBeenCalled();
  });

  it('handles a single-slide deck without moving', () => {
    // Written as an explicit array because `children` is typed
    // `React.ReactElement[]`, so a lone JSX child does not satisfy it even
    // though `React.Children.count` handles one fine. Widening that type is a
    // separate change and not what this issue is about.
    render(<SlideDeck>{[<div key="only">ONLY</div>]}</SlideDeck>);
    fireEvent.click(screen.getByText(/Next/));
    expect(screen.queryByText('ONLY')).not.toBeNull();
  });
});

/**
 * `Slide.speakerNotes` was accepted and rendered nowhere (#94). These cover the
 * two halves of making it honest: the notes surface when asked for, and a deck
 * without them is unchanged — the second being the one that could regress a
 * baseline without anyone noticing.
 */
function deckWithNotes() {
  return render(
    <SlideDeck>
      <Slide title="ONE" speakerNotes="Notes for the first slide.">
        <p>First</p>
      </Slide>
      <Slide title="TWO" speakerNotes="Notes for the second slide.">
        <p>Second</p>
      </Slide>
      <Slide title="THREE">
        <p>Third</p>
      </Slide>
    </SlideDeck>,
  );
}

function deckWithoutNotes() {
  return render(
    <SlideDeck>
      <Slide title="ONE">
        <p>First</p>
      </Slide>
      <Slide title="TWO">
        <p>Second</p>
      </Slide>
    </SlideDeck>,
  );
}

const notesToggle = () => screen.queryByLabelText(/speaker notes/i);

describe('SlideDeck presenter notes', () => {
  it('offers no notes control when no slide has notes', () => {
    deckWithoutNotes();
    expect(notesToggle()).toBeNull();
  });

  it('leaves N inert on a deck with no notes', () => {
    const { container } = deckWithoutNotes();
    const before = container.innerHTML;
    fireEvent.keyDown(document.body, { key: 'n' });
    expect(container.innerHTML).toBe(before);
  });

  it('offers the control when some slide has notes, closed to begin with', () => {
    deckWithNotes();
    expect(notesToggle()).not.toBeNull();
    expect(screen.queryByText(/Notes for the first slide/)).toBeNull();
  });

  it('opens and closes on the control', () => {
    deckWithNotes();
    fireEvent.click(notesToggle() as HTMLElement);
    expect(screen.getByText(/Notes for the first slide/)).toBeTruthy();
    fireEvent.click(notesToggle() as HTMLElement);
    expect(screen.queryByText(/Notes for the first slide/)).toBeNull();
  });

  it('opens on N', () => {
    deckWithNotes();
    fireEvent.keyDown(document.body, { key: 'n' });
    expect(screen.getByText(/Notes for the first slide/)).toBeTruthy();
  });

  it('follows the current slide', () => {
    deckWithNotes();
    fireEvent.keyDown(document.body, { key: 'n' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByText(/Notes for the second slide/)).toBeTruthy();
    expect(screen.queryByText(/Notes for the first slide/)).toBeNull();
  });

  it('says so on a slide with no notes rather than closing the panel', () => {
    deckWithNotes();
    fireEvent.keyDown(document.body, { key: 'n' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByText(/No notes on this slide/)).toBeTruthy();
  });

  it('treats whitespace-only notes as no notes', () => {
    // Two slides because `children` is typed as an array — a one-slide deck is
    // a type error, which is deliberate: the deck indexes its children.
    render(
      <SlideDeck>
        <Slide title="ONE" speakerNotes="   ">
          <p>First</p>
        </Slide>
        <Slide title="TWO">
          <p>Second</p>
        </Slide>
      </SlideDeck>,
    );
    expect(notesToggle()).toBeNull();
  });
});

/**
 * The deck is `Tooltip`'s first consumer (#166): its icon-only controls had a
 * `title` attribute, which no keyboard reaches. The hint now opens on focus,
 * names the shortcut, and leaves the accessible name where it was.
 */
describe('SlideDeck control hints', () => {
  it('replaces `title` with a tooltip that opens on keyboard focus', async () => {
    deckWithNotes();
    const toggle = screen.getByRole('button', { name: 'Show speaker notes' });
    expect(toggle.hasAttribute('title')).toBe(false);

    act(() => toggle.focus());
    await waitFor(() =>
      expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toBe('Speaker notes (N)'),
    );

    fireEvent.keyDown(toggle, { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip"]')).toBeNull());
    expect(document.activeElement).toBe(toggle);
  });

  it('hints the fullscreen shortcut the same way', async () => {
    deckWithoutNotes();
    const fullscreen = screen.getByRole('button', { name: 'Enter fullscreen' });
    act(() => fullscreen.focus());
    await waitFor(() =>
      expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toBe('Fullscreen (F)'),
    );
  });
});

describe('SlideDeck — fullscreen', () => {
  const deck = () => {
    const { container } = render(<SlideDeck><Slide title="One">First</Slide><Slide title="Two">Second</Slide></SlideDeck>);
    return container.querySelector<HTMLElement>('[data-slot="slide-deck"]')!;
  };
  /** The browser's part: it says what is fullscreen, whoever asked. */
  const browserShows = (element: Element | null) => {
    Object.defineProperty(document, 'fullscreenElement', { value: element, configurable: true });
    act(() => { document.dispatchEvent(new Event('fullscreenchange')); });
  };
  afterEach(() => { Reflect.deleteProperty(document, 'fullscreenElement'); });

  it('goes back to its own size when the browser leaves fullscreen, as Escape makes it do', async () => {
    const root = deck();
    root.requestFullscreen = vi.fn(async () => browserShows(root));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enter fullscreen' })); });
    expect(root.style.maxWidth).toBe('100vw');
    expect(screen.getByRole('button', { name: 'Exit fullscreen' }).getAttribute('aria-pressed')).toBe('true');

    browserShows(null);
    expect(root.style.maxWidth).toBe('1000px');
    expect(screen.getByRole('button', { name: 'Enter fullscreen' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('stays its own size when the browser refuses', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const root = deck();
    root.requestFullscreen = vi.fn().mockRejectedValue(new TypeError('denied'));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enter fullscreen' })); });
    expect(root.style.maxWidth).toBe('1000px');
    error.mockRestore();
  });

  it('is not fullscreen because something else on the page is', () => {
    const root = deck();
    browserShows(document.body);
    expect(root.style.maxWidth).toBe('1000px');
  });
});

describe('SlideDeck — a background', () => {
  const drawings = (container: HTMLElement) => [...container.querySelectorAll('[data-slot="generated-background"]')];
  const talk = (props: Record<string, unknown> = {}) =>
    render(
      <SlideDeck background={contourBackground} {...props}>
        <Slide title="One">First</Slide>
        <Slide title="Two">Second</Slide>
        <Slide title="Three" background={ridgelineBackground}>Third</Slide>
        <Slide title="Four" background={false}>Fourth</Slide>
      </SlideDeck>,
    );

  it('is one drawing that carries on from slide to slide', () => {
    const { container } = talk();
    const [first] = drawings(container);
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Second')).toBeTruthy();
    expect(drawings(container)).toHaveLength(1);
    expect(drawings(container)[0]).toBe(first);
  });

  it('gives way to a slide with its own, drawn once, and to a slide with none', () => {
    const { container, unmount } = talk({ slide: 2 });
    expect(drawings(container)).toHaveLength(1);
    const own = drawings(container)[0]!.innerHTML;
    unmount();
    expect(own).not.toBe(drawings(talk({ slide: 0 }).container)[0]!.innerHTML);
    expect(drawings(talk({ slide: 3 }).container)).toHaveLength(0);
  });

  it('can be held still, on the control or with M', () => {
    talk();
    const control = screen.getByRole('button', { name: 'Hold background still' });
    expect(control.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(control);
    expect(control.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(document, { key: 'm' });
    expect(control.getAttribute('aria-pressed')).toBe('false');
  });

  it('offers no such control without a background, and does not move without the control', () => {
    const { unmount } = deck();
    expect(screen.queryByRole('button', { name: 'Hold background still' })).toBeNull();
    unmount();
    // The layer the canvas goes in is there only for one that can move.
    const layers = (props: Record<string, unknown>) => drawings(talk(props).container)[0]!.children.length;
    expect([layers({ chrome: false }), layers({ chrome: true })]).toEqual([1, 2]);
  });

  it('is a still on a slide outside a deck', () => {
    const { container } = render(<Slide title="Alone" background={contourBackground}>Body</Slide>);
    expect(drawings(container)).toHaveLength(1);
    expect(drawings(container)[0]!.children).toHaveLength(1);
  });
});
