'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { FeedArea } from '@/components/logging/feed/feed-area';
import {
  MobileTimelinePicker,
  type MobileTimelinePickerProps,
} from '@/components/logging/sidebar/mobile-timeline-picker';
import { TimelineSidebar } from '@/components/logging/sidebar/timeline-sidebar';
import { todayDateString } from '@/components/logging/sidebar/timeline-utils';
import { useDashboardDateRefresh } from '@/hooks/dashboard/use-dashboard-date-refresh';
import { mealDatesQueryOptions } from '@/hooks/meals/queries/meal-dates-query';
import { usePrefetchDates } from '@/hooks/meals/queries/use-prefetch-dates';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import { usePathname, useRouter } from '@/i18n/navigation';
import { buildMealDateIndex } from '@/lib/domain/logging/meal-date-index';
import type { LoggingProfile } from '@/lib/domain/logging/types';

interface LoggingShellProps {
  profile: LoggingProfile;
  initialMeal?: string;
  initialDate?: string;
  /**
   * The server's answer to "does the opening day hold anything?", so the
   * composer paints where it belongs instead of docking and then correcting.
   * Undefined when the server could not answer honestly.
   */
  initiallyHasEntries?: boolean;
}

export function LoggingShell({
  profile,
  initialMeal,
  initialDate,
  initiallyHasEntries,
}: LoggingShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const today = useDashboardDateRefresh(useQueryClient());
  const [selectedDate, setSelectedDate] = useState(() => initialDate ?? today);
  // The server answered for the day the page OPENED on. Navigating the timeline
  // is a different question, and answering it with a stale hint would put the
  // composer in the middle of a day that has meals in it.
  const openingDate = useRef(selectedDate).current;
  // A pre-stream 402 from the analyze endpoint sends the user to /pricing
  // through PremiumGuardProvider.
  const { openPaywall } = usePremiumGuard();
  const lastUrlDateRef = useRef(initialDate ?? today);
  const [isDateNavigationPending, startDateNavigationTransition] =
    useTransition();

  const timezoneOffset = useMemo(() => new Date().getTimezoneOffset(), []);

  const datesQuery = useQuery(
    mealDatesQueryOptions(profile.userId, timezoneOffset)
  );
  const { data: summaries = [] } = datesQuery;
  const datesRetry = useQueryRetry(datesQuery);

  // One index, built once, for both surfaces. This used to be two derivations
  // over the same rows — a `dates` array for the mobile strip and a
  // `Map<string, number | null>` for the desktop tree — which meant the two
  // could in principle disagree about which days exist.
  const mealDates = useMemo(() => buildMealDateIndex(summaries), [summaries]);

  usePrefetchDates(selectedDate);

  const updateSearchParams = useCallback(
    (nextDate: string, options?: { clearMeal?: boolean }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('date', nextDate);
      if (options?.clearMeal) {
        params.delete('meal');
      }
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const handleSelectDate = useCallback(
    (date: string) => {
      setSelectedDate(date);
      startDateNavigationTransition(() => {
        updateSearchParams(date);
      });
    },
    [updateSearchParams]
  );

  const previousTodayRef = useRef(today);
  useEffect(() => {
    const previousToday = previousTodayRef.current;
    previousTodayRef.current = today;
    if (today === previousToday || selectedDate !== previousToday) return;
    if (searchParams.get('date')) {
      handleSelectDate(today);
      return;
    }
    lastUrlDateRef.current = today;
    setSelectedDate(today);
  }, [today, selectedDate, searchParams, handleSelectDate]);

  const handleInitialMealApplied = useCallback(() => {
    updateSearchParams(selectedDate, { clearMeal: true });
  }, [selectedDate, updateSearchParams]);

  // Reconcile browser back/forward/external URL changes. This intentionally
  // runs only when the URL changes; otherwise a local click can be reverted by
  // the still-stale searchParams value before router.replace completes.
  useEffect(() => {
    const urlDate = searchParams.get('date');
    if (!urlDate || !/^\d{4}-\d{2}-\d{2}$/.test(urlDate)) return;

    const startedToday = todayDateString();
    if (urlDate > startedToday) {
      handleSelectDate(startedToday);
      return;
    }

    if (urlDate === lastUrlDateRef.current) return;

    lastUrlDateRef.current = urlDate;
    setSelectedDate(urlDate);
  }, [searchParams, handleSelectDate]);

  // Typed, not an untyped bag: the two surfaces take DIFFERENT props, and a
  // JSX spread gets no excess-property checking — which is how an `allDates`
  // key survived here for a while after its last reader was removed.
  const timelineState: MobileTimelinePickerProps = {
    dates: mealDates.dates,
    today,
    selectedDate,
    isPending: datesQuery.isPending && !datesRetry.failed,
    isError: datesRetry.failed,
    isRetrying: datesRetry.retrying,
    onRetry: datesRetry.retry,
    onSelectDate: handleSelectDate,
  };

  // The timeline splits at LG, not MD. At md the page carried three columns —
  // the app rail (260), this sidebar (252) and the feed — which left the feed
  // about 160px on a 768px tablet: too narrow for a meal card, and narrow
  // enough that the day's gauge strip wrapped. Below lg the date chip carries
  // the same navigation in one row and the feed gets the width back.
  return (
    <div className="flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-0 overflow-hidden lg:h-full lg:flex-row lg:gap-3">
      <MobileTimelinePicker {...timelineState} />
      <TimelineSidebar
        mealDates={mealDates}
        calorieTarget={profile.calorieTarget}
        today={today}
        selectedDate={selectedDate}
        isPending={timelineState.isPending}
        isError={timelineState.isError}
        isRetrying={timelineState.isRetrying}
        onRetry={timelineState.onRetry}
        onSelectDate={handleSelectDate}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <FeedArea
          key={profile.userId}
          selectedDate={selectedDate}
          today={today}
          profile={profile}
          initialMeal={initialMeal}
          isDateNavigationPending={isDateNavigationPending}
          onInitialMealApplied={
            initialMeal ? handleInitialMealApplied : undefined
          }
          onSelectDate={handleSelectDate}
          onPaymentRequired={openPaywall}
          initiallyHasEntries={
            selectedDate === openingDate ? initiallyHasEntries : undefined
          }
        />
      </div>
    </div>
  );
}
