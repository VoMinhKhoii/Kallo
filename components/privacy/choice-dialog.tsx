'use client';

import type { ReactNode } from 'react';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/core/ui/cn';

export const choiceButton =
  'h-auto min-h-11 whitespace-normal rounded-xl font-sans-display';

interface ChoiceDialogProps {
  open: boolean;
  busy: boolean;
  onDismiss: () => void;
  title: string;
  lead?: string;
  body: string;
  note: string;
  link?: ReactNode;
  error?: string;
  children: ReactNode;
}

export function ChoiceDialog({
  open,
  busy,
  onDismiss,
  title,
  lead,
  body,
  note,
  link,
  error,
  children,
}: ChoiceDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onDismiss();
      }}
    >
      <AlertDialogContent
        className={cn(
          dialogShell.card,
          'max-h-[90dvh] gap-5 overflow-y-auto p-[22px] sm:max-w-md'
        )}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <div className="grid gap-2 text-left">
          <AlertDialogTitle className={cn(dialogShell.title, 'break-words')}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 font-sans-display text-[14px] text-kallo-text leading-relaxed">
              {lead && <p>{lead}</p>}
              <p>{body}</p>
              <p className="text-kallo-text-muted">{note}</p>
            </div>
          </AlertDialogDescription>
          {link}
        </div>
        {error && (
          <p role="alert" className={dialogShell.error}>
            {error}
          </p>
        )}
        {children}
      </AlertDialogContent>
    </AlertDialog>
  );
}
