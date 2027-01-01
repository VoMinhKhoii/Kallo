'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useRegional } from '@/hooks/regional/use-regional';
import {
  formatDay,
  formatMonth,
  formatRange,
} from '@/lib/core/regional/regional';
import type { MealDateIndex } from '@/lib/domain/logging/meal-date-index';
import { TimelineCalendar } from './calendar/timeline-calendar';
import { TimelineDayRow } from './timeline-day-row';
import { buildTimelineTree } from './timeline-tree';
import {
  getSelectedMonthKey,
  getSelectedWeekKey,
  getWeekDateRange,
} from './timeline-utils';

interface TimelineSidebarProps {
  /**
   * What the timeline knows about the user's days. Days it does not list still
   * render — they are what you click to backfill — they just read quieter and
   * carry no number.
   *
   * `has(date)` and `kcal(date)` are deliberately separate questions: a day
   * can hold only a staged card and so have no total to show, and a bare
   * map conflated that with holding nothing at all.
   */
  mealDates: MealDateIndex;
  /** The daily kcal goal the calendar's rings fill toward. */
  calorieTarget: number | null;
  today: string;
  selectedDate: string;
  isPending: boolean;
  isError: boolean;
  isRetrying: boolean;
  onRetry?: () => void;
  onSelectDate: (date: string) => void;
}

