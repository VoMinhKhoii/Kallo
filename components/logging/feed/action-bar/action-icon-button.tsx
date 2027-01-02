'use client';

import { Loader2 } from 'lucide-react';
import type * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/core/ui/cn';

interface ActionIconButtonProps {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  active?: boolean;
  danger?: boolean;
  /** In-flight state — swaps the icon for a spinner (mirrors mobile). */
  pending?: boolean;
  disabled?: boolean;
  'aria-expanded'?: boolean;
  'aria-pressed'?: boolean;
}

export function ActionIconButton({
  icon: Icon,
  label,
  active = false,
  danger = false,
  pending = false,
  className,
  ...props
}: ActionIconButtonProps & React.ComponentPropsWithRef<'button'>) {
  const IconComponent = Icon as React.ComponentType<{ className?: string }>;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            className={cn(
              'group/action size-11 rounded-none text-kallo-text-muted hover:bg-transparent hover:text-kallo-text focus-visible:ring-0 dark:hover:bg-transparent',
              danger && 'hover:text-kallo-danger',
              active && 'text-kallo-text',
              className
            )}
            {...props}
          >
            <span
              className={cn(
                'grid size-8 place-items-center rounded-full transition-colors group-focus-visible/action:ring-2 group-focus-visible/action:ring-kallo-accent',
                active
                  ? 'bg-kallo-hover'
                  : danger
                    ? 'group-hover/action:bg-kallo-danger/10'
                    : 'group-hover/action:bg-kallo-hover/60 group-active/action:bg-kallo-hover'
              )}
            >
              {pending ? (
                <Loader2 className="size-icon-small animate-spin" />
              ) : (
                <IconComponent className="size-icon-action" />
              )}
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent className="rounded-md bg-kallo-text font-sans-display text-kallo-surface text-xs">
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
