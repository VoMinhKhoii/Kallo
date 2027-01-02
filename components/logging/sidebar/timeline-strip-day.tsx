import { useMemo } from 'react';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatFullDay, formatWeekday } from '@/lib/core/regional/regional';
import { cn } from '@/lib/core/ui/cn';
import { dateStringToDate } from './timeline-utils';

export function TimelineStripDay({
  date,
  today,
  selectedDate,
  hasMeal,
  isVisible,
  labels,
  onSelect,
}: {
  date: string;
  today: string;
  selectedDate: string;
  hasMeal: boolean;
  isVisible: boolean;
  labels: {
    hasMeal: string;
    selectedDate: string;
    today: string;
  };
  onSelect: (date: string) => void;
}) {
  const regional = useRegional();
  const dateObj = useMemo(() => dateStringToDate(date), [date]);
  const isToday = date === today;
  const isSelected = date === selectedDate;
  const isFuture = date > today;

  const dayName = formatWeekday(regional, date);
  const accessibleDateLabel = useMemo(() => {
    const parts = [formatFullDay(regional, date)];

    if (isToday) parts.push(labels.today);
    if (isSelected) parts.push(labels.selectedDate);
    if (hasMeal) parts.push(labels.hasMeal);

    return parts.join(', ');
  }, [date, hasMeal, isSelected, isToday, labels, regional]);
  const dayNum = dateObj.getDate();

  return (
    <button
      type="button"
      onClick={() => onSelect(date)}
      disabled={isFuture}
      className={cn(
        'flex min-h-11 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 overflow-hidden rounded-[0.9rem] px-0.5 py-1 transition-[background-color,color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:ring-offset-1 active:scale-[0.97] disabled:pointer-events-none disabled:text-kallo-stone/50 motion-reduce:transition-none',
        isSelected
          ? 'bg-kallo-hover font-semibold text-kallo-text'
          : 'text-kallo-text-muted hover:bg-kallo-hover/40',
        isToday && !isSelected && 'bg-kallo-hover text-kallo-text'
      )}
      aria-label={accessibleDateLabel}
      aria-current={isSelected ? 'date' : undefined}
      tabIndex={isVisible ? undefined : -1}
    >
      <span className="font-semibold text-eyebrow desk:text-xs uppercase leading-none tracking-tight">
        {dayName}
      </span>
      <span className="font-semibold text-detail leading-none">{dayNum}</span>
      {isFuture ? (
        <span className="h-1.5 w-1.5" aria-hidden="true" />
      ) : hasMeal ? (
        <span
          aria-hidden="true"
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            isSelected ? 'bg-kallo-surface/70' : 'bg-kallo-accent'
          )}
        />
      ) : (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full border border-kallo-border/40"
        />
      )}
    </button>
  );
}
