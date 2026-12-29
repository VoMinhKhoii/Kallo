import { describe, expect, it } from 'vitest';
import { createQuickLog, type QuickLogEvent } from '../quick-log';

const submission = {
  type: 'submitted',
  draft: { text: 'two eggs', attemptId: 'attempt-1' },
  originDate: '2026-12-10',
  sentAt: new Date('2026-12-10T08:00:00.000Z'),
} as const;
const staged = {
  type: 'staged',
  mealId: 'meal-1',
  analysisId: 'analysis-1',
  loggedAt: null,
  parsedMeal: {
    mealName: 'two eggs',
    items: [],
    totalMacros: { calories: 140, protein: 12, fat: 10, carbs: 1 },
  },
} satisfies QuickLogEvent;
const failed = { type: 'failed', message: 'Offline' } as const;

function start() {
  const { getSnapshot, advance } = createQuickLog();
  const send = (event: QuickLogEvent) => advance(getSnapshot(), event);
  send(submission);
  return { getSnapshot, advance, send };
}

describe('quick log', () => {
  it('rejects a late analysis outcome after retry, even with the same attempt id', () => {
    const { getSnapshot, advance, send } = start();
    const first = getSnapshot();
    send(failed);
    const retry = send({ type: 'retried' });
    expect(retry).toEqual(first);
    expect(advance(first, staged)).toBeUndefined();
    expect(advance(first, { type: 'interrupted' })).toBeUndefined();
    expect(getSnapshot()).toBe(retry);
    expect(send(staged)?.phase).toBe('saving');
  });

  it('keeps the staged input through repeated failures and ignores late save results', () => {
    const { getSnapshot, advance, send } = start();
    send(staged);
    const first = getSnapshot();
    expect(first).toMatchObject({
      phase: 'saving',
      input: { loggedAt: submission.sentAt.toISOString() },
    });
    for (let i = 0; i < 2; i++) {
      send(failed);
      expect(send({ type: 'retried' })).toEqual(first);
      expect(advance(first, { type: 'saved' })).toBeUndefined();
      expect(send({ type: 'interrupted' })).toBeUndefined();
      expect(send(staged)).toBeUndefined();
    }
    expect(send({ type: 'saved' })).toEqual({ phase: 'idle', restored: null });
  });

  it('resumes a dismissed save only if the submitted text is unchanged', () => {
    const { send } = start();
    const saving = send(staged);
    send(failed);
    expect(send({ type: 'dismissed' })).toMatchObject({
      phase: 'idle',
      restored: { draft: submission.draft },
    });
    const fresh = {
      ...submission,
      draft: { text: 'two eggs', attemptId: 'attempt-2' },
    };
    expect(send(fresh)).toEqual(saving);
    send(failed);
    send({ type: 'dismissed' });
    const draft = { ...fresh.draft, text: 'two eggs and toast' };
    expect(send({ ...fresh, draft })).toMatchObject({
      phase: 'analyzing',
      draft,
    });
  });
});
