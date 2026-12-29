'use client';

import { useMemo } from 'react';
import type { useStreamAnalysis } from '@/hooks/meals/analysis/use-stream-analysis';
import type { PendingMealConfirmation } from '@/lib/actions/meals/types';
import type { ChatMessage, StreamingPhase } from '@/lib/core/types/meal';

function toStreamingPhase(status: string): StreamingPhase {
  switch (status) {
    case 'decomposing':
      return 'decomposing';
    case 'matching':
      return 'matching';
    case 'estimating':
      return 'estimating';
    case 'assembling':
      return 'assembling';
    case 'done':
    case 'error':
      return 'assembling';
    default:
      return 'waiting';
  }
}

export function useFeedMessages(args: {
  messages: ChatMessage[];
  selectedDate: string;
  streamingMsgId: string | null;
  stream: ReturnType<typeof useStreamAnalysis>;
  pendingConfirmations: PendingMealConfirmation[];
  hiddenAnalysisIds: ReadonlySet<string>;
}) {
  const { messages, selectedDate, streamingMsgId, stream, hiddenAnalysisIds } =
    args;

  const displayMessages = useMemo(() => {
    const selectedMessages = messages.filter(
      (message) =>
        message.loggedDate === selectedDate &&
        !(message.analysisId && hiddenAnalysisIds.has(message.analysisId))
    );

    if (!streamingMsgId || stream.status === 'idle') return selectedMessages;

    return selectedMessages.map((msg) => {
      if (msg.id !== streamingMsgId) return msg;
      return {
        ...msg,
        isStreaming: true,
        streamingPhase: toStreamingPhase(stream.status),
        streamingItems:
          stream.items.length > 0 ? stream.items : msg.streamingItems,
        streamingCompletedItems:
          stream.completedItems.length > 0
            ? stream.completedItems
            : msg.streamingCompletedItems,
      };
    });
  }, [
    messages,
    selectedDate,
    hiddenAnalysisIds,
    streamingMsgId,
    stream.status,
    stream.items,
    stream.completedItems,
  ]);

  const localAnalysisIds = useMemo(
    () =>
      new Set(
        displayMessages
          .filter((m) => m.role === 'assistant' && m.analysisId)
          .map((m) => m.analysisId as string)
      ),
    [displayMessages]
  );

  const pendingMessages = useMemo<ChatMessage[]>(
    () =>
      args.pendingConfirmations
        .filter(
          (pending) =>
            !localAnalysisIds.has(pending.id) &&
            !hiddenAnalysisIds.has(pending.id)
        )
        .map((pending) => ({
          id: `pending-${pending.id}`,
          role: 'assistant',
          content: '',
          parsedMeal: pending.parsedMeal,
          cheatSpec: pending.cheatSpec,
          userInput: pending.rawInput,
          timestamp: new Date(pending.loggedAt),
          loggedDate: selectedDate,
          analysisId: pending.id,
        })),
    [
      args.pendingConfirmations,
      selectedDate,
      localAnalysisIds,
      hiddenAnalysisIds,
    ]
  );

  const unconfirmedMessages = [
    ...pendingMessages,
    ...displayMessages.filter((m) => m.role === 'assistant'),
  ];

  return {
    displayMessages,
    pendingMessages,
    unconfirmedMessages,
  };
}
