import type { ConfirmMealVariables } from '@/lib/domain/meals/save/optimistic-meal';

interface Draft {
  text: string;
  attemptId: string;
}

type Run =
  | { phase: 'analyzing'; draft: Draft; originDate: string; sentAt: Date }
  | { phase: 'saving'; draft: Draft; input: ConfirmMealVariables };

export type QuickLog =
  | { phase: 'idle'; restored: Run | null }
  | Run
  | { phase: 'failed'; retry: Run; message: string };

export type QuickLogEvent =
  | { type: 'submitted'; draft: Draft; originDate: string; sentAt: Date }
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
  | { type: 'failed'; message: string }
  | { type: 'saved' };

function stepQuickLog(state: QuickLog, event: QuickLogEvent): QuickLog {
  switch (event.type) {
    case 'submitted': {
      if (state.phase !== 'idle') return state;
      const { draft, originDate, sentAt } = event;
      if (state.restored?.draft.text === draft.text) {
        return { ...state.restored };
      }
      return { phase: 'analyzing', draft, originDate, sentAt };
    }
    case 'retried':
      return state.phase === 'failed' ? { ...state.retry } : state;
    case 'dismissed':
      return state.phase === 'failed'
        ? { phase: 'idle', restored: state.retry }
        : state;
    case 'interrupted':
      return state.phase === 'analyzing'
        ? { phase: 'idle', restored: state }
        : state;
    case 'failed':
      return state.phase === 'analyzing' || state.phase === 'saving'
        ? { phase: 'failed', retry: state, message: event.message }
        : state;
    case 'saved':
      return state.phase === 'saving'
        ? { phase: 'idle', restored: null }
        : state;
    case 'staged':
      if (state.phase !== 'analyzing') return state;
      return {
        phase: 'saving',
        draft: state.draft,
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
