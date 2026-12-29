'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { useDuplicateMeal } from '@/hooks/meals/mutations/use-duplicate-meal';
import { useUpdateMeal } from '@/hooks/meals/mutations/use-update-meal';
import { deleteMealAction } from '@/lib/actions/meals/mutate-meal';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { isAccessLoss } from '@/lib/core/errors/kept-query-data';
import { deferredUndo } from '@/lib/core/ui/undo-toast';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import {
  checkMealOnDay,
  MealPresenceUnknownError,
} from '@/lib/domain/meals/save/meal-presence';

interface HeldRemoval {
  userId: string;
  date: string;
  mealId: string;
}

interface LogAgainAttempt {
  newMealId: string;
  running: boolean;
}

interface UseMealCardActionsParams {
  userId: string;
  selectedDate: string;
}

export function useMealCardActions({
  userId,
  selectedDate,
}: UseMealCardActionsParams) {
  const t = useTranslations('logging.feedArea');
  const { requirePremium } = usePremiumGuard();
  const queryClient = useQueryClient();
  const updateMeal = useUpdateMeal(userId, selectedDate);
  const { mutateAsync: duplicateMeal } = useDuplicateMeal(userId);
  const [heldRemovals, setHeldRemovals] = useState<readonly HeldRemoval[]>([]);
  const logAgainAttempts = useRef(new Map<string, LogAgainAttempt>());
  const activeUserId = useRef(userId);
  useEffect(() => {
    activeUserId.current = userId;
  }, [userId]);

  const handleDeleteMeal = useCallback(
    (mealId: string) => {
      const hold: HeldRemoval = { userId, date: selectedDate, mealId };
      setHeldRemovals((prev) => [...prev, hold]);
      const release = () =>
        setHeldRemovals((prev) => prev.filter((held) => held !== hold));
      const dayFilter = {
        queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
      };

      const dropRemovedMeal = async () => {
        const refetching = queryClient
          .getQueryCache()
          .findAll(dayFilter)
          .some((query) => query.state.fetchStatus === 'fetching');
        await queryClient.cancelQueries(dayFilter);
        for (const [key, day] of queryClient.getQueriesData<LoggingDayData>(
          dayFilter
        )) {
          if (!day || isAccessLoss(queryClient.getQueryState(key)?.error))
            continue;
          queryClient.setQueryData<LoggingDayData>(key, {
            ...day,
            persistedMeals: day.persistedMeals.filter(
              (meal) => meal.id !== mealId
            ),
          });
        }
        release();
        queryClient.invalidateQueries({
          ...dayFilter,
          refetchType: refetching ? 'active' : 'none',
        });
        queryClient.invalidateQueries({
          queryKey: dailyMealsKeys.byDate(selectedDate),
        });
        queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
      };

      const accountSwitched = () => {
        if (activeUserId.current === userId) return false;
        release();
        return true;
      };

      const commit = async () => {
        if (accountSwitched()) return;
        try {
          await deleteMealAction({ mealId });
        } catch {
          if (accountSwitched()) return;
          const check = await checkMealOnDay({
            mealId,
            date: selectedDate,
            timezoneOffset: new Date().getTimezoneOffset(),
          });
          if (accountSwitched()) return;
          if (check.status !== 'absent') {
            release();
            if (check.status === 'present' || !isAccessLoss(check.error)) {
              toast.error(t('removeMealError'));
            }
            return;
          }
        }
        if (!accountSwitched()) await dropRemovedMeal();
      };

      toast(t('mealRemoved'), deferredUndo(t('undo'), commit, release));
    },
    [userId, selectedDate, queryClient, t]
  );

  const replaceOldMeal = useCallback(
    async (mealId: string) => {
      const stillInCache = queryClient
        .getQueriesData<LoggingDayData>({
          queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
        })
        .some(([, data]) =>
          data?.persistedMeals.some((meal) => meal.id === mealId)
        );
      queryClient.setQueriesData<LoggingDayData>(
        {
          queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
        },
        (old) =>
          old
            ? {
                ...old,
                persistedMeals: old.persistedMeals.filter(
                  (meal) => meal.id !== mealId
                ),
              }
            : old
      );
      if (stillInCache) {
        try {
          await deleteMealAction({ mealId });
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (!message.includes('không tồn tại')) {
            toast.error(t('deleteError'));
            queryClient.invalidateQueries({
              queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
              refetchType: 'active',
            });
            queryClient.invalidateQueries({
              queryKey: dailyMealsKeys.byDate(selectedDate),
            });
            queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
            return;
          }
        }
      }
      queryClient.invalidateQueries({
        queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
        refetchType: 'none',
      });
      queryClient.invalidateQueries({
        queryKey: dailyMealsKeys.byDate(selectedDate),
      });
      queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
    },
    [userId, selectedDate, queryClient, t]
  );

  const handleUpdateMeal = useCallback(
    async (
      mealId: string,
      changes: {
        edits: { id: string; newGrams: number }[];
        removeIds: string[];
      }
    ) => {
      await updateMeal.mutateAsync({
        mealId,
        edits: changes.edits.length > 0 ? changes.edits : undefined,
        removeIds: changes.removeIds.length > 0 ? changes.removeIds : undefined,
      });
      toast.success(t('mealUpdatedToast'));
    },
    [updateMeal, t]
  );

  const handleLogAgain = useCallback(
    (meal: PersistedMeal) => {
      if (!requirePremium('relog')) return;
      const scope = JSON.stringify([userId, selectedDate, meal.id]);
      const previous = logAgainAttempts.current.get(scope);
      if (previous?.running) return;
      const newMealId = previous?.newMealId ?? crypto.randomUUID();
      logAgainAttempts.current.set(scope, { newMealId, running: true });
      return duplicateMeal({
        source: meal,
        newMealId,
        originDate: selectedDate,
        loggedDate: selectedDate,
        timezoneOffset: new Date().getTimezoneOffset(),
        loggedAt: new Date().toISOString(),
      }).then(
        () => {
          logAgainAttempts.current.delete(scope);
          if (activeUserId.current === userId) toast.success(t('savedMeal'));
        },
        (error: unknown) => {
          const unconfirmed = error instanceof MealPresenceUnknownError;
          if (
            activeUserId.current !== userId ||
            (unconfirmed && isAccessLoss(error.cause))
          ) {
            logAgainAttempts.current.delete(scope);
            return;
          }
          logAgainAttempts.current.set(scope, { newMealId, running: false });
          toast.error(t(unconfirmed ? 'logAgainUnconfirmed' : 'logAgainError'));
        }
      );
    },
    [duplicateMeal, userId, selectedDate, t, requirePremium]
  );

  const hiddenMealIds = useMemo(
    () =>
      new Set(
        heldRemovals
          .filter(
            (held) => held.userId === userId && held.date === selectedDate
          )
          .map((held) => held.mealId)
      ),
    [heldRemovals, userId, selectedDate]
  );

  return {
    handleDeleteMeal,
    handleUpdateMeal,
    handleLogAgain,
    replaceOldMeal,
    hiddenMealIds,
  };
}
