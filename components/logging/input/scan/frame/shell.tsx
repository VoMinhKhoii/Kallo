'use client';

import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
} from 'react';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { ResponsiveSheet } from '@/components/shared/responsive-sheet';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useIsMobile } from '@/hooks/ui/use-mobile';
import { cn } from '@/lib/core/ui/cn';

const PhoneContext = createContext(false);

/** True inside the phone's bottom sheet. */
export function useScanOnPhone() {
  return useContext(PhoneContext);
}

/**
 * A dialog on a computer, the bottom sheet on a phone. Its width is the
 * content's: `ScanMorph` sets it, 448px while scanning and wider once a scan
 * has a result to stand beside.
 */
export function ScanShell({
  contentRef,
  open,
  title,
  dismissible,
  onDismiss,
  onEscape,
  children,
}: {
  contentRef?: RefObject<HTMLDivElement | null>;
  open: boolean;
  /** The accessible name of the phone sheet; the dialog's is its header. */
  title: string;
  /** False while a save is in flight: it would still land server-side. */
  dismissible: boolean;
  onDismiss: () => void;
  /** Escape takes this step back instead of closing (desktop: a phone's sheet
   *  has no hardware Escape to speak of). */
  onEscape?: () => void;
  children: ReactNode;
}) {
  const phone = useIsMobile();
  if (phone) {
    return (
      <ResponsiveSheet
        open={open}
        onOpenChange={(next) => !next && onDismiss()}
        dismissible={dismissible}
        title={title}
      >
        <PhoneContext.Provider value>{children}</PhoneContext.Provider>
      </ResponsiveSheet>
    );
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && dismissible) onDismiss();
      }}
    >
      <DialogContent
        ref={contentRef}
        data-scan-dialog=""
        aria-describedby={undefined}
        showCloseButton={false}
        // Radix hears Escape on the document before the focused field does,
        // so a step back has to be taken here, not in the field.
        onEscapeKeyDown={(event) => {
          if (!onEscape) return;
          event.preventDefault();
          onEscape();
        }}
        className={cn(
          'block w-auto max-w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-2rem)]',
          dialogShell.card
        )}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
