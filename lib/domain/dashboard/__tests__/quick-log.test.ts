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

  it('forgets a consumed confirmation on dismissal and keeps its original day', () => {
    const { send } = start();
    send(staged);
    send({ type: 'unavailable', message: 'Gone' });
    send({ type: 'dismissed' });
    expect(send({ ...submission, originDate: '2026-12-12' })).toMatchObject({
      phase: 'analyzing',
      draft: submission.draft,
      originDate: submission.originDate,
      sentAt: submission.sentAt,
    });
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

describe('quick estimate review', () => {
  const draft = { ...submission.draft, cheatIntensity: 'heavy' } as const;
  const estimate = {
    type: 'estimated',
    spec: { sliders: [], mealSlot: null, confidence: 'medium' },
    analysisId: 'estimate-1',
    loggedAt: null,
  } satisfies QuickLogEvent;
  const confirm = {
    type: 'confirmed',
    levels: { protein: 4 },
    mealId: 'meal-2',
  } as const;

  it('requires review and resumes the same estimate only for the original mode and intensity', () => {
    const { advance, getSnapshot } = createQuickLog();
    const send = (event: QuickLogEvent) => advance(getSnapshot(), event);
    send({ ...submission, draft });
    expect(send(staged)).toBeUndefined();
    expect(send(confirm)).toBeUndefined();
    const original = send(estimate);
    expect(original?.phase).toBe('review');
    send({ type: 'dismissed' });
    expect(
      send({ ...submission, draft: { ...draft, attemptId: 'other' } })
    ).toEqual(original);
    if (!original) throw new Error('Missing review');
    expect(advance(original, confirm)).toBeUndefined();
    send({ type: 'dismissed' });
    expect(
      send({ ...submission, draft: { ...draft, cheatIntensity: 'light' } })
        ?.phase
    ).toBe('analyzing');
    send(estimate);
    send({ type: 'dismissed' });
    expect(send(submission)?.phase).toBe('analyzing');
    expect(send(estimate)).toBeUndefined();
  });

  it('makes the choice of levels part of the retry and will not save a clarifying question', () => {
    const { advance, getSnapshot } = createQuickLog();
    const send = (event: QuickLogEvent) => advance(getSnapshot(), event);
    send({ ...submission, draft });
    send({
      ...estimate,
      analysisId: null,
      spec: { ...estimate.spec, clarifyingQuestion: { prompt: 'Dinner?' } },
    });
    expect(send(confirm)).toBeUndefined();
    expect(send({ type: 'answered', answer: 'Yes' })).toMatchObject({
      phase: 'analyzing',
      draft,
      clarifyAnswer: 'Yes',
      originDate: submission.originDate,
    });
    send(estimate);
    expect(send({ type: 'answered', answer: 'No' })).toBeUndefined();
    const save = send(confirm);
    expect(save).toMatchObject({
      phase: 'saving',
      input: {
        levels: confirm.levels,
        cheat: { spec: estimate.spec, levels: confirm.levels },
        loggedAt: submission.sentAt.toISOString(),
        originDate: submission.originDate,
        mealId: 'meal-2',
      },
    });
    expect(send(confirm)).toBeUndefined();
    send(failed);
    expect(send({ type: 'retried' })).toEqual(save);
    send({ type: 'unavailable', message: 'Gone' });
    expect(send({ type: 'retried' })).toMatchObject({
      phase: 'analyzing',
      draft,
      clarifyAnswer: 'Yes',
      originDate: submission.originDate,
    });
    expect(send(confirm)).toBeUndefined();
  });
});
