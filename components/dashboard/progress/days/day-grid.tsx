import { useTranslations } from 'next-intl';
import { type RefObject, useState } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useRegional } from '@/hooks/regional/use-regional';
import { shiftDayKey } from '@/lib/core/date/day-key';
import {
  formatDay,
  formatMonthName,
  formatWeekday,
  formatWeekdayInitial,
} from '@/lib/core/regional/regional';
import { cn } from '@/lib/core/ui/cn';
import type {
  DayMark as Mark,
  ProgressDay,
  ProgressPage,
} from '@/lib/domain/dashboard/progress/progress';
import { moveFocus } from '../progress-focus';
import { DayMark } from './day-mark';

interface GridProps {
  page: ProgressPage;
  group?: Mark;
  picked?: ProgressDay;
  reviewing?: { date: string; ref: RefObject<HTMLButtonElement | null> };
  onDay: (day: ProgressDay, button: HTMLButtonElement) => void;
}

export function DayGrid({ page, group, picked, reviewing, onDay }: GridProps) {
  const t = useTranslations('dashboard');
  const regional = useRegional();
  const { dates, view, weeks, lead } = page;
  const [focused, setFocused] = useState<string>();
  const squares = view === 'ninetyDays';
  const tab =
    picked ??
    dates.findLast((day) => day.calories !== null || day.kg !== undefined) ??
    dates.findLast((day) => !day.future);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    shiftDayKey(page.first, i - lead)
  );

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex min-h-[214px] flex-1 items-center justify-center [container-type:size]">
        <div
          role="group"
          aria-label={t('progressView.calendar')}
          onKeyDown={(event) =>
            moveFocus(event, squares ? { across: 7 } : { down: 7 })
          }
          className={cn(
            'grid w-full max-w-[424px] text-center text-kallo-text-muted text-xs',
            squares ? 'gap-[3px]' : 'h-[min(224px,100%)] grid-cols-7',
            !squares &&
              (weeks === 6 ? '[--radius-day:14px]' : '[--radius-day:17px]')
          )}
          style={
            squares
              ? {
                  width: `min(100%, 1.25rem + (100cqh - 1.25rem) * ${weeks} / 7)`,
                  gridTemplateColumns: `1.25rem repeat(${weeks},minmax(0,1fr))`,
                }
              : { gridTemplateRows: `1.5rem repeat(${Math.max(5, weeks)},1fr)` }
          }
        >
          {weekdays.map((date, index) => (
            <span
              key={date}
              aria-hidden
              className={cn('self-center', !squares && 'pb-1')}
              style={
                squares
                  ? { gridColumn: 1, gridRow: index + 2 }
                  : { gridColumn: index + 1, gridRow: 1 }
              }
            >
              {squares
                ? formatWeekdayInitial(regional, date)
                : formatWeekday(regional, date)}
            </span>
          ))}
          {squares &&
            dates.map(({ date }, i) => {
              if (!page.months.includes(i)) return null;
              const column = Math.floor((lead + i) / 7) + 2;
              return (
                <span
                  key={date}
                  aria-hidden
                  className={cn(
                    'w-max pb-1',
                    column === weeks + 1
                      ? 'justify-self-end'
                      : 'justify-self-start'
                  )}
                  style={{ gridColumn: column, gridRow: 1 }}
                >
                  {formatMonthName(regional, Number(date.slice(5, 7)))}
                </span>
              );
            })}
          {dates.map((day, i) => {
            const { date, mark, calories } = day;
            const row = (lead + i) % 7;
            const week = Math.floor((lead + i) / 7);
            const canPick =
              !day.future && (calories !== null || day.kg !== undefined);
            const label = [
              formatDay(regional, date),
              day.isToday && t('today'),
              mark && t(`progressView.marks.${mark}`),
              day.future
                ? t('adherenceHeatmap.future')
                : calories === null
                  ? t('adherenceHeatmap.notLogged')
                  : t('adherenceHeatmap.kcal', {
                      calories: Math.round(calories),
                    }),
              day.review === 'waiting' && t('adherenceHeatmap.partial'),
              day.review === 'skipped' && t('adherenceHeatmap.skipped'),
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Tooltip key={date}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    ref={reviewing?.date === date ? reviewing.ref : undefined}
                    aria-label={label}
                    aria-disabled={!canPick}
                    aria-current={day.isToday ? 'date' : undefined}
                    aria-pressed={day.review ? undefined : picked === day}
                    aria-haspopup={day.review ? 'dialog' : undefined}
                    tabIndex={date === (focused ?? tab?.date) ? 0 : -1}
                    onFocus={() => setFocused(date)}
                    onBlur={() => setFocused(undefined)}
                    onClick={(event) => {
                      if (canPick) onDay(day, event.currentTarget);
                    }}
                    className={cn(
                      'group relative flex min-w-0 items-center justify-center rounded-md transition-opacity focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-kallo-text',
                      squares && 'aspect-square',
                      canPick ? 'cursor-pointer' : 'cursor-default',
                      group &&
                        group !== mark &&
                        'opacity-25 hover:opacity-100 focus-visible:opacity-100'
                    )}
                    style={
                      squares
                        ? { gridColumn: week + 2, gridRow: row + 2 }
                        : { gridColumn: row + 1, gridRow: week + 2 }
                    }
                  >
                    <DayMark
                      day={day}
                      picked={picked === day}
                      squares={squares}
                      joinLeft={row > 0 && dates[i - 1]?.mark === 'onTarget'}
                      joinRight={row < 6 && dates[i + 1]?.mark === 'onTarget'}
                    />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-56 text-center text-xs tabular-nums">
                  {label}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </TooltipProvider>
  );
}
