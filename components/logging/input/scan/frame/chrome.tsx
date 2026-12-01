'use client';

import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { ResponsiveSheetHeader } from '@/components/shared/responsive-sheet-header';
import { DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/core/ui/cn';
import { useScanOnPhone } from './shell';

/**
 * The scan dialog's frame and the parts every view shares, copied from the
 * app's own dialogs rather than drawn again: the card, Lora title and corner
 * close of `ResponsiveModal` (Log weight, Edit meal) on a computer, the app's
 * bottom sheet on a phone, and Edit meal's footer buttons.
 */

/** Edit meal's quiet action (its Cancel): bare until hovered. */
export const SCAN_BARE =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-kallo-text-muted text-sm transition-colors hover:bg-kallo-hover/50 hover:text-kallo-text disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-icon-inline';

/** Edit meal's one filled action (its Save), in the umber primary. */
export const SCAN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-kallo-btn px-4 py-2 font-medium text-kallo-btn-ink text-sm transition-colors hover:bg-kallo-btn-hover disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-icon-inline';

/**
 * A view's title, the muted line under it and the close — the dialog's
 * editorial header (Lora title, × in the corner) on a computer; the sheet
 * header (close on the left, centred title) on a phone.
 */
export function ScanHeader({
  title,
  subtitle,
  closeLabel,
  closeDisabled = false,
  onClose,
}: {
  title: string;
  subtitle?: string | null;
  closeLabel: string;
  closeDisabled?: boolean;
  onClose: () => void;
}) {
  const phone = useScanOnPhone();
  if (phone) {
    return (
      <div className="shrink-0">
        <ResponsiveSheetHeader
          title={title}
          closeLabel={closeLabel}
          closeDisabled={closeDisabled}
          onClose={onClose}
        />
        {subtitle && (
          <p className="-mt-2 px-4 pb-1 text-center text-[13px] text-kallo-text-muted">
            {subtitle}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="relative shrink-0 px-[22px] pt-5">
      <DialogTitle className={cn(dialogShell.title, 'line-clamp-2 pr-8')}>
        {title}
      </DialogTitle>
      {subtitle && (
        <p className={cn(dialogShell.description, 'mt-0.5 pr-8')}>{subtitle}</p>
      )}
      <button
        type="button"
        aria-label={closeLabel}
        disabled={closeDisabled}
        onClick={onClose}
        className="absolute top-4 right-4 rounded-xs text-kallo-text opacity-70 transition-opacity hover:opacity-100 disabled:pointer-events-none disabled:opacity-30"
      >
        <X className="size-icon-inline" />
      </button>
    </div>
  );
}

/** A view's content: the one part that scrolls. */
export function ScanBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const phone = useScanOnPhone();
  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-contain',
        phone ? 'px-4 pt-2' : 'px-[22px] pt-4',
        className
      )}
    >
      {children}
    </div>
  );
}

/** The row of actions under a view, 16px clear of what is above it. */
export function ScanFooter({ children }: { children: ReactNode }) {
  const phone = useScanOnPhone();
  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-1 pt-4',
        phone
          ? 'px-4 pb-[max(env(safe-area-inset-bottom),1rem)]'
          : 'px-[22px] pb-[18px]'
      )}
    >
      {children}
    </div>
  );
}
