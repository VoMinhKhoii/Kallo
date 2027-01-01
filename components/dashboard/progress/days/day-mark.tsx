import { cn } from '@/lib/core/ui/cn';
import type {
  DayMark as Mark,
  ProgressDay,
} from '@/lib/domain/dashboard/progress/progress';

const COLORS = {
  onTarget: 'bg-kallo-heatmap-on-target',
  under: 'bg-kallo-heatmap-on-target/30',
  over: 'bg-kallo-heatmap-far',
};

export function Swatch({ mark, squares }: { mark: Mark; squares: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'shrink-0',
        COLORS[mark],
        squares
          ? 'size-3 rounded-sm'
          : mark === 'over'
            ? 'size-1.5 rounded-full'
            : 'size-3 rounded-full'
      )}
    />
  );
}

interface DayMarkProps {
  day: ProgressDay;
  squares: boolean;
  picked: boolean;
  joinLeft: boolean;
  joinRight: boolean;
}

export function DayMark({
  day,
  squares,
  picked,
  joinLeft,
  joinRight,
}: DayMarkProps) {
  const { mark, isToday, future } = day;
  if (squares) {
    return (
      <span
        aria-hidden
        className={cn(
          'block transition-shadow group-hover:ring-1 group-hover:ring-kallo-text',
          isToday || mark
            ? 'size-full rounded-[22%]'
            : 'size-[5px] rounded-sm bg-kallo-text/20',
          isToday ? 'bg-kallo-text' : mark && COLORS[mark],
          picked && 'ring-2 ring-kallo-text ring-offset-1 ring-offset-card'
        )}
      />
    );
  }
  return (
    <>
      {mark === 'onTarget' && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-y-[calc(50%-var(--radius-day))] bg-kallo-heatmap-on-target',
            joinLeft
              ? 'left-0'
              : 'left-[calc(50%-var(--radius-day))] rounded-l-full',
            joinRight
              ? 'right-0'
              : 'right-[calc(50%-var(--radius-day))] rounded-r-full'
          )}
        />
      )}
      <span
        aria-hidden
        className={cn(
          'relative flex size-[calc(2*var(--radius-day))] items-center justify-center rounded-full text-sm tabular-nums group-hover:ring-1 group-hover:ring-kallo-text/60',
          isToday
            ? 'bg-kallo-text text-card'
            : mark
              ? 'text-kallo-text'
              : 'text-kallo-text-muted',
          mark === 'onTarget' && 'dark:text-kallo-surface',
          mark === 'under' && COLORS.under,
          future && 'opacity-50',
          picked &&
            (isToday
              ? 'ring-2 ring-kallo-text ring-offset-2 ring-offset-card'
              : 'ring-2 ring-kallo-text ring-inset')
        )}
      >
        {Number(day.date.slice(-2))}
        {mark === 'over' && (
          <span className="absolute bottom-0 size-1.5 rounded-full bg-kallo-heatmap-far" />
        )}
      </span>
    </>
  );
}
