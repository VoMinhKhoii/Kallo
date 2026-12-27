'use client';

import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import type { MouseEvent, ReactNode, RefObject } from 'react';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/core/ui/cn';

interface ConfirmDialogProps {
  /** The control that opens it. Omit when `open` is driven by the caller. */
  trigger?: ReactNode;
  returnFocusRef?: RefObject<HTMLElement | null>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onDecline?: () => void;
  /** `destructive` fills the action in error red — for a step that deletes. */
  tone?: 'default' | 'destructive';
  /**
   * The caller's work is in flight: the action is disabled, and the dialog
   * can't be dismissed (Cancel, Escape), since closing can't stop the work.
   */
  pending?: boolean;
  /** Disables the action until the caller's own check passes. */
  confirmDisabled?: boolean;
  /** Extra content between the description and the buttons (a typed check). */
  children?: ReactNode;
  /**
   * Runs on the action. The dialog closes after it unless the handler calls
   * `event.preventDefault()` — how a caller keeps it open until its mutation
   * settles.
   */
  onConfirm: (event: MouseEvent<HTMLButtonElement>) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * The app's one "are you sure?". Its card and title come from `dialogShell`,
 * the same as `ResponsiveModal` (Log weight), so every dialog matches — with
 * the answer as the only filled button (umber, or error red when it deletes)
 * and Cancel as bare text that only takes a wash on hover.
 */
export function ConfirmDialog({
  trigger,
  returnFocusRef,
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onDecline,
  tone = 'default',
  pending = false,
  confirmDisabled = false,
  onConfirm,
  onCloseAutoFocus,
  children,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? (
        <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      ) : null}
      <div
        role="presentation"
        className="contents"
        onClick={(event) => {
          if (!onDecline || pending || !(event.target instanceof Element))
            return;
          if (event.target.matches('[data-slot=alert-dialog-overlay]'))
            onOpenChange?.(false);
        }}
      >
        <AlertDialogContent
          className={cn(
            dialogShell.card,
            'wrap-anywhere max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-[22px] has-[>fieldset]:grid-rows-[auto_1fr_auto] sm:max-w-md'
          )}
          onEscapeKeyDown={(event) => {
            if (pending) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            onCloseAutoFocus?.(event);
            if (event.defaultPrevented || !returnFocusRef?.current) return;
            event.preventDefault();
            returnFocusRef.current.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className={dialogShell.title}>
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription
              className={cn(dialogShell.description, 'leading-relaxed')}
            >
              {description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {children}
          <AlertDialogFooter>
            {/* The Radix parts wrap OUR Button, not the other way round. The
                kit's AlertDialogAction/Cancel put Button outside a Slot, which
                joins class strings without merging them — so `bg-primary` and
                `bg-kallo-error` both landed and CSS order picked umber. Here
                the overrides go through Button's own `cn` and the last wins. */}
            <AlertDialogPrimitive.Cancel asChild>
              <Button
                variant="ghost"
                disabled={pending}
                onClick={onDecline}
                className="rounded-xl font-sans-display hover:bg-kallo-hover hover:text-kallo-text dark:hover:bg-kallo-hover"
              >
                {cancelLabel}
              </Button>
            </AlertDialogPrimitive.Cancel>
            <AlertDialogPrimitive.Action asChild>
              <Button
                disabled={pending || confirmDisabled}
                className={cn(
                  'h-auto min-h-9 shrink whitespace-normal rounded-xl py-1.5 font-sans-display',
                  tone === 'destructive' &&
                    'bg-kallo-error-fill text-white hover:bg-kallo-error-fill/90'
                )}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialogPrimitive.Action>
          </AlertDialogFooter>
        </AlertDialogContent>
      </div>
    </AlertDialog>
  );
}
