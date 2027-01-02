'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, CollapseIcon, ExpandIcon, FileIcon, PauseIcon, PlayIcon, WavesIcon } from '../../icons';
import { useHotkeys, type RegisterableHotkey } from '@tanstack/react-hotkeys';
import type { Background } from '../../lib/backgrounds/types';
import { useControllableState } from '../../hooks/useControllableState';
import { Button } from '../Button';
import { GeneratedBackground } from '../GeneratedBackground';
import { Tooltip } from '../Tooltip';
import type { SlideProps } from './Slide';
import { useMessages } from '../LocaleProvider';
import { slideDeck as slideDeckMessages } from '../../messages/en/shell';
import type { Labels, MessagesOf } from '../../messages/messages';

/**
 * The notes on one slide, if it has any.
 *
 * Reading a child's props is not a thing to do lightly, but it is the right
 * shape here: notes belong *with* the slide that needs them, and the presenter
 * surface belongs to the deck. The alternative — a `notes` array on the deck,
 * indexed by position — puts the two halves of one fact in different files and
 * silently misaligns the moment a slide is inserted.
 */
function speakerNotesOf(node: React.ReactNode): string | undefined {
  if (!React.isValidElement(node)) return undefined;
  const notes = (node.props as Partial<SlideProps>).speakerNotes;
  return notes?.trim() ? notes : undefined;
}

/** Slow enough to be felt and not watched while someone is talking. */
const LOOP_SECONDS = 30;

/** What is drawn behind one slide: its own, the deck's, or nothing. Read off the child for the reason notes are. */
function backgroundOf(node: React.ReactNode, deck: Background | undefined): Background | undefined {
  const own = React.isValidElement(node) ? (node.props as Partial<SlideProps>).background : undefined;
  return own === undefined ? deck : own || undefined;
}

/** The slide without its background, which the deck draws for it so that it can move. */
function withoutBackground(node: React.ReactNode): React.ReactNode {
  if (!React.isValidElement<Partial<SlideProps>>(node) || !node.props.background) return node;
  return React.cloneElement(node, { background: undefined });
}

/** What a reader is told on reaching a slide: where it is, and its title if it has one. */
function announcementOf(node: React.ReactNode, index: number, total: number, messages: MessagesOf<'slideDeck'>): string {
  const title = React.isValidElement(node) ? (node.props as Partial<SlideProps>).title : undefined;
  return messages.announce({ slide: index + 1, total, title: title || undefined });
}

/** Roles whose widgets use keys. In a menu or a tab strip the focused one may have `tabindex="-1"`. */
const KEYED_ROLES = new Set([
  'checkbox', 'combobox', 'grid', 'gridcell', 'listbox', 'menu', 'menubar', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'option', 'radio', 'radiogroup', 'scrollbar', 'searchbox', 'slider', 'spinbutton', 'switch',
  'tab', 'tablist', 'textbox', 'tree', 'treegrid', 'treeitem',
]);

/**
 * Whether the focused element has its own use for a key. A plain button or link only wants Space, so
 * the arrows still page after a click on Next. Anything else a reader can focus (tabs, a slider, a
 * scrolling code block) keeps every key. The key library already leaves form fields alone.
 */
function controlKeeps(event: KeyboardEvent): boolean {
  // Not `event.target`, which is the host when the control is inside a shadow root.
  const focused = event.composedPath()[0];
  if (!(focused instanceof HTMLElement) || focused === document.body) return false;
  const role = focused.getAttribute('role');
  const isPlain = role ? role === 'button' || role === 'link' : focused.matches('button, a[href], summary, input');
  if (isPlain) return event.key === ' ';
  return focused.tabIndex >= 0 || KEYED_ROLES.has(role ?? '');
}

/**
 * One key on the deck's keyboard surface, as registered and as documented.
 * This array is the only place a deck key is written: `SlideDeck` registers
 * it with `@tanstack/react-hotkeys`, the presenter sees it in the controls,
 * and the docs cheatsheet renders it — three consumers of one list, so none
 * of them can drift from the other two.
 */
export interface SlideDeckHotkey {
  /** The binding in @tanstack/react-hotkeys notation — `ArrowRight`, `f`. */
  hotkey: RegisterableHotkey;
  /** What the key does, in the deck's own words. */
  label: string;
  /** The one line the cheatsheet shows beside the key. */
  description: string;
  action: 'next' | 'previous' | 'fullscreen' | 'notes' | 'motion';
  /**
   * Whether the browser's own behaviour (caret, scroll, space-scroll) is
   * swallowed when the binding fires. `false` for fullscreen, whose `F` is
   * not a scrolling key and whose default action belongs to nobody.
   */
  preventsDefault?: boolean;
  /** A binding only exists when the deck has the feature it drives. */
  requires?: 'notes' | 'background';
}