export function TimelineSidebar({
  mealDates,
  calorieTarget,
  today,
  selectedDate,
  isPending,
  isError,
  isRetrying,
  onRetry,
  onSelectDate,
}: TimelineSidebarProps) {
  const t = useTranslations('logging.timelineSidebar');
  const regional = useRegional();

  const months = useMemo(
    () =>
      buildTimelineTree({
        dates: mealDates.dates,
        today,
        selectedDate,
        weekStart: regional.weekStart,
      }),
    [mealDates, selectedDate, today, regional.weekStart]
  );

  const selectedMonth = useMemo(
    () => getSelectedMonthKey(selectedDate),
    [selectedDate]
  );

  const selectedWeekKey = useMemo(
    () => getSelectedWeekKey(selectedDate, regional.weekStart),
    [selectedDate, regional.weekStart]
  );

  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(
    () => new Set([selectedMonth])
  );
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(
    () => new Set([selectedWeekKey])
  );

  // Auto-expand the month/week containing the newly selected date
  useEffect(() => {
    setExpandedMonths((prev) => new Set(prev).add(selectedMonth));
    setExpandedWeeks((prev) => new Set(prev).add(selectedWeekKey));
  }, [selectedMonth, selectedWeekKey]);

  const toggleMonth = useCallback((monthKey: string) => {
    setExpandedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthKey)) next.delete(monthKey);
      else next.add(monthKey);
      return next;
    });
  }, []);

  const toggleWeek = useCallback((weekKey: string) => {
    setExpandedWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(weekKey)) next.delete(weekKey);
      else next.add(weekKey);
      return next;
    });
  }, []);

  const hasSavedMeals = mealDates.size > 0;

  // Loading state
  if (isPending) {
    return (
      <nav
        className="hidden h-full w-72 shrink-0 flex-col overflow-hidden border-border/40 border-r py-3 pr-3 lg:flex"
        aria-label={t('navigationLabel')}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-12 rounded-lg bg-kallo-track motion-safe:animate-pulse"
              aria-busy="true"
            />
          ))}
        </div>
      </nav>
    );
  }

  return (
    <nav
      className="hidden h-full w-72 shrink-0 flex-col overflow-hidden border-border/40 border-r py-3 pr-3 lg:flex"
      aria-label={t('navigationLabel')}
    >
      {/* Outside the scroller: the tree only covers months that hold a log, so
          the way to every other month has to stay reachable however far down
          the history you have scrolled. */}
      <div className="mb-3 shrink-0">
        <TimelineCalendar
          today={today}
          selectedDate={selectedDate}
          mealDates={mealDates}
          calorieTarget={calorieTarget}
          onSelectDate={onSelectDate}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden overscroll-contain">
        {/* Error state */}
        {isError && onRetry && (
          <InlineRetry
            layout="adjacent"
            className="ml-3"
            message={t('failedToLoadDates')}
            onRetry={onRetry}
            isRetrying={isRetrying}
          />
        )}

        {/* Empty state */}
        {!isError && !hasSavedMeals && (
          <div className="ml-3 rounded-lg border border-kallo-border/40 bg-kallo-hover/30 p-3 text-center text-kallo-text-muted text-sm">
            {t('noPreviousMeals')}
          </div>
        )}

        {/* Timeline */}
        {months.map((month) => {
          const isMonthExpanded = expandedMonths.has(month.key);

          return (
            <div key={month.key} className="flex w-full flex-col gap-2">
              {/* Month header */}
              <button
                type="button"
                onClick={() => toggleMonth(month.key)}
                aria-expanded={isMonthExpanded}
                aria-controls={`month-${month.key}`}
                className="group ml-3 flex w-[calc(100%-0.75rem)] min-w-0 items-center gap-2 text-kallo-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:ring-offset-2"
              >
                <span className="min-w-0 flex-1 truncate text-left font-medium font-sans-display text-eyebrow desk:text-xs uppercase tracking-[0.04em] group-hover:font-bold">
                  {formatMonth(regional, new Date(month.year, month.month - 1))}
                </span>
                {isMonthExpanded ? (
                  <ChevronUp className="size-icon-action" aria-hidden="true" />
                ) : (
                  <ChevronDown
                    className="size-icon-action"
                    aria-hidden="true"
                  />
                )}
              </button>

              {/* Month content */}
              {isMonthExpanded && (
                <div
                  id={`month-${month.key}`}
                  className="flex w-full flex-col gap-2"
                >
                  {/* Weeks */}
                  {month.weeks.map((week) => {
                    const isWeekExpanded = expandedWeeks.has(week.key);
                    const weekRange = getWeekDateRange({
                      year: month.year,
                      month: month.month,
                      weekNumber: week.weekNumber,
                      weekStart: regional.weekStart,
                    });
                    const weekRangeLabel = formatRange(
                      regional,
                      weekRange.start,
                      weekRange.end
                    );

                    return (
                      <div key={week.key} className="w-full min-w-0">
                        {/* Week button */}
                        <button
                          type="button"
                          onClick={() => toggleWeek(week.key)}
                          aria-expanded={isWeekExpanded}
                          aria-controls={`week-${week.key}`}
                          className="group ml-3 flex w-[calc(100%-0.75rem)] min-w-0 items-center gap-2 rounded-md px-1 py-1.5 text-kallo-text desk:min-h-9.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent focus-visible:ring-offset-2"
                        >
                          <span className="flex min-w-0 flex-1 items-baseline gap-2 text-left font-sans-display tracking-tight">
                            <span className="shrink-0 font-semibold text-detail group-hover:font-bold">
                              {t('week', { number: week.weekNumber })}
                            </span>
                            <span className="min-w-0 truncate font-medium text-label desk:text-sm text-kallo-text-muted/75">
                              {weekRangeLabel}
                            </span>
                          </span>
                          {isWeekExpanded ? (
                            <ChevronUp
                              className="size-icon-small shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="size-icon-small shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        {/* Day tree */}
                        {isWeekExpanded && (
                          <div
                            id={`week-${week.key}`}
                            className="relative mt-1 ml-3 min-w-0 pl-8"
                          >
                            {/* Days list */}
                            <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
                              {week.days.map((date, index) => (
                                <TimelineDayRow
                                  key={date}
                                  date={date}
                                  label={formatDay(regional, date)}
                                  isFirst={index === 0}
                                  isLast={index === week.days.length - 1}
                                  isActive={date === selectedDate}
                                  isToday={date === today}
                                  todayLabel={t('todayLabel')}
                                  hasMeal={mealDates.has(date)}
                                  kcal={mealDates.kcal(date)}
                                  onSelectDate={onSelectDate}
                                />
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
