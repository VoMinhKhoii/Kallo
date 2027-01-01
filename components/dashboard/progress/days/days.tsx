import { ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { AwaitingDayDialog } from '@/components/dashboard/heatmap-day/awaiting-day-dialog';
import { cn } from '@/lib/core/ui/cn';
import type {
  DayMark,
  ProgressDay,
  ProgressPage,
} from '@/lib/domain/dashboard/progress/progress';
import { type DaySelection, ProgressFigure } from '../progress-figure';
import { DayGrid } from './day-grid';
import { Swatch } from './day-mark';

interface DaysProps extends DaySelection {
  page: ProgressPage;
  userId: string;
  group?: DayMark;
  onGroup: (mark: DayMark) => void;
}

export function Days({
  page,
  userId,
  picked,
  onPick,
  group,
  onGroup,
}: DaysProps) {
  const locale = useLocale();
  const t = useTranslations('dashboard.progressView');
  const opener = useRef<HTMLElement>(null);
  const reviewCell = useRef<HTMLButtonElement>(null);
  const [queue, setQueue] = useState<ProgressDay[]>([]);
  const [open, setOpen] = useState(false);
  const review = (button: HTMLButtonElement, days: ProgressDay[]) => {
    onPick();
    opener.current = button;
    setQueue(days);
    setOpen(true);
  };
  const day = queue[0];
  const mark = group ?? 'onTarget';
  const count = page.counts[mark];
  const waiting = page.waiting.length;
  return (
    <>
      <ProgressFigure
        value={
          picked
            ? picked.calories === null
              ? '—'
              : Math.round(picked.calories).toLocaleString(locale)
            : String(count)
        }
        unit={picked ? 'kcal' : t(`counts.${mark}`, { count })}
        picked={picked}
        onPick={onPick}
      >
        {waiting > 0 && (
          <button
            type="button"
            onClick={(event) => review(event.currentTarget, page.waiting)}
            aria-haspopup="dialog"
            className="flex min-h-9 items-center gap-1 rounded-xl px-1 text-right font-medium text-kallo-text text-xs hover:bg-kallo-hover focus-visible:outline-kallo-accent"
          >
            {t('toConfirm', { count: waiting })}
            <ChevronRight
              aria-hidden
              className="size-icon-small shrink-0 text-kallo-text-muted"
            />
          </button>
        )}
      </ProgressFigure>
      <DayGrid
        page={page}
        picked={picked}
        group={group}
        reviewing={day && { date: day.date, ref: reviewCell }}
        onDay={(day, button) =>
          day.review ? review(button, [day]) : onPick(day.date)
        }
      />
      <div className="-mx-1 flex flex-wrap items-center justify-center gap-x-1 text-xs">
        {(['onTarget', 'under', 'over'] as const).map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={item === group}
            onClick={() => onGroup(item)}
            className={cn(
              'flex min-h-9 items-center gap-1.5 rounded-lg px-2 hover:bg-kallo-hover focus-visible:outline-kallo-accent',
              group === item || picked?.mark === item
                ? 'font-medium text-kallo-text'
                : 'text-kallo-text-muted',
              group === item && 'bg-kallo-hover'
            )}
          >
            <Swatch mark={item} squares={page.view === 'ninetyDays'} />
            {t(`marks.${item}`)}
          </button>
        ))}
      </div>
      {day && (
        <AwaitingDayDialog
          open={open}
          onOpenChange={setOpen}
          onReviewed={() => {
            const rest = queue
              .slice(1)
              .filter((next) => page.waiting.some((d) => d.date === next.date));
            if (rest.length) {
              setQueue(rest);
            } else {
              opener.current = reviewCell.current ?? opener.current;
              setOpen(false);
            }
          }}
          returnFocusRef={opener}
          userId={userId}
          date={day.date}
          calories={day.calories ?? 0}
          skipped={day.review === 'skipped'}
        />
      )}
    </>
  );
}
