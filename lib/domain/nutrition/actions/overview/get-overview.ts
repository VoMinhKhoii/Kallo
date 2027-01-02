'use server';

import { getUtcDayRangeForLocalDate } from '@/lib/core/date/local-day';
import type { WeekStart } from '@/lib/core/regional/regional';
import { checkFeatureGate } from '@/lib/domain/billing/feature-gate';
import { loadProfileWeight } from '@/lib/domain/weight/current-weight';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';
import {
  getNutritionPeriod,
  getPreviousPeriod,
} from '../../pattern/date-range';
import { resolveInitialRange } from '../../pattern/summary';
import { stripMicronutrients } from '../../premium-scope';
import { nutritionOverviewInputSchema } from '../../schemas';
import type {
  NutritionDayScope,
  NutritionOverview,
  NutritionRangeInput,
} from '../../types';
import { buildCalorieAverages } from './calorie-averages';
import { mapOverviewRowsToDto } from './mapper';
import {
  countLoggedDaysLast30,
  fetchDailyCalorieTotals,
  fetchDayCompletionMarks,
  fetchOverviewRows,
} from './query';
import { nullableNumber, type NutritionProfile } from './row-metrics';

interface UtcBounds {
  startAt: Date;
  exclusiveEndAt: Date;
}

function getUtcBounds(
  period: { startDate: string; endDate: string },
  timezoneOffset: number | null
): UtcBounds {
  // A null offset means "bucket in UTC", which is the zero shift.
  const offset = timezoneOffset ?? 0;

  return {
    startAt: getUtcDayRangeForLocalDate(period.startDate, offset).dayStart,
    exclusiveEndAt: getUtcDayRangeForLocalDate(period.endDate, offset).dayEnd,
  };
}

function assertOverviewHasNoTrendArrays(overview: NutritionOverview): void {
  for (const card of [...overview.micronutrients, ...overview.moreNutrients]) {
    if ('trend' in card) {
      throw new Error('Nutrition overview must not include trend arrays.');
    }
  }
}

/**
 * Read a resolved range's window — its rows, the window before it, and the
 * pending last-30 count — and map the DTO.
 *
 * Takes the count as a PROMISE rather than a number so it can join the same
 * `Promise.all`: a pinned range never needed the count to decide anything, so
 * it should not wait on it, while `auto` has already awaited it to pick the
 * range and awaiting a settled promise again costs nothing.
 */
async function buildOverview({
  userId,
  profile,
  requestedRange,
  resolvedRange,
  timezoneOffset,
  weekStart,
  dayScope,
  loggedDaysLast30,
}: {
  userId: string;
  profile: NutritionProfile;
  requestedRange: NutritionRangeInput;
  resolvedRange: NutritionOverview['resolvedRange'];
  timezoneOffset: number | null;
  weekStart: WeekStart | undefined;
  dayScope: NutritionDayScope | undefined;
  loggedDaysLast30: Promise<number>;
}): Promise<NutritionOverview> {
  const period = getNutritionPeriod({
    range: resolvedRange,
    timezoneOffset,
    weekStart,
  });
  const bounds = getUtcBounds(period, timezoneOffset);
  const previous = getPreviousPeriod(period);
  const previousBounds = getUtcBounds(previous, timezoneOffset);
  const calorieTarget = nullableNumber(profile.calorieTarget);

  const [rows, previousDayTotals, dayCount, marks, weightKg] =
    await Promise.all([
      fetchOverviewRows({
        userId,
        startDate: period.startDate,
        endDate: period.endDate,
        startAt: bounds.startAt,
        exclusiveEndAt: bounds.exclusiveEndAt,
        timezoneOffset,
      }),
      fetchDailyCalorieTotals({
        userId,
        startDate: previous.startDate,
        endDate: previous.endDate,
        startAt: previousBounds.startAt,
        exclusiveEndAt: previousBounds.exclusiveEndAt,
        timezoneOffset,
      }),
      loggedDaysLast30,
      // Days the user attested were fully logged. Stored as local date strings,
      // so they compare directly against the rows' `localDate` keys.
      fetchDayCompletionMarks(userId, previous.startDate, period.endDate),
      loadProfileWeight(userId),
    ]);
  const markedDates = new Set(marks);

  const overview = mapOverviewRowsToDto({
    rows,
    profile: { ...profile, weightKg },
    requestedRange,
    resolvedRange,
    loggedDaysLast30: dayCount,
    period,
    dayScope,
    previousCalorieAverages: buildCalorieAverages(
      previousDayTotals,
      calorieTarget,
      markedDates
    ),
    markedDates,
  });

  assertOverviewHasNoTrendArrays(overview);
  return overview;
}

export async function getNutritionOverview(
  input: unknown
): Promise<NutritionOverview> {
  const parsed = nutritionOverviewInputSchema.parse(input);
  const { user, profile } = await requireAuthAndProfile();
  const last30Period = getNutritionPeriod({
    range: '30d',
    timezoneOffset: parsed.timezoneOffset,
  });
  const last30Bounds = getUtcBounds(last30Period, parsed.timezoneOffset);

  // Started before the window queries so the entitlement read (when
  // enforcement is on at all) overlaps them instead of adding a round trip.
  const gatePromise = checkFeatureGate({ userId: user.id }, 'micronutrients');
  // It is only awaited AFTER `buildOverview`, so a window-query failure would
  // leave this one rejecting with nobody listening — an unhandled rejection
  // that can take the process down. A detached no-op observer marks it handled
  // without consuming it: `gatePromise` itself is still awaited below, so both
  // its result and its rejection continue to propagate normally.
  gatePromise.catch(() => {});

  // Start the count and hold the promise. Nothing on this path awaits it any
  // more — `resolveInitialRange` stopped branching on it — so it now always
  // runs alongside the window fetch inside `buildOverview`, which awaits it in
  // its own `Promise.all` and carries it out in the payload.
  const loggedDaysLast30 = countLoggedDaysLast30({
    userId: user.id,
    startDate: last30Period.startDate,
    endDate: last30Period.endDate,
    startAt: last30Bounds.startAt,
    exclusiveEndAt: last30Bounds.exclusiveEndAt,
    timezoneOffset: parsed.timezoneOffset,
  });

  const overview = await buildOverview({
    userId: user.id,
    profile,
    requestedRange: parsed.range,
    resolvedRange:
      parsed.range === 'auto' ? resolveInitialRange() : parsed.range,
    timezoneOffset: parsed.timezoneOffset,
    weekStart: parsed.weekStart,
    dayScope: parsed.days,
    loggedDaysLast30,
  });

  // Applies to the empty-data overview too (it is built by the same mapper),
  // so a locked viewer with nothing logged still gets the lock card.
  const gate = await gatePromise;
  return gate.locked ? stripMicronutrients(overview) : overview;
}
