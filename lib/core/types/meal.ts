import type { ClientVessel } from '@/lib/ai/portion/vessel/types';

export interface MacroBreakdown {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** Which of a {@link MacroBreakdown}'s totals left out an unknown value — each
 *  such total is a floor ("at least"), not the full figure. */
export type IncompleteTotals = Record<keyof MacroBreakdown, boolean>;

export interface MealItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  macros: MacroBreakdown;
  vessel?: ClientVessel;
}

export interface ParsedMeal {
  mealName: string;
  items: MealItem[];
  totalMacros: MacroBreakdown;
}

/** A user override of a dish's total cooked weight, sent to the server on confirm. */
export interface MealQuantityEdit {
  mealItemOrder: number;
  newGrams: number;
}

export type ChatRole = 'user' | 'assistant';

export type StreamingPhase =
  | 'waiting'
  | 'decomposing'
  | 'matching'
  | 'estimating'
  | 'assembling'
  | 'done';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  parsedMeal?: ParsedMeal;
  userInput?: string;
  timestamp: Date;
  loggedDate?: string;
  isStreaming?: boolean;
  streamingPhase?: StreamingPhase;
  streamingItems?: string[];
  streamingCompletedItems?: MealItem[];
  analysisId?: string;
  /** Stable per-attempt id minted when this card's analysis starts. Reused when
   *  the card is re-analyzed (cheat-clarify, refine) so the server supersedes
   *  the prior staging row instead of leaving a duplicate "unsaved" card. */
  attemptId?: string;
  /** Cheat-meal slider spec — set on a finalized cheat message. */
  cheatSpec?: import('./cheat').CheatSliderSpec;
  failure?: AnalysisFailure;
}

export interface AnalysisFailure {
  retryable: boolean;
  reason?: string;
  dailyLimit?: boolean;
}
