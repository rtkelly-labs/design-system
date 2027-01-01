'use client';

import { useContext, useEffect, useId } from 'react';
import type { ElementType, PropsWithoutRef, Ref, RefAttributes } from 'react';
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  DetailedHTMLProps,
  MouseEvent,
  ReactNode,
} from 'react';
import { recipe } from '../lib/recipe';
import type { ControlSize } from '../theme/media';
import { isExternalHref, useLinkComponent } from './LinkProvider';
import type { LinkComponentProps } from './LinkProvider';
import { Spinner } from './Spinner';
import { buttonGroupContext } from './ButtonGroup';
import { BUTTON_COLOUR_ROLE } from './buttonHues';
import type { Weight } from '../lib/theme';
import { useMessages } from './LocaleProvider';
import { button as buttonMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export interface ButtonBaseProps {
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'button'>;
  /**
   * The label. Written in caps at the call site rather than upper-cased in
   * CSS, so a screen reader is given the words rather than the shouting, and
   * so an acronym that is already caps does not read as emphasis.
   */
  children: ReactNode;
  /**
   * What the button is for, which decides how loud it is.
   *
   * - `quiet` — the default. A 2px neutral outline on a transparent fill; the
   *   hard shadow and an accent border appear on hover. Cancel, dismiss, a
   *   toolbar trigger: most buttons on a page.
   * - `secondary` — an `edge-strong` outline. The second action beside a
   *   primary one.
   * - `primary` — filled `accent.primary`. The page's main action.
   * - `tertiary` — filled `accent.tertiary`, a third accent fill. On both
   *   Levels this is the same hue as `danger`, so never put it beside one.
   * - `inverse` — the primary content role as the fill, for maximum contrast;
   *   a solid neutral where `secondary` is an outline.
   * - `danger` — an `intent.danger` outline and text, filled on hover and on
   *   keyboard focus. A destructive action. A variant rather than an `intent`
   *   prop because it is one look, not a hue that composes with the others.
   * - `bare` — no edge and no fill until hovered: a toolbar's icon action
   *   beside the content it acts on, not a page's action.
   *
   * No variant carries the hard shadow at rest unless the button is drawn
   * strong — see `weight`. Every variant lifts on hover and sinks on press.
   *
   * Inside a `ButtonGroup` a `danger` button is checked against its neighbours
   * for sharing a hue; see `ButtonGroup`.
   */
  variant?: ButtonVariant;
  /**
   * How heavily it is drawn — see `Weight` and DESIGN.md §6. Quiet is the default
   * everywhere, so with no `weight` and no strong molecule around it a button
   * carries no shadow at rest. `strong` is for **the page's one primary
   * action**: written as `data-weight` on the button, it keeps the frame and
   * adds the hard offset shadow at rest.
   *
   * Leave it unset to follow the molecule the button sits in: inside a
   * `<Card weight="strong">` it is drawn strong without being told. Setting
   * `quiet` holds a button quiet inside a strong molecule.
   *
   * It has no effect on `variant="quiet"` or `variant="danger"`, which carry no
   * rest shadow at either weight: strong is for a filled or outlined action.
   */
  weight?: Weight;
  /**
   * Merged into the recipe's own classes. Reach for it to place the button —
   * `w-full`, a grid slot — rather than to restyle it; a colour set here is
   * what `pnpm check:tokens` exists to find.
   */
  className?: string;
}

/** The sizes that carry a label. */
export interface ButtonLabelledSize {
  /**
   * A step of the control scale (ADR 0011), not a semantic weight: the same
   * four steps `Input`, `Select` and every other inline control take.
   *
   * **An override.** Left unset, the button takes the step its nearest
   * container declares — `controlSize` on `Inline`, `Stack` or `Toolbar`, or
   * `data-control-size` on any element (ADR 0012) — and `md` outside any
   * container. A row says its step once and every control in it agrees.
   *
   * Heights at the `web` Medium, border included: `xs` 28px (a dense toolbar
   * or a row action; clears WCAG 2.5.8's 24px), `sm` 32px, `md` 40px, `lg`
   * 48px. Only `lg` reaches the 44px of WCAG 2.5.5 (AAA), so a touch surface
   * declares `lg` on its container.
   */
  size?: ControlSize;
  /**
   * `true` draws the button as a square of its step, for a glyph with no label.
   * That requires an `aria-label`: see {@link ButtonSquare}.
   */
  square?: false;
}

/** A square of the control scale, the inherited step's by default. */
export interface ButtonSquare {
  /** The step of the square — an override, as on a labelled button. Unset, the container's step. */
  size?: ControlSize;
  /**
   * Draw the button as a square of its step, for a glyph with no label — the
   * inherited step's square when `size` is unset. Requires `aria-label`: a
   * square holds a glyph, and a glyph is not a name. Prefer this to the fixed
   * `icon-*` sizes inside a container, which do not follow it.
   */
  square: true;
  /** The accessible name. Required: a square button has no visible text. */
  'aria-label': string;
}

/**
 * The sizes that draw a glyph in a fixed square. Each requires `aria-label`,
 * because the button has no text for a screen reader to read.
 */
export interface ButtonIconSize {
  /**
   * A fixed square on the control scale: `icon-xs` 28px, `icon` 32px (the `sm`
   * step), `icon-touch` 40px (the `md` step), `icon-lg` 48px, the one that
   * clears WCAG 2.5.5 for a surface a finger uses. These ignore the container's
   * step; `square` follows it. Pass a `NerdIcon` (or any glyph) as the child,
   * with `aria-hidden`.
   */
  size: 'icon-xs' | 'icon' | 'icon-touch' | 'icon-lg';
  square?: never;
  /** The accessible name. Required: an icon-only button has no other. */
  'aria-label': string;
}

export type ButtonOwnProps = ButtonBaseProps & (ButtonLabelledSize | ButtonSquare | ButtonIconSize);

/**
 * The looks a Button may take. `quiet` is neutral ink on a transparent fill,
 * so it needs no inverse-text gate; `danger` is gated through
 * `text.inverse on intent.danger` in `check:contrast`, which measures the
 * hover fill.
 */
export type ButtonVariant =
    | 'quiet'
    | 'primary'
    | 'secondary'
    | 'tertiary'
    | 'inverse'
    | 'danger'
    | 'bare';

/**
 * The `<button>` form. `href?: never` is what makes the union below
 * discriminate: without it TypeScript would accept `href` here and silently
 * drop it onto an element that ignores it.
 */
export type ButtonElementProps = ButtonOwnProps &
  DetailedHTMLProps<ButtonHTMLAttributes<HTMLButtonElement>, HTMLButtonElement> & {
    href?: never;
    /**
     * The request this button started is in flight. Reach for it instead of
     * `disabled` while a submit is being sent.
     *
     * `disabled` removes a focused button from the tab order and drops focus
     * to `<body>`, so a keyboard user is thrown back to the top of the page
     * at the moment they need to hear what happened. A pending button keeps
     * focus and its tab stop, reports `aria-disabled="true"` instead of the
     * `disabled` attribute, and ignores activation: a click, Enter, Space,
     * or Enter in one of its form's fields does not run `onClick` and does
     * not submit the form again.
     *
     * It shows a spinner in place of the label, over the label's own box, so
     * the button keeps its width; the label stays in the accessibility tree,
     * so the accessible name does not change while it has focus. The fill is
     * kept and the button sits sunk into its press — the same offset and no
     * shadow as `:active` — which is distinct from the sunken, muted
     * `disabled` treatment.
     *
     * Pass it from the first render — `pending={saving}`, not
     * `pending={saving || undefined}` — so the live region that announces
     * `pendingLabel` is in the page before it has anything to say. `disabled`
     * wins over `pending` when both are set.
     */
    pending?: boolean;
    /**
     * What is being waited for, as a screen reader hears it when `pending`
     * turns on — "Signing in", not "Loading". It is written into a visually
     * hidden `role="status"` region beside the button, which exists whenever
     * `pending` is passed at all and is empty until it is `true`. The `pending`
     * message when left out.
     */
    pendingLabel?: string;
  };

/** The `<a>` form. Passing `href` selects it; there is no `as` prop to remember. */
export type ButtonLinkProps = ButtonOwnProps &
  DetailedHTMLProps<AnchorHTMLAttributes<HTMLAnchorElement>, HTMLAnchorElement> & {
    /**
     * Where it navigates — and the discriminant. Supplying it renders an `<a>`
     * wearing the button's styling, which is what a keyboard user, a screen
     * reader and a middle click all need from something that navigates. Omit
     * it for anything that acts on the current page.
     */
    href: string;
    /**
     * Not offered on the anchor form. A link's work is the browser's
     * navigation, which the page cannot hold open, and `aria-disabled` on a
     * link is a link that still navigates. A control that starts a request
     * is a `<button>`.
     */
    pending?: never;
    /** Not offered on the anchor form; see `pending`. */
    pendingLabel?: never;
  };

export type ButtonProps = ButtonElementProps | ButtonLinkProps;

/**
 * The press affordance — offset shadow that collapses as the control moves into
 * it. Shared rather than repeated so the four accents cannot drift apart.
 *
 * Hover and press are gated on `not-disabled:` so a disabled button does not
 * lift under the pointer or sink when clicked: it would be promising an action
 * it will not take. `not-disabled` rather than `enabled`, because `:enabled`
 * matches form elements only and the anchor form would lose its hover.
 *
 * `not-aria-disabled:` is the same gate for a pending button, which is
 * `aria-disabled` rather than `:disabled` so that it keeps focus. Spelled out
 * in full rather than built from a constant: Tailwind reads the source text,
 * and a template literal emits no CSS.
 */
const SINK =
  'not-disabled:not-aria-disabled:active:translate-x-1 ' +
  'not-disabled:not-aria-disabled:active:translate-y-1 ' +
  'not-disabled:not-aria-disabled:active:shadow-none';

/*
 * The hard shadow at rest is the strong drawing, so it is behind `strong:`:
 * quiet is the default (DESIGN.md §6) and a bare button carries none. The lift on
 * hover is the affordance, not emphasis, and applies at either weight.
 * `strong:` is zero-specificity past the class, so `hover:`, `active:` and
 * `disabled:` — each a pseudo-class more — still win over it.
 */
const PRESS =
  'strong:shadow-hard-md not-disabled:not-aria-disabled:hover:shadow-hard-lg ' + SINK;

/**
 * The disabled treatment, the one `Select`'s trigger and the text fields wear:
 * a sunken ground, the subtle edge, muted ink and no shadow. Before #252 a
 * disabled button rendered exactly like an enabled one — it looked pressable
 * and did nothing. A request in flight is `pending`, not this. `disabled:`
 * matches the `<button>` form only, which is right: an anchor cannot be
 * disabled.
 */
const DISABLED =
  'disabled:cursor-not-allowed disabled:border-edge-subtle disabled:bg-surface-sunken ' +
  'disabled:text-content-muted disabled:shadow-none';

/**
 * One constant per rendered form, aliased by every name that resolves to it.
 *
 * `default` and `primary` share the same constant and render identically.
 *
 * The quiet button has no shadow at rest; the accent border and the hard
 * shadow arrive on hover, and it sinks on press like the others.
 * Secondary is an `edge-strong` outline; with the hard shadow at rest
 * only when drawn strong (DESIGN.md §6), as every variant.
 * Danger is an outline in `intent.danger`, filled on hover or keyboard
 * focus, and carries no shadow — the fill is the whole signal.
 */
const PRIMARY = `bg-accent-primary text-content-inverse border-edge-strong ${PRESS}`;
const SECONDARY = `bg-transparent text-content-primary border-edge-strong ${PRESS}`;
const TERTIARY = `bg-accent-tertiary text-content-inverse border-edge-strong ${PRESS}`;
const INVERSE = `bg-content-primary text-content-inverse border-content-primary ${PRESS}`;
const QUIET =
  'bg-transparent text-content-primary border-edge-default ' +
  'not-disabled:not-aria-disabled:hover:border-accent-primary ' +
  'not-disabled:not-aria-disabled:hover:shadow-hard-md ' +
  SINK;
/**
 * Bare: no edge and no fill until hovered, at every weight — a toolbar's icon
 * action beside the content it acts on (close a panel, split, clear), as IDEs
 * draw them. Not for a page's actions: those are `quiet` or stronger.
 */
const BARE =
  'bg-transparent text-content-secondary border-transparent ' +
  'not-disabled:not-aria-disabled:hover:bg-surface-raised not-disabled:not-aria-disabled:hover:text-content-primary';
const DANGER =
  'bg-transparent text-intent-danger border-intent-danger ' +
  'not-disabled:not-aria-disabled:hover:bg-intent-danger ' +
  'not-disabled:not-aria-disabled:hover:text-content-inverse ' +
  'focus-visible:bg-intent-danger focus-visible:text-content-inverse';

/**
 * Every size is a step of the control scale (ADR 0011): a fixed border-box
 * height (`h-control-*`, the border inside it), the step's inset and type, and
 * the label centred in it. Vertical padding is never what sizes a control, so
 * a button and a field of one step are one height whatever their fonts. The
 * icon sizes are the same steps as squares, padding cleared so the glyph is
 * centred.
 */
const CENTRED = 'inline-flex items-center justify-center';
const SQUARE = `${CENTRED} p-0`;

const button = recipe({
  // The label's role for its font, always strong, whatever a consumer makes of labels; the size is the control's.
  base: `type-label type-strong border-2 transition-all duration-200 ${DISABLED}`,
  variants: {
    size: {
      // No `size`: the nearest container's step (ADR 0012), `md` outside any.
      inherit: `${CENTRED} h-control px-control text-control`,
      square: `${SQUARE} h-control w-control text-control`,
      xs: `${CENTRED} h-control-xs px-control-xs text-control-xs`,
      sm: `${CENTRED} h-control-sm px-control-sm text-control-sm`,
      md: `${CENTRED} h-control-md px-control-md text-control-md`,
      lg: `${CENTRED} h-control-lg px-control-lg text-control-lg`,
      'icon-xs': `${SQUARE} h-control-xs w-control-xs text-control-xs`,
      icon: `${SQUARE} h-control-sm w-control-sm text-control-sm`,
      'icon-touch': `${SQUARE} h-control-md w-control-md text-control-md`,
      'icon-lg': `${SQUARE} h-control-lg w-control-lg text-control-lg`,
    },
    variant: {
      quiet: QUIET,
      primary: PRIMARY,
      secondary: SECONDARY,
      tertiary: TERTIARY,
      inverse: INVERSE,
      danger: DANGER,
      bare: BARE,
    },
    /**
     * An anchor is not `inline-flex` by default and carries an underline, so the
     * two forms would otherwise lay out and read differently from identical
     * props. A variant rather than a prepended string so a caller's own
     * `className` still resolves against it.
     */
    asLink: {
      true: 'inline-flex items-center justify-center no-underline',
    },
    /**
     * Held in its press: the `:active` offset with the shadow gone, over the
     * variant's own fill. Enabled is raised, disabled is sunken and muted, and
     * pending is the one in between — this button was pressed and has not let
     * go. `relative` is the box the spinner is centred in.
     */
    pending: {
      // `data-pending:` as well as the bare utility: `strong:shadow-hard-md` has the
      // same specificity as `shadow-none`, so the attribute is what outranks it.
      true: 'relative cursor-progress translate-x-1 translate-y-1 shadow-none data-pending:shadow-none',
    },
  },
  compoundVariants: [
    // A 28px control cannot carry a 4px lift; the small shadow keeps hover
    // legible without the shadow outweighing the button.
    {
      size: ['xs', 'icon-xs', 'icon', 'icon-touch'],
      variant: ['quiet', 'secondary'],
      class:
        'not-disabled:not-aria-disabled:hover:shadow-hard-sm',
    },
  ],
  defaultVariants: {
    variant: 'quiet',
    size: 'inherit',
  },
});

/** The recipe key for a size and the `square` flag: a step's square is its icon size. */
const SQUARE_OF = { xs: 'icon-xs', sm: 'icon', md: 'icon-touch', lg: 'icon-lg' } as const;
function recipeSize(size: ButtonOwnProps['size'], square: boolean) {
  if (square) return size === undefined ? 'square' : size in SQUARE_OF ? SQUARE_OF[size as ControlSize] : size;
  return size ?? 'inherit';
}

/** The link itself. The element comes from context, so it is a prop here and not a component made while rendering. */
function ButtonAnchor({ component: Component, ...props }: { component: ElementType<LinkComponentProps> } & LinkComponentProps & RefAttributes<HTMLAnchorElement>) {
  return <Component {...props} />;
}

/**
 * A button, or a link that looks like one.
 *
 * The distinction is not cosmetic and is not the caller's styling preference:
 * a control that *navigates* must be an `<a>`, or it loses middle-click,
 * open-in-new-tab, the status-bar URL preview, and its announcement as a link
 * to a screen reader. Marketing CTAs are overwhelmingly navigation — "Get
 * started" goes somewhere — so a button-only component pushes every landing
 * page into either nesting an anchor inside a button (invalid HTML) or
 * re-styling the whole thing by hand.
 *
 * Passing `href` selects the anchor form, and TypeScript then offers anchor
 * attributes (`target`, `rel`, `download`) and withdraws button-only ones
 * (`disabled`, `type`) — the latter being the point, since `disabled` does
 * nothing whatsoever on an anchor. Under a `LinkProvider` a link inside the site
 * goes through its router.
 *
 * ```tsx
 * <Button onClick={save}>Save</Button>
 * <Button href="/pricing" variant="primary" weight="strong" size="lg">See pricing</Button>
 * <Button variant="danger" onClick={remove}>Delete</Button>
 * <Button size="icon" aria-label="Close"><NerdIcon name="close" aria-hidden /></Button>
 * ```
 */
/**
 * Forwards its ref to whichever element it renders.
 *
 * `ButtonProps` is a union, so the ref's type is the union of both targets —
 * `HTMLButtonElement | HTMLAnchorElement`. A caller who knows which form they
 * asked for can narrow it; one who does not is told the truth, which is that it
 * depends on `href`.
 *
 * This is what `<Tooltip.Trigger render={<Button />} />` needs: Base UI's
 * composition merges props *and a ref* onto the element it is given, and a
 * component that drops the ref silently breaks positioning, focus return and
 * outside-click detection in every primitive that wraps it.
 */
export function Button({ ref, ...props }: PropsWithoutRef<ButtonProps> & RefAttributes<HTMLButtonElement | HTMLAnchorElement>) {
  const {
    children,
    variant = 'quiet',
    size: sizeProp,
    square = false,
    weight,
    className,
    labels,
    ...rest
  } = props;
  const messages = useMessages('button', buttonMessages, labels);
  const size = recipeSize(sizeProp, square);
  const RouterLink = useLinkComponent();

  // Tells an enclosing ButtonGroup what colour this button paints with, so it
  // can apply its danger rule. A no-op outside a group; the group does the dev-only check.
  const group = useContext(buttonGroupContext);
  const id = useId();
  useEffect(() => {
    if (!group) return;
    return group.register(id, BUTTON_COLOUR_ROLE[variant]);
  }, [group, id, variant]);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') checkFieldRows();
  }, []);

  const label = <span className="inline-flex items-center justify-center gap-2">{children}</span>;

  if (typeof props.href === 'string') {
    // `pending` is `never` here; taken out so a stray `undefined` is not spread.
    const {
      pending: _pending,
      pendingLabel: _pendingLabel,
      ...anchorProps
    } = rest as Omit<ButtonLinkProps, keyof ButtonOwnProps>;
    return (
      <ButtonAnchor
        component={isExternalHref(props.href) ? 'a' : RouterLink}
        data-slot="button"
        ref={ref as Ref<HTMLAnchorElement>}
        data-weight={weight}
        {...anchorProps}
        href={props.href}
        // A `target="_blank"` document can reach back through `window.opener`
        // unless told otherwise. Modern browsers imply `noopener`, but not
        // every renderer this package ships into is a modern browser, and an
        // explicit `rel` costs nothing. An explicit `rel` from the caller wins.
        rel={
          anchorProps.rel ??
          (anchorProps.target === '_blank' ? 'noopener noreferrer' : undefined)
        }
        className={button({ variant, size, asLink: true, class: className })}
      >
        {label}
      </ButtonAnchor>
    );
  }

  const {
    pending,
    pendingLabel = messages.pending,
    ...buttonProps
  } = rest as Omit<ButtonElementProps, keyof ButtonOwnProps>;
  const isPending = pending === true && !buttonProps.disabled;

  const element = (
    <button data-slot="button"
      ref={ref as Ref<HTMLButtonElement>}
      data-weight={weight}
      {...buttonProps}
      // The `disabled` attribute is what drops focus, so a pending button says
      // it is unavailable through ARIA and refuses activation here instead.
      // Enter and Space on a focused button, and Enter in a text field of its
      // form (implicit submission), all reach a button as a `click`; cancelling
      // it cancels the submit it would have sent. Base UI's Button does the
      // same under `focusableWhenDisabled`.
      aria-disabled={isPending ? true : buttonProps['aria-disabled']}
      onClick={isPending ? preventActivation : buttonProps.onClick}
      data-pending={isPending ? '' : undefined}
      className={button({ variant, size, pending: isPending, class: className })}
    >
      {isPending ? (
        <>
          {/* Transparent, not removed: it holds the width and the name. */}
          <span className="inline-flex opacity-0">{label}</span>
          <Spinner
            // Sized to the label's line box: `sm` in a small or icon button, `md` —
            // about a capital's height and a half — in the others.
            size={size === 'xs' || size === 'sm' || size.startsWith('icon') ? 'sm' : 'md'}
            accent="current"
            // The status region beside the button announces the wait. This is
            // the drawing only; a second live region inside a button, whose
            // children are presentational, would be read unreliably or twice.
            role={undefined}
            aria-hidden="true"
            className="absolute inset-0"
          />
        </>
      ) : (
        label
      )}
    </button>
  );

  if (pending === undefined) return element;

  return (
    <>
      {element}
      {/*
       * Outside the button because a button's children are presentational: a
       * live region inside one is flattened into its name. Present from the
       * first render and filled only while pending, which is what makes the
       * insertion an announcement rather than a region appearing already full.
       */}
      <span role="status" className="sr-only" data-slot="button-status">
        {isPending ? pendingLabel : ''}
      </span>
    </>
  );
}

/** Replaced by a consumer's bundler, so a production build has no check in it (see `ButtonGroup`). */
declare const process: { env: { NODE_ENV?: string } };

const BARE_IN_FIELD_ROW = '[data-field-row] > [data-slot="button"]';
let warned = false;

/**
 * Says, once and in development, why a button beside labelled fields sits too high. It looks in the
 * page, not at an `Inline`'s children, so it also finds a button drawn by another component.
 */
function checkFieldRows() {
  if (warned || !document.querySelector(BARE_IN_FIELD_ROW)) return;
  warned = true;
  console.warn(
    '[design-system] Button: a Button in an <Inline align="field"> has no label line above it, so it sits ' +
      'higher than the fields. Wrap it: <FieldAction><Button>Add</Button></FieldAction>.',
  );
}

/** A pending button's click: cancelled, so neither `onClick` nor a submit runs. */
function preventActivation(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}
