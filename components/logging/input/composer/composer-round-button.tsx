import type { ComponentProps } from 'react';
import { cn } from '@/lib/core/ui/cn';

export function ComposerRoundButton({
  className,
  ...props
}: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'relative grid size-11 shrink-0 place-items-center rounded-full bg-kallo-track bg-clip-content p-1 text-kallo-text transition-[background-color,color,scale,opacity] duration-150 enabled:hover:bg-kallo-hover focus-visible:outline-2 focus-visible:outline-kallo-text enabled:active:scale-[0.92] motion-reduce:transition-none',
        className
      )}
      {...props}
    />
  );
}
