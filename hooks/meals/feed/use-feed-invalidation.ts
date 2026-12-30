'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { ChatMessage } from '@/lib/core/types/meal';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { nutritionKeys } from '@/lib/domain/nutrition/query-keys';
import { invalidateFeedQueries } from '@/lib/domain/social/feed/feed-cache';

export function useFeedInvalidation(args: {
  userId: string;
  selectedDate: string;
  messages: ChatMessage[];
  streamingMsgId: string | null;
}) {
  const { userId, selectedDate, messages, streamingMsgId } = args;
  const queryClient = useQueryClient();

  const handleAnalysisComplete = useCallback(() => {
    const originDate =
      messages.find((message) => message.id === streamingMsgId)?.loggedDate ??
      selectedDate;

    queryClient.invalidateQueries({
      queryKey: loggingDayKeys.byUserDate(userId, originDate),
      refetchType: 'none',
    });
    queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
    queryClient.invalidateQueries({
      queryKey: nutritionKeys.all,
      refetchType: 'none',
    });
  }, [messages, userId, queryClient, selectedDate, streamingMsgId]);

  const handleBarcodeSuccess = useBarcodeSuccess(userId, selectedDate);
  return { handleAnalysisComplete, handleBarcodeSuccess };
}

export function useBarcodeSuccess(userId: string, selectedDate: string) {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.cancelQueries({
        queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
      }),
      queryClient.cancelQueries({
        queryKey: dailyMealsKeys.byDate(selectedDate),
      }),
    ]);
    queryClient.invalidateQueries({
      queryKey: loggingDayKeys.byUserDate(userId, selectedDate),
    });
    queryClient.invalidateQueries({
      queryKey: dailyMealsKeys.byDate(selectedDate),
    });
    queryClient.invalidateQueries({ queryKey: ['meal-dates'] });
    queryClient.invalidateQueries({
      queryKey: nutritionKeys.all,
      refetchType: 'none',
    });
    invalidateFeedQueries(queryClient);
  }, [userId, queryClient, selectedDate]);
}
