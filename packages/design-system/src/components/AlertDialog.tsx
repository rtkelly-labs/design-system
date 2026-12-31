'use client';

import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { cn } from '../lib/recipe';
import { usePortalThemeAttribute } from './portalTheme';
import { dialogSurface } from './dialogSurface';
import { Button } from './Button';
import { ButtonGroup } from './ButtonGroup';
import { useMessages } from './LocaleProvider';
import { alertDialog as alertDialogMessages } from '../messages/en/controls';
import type { Labels } from '../messages/messages';

export interface AlertDialogProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children' | 'className'> {
  /** Whether the dialog is open. Controlled: the caller owns the state. */
  open: boolean;
  /**
   * Called with `false` on dismissal: Escape, or the cancel control. Never a
   * backdrop click. A state setter fits as it is.
   */
  onOpenChange: (open: boolean) => void;
  /** The destructive action. Called instead of, not as well as, `onOpenChange`. */
  onConfirm: () => void;
  /** The question being asked, which is also the dialog’s accessible name. */
  title: string;
  /**
   * What the action does, and what it costs. Short: this is wired as the
   * dialog's accessible description, so a screen reader reads it immediately
   * after the title.
   */
  children: ReactNode;
  /** The confirming button. The `confirm` message when left out; name the action instead, as in `Delete domain`. */
  confirmLabel?: string;
  /** The button that backs out. The `cancel` message when left out. */
  cancelLabel?: string;
  /**
   * Replaces the cancel/confirm pair outright, for the rare confirmation with
   * a third option. Supplying it means owning dismissal — nothing else in the
   * dialog closes it.
   */
  footer?: ReactNode;
  /** Added to the dialog itself. A `max-w-*` here wins over its own. */
  className?: string;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'alertDialog'>;
}

/**
 * A destructive-action confirmation, on Base UI's `alert-dialog`.
 *
 * ## Why this is not `Modal` with different buttons
 *
 * The difference is the dismissal contract, and it is the whole point.
 * `AlertDialog` cannot be dismissed by clicking outside it: Base UI's
 * `AlertDialog.Root` omits `disablePointerDismissal` from its props
 * altogether, because the answer is never "yes". A confirmation you can
 * dismiss with a stray click is a confirmation that has not confirmed
 * anything, and shipping `Modal` without this is how a delete dialog ends up
 * backdrop-dismissible by default.
 *
 * Escape still closes it. That is deliberate and not a contradiction: Escape
 * is deliberate, unambiguous and always means *cancel*, and removing it would
 * trap a keyboard user in the dialog.
 *
 * It renders `role="alertdialog"` rather than `role="dialog"`, which is what
 * tells a screen reader to announce the whole surface rather than just its
 * name — the reason the description below is wired rather than decorative.
 *
 * ## The cancel control is the close control
 *
 * There is no `×`. A confirmation asks a question with two answers and both
 * are buttons; adding a third dismissal affordance in the corner makes the
 * safe answer ambiguous. Cancel is `AlertDialog.Close`, so it is also what a
 * touch screen reader finds when it looks for the way out.
 */
export const AlertDialog = forwardRef<HTMLDivElement, AlertDialogProps>(function AlertDialog(
  {
    open,
    onOpenChange,
    onConfirm,
    title,
    children,
    confirmLabel,
    cancelLabel,
    footer,
    className,
    labels,
    ...props
  },
  ref,
) {
  const messages = useMessages('alertDialog', alertDialogMessages, labels);
  const slots = dialogSurface();

  const portalTheme = usePortalThemeAttribute();
  return (
    <BaseAlertDialog.Root
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
    >
      <BaseAlertDialog.Portal {...portalTheme}>
        <BaseAlertDialog.Backdrop
          data-slot="alert-dialog-backdrop"
          className={slots.backdrop()}
        />
        <BaseAlertDialog.Viewport
          data-slot="alert-dialog-viewport"
          className={slots.viewport()}
        >
          <BaseAlertDialog.Popup
            ref={ref}
            data-slot="alert-dialog"
            data-framed=""
            // Narrower than `Modal`'s `max-w-lg`: a confirmation is one
            // sentence and two buttons, and a wide one reads as a workflow the
            // reader is expected to study rather than a question to answer.
            className={cn(slots.popup(), 'max-w-md', className)}
            {...props}
          >
            <div data-slot="alert-dialog-header" className={slots.header()}>
              <BaseAlertDialog.Title
                data-slot="alert-dialog-title"
                className={slots.title()}
                render={<h3>{title}</h3>}
              />
            </div>

            <BaseAlertDialog.Description
              data-slot="alert-dialog-body"
              className={slots.body()}
              // A `div`, not Base UI's default `p`: the body takes arbitrary
              // nodes, and a block element inside a paragraph is invalid HTML
              // that the parser silently repairs by closing the paragraph
              // early — which would leave the description pointing at nothing.
              render={<div />}
            >
              {children}
            </BaseAlertDialog.Description>

            <ButtonGroup data-slot="alert-dialog-footer" controlSize="sm" className={slots.footer()}>
              {footer || (
                <>
                  {/*
                    * The label goes on the render element rather than on
                    * `Close`: `Button`'s props are a union whose link arm
                    * requires `children` and `href`, so an empty `<Button />`
                    * does not typecheck even though Base UI would fill it in.
                    */}
                  <BaseAlertDialog.Close
                    render={
                      <Button variant="quiet">
                        {cancelLabel ?? messages.cancel}
                      </Button>
                    }
                  />
                  <Button onClick={onConfirm} variant="danger">
                    {confirmLabel ?? messages.confirm}
                  </Button>
                </>
              )}
            </ButtonGroup>
          </BaseAlertDialog.Popup>
        </BaseAlertDialog.Viewport>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
});
