import type { CSSProperties } from 'react';
import { cn } from '@/lib/core/ui/cn';

export function Bone({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('late-bone block rounded-full bg-kallo-track', className)}
      style={style}
    />
  );
}

export function LegendBones({
  kcal,
  className,
}: {
  kcal?: 'leading' | 'trailing';
  className?: string;
}) {
  const figure = <Bone className="h-[11px] w-16" />;
  return (
    <span
      className={cn(
        'flex items-center',
        kcal ? 'justify-between' : 'justify-evenly',
        className
      )}
    >
      {kcal === 'leading' && figure}
      {[0, 1, 2].map((item) => (
        <Bone className="h-[9px] w-11" key={item} />
      ))}
      {kcal === 'trailing' && figure}
    </span>
  );
}
