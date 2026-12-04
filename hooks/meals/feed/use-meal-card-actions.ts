'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { useDuplicateMeal } from '@/hooks/meals/mutations/use-duplicate-meal';
import { useUpdateMeal } from '@/hooks/meals/mutations/use-update-meal';
import { deleteMealAction } from '@/lib/actions/meals/mutate-meal';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';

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
  const duplicateMeal = useDuplicateMeal(userId);

  const handleDeleteMeal = useCallback(
    (mealId: string) => {
      const filter = {
        queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
      };
      const snapshots = queryClient.getQueriesData<LoggingDayData>(filter);

      queryClient.setQueriesData<LoggingDayData>(filter, (old) =>
        old
          ? {
              ...old,
              persistedMeals: old.persistedMeals.filter(
                (meal) => meal.id !== mealId
              ),
            }
          : old
      );

      let undone = false;
      const restore = () => {
        for (const [key, data] of snapshots) {
          queryClient.setQueryData(key, data);
        }
      };
      const commit = async () => {
        if (undone) return;
        try {
          await deleteMealAction({ mealId });
        } catch (error) {
          restore();
          toast.error(
            error instanceof Error ? error.message : t('deleteError')
          );
          return;
        }
        queryClient.invalidateQueries({
          queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
          refetchType: 'none',
        });
        queryClient.invalidateQueries({
          queryKey: dailyMealsKeys.byDate(selectedDate),
        });
        queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
      };

      toast(t('mealRemoved'), {
        duration: 5000,
        action: {
          label: t('undo'),
          onClick: () => {
            undone = true;
            restore();
          },
        },
        onAutoClose: commit,
        onDismiss: commit,
      });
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
      if (duplicateMeal.isPending) return;
      const newMealId = crypto.randomUUID();
      duplicateMeal.mutate(
        {
          source: meal,
          newMealId,
          originDate: selectedDate,
          loggedDate: selectedDate,
          timezoneOffset: new Date().getTimezoneOffset(),
          loggedAt: new Date().toISOString(),
        },
        {
          onSuccess: () => toast.success(t('savedMeal')),
        }
      );
    },
    [duplicateMeal, selectedDate, t, requirePremium]
  );

  return { handleDeleteMeal, handleUpdateMeal, handleLogAgain, replaceOldMeal };
}
