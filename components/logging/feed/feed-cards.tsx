'use client';

import { AnimatePresence } from 'motion/react';
import { useRef } from 'react';
import { DiscardStagedButton } from '@/components/logging/feed/action-bar/discard-staged-button';
import { CheatSliderCard } from '@/components/logging/feed/cheat/cheat-slider-card';
import { FailedAttemptCard } from '@/components/logging/feed/failed-attempt/failed-attempt-card';
import { MealEntry } from '@/components/logging/feed/meal-entry/meal-entry';
import {
  type MealAmountEdit,
  PersistedMealCard,
} from '@/components/logging/feed/persisted/persisted-meal-card';
import { StreamingMealEntry } from '@/components/logging/feed/streaming/streaming-meal-entry';
import type { FailedAttemptActions } from '@/hooks/meals/analysis/use-failed-attempt-retry';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import type { CheatSliderLevels } from '@/lib/core/types/cheat';
import type { ChatMessage, MealQuantityEdit } from '@/lib/core/types/meal';

interface FeedCardsProps {
  orderedPersistedMeals: PersistedMeal[];
  unconfirmedMessages: ChatMessage[];
  isConfirming: boolean;
  confirmingAnalysisId?: string | null;
  onDeleteMeal: (mealId: string) => void;
  onLogAgain: (meal: PersistedMeal) => void;
  onUpdateMeal: (mealId: string, changes: MealAmountEdit) => Promise<void>;
  /** Present only while NL-refine is enabled — see REFINE_ENABLED in feed-area. */
  onRefineMeal?: (
    meal: { id: string; rawInput: string; loggedAt: string },
    correction: string
  ) => void;
  onConfirmMeal: (message: ChatMessage, edits: MealQuantityEdit[]) => void;
  onConfirmCheatMeal: (message: ChatMessage, levels: CheatSliderLevels) => void;
  onDiscardPending: (message: ChatMessage) => void;
  onCheatClarify: (message: ChatMessage, answer: string) => void;
  failedAttempt: FailedAttemptActions;
}

/** The day's card stack: persisted meals, then streaming/unconfirmed cards. */
export function FeedCards({
  orderedPersistedMeals,
  unconfirmedMessages,
  isConfirming,
  confirmingAnalysisId,
  onDeleteMeal,
  onLogAgain,
  onUpdateMeal,
  onRefineMeal,
  onConfirmMeal,
  onConfirmCheatMeal,
  onDiscardPending,
  onCheatClarify,
  failedAttempt,
}: FeedCardsProps) {
  // Which messages the user actually watched stream. The reveal has to know:
  // its card closes around rows that are already on screen, while a card
  // restored from the server on load has nothing behind it and should enter
  // normally. A ref, not state — this must not cause a render of its own.
  const streamedIds = useRef(new Set<string>());

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex flex-col gap-5 sm:gap-8">
        {/* Persisted meals from DB */}
        <AnimatePresence initial={false}>
          {orderedPersistedMeals.map((meal) => (
            <PersistedMealCard
              key={meal.id}
              meal={meal}
              onDelete={() => onDeleteMeal(meal.id)}
              onLogAgain={() => onLogAgain(meal)}
              onUpdate={(changes) => onUpdateMeal(meal.id, changes)}
              onRefine={
                onRefineMeal
                  ? (correction) =>
                      onRefineMeal(
                        {
                          id: meal.id,
                          rawInput: meal.rawInput,
                          loggedAt: meal.loggedAt,
                        },
                        correction
                      )
                  : undefined
              }
            />
          ))}
        </AnimatePresence>

        {/* Streaming / unconfirmed messages */}
        <AnimatePresence initial={false}>
          {unconfirmedMessages.map((msg) => {
            if (msg.isStreaming) {
              streamedIds.current.add(msg.id);
              return <StreamingMealEntry key={msg.id} message={msg} />;
            }

            // An unsaved card is a staged server row: it can be thrown away.
            // A clarifying question staged nothing, so it has no way out here.
            const discard = msg.analysisId &&
              !msg.cheatSpec?.clarifyingQuestion && (
                <DiscardStagedButton
                  onConfirm={() => onDiscardPending(msg)}
                  disabled={isConfirming}
                />
              );

            if (msg.cheatSpec) {
              return (
                <div key={msg.id}>
                  <CheatSliderCard
                    spec={msg.cheatSpec}
                    userInput={msg.userInput}
                    timestamp={msg.timestamp}
                    confirmation={
                      !isConfirming
                        ? 'idle'
                        : msg.analysisId &&
                            msg.analysisId === confirmingAnalysisId
                          ? 'saving'
                          : 'locked'
                    }
                    onConfirm={(levels) => onConfirmCheatMeal(msg, levels)}
                    onClarify={(answer) => onCheatClarify(msg, answer)}
                  />
                  {discard}
                </div>
              );
            }

            if (msg.parsedMeal) {
              return (
                <div key={msg.id}>
                  {/* Discard lives in the card's own menu (its ⋯ and a
                      right-click), so nothing sits under the save button. */}
                  <MealEntry
                    message={msg}
                    isConfirming={isConfirming}
                    revealing={streamedIds.current.has(msg.id)}
                    onConfirm={(edits) => onConfirmMeal(msg, edits)}
                    onDiscard={
                      msg.analysisId ? () => onDiscardPending(msg) : undefined
                    }
                  />
                </div>
              );
            }

            return (
              <FailedAttemptCard
                key={msg.id}
                message={msg}
                canRetry={failedAttempt.canRetry(msg)}
                busy={failedAttempt.isBusy}
                onRetry={() => failedAttempt.onRetry(msg)}
                onDiscard={() => failedAttempt.onDiscard(msg)}
              />
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
