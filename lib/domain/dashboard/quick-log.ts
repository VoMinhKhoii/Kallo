import type {
  CheatIntensity,
  CheatSliderLevels,
  CheatSliderSpec,
} from '@/lib/core/types/cheat';
import {
  cheatConfirmation,
  type ConfirmMealVariables,
} from '@/lib/domain/meals/save/optimistic-meal';

interface Draft {
  text: string;
  attemptId: string;
  cheatIntensity?: CheatIntensity;
}

interface Submission {
  draft: Draft;
  originDate: string;
  sentAt: Date;
  clarifyAnswer?: string;
}

interface Estimate {
  spec: CheatSliderSpec;
  analysisId: string | null;
  loggedAt: string | null;
}

type Run =
  | (Submission & { phase: 'analyzing' })
  | (Submission & Estimate & { phase: 'review' })
  | (Submission & { phase: 'saving'; input: ConfirmMealVariables });

export type QuickLog =
  | { phase: 'idle'; restored: Run | null }
  | Run
  | { phase: 'failed'; retry: Run; message: string; estimateGone?: boolean };

export type QuickLogEvent =
  | ({ type: 'submitted' } & Submission)
  | ({ type: 'estimated' } & Estimate)
  | { type: 'answered'; answer: string }
  | { type: 'confirmed'; levels: CheatSliderLevels; mealId: string }
  | { type: 'retried' }
  | { type: 'dismissed' }
  | {
      type: 'staged';
      mealId: string;
      analysisId: string;
      parsedMeal: ConfirmMealVariables['parsedMeal'];
      loggedAt: string | null;
    }
  | { type: 'interrupted' }
  | { type: 'unavailable'; message: string }
  | { type: 'failed'; message: string }
  | { type: 'saved' };

function submissionOf({
  draft,
  originDate,
  sentAt,
  clarifyAnswer,
}: Submission): Submission {
  return { draft, originDate, sentAt, clarifyAnswer };
}

function stepQuickLog(state: QuickLog, event: QuickLogEvent): QuickLog {
  switch (event.type) {
    case 'submitted': {
      if (state.phase !== 'idle') return state;
      const { draft, originDate, sentAt } = event;
      if (
        state.restored?.draft.text === draft.text &&
        state.restored.draft.cheatIntensity === draft.cheatIntensity
      ) {
        return { ...state.restored };
      }
      return { phase: 'analyzing', draft, originDate, sentAt };
    }
    case 'retried':
      return state.phase === 'failed' ? { ...state.retry } : state;
    case 'dismissed':
      if (state.phase === 'review') return { phase: 'idle', restored: state };
      return state.phase === 'failed'
        ? { phase: 'idle', restored: state.retry }
        : state;
    case 'interrupted':
      return state.phase === 'analyzing'
        ? { phase: 'idle', restored: state }
        : state;
    case 'unavailable': {
      if (state.phase !== 'saving') return state;
      return {
        phase: 'failed',
        retry: { phase: 'analyzing', ...submissionOf(state) },
        message: event.message,
        estimateGone: true,
      };
    }
    case 'failed':
      return state.phase === 'analyzing' || state.phase === 'saving'
        ? { phase: 'failed', retry: state, message: event.message }
        : state;
    case 'saved':
      return state.phase === 'saving'
        ? { phase: 'idle', restored: null }
        : state;
    case 'estimated': {
      if (state.phase !== 'analyzing' || !state.draft.cheatIntensity)
        return state;
      const { spec, analysisId, loggedAt } = event;
      if (!spec.clarifyingQuestion && !analysisId) return state;
      return {
        phase: 'review',
        ...submissionOf(state),
        spec,
        analysisId,
        loggedAt,
      };
    }
    case 'answered': {
      if (state.phase !== 'review' || !state.spec.clarifyingQuestion)
        return state;
      return {
        phase: 'analyzing',
        ...submissionOf(state),
        clarifyAnswer: event.answer,
      };
    }
    case 'confirmed':
      if (
        state.phase !== 'review' ||
        !state.analysisId ||
        state.spec.clarifyingQuestion
      )
        return state;
      return {
        phase: 'saving',
        ...submissionOf(state),
        input: cheatConfirmation(
          {
            mealId: event.mealId,
            analysisId: state.analysisId,
            originDate: state.originDate,
            rawInput: state.draft.text,
            loggedAt: state.loggedAt ?? state.sentAt.toISOString(),
          },
          { spec: state.spec, levels: event.levels }
        ),
      };
    case 'staged':
      if (state.phase !== 'analyzing' || state.draft.cheatIntensity)
        return state;
      return {
        phase: 'saving',
        ...submissionOf(state),
        input: {
          mealId: event.mealId,
          analysisId: event.analysisId,
          parsedMeal: event.parsedMeal,
          rawInput: state.draft.text,
          originDate: state.originDate,
          loggedAt: event.loggedAt ?? state.sentAt.toISOString(),
        },
      };
  }
}

export function createQuickLog() {
  let current: QuickLog = { phase: 'idle', restored: null };
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    advance(from: QuickLog, event: QuickLogEvent) {
      if (from !== current) return;
      const next = stepQuickLog(from, event);
      if (next === from) return;
      current = next;
      for (const listener of listeners) listener();
      return next;
    },
  };
}
