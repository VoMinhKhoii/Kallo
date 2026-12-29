import type { ReactNode } from 'react';

interface TimeDividerProps {
  timeLabel: string;
  children?: ReactNode;
}

export function TimeDivider({ timeLabel, children }: TimeDividerProps) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <div className="h-px flex-1 bg-kallo-border/60" />
      <div className="flex items-center gap-3 font-sans-display text-kallo-text-muted text-sm leading-tight">
        <span className="tabular-nums">{timeLabel}</span>
        {children}
      </div>
      <div className="h-px flex-1 bg-kallo-border/60" />
    </div>
  );
}
