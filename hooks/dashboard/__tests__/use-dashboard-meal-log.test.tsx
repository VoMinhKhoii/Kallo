// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { Activity, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StreamAnalyzeInput } from '@/hooks/meals/analysis/use-stream-analysis';
import { encodeSSE } from '@/lib/ai/streaming/encoder';
import { dailyMealsKeys } from '@/lib/domain/meals/query-keys';
import { useDashboardMealLog } from '../use-dashboard-meal-log';

const fake = vi.hoisted(() => ({
  confirm: vi.fn(),
  remove: vi.fn(),
  error: vi.fn(),
  saved: vi.fn(
    (_message: string, _options: { action: ReactElement }) => 'toast-id'
  ),
}));

vi.mock('@/lib/actions/meals/confirm-and-save', () => ({
  confirmPendingMealAction: fake.confirm,
}));
vi.mock('@/lib/actions/meals/mutate-meal', () => ({
  deleteMealAction: fake.remove,
}));
vi.mock('sonner', () => ({
  toast: { success: fake.saved, error: fake.error, dismiss: vi.fn() },
}));

const DATE = '2026-12-10';
const LOGGED_AT = '2026-12-10T16:59:59.000Z';
const TEXT = 'Phở bò';
const RESULT = {
  mealName: TEXT,
  items: [],
  totalMacros: { calories: 450, protein: 30, carbs: 50, fat: 12 },
};
const request = vi.fn();
const ensure = vi.fn();
const openPaywall = vi.fn();

function staged() {
  return new Response(
    encodeSSE({ type: 'result', data: RESULT }) +
      encodeSSE({
        type: 'analysis_complete',
        analysisId: 'analysis-1',
        loggedAt: LOGGED_AT,
      })
  );
}

function sent(call: number): StreamAnalyzeInput {
  return JSON.parse(request.mock.calls[call][1].body);
}

function renderMealLog() {
  const client = new QueryClient();
  let mode: 'visible' | 'hidden' = 'visible';
  let todayDate = DATE;
  function Page({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <Activity mode={mode}>{children}</Activity>
      </QueryClientProvider>
    );
  }
  const { result, rerender } = renderHook(
    () =>
      useDashboardMealLog({
        userId: 'user-1',
        todayDate,
        aiConsent: {
          consented: true,
          ensure,
          onRequired: ensure,
          onRefused: vi.fn(),
          review: ensure,
        },
        openPaywall,
      }),
    { wrapper: Page, reactStrictMode: true }
  );
  return {
    client,
    result,
    submit: (text = TEXT) => act(async () => result.current.submit(text)),
    show: (next: typeof mode) => {
      mode = next;
      rerender();
    },
    rollover: () => {
      todayDate = '2026-12-11';
      rerender();
    },
  };
}

