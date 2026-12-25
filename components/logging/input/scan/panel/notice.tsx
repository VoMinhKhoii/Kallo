'use client';

import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { cn } from '@/lib/core/ui/cn';

export function ScanNoticeLine({
  id,
  text,
  tone,
  className,
}: {
  id?: string;
  text: string;
  tone: 'error' | 'neutral';
  className?: string;
}) {
  return tone === 'error' ? (
    <p id={id} role="alert" className={cn(dialogShell.error, className)}>
      {text}
    </p>
  ) : (
    <p
      id={id}
      role="status"
      className={cn(dialogShell.description, 'text-left', className)}
    >
      {text}
    </p>
  );
}
