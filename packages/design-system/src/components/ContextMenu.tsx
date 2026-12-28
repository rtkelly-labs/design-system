'use client';

import { forwardRef } from 'react';
import type { HTMLAttributes, ReactElement, ReactNode, SyntheticEvent } from 'react';
import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu';
import { usePortalThemeAttribute } from './portalTheme';
import { menuSurface } from './floatingSurface';

export interface ContextMenuProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'> {
  /** What the menu is about, and the area that opens it: one element that forwards its ref, such as a row or a card. */
  trigger: ReactElement;
  /** What the menu holds: "Actions for api-gateway". Its accessible name, since an area has none to give it. */
  label: string;
  /** `MenuItem`, `MenuRadioGroup` and `MenuSeparator`, in order. */
  children: ReactNode;
  /** Leave the area to the browser's own menu. */
  disabled?: boolean;
  /** Called with the next open state, whatever caused the change. */
  onOpenChange?: (open: boolean) => void;
  /** Merged into the popup's classes. */
  className?: string;
}

// What the browser's menu is for: paste, spelling, undo.
const TYPED_IN = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

type Preventable = SyntheticEvent & { preventBaseUIHandler: () => void };

/**
 * A field keeps the browser's menu. Base UI also cancels the browser's from a
 * listener on the document, so the event has to stop short of it, and React
 * itself may be listening on the document.
 */
function leaveFieldsAlone(event: Preventable) {
  if (!(event.target instanceof Element) || !event.target.closest(TYPED_IN)) return;
  event.preventBaseUIHandler();
  event.stopPropagation();
  event.nativeEvent.stopImmediatePropagation();
}

/**
 * A `Menu` for the thing under the pointer, opened by a right click, a long
 * press, or the keyboard's menu key (Shift and F10) with focus inside it.
 *
 * Nothing on the screen says it is there, so it is a shortcut: every action in
 * it must also be somewhere that can be seen, such as a `Menu` in the row. It
 * takes the place of the browser's menu, with its "open in a new tab" and
 * "copy", so give it to things that are worked on rather than read. A field
 * inside keeps the browser's.
 *
 * Areas can be nested, and the innermost one opens. The items are `Menu`'s, and
 * so is the keyboard.
 *
 * @example
 * ```tsx
 * <ContextMenu label="Actions for api-gateway" trigger={<TableRow>…</TableRow>}>
 *   <MenuItem onClick={restart}>Restart</MenuItem>
 *   <MenuSeparator />
 *   <MenuItem intent="danger" onClick={remove}>Delete</MenuItem>
 * </ContextMenu>
 * ```
 */
export const ContextMenu = forwardRef<HTMLDivElement, ContextMenuProps>(function ContextMenu(
  { trigger, label, children, disabled = false, onOpenChange, className, ...props },
  ref,
) {
  const styles = menuSurface();
  const portalTheme = usePortalThemeAttribute();
  return (
    <BaseContextMenu.Root disabled={disabled} onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}>
      <BaseContextMenu.Trigger render={trigger} onContextMenu={leaveFieldsAlone} onTouchStart={leaveFieldsAlone} />
      <BaseContextMenu.Portal>
        <BaseContextMenu.Positioner {...portalTheme} collisionPadding={8} data-slot="context-menu-positioner" className={styles.positioner()}>
          <BaseContextMenu.Popup ref={ref} aria-label={label} data-slot="context-menu" className={styles.popup({ class: className })} {...props}>
            {children}
          </BaseContextMenu.Popup>
        </BaseContextMenu.Positioner>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  );
});