/** The deck's keys in the words given: the package's English, unless a translation is passed. */
export function slideDeckHotkeys(messages: MessagesOf<'slideDeck'> = slideDeckMessages): readonly SlideDeckHotkey[] {
  return [
    { hotkey: 'ArrowRight', label: messages.keyNext, description: messages.keyNextDescription, action: 'next' },
    { hotkey: 'Space', label: messages.keyNext, description: messages.keyNextAlsoDescription, action: 'next' },
    { hotkey: 'ArrowLeft', label: messages.keyPrevious, description: messages.keyPreviousDescription, action: 'previous' },
    { hotkey: 'F', label: messages.keyFullscreen, description: messages.keyFullscreenDescription, action: 'fullscreen', preventsDefault: false },
    { hotkey: 'N', label: messages.keyNotes, description: messages.keyNotesDescription, action: 'notes', requires: 'notes' },
    { hotkey: 'M', label: messages.keyMotion, description: messages.keyMotionDescription, action: 'motion', requires: 'background' },
  ];
}

/** The keys in English, for a cheatsheet. `slideDeckHotkeys(messages)` gives them in other words. */
export const SLIDE_DECK_HOTKEYS: readonly SlideDeckHotkey[] = slideDeckHotkeys();

export interface SlideDeckProps {
  /** The slides, in order. A stable array of `Slide`s. */
  children: React.ReactElement[];
  /** Shape of the frame. Defaults to `16:9`; full screen ignores it. */
  aspectRatio?: '16:9' | '4:3';
  /**
   * Milliseconds between automatic advances. `0` — the default — disables
   * autoplay and hides the play control entirely, so a deck that does not want
   * it gains no chrome. Non-zero offers the control; it is right for a kiosk
   * and wrong for a talk, where the presenter owns the pacing.
   */
  autoPlayInterval?: number;
  /**
   * The slide to show. Pass it to drive the deck from outside — a router, a
   * story, a frame renderer — and the deck stops owning the index. Omit it and
   * the deck keeps its own, which is the existing behaviour.
   *
   * The deck holding the index is why it could not previously be screenshotted
   * at a chosen slide, deep-linked, or driven by anything but a person.
   */
  slide?: number;
  /** Fires with the slide the deck wants to move to, controlled or not. */
  onSlideChange?: (slide: number) => void;
  /**
   * The presenter affordances — control bar, arrow keys, fullscreen. On by
   * default. Turn them off for a surface that already owns its own navigation,
   * or that has no person in front of it at all.
   */
  chrome?: boolean;
  /**
   * A generated drawing behind every slide: `background={contourBackground}`. It loops slowly,
   * carries on from one slide to the next, and leans a little as the pointer passes. A control
   * and `M` hold it still. With `chrome` off there is no such control, so it is a still.
   */
  background?: Background;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'slideDeck'>;
}

/**
 * The presentation shell around a set of `Slide`s: framing, paging, fullscreen
 * and optional autoplay.
 *
 * It owns the aspect ratio so slides do not have to, wraps at both ends (next
 * from the last slide returns to the first), and exposes fullscreen through the
 * Fullscreen API on its own container rather than the document — so a deck
 * embedded in a page goes fullscreen without taking the page with it.
 *
 * **Presenter notes.** Any child carrying `speakerNotes` makes a notes control
 * appear, and `N` toggles a panel below the frame showing the current slide's.
 * Both the control and the panel are absent unless some slide has notes, and
 * the panel starts closed — so notes never reach a projector unasked, and a
 * deck without them renders exactly as it did before the feature existed.
 *
 * Keyboard: the bindings in `SLIDE_DECK_HOTKEYS` — `←`/`→` or space to page,
 * `F` for fullscreen, `N` for notes when any slide carries them, `M` to hold a background still.
 * A focused control keeps the keys it uses itself: Space presses a button, and arrows move a slider.
 *
 * Moving to another slide is announced to a screen reader, except while autoplay is running.
 *
 * Slides are indexed by position, so the children must be a stable array. A
 * conditional slide that disappears shifts every index after it.
 *
 * ```tsx
 * <SlideDeck aspectRatio="16:9">
 *   <Slide title="Overview">…</Slide>
 *   <Slide title="Deployments">…</Slide>
 * </SlideDeck>
 * ```
 */
