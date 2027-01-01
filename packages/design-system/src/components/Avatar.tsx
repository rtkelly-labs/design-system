'use client';

import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import type { RefAttributes } from 'react';
import { cn } from '../lib/recipe';
import { accentVar } from '../lib/theme';
import type { AccentToken } from '../lib/theme';
import { useMessages } from './LocaleProvider';
import { avatar as avatarMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';
import type React from 'react';

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Image URL. The initials show until it loads, and stay if it cannot. */
  src?: string;
  /**
   * What the image shows: pass the person or thing it stands for. The image is `Avatar` without it. With no
   * `fallback`, it is also what a screen reader is told while there is no image.
   */
  alt?: string;
  /** Initials drawn when there is no image. Without them the square is empty. */
  fallback?: string;
  /** `sm` is 32px square, `md` 44px and `lg` 56px. */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Which accent draws the ring and the offset shadow.
   *
   * Roles only: `primary`, `secondary`, `tertiary`, `quiet`, and the four
   * intents. The hue names this used to accept are gone.
   *
   * The hue names also mislead now that `palette` exists. On `sketch`,
   * `accent="primary"` renders `#1450d7` — blue — because it was never asking for
   * cyan, it was asking for the primary accent. Use the role.
   */
  accent?: AccentToken;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'avatar'>;
}

/**
 * An avatar, on Base UI's `avatar`.
 *
 * The part that matters is the failure path: this rendered a bare `<img src>`
 * with no `onError`, so a URL that 404s showed the browser's broken-image glyph
 * rather than the initials — the one state a fallback exists for, and the one
 * that was never reached. `Avatar.Image` only renders once the image has
 * actually loaded, and `Avatar.Fallback` covers every other case, including the
 * moment before it does.
 */
export function Avatar({
  ref,
  src,
  alt,
  fallback,
  size = 'md',
  accent = 'primary',
  labels,
  /** Merged into the root's classes. */
  className = '',
  style,
  ...props
}: AvatarProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('avatar', avatarMessages, labels);
  const getSizePx = () => {
    switch (size) {
      case 'sm': return '32px';
      case 'lg': return '56px';
      default: return '44px';
    }
  };

  // `accentVar` owns the resolution. Duplicating it here as a switch is how the
  // two drifted before: a role added to the token layer rendered as `primary`
  // in this component and nowhere else, silently.
  const accentColor = accentVar(accent);

  const sizePx = getSizePx();

  return (
    <BaseAvatar.Root
      /*
       * The *function* form of `render`, as `Input` uses for `Field.Control`.
       * Base UI's root is typed to a `span`; `AvatarProps extends
       * HTMLAttributes<HTMLDivElement>` is the published type. Spreading
       * div-typed props through the element form is a type error rather than a
       * cosmetic one, and changing the published type to match a library's
       * default element is the tail wagging the dog.
       */
      render={(rootProps) => (
        <div
          {...rootProps}
          {...props}
          ref={ref}
          data-slot="avatar"
          // The accent offset is the strong drawing, behind `strong:` (DESIGN.md §6): a bare
          // avatar is its ring alone. The accent is a runtime value, so it travels as a
          // custom property the class reads.
          className={cn('border border-edge-default', className)}
          style={{
            ['--avatar-accent' as string]: accentColor,
            width: sizePx,
            height: sizePx,
            backgroundColor: 'var(--ds-surface-base)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            boxSizing: 'border-box',
            ...style,
          }}
        />
      )}
    >
      {src && (
        <BaseAvatar.Image
          src={src}
          alt={alt ?? messages.alt}
          data-slot="avatar-image"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      )}
      {fallback ? (
        <BaseAvatar.Fallback
          data-slot="avatar-fallback"
          style={{
            fontFamily: 'var(--ds-font-display)',
            fontWeight: 800,
            fontSize: size === 'sm' ? 'var(--ds-type-caption)' : size === 'lg' ? '1.2rem' : '0.95rem',
            color: accentColor,
          }}
        >
          {fallback}
        </BaseAvatar.Fallback>
      ) : alt ? (
        // Nobody is named by default: with no initials the square is empty, and says what it stands for.
        <BaseAvatar.Fallback data-slot="avatar-fallback" className="sr-only">{alt}</BaseAvatar.Fallback>
      ) : null}
    </BaseAvatar.Root>
  );
}
