'use client';

import { motion } from 'motion/react';
import { MealEntryItemSkeleton } from '@/components/logging/feed/skeletons/meal-entry-item-skeleton';
import { TurnHeader } from '@/components/logging/feed/turn/turn-header';
import { StreamTicker } from '@/components/shared/stream-ticker/stream-ticker';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatTime } from '@/lib/core/regional/regional';
import type { ChatMessage } from '@/lib/core/types/meal';
import { loaderIndexForKey } from '@/lib/core/ui/loaders/registry';
import { deriveStreamTicker } from '@/lib/domain/logging/stream-ticker';
import { MealEntryItem } from '../meal-entry/meal-entry-item';

const DEFAULT_SKELETON_COUNT = 3;

interface StreamingMealEntryProps {
  message: ChatMessage;
}

/**
 * A meal mid-analysis: the user's sent message, the ticker holding the loading
 * state, and the dishes landing underneath it.
 *
 * Deliberately CARDLESS. A card is what a finished answer looks like, so
 * drawing one around a half-filled skeleton promised a result that wasn't there
 * yet; the rows sit on the page until the analysis completes and `MealEntry`
 * closes a card around them. The ticker leads rather than trails, so the
 * loading state holds one position for the whole run instead of being pushed
 * down every time a dish lands.
 */
export function StreamingMealEntry({ message }: StreamingMealEntryProps) {
  const regional = useRegional();
  const phase = message.streamingPhase ?? 'waiting';
  const namedItems = message.streamingItems ?? [];
  const completedItems = message.streamingCompletedItems ?? [];

  // Build a set of completed item names (lowercase) for case-insensitive matching
  // Call 1 and Call 2 names come from different LLM calls and may differ in casing
  const completedNamesLower = new Set(
    completedItems.map((i) => i.name.toLowerCase())
  );

  // Named but not yet completed → skeleton with name
  const pendingNames = namedItems.filter(
    (name) => !completedNamesLower.has(name.toLowerCase())
  );

  // Unknown items: skeleton count minus known items
  const totalKnown = completedItems.length + pendingNames.length;
  const anonymousCount = Math.max(0, DEFAULT_SKELETON_COUNT - totalKnown);
  const showAnonymous = phase !== 'assembling' && phase !== 'done';

  const timeLabel = formatTime(regional, message.timestamp);

  const ticker = deriveStreamTicker({
    isAnalyzing: true,
    status: phase,
    items: namedItems,
    completedItems,
  });

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="relative"
    >
      {/* Stamped from the moment of sending, not from when the answer lands —
          the timeline must not wait for the result. */}
      <TurnHeader timeLabel={timeLabel} message={message.userInput} />

      <div className="px-4">
        {/* One loader for the whole run — hashed off the message id rather than
            held in state, since a loader that changes mid-run reads as a
            restart and the id is already stable for exactly this long. */}
        <StreamTicker
          frame={ticker}
          loaderIndex={loaderIndexForKey(message.id)}
        />

        <div className="mt-2 space-y-1">
          {/* 1. Completed items with real macros (waterfall, top) */}
          {completedItems.map((item, idx) => (
            <MealEntryItem key={item.id} item={item} index={idx} />
          ))}

          {/* 2. Named but pending items (skeleton with name) */}
          {pendingNames.map((name, idx) => (
            <MealEntryItemSkeleton
              key={name}
              index={completedItems.length + idx}
              name={name}
            />
          ))}

          {/* 3. Anonymous skeletons (for items not yet named) */}
          {showAnonymous &&
            Array.from({ length: anonymousCount }, (_, idx) => (
              <MealEntryItemSkeleton
                key={`skel-${idx}`}
                index={totalKnown + idx}
              />
            ))}
        </div>
      </div>
    </motion.article>
  );
}