export const SlideDeck: React.FC<SlideDeckProps> = ({
  children,
  aspectRatio = '16:9',
  autoPlayInterval = 0,
  slide,
  onSlideChange,
  chrome = true,
  background,
  labels,
}) => {
  const messages = useMessages('slideDeck', slideDeckMessages, labels);
  const hotkeys = useMemo(() => slideDeckHotkeys(messages), [messages]);
  const [currentSlide, setCurrentSlide] = useControllableState(slide, 0, onSlideChange);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [isStill, setIsStill] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Nothing is announced until the deck has moved: the first slide is simply the page.
  const [lastSlide, setLastSlide] = useState(currentSlide);
  const [hasMoved, setHasMoved] = useState(false);
  if (lastSlide !== currentSlide) {
    setLastSlide(currentSlide);
    setHasMoved(true);
  }

  const totalSlides = React.Children.count(children);
  const slideList = React.Children.toArray(children);

  /**
   * Notes are opt-in twice over: off until asked for, and invisible as a
   * feature unless some slide actually carries them. A deck without notes
   * therefore renders exactly as it did before presenter notes existed.
   */
  const deckHasNotes = slideList.some((child) => speakerNotesOf(child) !== undefined);
  const currentNotes = speakerNotesOf(slideList[currentSlide]);

  const currentBackground = backgroundOf(slideList[currentSlide], background);
  const deckHasBackground = slideList.some((child) => backgroundOf(child, background) !== undefined);

  const goTo = useCallback(
    (next: number) => {
      // Guarded rather than left to the modulo: an empty deck used to send
      // `prevSlide` to -1, which indexed nothing and rendered blank.
      if (totalSlides === 0) return;
      const wrapped = ((next % totalSlides) + totalSlides) % totalSlides;
      setCurrentSlide(wrapped);
    },
    [setCurrentSlide, totalSlides],
  );

  const nextSlide = useCallback(
    () => goTo(currentSlide + 1),
    [goTo, currentSlide],
  );
  const prevSlide = useCallback(
    () => goTo(currentSlide - 1),
    [goTo, currentSlide],
  );

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => console.error(err));
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
    }
  }, []);

  // The browser says, not the button: Escape leaves too, and a request can be refused.
  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement !== null && document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const deckActions = useMemo(
    () => ({
      next: nextSlide,
      previous: prevSlide,
      fullscreen: toggleFullscreen,
      notes: () => setShowNotes((visible) => !visible),
      motion: () => setIsStill((still) => !still),
    }),
    [nextSlide, prevSlide, toggleFullscreen],
  );

  // `SLIDE_DECK_HOTKEYS` replaces a hand-rolled `window` keydown switch:
  // registration is declarative, `enabled` stands in for the old
  // `if (!chrome) return` and the notes gate (a disabled binding does not
  // fire and does not preventDefault, but stays visible in devtools), and
  // single-key bindings default to `ignoreInputs` — the old handler stole
  // arrows and space from any focused text field, which this no longer does.
  // `preventDefault` is off here because the library applies it before the
  // callback, which is where a focused control gets to keep its key.
  // `stopPropagation: false` and the per-binding `preventsDefault` keep the
  // wired behaviour identical; `conflictBehavior: 'allow'` reproduces what
  // two `window` listeners did for two mounted decks — both respond, neither
  // warns. One tightening is real: the old switch read `e.key`, so Shift+F
  // and Shift+N fired; the bindings are plain F and N, which is what a
  // presenter means.
  useHotkeys(
    hotkeys.map((binding) => ({
      hotkey: binding.hotkey,
      callback: (event: KeyboardEvent) => {
        if (controlKeeps(event)) return;
        if (binding.preventsDefault !== false) event.preventDefault();
        deckActions[binding.action]();
      },
      options: {
        enabled:
          chrome &&
          (binding.requires !== 'notes' || deckHasNotes) &&
          (binding.requires !== 'background' || deckHasBackground),
        preventDefault: false,
        stopPropagation: false,
        conflictBehavior: 'allow',
        meta: { name: binding.label, description: binding.description },
      },
    })),
  );

  useEffect(() => {
    if (!isPlaying || autoPlayInterval <= 0) return;
    const timer = setInterval(() => {
      nextSlide();
    }, autoPlayInterval);
    return () => clearInterval(timer);
  }, [isPlaying, autoPlayInterval, nextSlide]);

  return (
    <div data-slot="slide-deck"
      ref={containerRef}
      style={{
        width: '100%',
        maxWidth: isFullscreen ? '100vw' : '1000px',
        margin: '0 auto',
        border: '3px solid var(--ds-border-strong)',
        boxShadow: isFullscreen ? 'none' : '8px 8px 0px 0px var(--ds-shadow-color)',
        backgroundColor: 'var(--ds-surface-base)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Slide viewport */}
      <div
        className="isolate"
        style={{
          width: '100%',
          aspectRatio: isFullscreen ? 'auto' : (aspectRatio === '16:9' ? '16 / 9' : '4 / 3'),
          flex: isFullscreen ? 1 : 'none',
          overflow: 'hidden',
          position: 'relative',
          ...(currentBackground ? {
                // `Slide` reads these: it lets the drawing through, and keeps its accented text readable on it.
                '--slide-ground': 'transparent',
                '--slide-accent': 'var(--ds-text-secondary)',
                // A sideways finger stirs it; up and down still scrolls, and pinching still zooms.
                ...(chrome ? { touchAction: 'pan-y pinch-zoom' } : {}),
              } : {}),
        } as React.CSSProperties}
      >
        {currentBackground ? (
          <GeneratedBackground
            background={currentBackground}
            animated={chrome}
            fluid={chrome}
            paused={isStill}
            loopSeconds={LOOP_SECONDS}
            className="-z-10"
          />
        ) : null}
        {withoutBackground(slideList[currentSlide])}
      </div>

      {/* Control bar — the presenter affordances, off when `chrome` is false. */}
      {chrome && (
        <div
        style={{
          padding: '1rem 1.5rem',
          borderTop: '2px solid var(--ds-border-strong)',
          backgroundColor: 'var(--ds-surface-base)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: 'var(--ds-font-body)',
        }}
      >
        {/* Slide Counter */}
        <div className="type-data type-strong" style={{ color: 'var(--ds-accent-secondary)' }}>
          {messages.counter({ slide: currentSlide + 1, total: totalSlides })}
          <span role="status" className="sr-only">
            {hasMoved && !isPlaying ? announcementOf(slideList[currentSlide], currentSlide, totalSlides, messages) : ''}
          </span>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <Button onClick={prevSlide} style={{ padding: '0.4rem 0.8rem' }}>
            <ChevronLeftIcon size="sm" /> {messages.previous}
          </Button>

          {autoPlayInterval > 0 && (
            <Tooltip content={isPlaying ? messages.pauseAutoplay : messages.startAutoplay}>
              <Button
                onClick={() => setIsPlaying(!isPlaying)}
                aria-pressed={isPlaying}
                aria-label={isPlaying ? messages.pauseAutoplay : messages.startAutoplay}
                style={{ padding: '0.4rem 0.8rem' }}
              >
                {isPlaying ? <PauseIcon size="sm" /> : <PlayIcon size="sm" />}
              </Button>
            </Tooltip>
          )}

          <Button onClick={nextSlide} style={{ padding: '0.4rem 0.8rem' }}>
            {messages.next} <ChevronRightIcon size="sm" />
          </Button>

          {/*
            * The icon-only controls carry a `Tooltip` rather than `title=""`
            * (#166): the hint now reaches a keyboard user on focus, and says
            * the shortcut. The `aria-label` stays the accessible name — a
            * tooltip is visual, and restates it for sighted users.
            */}
          {deckHasNotes && (
            <Tooltip content={showNotes ? messages.hideNotesHint : messages.showNotesHint}>
              <Button
                onClick={() => setShowNotes((visible) => !visible)}
                aria-pressed={showNotes}
                aria-label={showNotes ? messages.hideNotes : messages.showNotes}
                style={{ padding: '0.4rem 0.8rem' }}
              >
                <FileIcon size="sm" />
              </Button>
            </Tooltip>
          )}

          {deckHasBackground && (
            <Tooltip content={isStill ? messages.moveBackgroundHint : messages.holdBackgroundHint}>
              <Button
                onClick={() => setIsStill((still) => !still)}
                aria-pressed={isStill}
                aria-label={messages.holdBackground}
                style={{ padding: '0.4rem 0.8rem' }}
              >
                <WavesIcon size="sm" />
              </Button>
            </Tooltip>
          )}

          <Tooltip content={isFullscreen ? messages.exitFullscreenHint : messages.enterFullscreenHint}>
            <Button
              onClick={toggleFullscreen}
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? messages.exitFullscreen : messages.enterFullscreen}
              style={{ padding: '0.4rem 0.8rem' }}
            >
              {isFullscreen ? <CollapseIcon size="sm" /> : <ExpandIcon size="sm" />}
            </Button>
          </Tooltip>
        </div>
      </div>
      )}

      {/*
        Presenter notes. Below the control bar rather than over the slide, so
        that a deck mirrored to a projector shows the audience the slide and
        nothing else — the notes are outside the frame the viewport clips.
      */}
      {showNotes && (
        <div
          className="type-note"
          style={{
            padding: '1rem 1.5rem',
            borderTop: '2px solid var(--ds-border-strong)',
            backgroundColor: 'var(--ds-surface-raised)',
            color: 'var(--ds-text-primary)',
            whiteSpace: 'pre-wrap',
          }}
        >
          <div
            className="type-label"
            style={{
              color: 'var(--ds-accent-secondary)',
              marginBottom: '0.5rem',
            }}
          >
            {messages.notes}
          </div>
          {currentNotes ?? messages.noNotes}
        </div>
      )}
    </div>
  );
};
