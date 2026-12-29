'use client';

import { type ReactNode, useEffect, useState } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export function SidebarTooltip({
  enabled,
  label,
  children,
  delayMs = 0,
}: {
  enabled: boolean;
  label: string;
  children: ReactNode;
  delayMs?: number;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled) setOpen(false);
  }, [enabled]);

  return (
    <TooltipProvider delayDuration={delayMs}>
      <Tooltip
        open={enabled && open}
        onOpenChange={(next) => setOpen(enabled && next)}
      >
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        {enabled && (
          <TooltipContent
            side="right"
            sideOffset={10}
            className="border border-kallo-border/60 bg-kallo-text font-medium font-sans-display text-[11px] text-kallo-surface tracking-tight"
          >
            {label}
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
