import { createCompactIdSequence } from '@/lib/ai/pipeline/contracts/compact-id';
import { extractMealItemNameOccurrences } from '@/lib/ai/streaming/parsers';
import type { StreamEvent } from '@/lib/ai/streaming/types';
import { capitalizeFirst } from '@/lib/core/text/capitalize';

interface DecompositionStreamControllerInput {
  emit: (event: StreamEvent) => void;
  prewarm: (accumulated: string) => void;
}

export function createDecompositionStreamController({
  emit,
  prewarm,
}: DecompositionStreamControllerInput) {
  const emittedCounts = new Map<string, number>();
  const mealItemIds = new Map<string, string>();
  const idSequence = createCompactIdSequence();
  let mealItemIndex = 0;

  const resetAttempt = () => {
    emittedCounts.clear();
    mealItemIndex = 0;
  };

  const handleChunk = (accumulated: string) => {
    prewarm(accumulated);

    const newOccurrences = extractMealItemNameOccurrences(
      accumulated,
      emittedCounts
    );
    for (const { name, occurrence } of newOccurrences) {
      const displayName = capitalizeFirst(name);
      const key = `${displayName}::${occurrence}`;
      const mealItemId = mealItemIds.get(key) ?? idSequence.nextMealItemId();
      mealItemIds.set(key, mealItemId);
      emit({
        type: 'item_name',
        name: displayName,
        index: mealItemIndex++,
        mealItemId,
      });
    }
  };

  const getStreamedMealItemIds = (): Map<string, string> =>
    new Map(mealItemIds);

  return { resetAttempt, handleChunk, getStreamedMealItemIds };
}
