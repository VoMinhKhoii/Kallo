export type QuickLog =
  | {
      phase: 'idle';
      restoredDraft: { text: string; attemptId?: string } | null;
    }
  | { phase: 'analyzing'; text: string; attemptId: string; sentAt: Date }
  | {
      phase: 'saving';
      text: string;
      attemptId: string;
      sentAt: Date;
      analysisId: string;
    }
  | { phase: 'failed'; text: string; attemptId: string; message: string };

export type QuickLogEvent =
  | { type: 'submitted'; text: string; attemptId: string; sentAt: Date }
  | { type: 'retried'; sentAt: Date }
  | { type: 'dismissed' }
  | { type: 'staged'; analysisId: string }
  | { type: 'analysisFailed'; message: string }
  | { type: 'consentDeclined' }
  | { type: 'locked' }
  | { type: 'saved' }
  | { type: 'saveFailed'; message: string }
  | { type: 'interrupted' };

export const INITIAL_QUICK_LOG: QuickLog = {
  phase: 'idle',
  restoredDraft: null,
};

function handBack(text: string): QuickLog {
  return { phase: 'idle', restoredDraft: { text } };
}

export function attemptIdForSubmit(
  state: QuickLog,
  text: string,
  freshId: string
): string {
  if (state.phase !== 'idle') return freshId;
  const draft = state.restoredDraft;
  if (draft?.attemptId === undefined || draft.text !== text) return freshId;
  return draft.attemptId;
}

function fail(
  state: { text: string; attemptId: string },
  message: string
): QuickLog {
  return {
    phase: 'failed',
    text: state.text,
    attemptId: state.attemptId,
    message,
  };
}

export function stepQuickLog(state: QuickLog, event: QuickLogEvent): QuickLog {
  switch (state.phase) {
    case 'idle':
      if (event.type !== 'submitted') return state;
      return {
        phase: 'analyzing',
        text: event.text,
        attemptId: event.attemptId,
        sentAt: event.sentAt,
      };

    case 'analyzing':
      switch (event.type) {
        case 'staged':
          return {
            phase: 'saving',
            text: state.text,
            attemptId: state.attemptId,
            sentAt: state.sentAt,
            analysisId: event.analysisId,
          };
        case 'analysisFailed':
          return fail(state, event.message);
        case 'consentDeclined':
        case 'locked':
          return handBack(state.text);
        case 'interrupted':
          return {
            phase: 'idle',
            restoredDraft: { text: state.text, attemptId: state.attemptId },
          };
        default:
          return state;
      }

    case 'saving':
      switch (event.type) {
        case 'saved':
          return INITIAL_QUICK_LOG;
        case 'saveFailed':
          return fail(state, event.message);
        default:
          return state;
      }

    case 'failed':
      switch (event.type) {
        case 'retried':
          return {
            phase: 'analyzing',
            text: state.text,
            attemptId: state.attemptId,
            sentAt: event.sentAt,
          };
        case 'dismissed':
          return handBack(state.text);
        default:
          return state;
      }
  }
}