describe('useDashboardMealLog', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal(
      'fetch',
      request.mockImplementation(async () => staged())
    );
    ensure.mockResolvedValue(true);
    fake.confirm.mockImplementation(async ({ mealId }) => ({
      mealId,
      meal: { id: mealId },
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('keeps the original date and attempt through clarification and saves only the chosen slider levels', async () => {
    const spec = {
      sliders: [
        {
          key: 'carbs' as const,
          label: 'Rice',
          defaultLevel: 4,
          anchors: [
            { level: 0, label: 'None', carbohydrateG: 0 },
            { level: 10, label: 'Two bowls', carbohydrateG: 100 },
          ],
        },
      ],
      confidence: 'medium' as const,
      mealSlot: null,
    };
    request
      .mockResolvedValueOnce(
        new Response(
          encodeSSE({
            type: 'cheat_estimate',
            spec: {
              ...spec,
              sliders: [],
              clarifyingQuestion: {
                prompt: 'Which meal?',
                options: ['Dinner'],
              },
            },
          })
        )
      )
      .mockResolvedValueOnce(
        new Response(
          encodeSSE({ type: 'cheat_estimate', spec }) +
            encodeSSE({
              type: 'analysis_complete',
              analysisId: 'analysis-2',
              loggedAt: LOGGED_AT,
            })
        )
      );
    const { result, rollover, client } = renderMealLog();
    await act(async () => result.current.submit('Buffet', 'light'));
    expect(sent(0)).toMatchObject({
      message: 'Buffet',
      mode: 'cheat',
      cheatIntensity: 'light',
    });
    expect(
      result.current.streaming.review?.spec.clarifyingQuestion?.prompt
    ).toBe('Which meal?');
    expect(fake.confirm).not.toHaveBeenCalled();
    rollover();
    await act(async () => result.current.streaming.review?.onClarify('Dinner'));
    expect(sent(1)).toEqual({ ...sent(0), clarifyAnswer: 'Dinner' });
    expect(result.current.streaming.review?.spec).toEqual(spec);
    expect(fake.confirm).not.toHaveBeenCalled();
    await act(async () => result.current.streaming.onDismiss());
    expect(result.current.restoredDraft?.text).toBe('Buffet');
    await act(async () => result.current.submit('Buffet', 'light'));
    expect(request).toHaveBeenCalledTimes(2);
    await act(async () => {
      const review = result.current.streaming.review;
      review?.onConfirm({ carbs: 6 });
      review?.onConfirm({ carbs: 8 });
    });
    expect(fake.confirm).toHaveBeenCalledOnce();
    expect(fake.confirm.mock.calls[0][0]).toMatchObject({
      analysisId: 'analysis-2',
      levels: { carbs: 6 },
    });
    expect(client.getMutationCache().getAll()[0].state.variables).toMatchObject(
      {
        loggedAt: LOGGED_AT,
        originDate: DATE,
        rawInput: 'Buffet',
        cheat: { spec, levels: { carbs: 6 } },
      }
    );
    expect(result.current.streaming.review).toBeUndefined();
    expect(fake.saved).toHaveBeenCalledOnce();
  });

  it('offers a fresh estimate for a consumed analysis without re-saving or losing the original date', async () => {
    const estimate = (analysisId: string) =>
      new Response(
        encodeSSE({
          type: 'cheat_estimate',
          spec: {
            sliders: [],
            mealSlot: null,
            confidence: 'medium',
          },
        }) +
          encodeSSE({
            type: 'analysis_complete',
            analysisId,
            loggedAt: LOGGED_AT,
          })
      );
    request
      .mockResolvedValueOnce(estimate('gone'))
      .mockResolvedValueOnce(estimate('fresh'));
    fake.confirm.mockResolvedValueOnce({ meal: null });
    const { result, rollover } = renderMealLog();
    await act(async () => result.current.submit('Buffet', 'medium'));
    await act(async () => result.current.streaming.onDismiss());
    await act(async () => result.current.submit('Buffet', 'medium'));
    await act(async () =>
      result.current.streaming.review?.onConfirm({ carbs: 4 })
    );
    expect(request).toHaveBeenCalledOnce();
    expect(fake.saved).not.toHaveBeenCalled();
    expect(result.current.streaming.estimateGone).toBe(true);
    expect(fake.error).not.toHaveBeenCalled();
    rollover();
    await act(async () => result.current.streaming.onRetry());
    expect(sent(1)).toEqual(sent(0));
    expect(fake.confirm).toHaveBeenCalledOnce();
    expect(result.current.streaming.review).toBeDefined();
    await act(async () =>
      result.current.streaming.review?.onConfirm({ carbs: 6 })
    );
    expect(fake.confirm.mock.calls[1][0]).toMatchObject({
      analysisId: 'fresh',
      levels: { carbs: 6 },
    });
    expect(fake.saved).toHaveBeenCalledOnce();
  });

  it('handles an incomplete estimate without saving an instant result', async () => {
    const { result } = renderMealLog();
    await act(async () => result.current.submit(TEXT, 'medium'));
    expect(result.current.streaming.error).toBe('streaming.saveFailed');
    expect(fake.confirm).not.toHaveBeenCalled();
  });

  it('retries a lost save reply with the exact confirmation and Undo removes the original meal', async () => {
    fake.confirm.mockRejectedValueOnce(new Error('Lost reply'));
    const { result, client, submit, rollover } = renderMealLog();
    const day = dailyMealsKeys.byDate(DATE);
    client.setQueryData(day, []);
    await submit();
    expect(result.current.streaming.error).toBe('streaming.saveFailed');
    expect(fake.saved).not.toHaveBeenCalled();
    expect(fake.error).not.toHaveBeenCalled();
    rollover();

    await act(async () => result.current.streaming.onRetry());

    expect(request).toHaveBeenCalledOnce();
    const input = fake.confirm.mock.calls[0][0];
    expect(input).toEqual({
      analysisId: 'analysis-1',
      mealId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(fake.confirm.mock.calls).toEqual([[input], [input]]);
    const [first, retry] = client.getMutationCache().getAll();
    expect(first.state.variables).toEqual({
      ...input,
      originDate: DATE,
      loggedAt: LOGGED_AT,
      parsedMeal: RESULT,
      rawInput: TEXT,
    });
    expect(retry.state.variables).toBe(first.state.variables);
    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.streaming.error).toBeNull();
    expect(result.current.restoredDraft).toBeNull();
    expect(fake.saved).toHaveBeenCalledOnce();
    expect(fake.saved.mock.calls[0][1]).toMatchObject({ duration: 5000 });
    expect(client.getQueryData(day)).toEqual([{ id: input.mealId }]);
    const toast = render(fake.saved.mock.calls[0][1].action);
    await act(async () => {
      fireEvent.click(toast.getByRole('button', { name: 'streaming.undo' }));
    });
    expect(fake.remove.mock.calls[0][0]).toEqual({ mealId: input.mealId });
    expect(client.getQueryData(day)).toEqual([]);
  });

  it('accepts only one submit and one retry even before React renders', async () => {
    fake.confirm.mockRejectedValueOnce(new Error('Lost reply'));
    const { result } = renderMealLog();
    await act(async () => {
      result.current.submit(TEXT);
      result.current.submit('Another meal');
    });
    expect(ensure).toHaveBeenCalledOnce();
    expect(sent(0).message).toBe(TEXT);
    expect(request).toHaveBeenCalledOnce();
    const { onRetry, onDismiss } = result.current.streaming;
    await act(async () => {
      onRetry();
      onRetry();
      onDismiss();
    });
    expect(request).toHaveBeenCalledOnce();
    expect(ensure).toHaveBeenCalledOnce();
    expect(fake.confirm).toHaveBeenCalledTimes(2);
    expect(fake.saved).toHaveBeenCalledOnce();
  });

  it('re-analyzes an analysis error under the same attempt and ignores stale actions', async () => {
    request.mockRejectedValueOnce(new Error('Timed out'));
    const { result, submit } = renderMealLog();
    await submit();
    expect(result.current.streaming.error).toBe('Timed out');
    expect(fake.confirm).not.toHaveBeenCalled();
    const { onRetry } = result.current.streaming;
    request.mockRejectedValueOnce(new Error('Offline'));
    await act(async () => onRetry());
    await act(async () => onRetry());
    expect(result.current.streaming.error).toBe('Offline');
    expect(request).toHaveBeenCalledTimes(2);
    await act(async () => result.current.streaming.onRetry());
    expect(sent(2)).toEqual(sent(0));
    expect(fake.confirm).toHaveBeenCalledOnce();
  });

  it.each(['locked', 'declined'])(
    'restores the draft when %s',
    async (reason) => {
      if (reason === 'locked') {
        request.mockResolvedValueOnce(new Response(null, { status: 402 }));
      } else {
        ensure.mockResolvedValueOnce(false);
      }
      const { result, submit } = renderMealLog();
      await submit();
      expect(openPaywall).toHaveBeenCalledTimes(reason === 'locked' ? 1 : 0);
      expect(result.current.restoredDraft?.text).toBe(TEXT);
      expect(result.current.streaming.error).toBeNull();
      expect(result.current.streaming.isActive).toBe(false);
      expect(fake.confirm).not.toHaveBeenCalled();
    }
  );

  it('restores an interrupted analysis and reuses its attempt only for unchanged text', async () => {
    request.mockImplementation(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError'))
          );
        })
    );
    const { result, submit, show } = renderMealLog();
    for (const meal of [TEXT, TEXT, 'Bánh mì']) {
      await submit(meal);
      expect(result.current.streaming.isActive).toBe(true);
      await act(async () => show('hidden'));
      await act(async () => show('visible'));
      expect(result.current.restoredDraft?.text).toBe(meal);
      expect(result.current.streaming.isActive).toBe(false);
    }
    expect(sent(0).attemptId).toBeTruthy();
    expect(sent(1).attemptId).toBe(sent(0).attemptId);
    expect(sent(2).attemptId).not.toBe(sent(0).attemptId);
    expect(fake.confirm).not.toHaveBeenCalled();
  });

  it('confirms once across a hidden completion, repeated reveals and a hidden save', async () => {
    const analysis = Promise.withResolvers<Response>();
    const save = Promise.withResolvers<unknown>();
    request.mockReturnValueOnce(analysis.promise);
    fake.confirm.mockReturnValueOnce(save.promise);
    const { result, client, submit, show, rollover } = renderMealLog();
    await submit();
    await act(async () => show('hidden'));
    rollover();
    await act(async () => analysis.resolve(staged()));
    await act(async () => show('visible'));
    expect(result.current.streaming.ticker?.key).toBe('saving');
    await act(async () => show('hidden'));
    await act(async () => show('visible'));
    expect(fake.confirm).toHaveBeenCalledOnce();
    expect(client.getMutationCache().getAll()[0].state.variables).toMatchObject(
      { originDate: DATE }
    );
    await act(async () => show('hidden'));
    await act(async () => save.resolve({ meal: { id: 'meal-1' } }));
    await act(async () => show('visible'));
    expect(fake.saved).toHaveBeenCalledOnce();
    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.restoredDraft).toBeNull();
  });

  it('shows no analysis while the consent question is open and keeps the draft', async () => {
    let answer!: (ok: boolean) => void;
    ensure.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        answer = resolve;
      })
    );
    const { result } = renderMealLog();
    act(() => result.current.submit(TEXT));
    await act(async () => {});

    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.restoredDraft?.text).toBe(TEXT);
    expect(request).not.toHaveBeenCalled();

    await act(async () => answer(false));

    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.restoredDraft?.text).toBe(TEXT);
    expect(request).not.toHaveBeenCalled();
  });

  it('stops after one re-ask when the server refuses consent twice, keeping the note', async () => {
    const refusal = () =>
      Response.json(
        { error: { code: 'ai_consent_required', message: 'Allow AI' } },
        { status: 403 }
      );
    request
      .mockImplementationOnce(async () => refusal())
      .mockImplementationOnce(async () => refusal());
    const { result, submit } = renderMealLog();

    await submit();

    expect(request).toHaveBeenCalledTimes(2);
    expect(ensure).toHaveBeenCalledTimes(2);
    expect(result.current.streaming.error).toBeNull();
    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.streaming.consentNotice).not.toBeNull();
    expect(result.current.restoredDraft?.text).toBe(TEXT);
  });
});
