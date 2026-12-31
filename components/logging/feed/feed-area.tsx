'use client';

import { EmptyPrompt } from '@/components/logging/feed/composer/empty-prompt';
import { FeedComposer } from '@/components/logging/feed/composer/feed-composer';
import { DailyLimitDialog } from '@/components/logging/feed/failed-attempt/daily-limit-dialog';
import { FeedCards } from '@/components/logging/feed/feed-cards';
import {
  LoggingDayErrorState,
  LoggingDayRetryRow,
  LoggingDaySkeleton,
} from '@/components/logging/feed/feed-day-states';
import { FeedHeader } from '@/components/logging/feed/feed-header';
import { PartialYesterdayPrompt } from '@/components/logging/feed/partial-day/partial-yesterday-prompt';
import { useShownDay } from '@/components/logging/feed/use-shown-day';
import { addDays } from '@/components/logging/sidebar/timeline-utils';
import { useAiConsent } from '@/components/privacy/ai-consent-provider';
import { PullRefreshIndicator } from '@/components/shared/pull-refresh/pull-refresh-indicator';
import { usePullToRefresh } from '@/hooks/gestures/use-pull-to-refresh';
import { useFeedController } from '@/hooks/meals/feed/use-feed-controller';
import { cn } from '@/lib/core/ui/cn';
import type { LoggingProfile } from '@/lib/domain/logging/types';

interface FeedAreaProps {
  selectedDate: string;
  today: string;
  profile: LoggingProfile;
  initialMeal?: string;
  onInitialMealApplied?: () => void;
  onSelectDate: (date: string) => void;
  onRetryDates?: () => void;
  onPaymentRequired?: () => void;
  /** The server's answer for this day, when it had one. See `useFeedController`. */
  initiallyHasEntries?: boolean;
}

// "Fix with words" (natural-language refine) is hidden for now. It currently
// re-runs the whole AI pipeline on the meal's text — a re-log masquerading as an
// edit (it re-estimates every item and drops prior manual edits). It stays off
// until reworked into a surgical, single-item correction. The handler and its
// identity-preserving plumbing stay wired (in useConfirmHandlers), so flipping
// this to `true` restores the feature with the corrected behavior.
const REFINE_ENABLED = false;

export function FeedArea({
  selectedDate,
  today,
  profile,
  initialMeal,
  onInitialMealApplied,
  onSelectDate,
  onRetryDates,
  onPaymentRequired,
  initiallyHasEntries,
}: FeedAreaProps) {
  const { gate: aiConsent } = useAiConsent();
  const feed = useFeedController({
    selectedDate,
    today,
    profile,
    initialMeal,
    onInitialMealApplied,
    onPaymentRequired,
    aiConsent,
    initiallyHasEntries,
  });
  const { view, day, date, loading, held, bones } = useShownDay(
    feed,
    selectedDate
  );
  const DayFailure = view.hasContent
    ? LoggingDayRetryRow
    : LoggingDayErrorState;
  const pull = usePullToRefresh(feed.scrollRef, feed.day.retryLoggingDay);

  return (
    <main
      className="flex min-w-0 flex-1 flex-col self-stretch overflow-hidden"
      {...bones}
    >
      {feed.isToday && !feed.yesterdayPromptDismissed && (
        <PartialYesterdayPrompt
          userId={profile.userId}
          yesterday={addDays(today, -1)}
          calorieTarget={profile.calorieTarget}
          onOpenDay={onSelectDate}
          onDismiss={() => feed.setYesterdayPromptDismissed(true)}
        />
      )}

      <FeedHeader
        date={date}
        isDayLoading={loading}
        isDayError={day.isDayError}
        incompleteTotals={day.incompleteTotals}
        dailyTotals={day.dailyTotals}
        targets={day.targets}
        showPartialDayNotice={view.showPartialDayNotice}
        calorieTarget={profile.calorieTarget}
        goal={profile.goal}
        isMarkingDayComplete={feed.markDayComplete.isPending}
        onMarkDayComplete={() => held || feed.markDayComplete.mutate()}
      />

      {/* Body: the cards region + the composer. When empty, the composer is
          the centered element (no prompt above it — the input bar IS the
          empty state); once there's content the cards take the height and the
          composer animates down to the bottom. */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col',
          view.isEmptyComposer && 'justify-center'
        )}
      >
        <div
          ref={feed.scrollRef}
          className={cn(
            'flex flex-col overscroll-contain px-3 sm:px-6',
            view.isEmptyComposer
              ? 'shrink-0'
              : 'min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 sm:py-4'
          )}
          data-testid="meal-card-scroll"
          inert={held}
        >
          <PullRefreshIndicator {...pull} />

          {/* No ghost cards for a day the server already told us is empty —
              they would flash in and out for no reason. */}
          {loading && view.expectEntries && <LoggingDaySkeleton />}

          {!loading && day.isDayError && (
            <DayFailure
              isRetrying={day.isDayRetrying}
              onRetry={() => {
                void feed.day.retryLoggingDay();
                onRetryDates?.();
              }}
            />
          )}

          {!loading && view.hasContent && (
            <FeedCards
              key={date}
              orderedPersistedMeals={day.orderedPersistedMeals}
              unconfirmedMessages={view.unconfirmedMessages}
              isConfirming={feed.confirmMeal.isPending}
              confirmingAnalysisId={feed.confirmMeal.variables?.analysisId}
              onDeleteMeal={feed.handleDeleteMeal}
              onLogAgain={feed.handleLogAgain}
              onUpdateMeal={feed.handleUpdateMeal}
              onRefineMeal={REFINE_ENABLED ? feed.handleRefineMeal : undefined}
              onConfirmMeal={feed.handleConfirmMeal}
              onConfirmCheatMeal={feed.handleConfirmCheatMeal}
              onDiscardPending={feed.handleDiscardPending}
              onCheatClarify={feed.handleCheatClarify}
              failedAttempt={view.failedAttempt}
            />
          )}
        </div>

        {/* The one editorial line on an empty day — the app asking, rather
            than a bare input bar standing in for a question. */}
        {view.isEmptyComposer && <EmptyPrompt />}

        <FeedComposer
          userId={profile.userId}
          inputRef={feed.inputRef}
          isCheat={feed.isCheat}
          cheatOccasions={feed.recentCheatOccasions.data ?? []}
          cheatOccasionsDisabled={
            feed.isStagingRepeat || feed.stream.isAnalyzing
          }
          onSelectCheatOccasion={feed.handleRepeatCheat}
          relog={feed.relog}
          consentNotice={feed.consentNotice}
          onSubmit={
            feed.loggingMode === 'manual'
              ? feed.handleManualSubmit
              : // Normal mode routes through one unified handler: it picks
                // text-only AI, pure-relog staging, or the combined merge based
                // on what's typed and staged. Cheat submits ride the same path
                // (no picks staged in cheat mode → straight to the estimator).
                feed.relog.handleNormalSubmit
          }
          onManualSave={feed.handleManualSheetSave}
          onCancel={feed.handleCancel}
          disabled={feed.stream.isAnalyzing}
          mode={feed.loggingMode}
          onModeChange={feed.setLoggingMode}
          cheatIntensity={feed.cheatIntensity}
          onChangeIntensity={feed.setCheatIntensity}
          selectedDate={selectedDate}
          onBarcodeSuccess={feed.handleBarcodeSuccess}
          animateLayout={feed.animateComposerLayout}
        />
        <DailyLimitDialog {...feed.dailyLimit} />
      </div>
    </main>
  );
}
