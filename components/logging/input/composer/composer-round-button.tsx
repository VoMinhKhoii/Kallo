import type { ComponentProps } from 'react';
import { cn } from '@/lib/core/ui/cn';

export function ComposerRoundButton({
  className,
  quiet = false,
  ...props
}: ComponentProps<'button'> & { quiet?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'relative grid size-11 shrink-0 place-items-center rounded-full bg-clip-content p-1 transition-[background-color,color,scale,opacity] duration-150 enabled:hover:bg-kallo-hover focus-visible:outline-2 focus-visible:outline-kallo-text motion-reduce:transition-none',
        quiet
          ? 'bg-transparent text-kallo-text-soft enabled:hover:text-kallo-text focus-visible:bg-kallo-hover focus-visible:-outline-offset-4 enabled:active:bg-kallo-hover motion-safe:enabled:active:[&>svg]:scale-[0.92]'
          : 'bg-kallo-track text-kallo-text enabled:active:scale-[0.92]',
        className
      )}
      {...props}
    />
  );
}
