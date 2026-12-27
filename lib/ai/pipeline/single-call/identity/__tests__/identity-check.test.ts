import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { dish, row } from '@/lib/ai/pipeline/single-call/__tests__/fixtures';
import { chooseRow } from '@/lib/ai/pipeline/single-call/rows';
import { shapeAnswer } from '@/lib/ai/pipeline/single-call/shape';
import type { GeminiClient } from '@/lib/ai/provider/provider';
import {
  checkIdentities,
  IDENTITY_CONCURRENCY,
  IDENTITY_MODEL,
  identitySchema,
  MOST_IDENTITY_CHECKS,
  rankedCandidates,
} from '../identity-check';
import { identityUserMessage } from '../prompt';

const part = { grams: 100, kcal: 100, p: 10, c: 10, f: 2, adjusted: false };
const answer = {
  r1: 'yes',
  r2: 'no',
  r3: 'absent',
  r4: 'absent',
  r5: 'absent',
};
function setup(names = ['Chicken']) {
  const shaped = shapeAnswer(
    {
      isFood: true,
      mealSlot: null,
      dishes: names.map((n) => dish({ n, grams: 100, kcal: 100 })),
    },
    'meal',
    'en'
  );
  const generateStructuredOutput = vi.fn().mockResolvedValue(answer);
  return {
    ...shaped,
    client: { generateStructuredOutput } as unknown as GeminiClient,
    generateStructuredOutput,
    mealText: 'meal',
    matches: names.map((_, ingredientIndex) => ({
      ingredientIndex,
      candidates: [
        row('a', { caloriesKcal: 100 }),
        row('b', { caloriesKcal: 105 }),
      ],
    })),
  };
}
afterEach(() => vi.useRealTimers());

describe('rankedCandidates', () => {
  it('filters at 2x or 10 kcal, then orders by filtered retrieval rank and calorie penalty', () => {
    const cands = [300, 200, 195, 101, 100, 100, 100, 100, 100, 100, 100].map(
      (caloriesKcal, i) => row(String(i), { caloriesKcal })
    );
    expect(
      rankedCandidates(cands, part).map((r) => r.info.foodCompositionId)
    ).toEqual(['3', '4', '5', '6', '1']);
    expect(
      rankedCandidates(
        [
          row('edge', { caloriesKcal: 200 }),
          row('outside', { caloriesKcal: 201 }),
        ],
        part
      )
    ).toHaveLength(1);
  });
  it('uses no penalty inside 1.2x or the absolute slack, including zero', () => {
    expect(
      rankedCandidates(
        [row('a', { caloriesKcal: 120 }), row('b', { caloriesKcal: 100 })],
        part
      ).map((r) => r.info.foodCompositionId)
    ).toEqual(['a', 'b']);
    expect(
      rankedCandidates(
        [
          row('missing', {}),
          row('zero', { caloriesKcal: 0 }),
          row('ten', { caloriesKcal: 10 }),
          row('eleven', { caloriesKcal: 11 }),
        ],
        { ...part, kcal: 0 }
      ).map((r) => r.info.foodCompositionId)
    ).toEqual(['zero', 'ten']);
  });
});

describe('checkIdentities', () => {
  it('keeps one meal from taking every call the organization may have open', async () => {
    const names = Array.from({ length: 20 }, (_, i) => `Food ${i}`);
    const args = setup(names);
    let open = 0;
    let most = 0;
    args.generateStructuredOutput.mockImplementation(async () => {
      most = Math.max(most, ++open);
      await new Promise((resolve) => setTimeout(resolve, 1));
      open--;
      return answer;
    });
    const { accepted } = await checkIdentities(args);
    expect(most).toBe(IDENTITY_CONCURRENCY);
    expect(accepted.map((rows) => rows.length)).toEqual(names.map(() => 1));
  });

  it('uses one fixed five-slot grammar, Haiku, and the attempt recorder on every part', async () => {
    const args = setup(['Chicken', 'Rice']);
    const onAttemptComplete = vi.fn();
    const result = await checkIdentities({ ...args, onAttemptComplete });
    expect(args.generateStructuredOutput).toHaveBeenCalledTimes(2);
    for (const [params, options] of args.generateStructuredOutput.mock.calls) {
      expect(params.schema).toBe(identitySchema);
      expect(params.model).toBe(IDENTITY_MODEL);
      expect(params.temperature).toBe(0);
      expect(params.effort).toBeUndefined();
      expect(options.onAttemptComplete).toBe(onAttemptComplete);
    }
    expect(z.toJSONSchema(identitySchema).required).toEqual([
      'r1',
      'r2',
      'r3',
      'r4',
      'r5',
    ]);
    expect(
      result.accepted.map((rows) => rows.map((r) => r.info.foodCompositionId))
    ).toEqual([['a'], ['a']]);
    expect(result.failures).toEqual([]);
  });
  it('formats and escapes the exact measured user message', () => {
    const args = setup();
    const candidate = row(
      'food',
      { caloriesKcal: 100, proteinG: 2, fatG: 3, carbohydrateG: 4 },
      { matchedNameEn: 'English row' }
    );
    const text = identityUserMessage(
      'a <b>&',
      {
        ...args.decomposition.mealItems[0].ingredients[0],
        rawName: '<food>',
        canonicalName: 'English & food',
        cookingMethod: 'raw',
      },
      { name: '<dish>', cookingMethod: 'fried' },
      [candidate]
    );
    expect(text).toBe(
      '<meal_text>a &lt;b&gt;&amp;</meal_text>\n<ingredient>&lt;food&gt; (pipeline name: English &amp; food; in dish: &lt;dish&gt;, raw)</ingredient>\n<candidates>\n1: English row | state cooked | 100 kcal, P 2, F 3, C 4\n</candidates>'
    );
  });
  it('starts every part in parallel', async () => {
    const args = setup(['A', 'B', 'C']);
    let release: (value: typeof answer) => void = () => {};
    const blocked = new Promise<typeof answer>((resolve) => {
      release = resolve;
    });
    args.generateStructuredOutput.mockReturnValue(blocked);
    const pending = checkIdentities(args);
    await Promise.resolve();
    expect(args.generateStructuredOutput).toHaveBeenCalledTimes(3);
    release(answer);
    await pending;
  });
  it('makes no call when no candidate is in the wide band', async () => {
    const args = setup();
    args.matches[0].candidates = [row('powder', { caloriesKcal: 400 })];
    const result = await checkIdentities(args);
    expect(args.generateStructuredOutput).not.toHaveBeenCalled();
    expect(chooseRow(part, result.accepted[0])).toEqual({ tier: 3, row: null });
    expect(result.failures).toEqual([]);
  });
  it('keeps unchecked rows out when the call fails or returns malformed output', async () => {
    for (const failure of [new Error('provider down'), { r1: 'yes' }]) {
      const args = setup();
      if (failure instanceof Error)
        args.generateStructuredOutput.mockRejectedValue(failure);
      else args.generateStructuredOutput.mockResolvedValue(failure);
      const result = await checkIdentities(args);
      expect(chooseRow(part, result.accepted[0]).tier).toBe(3);
      expect(result.failures).toHaveLength(1);
      expect(result.failures[0].ingredientIndex).toBe(0);
    }
  });
  it('times out, aborts the provider, and returns tier 3 even if the client ignores abort', async () => {
    vi.useFakeTimers();
    const args = setup();
    args.generateStructuredOutput.mockReturnValue(new Promise(() => {}));
    const pending = checkIdentities(args);
    await vi.runAllTimersAsync();
    const result = await pending;
    expect(
      args.generateStructuredOutput.mock.calls[0][0].abortSignal.aborted
    ).toBe(true);
    expect(result.accepted).toEqual([[]]);
    expect(result.failures).toHaveLength(1);
  });
});

describe('identity run deadline', () => {
  it('starts no model work after the run deadline or a caller abort', async () => {
    for (const extra of [
      { deadlineAt: Date.now() - 1 },
      { signal: AbortSignal.abort() },
    ]) {
      const args = setup();
      const result = await checkIdentities({ ...args, ...extra });
      expect(args.generateStructuredOutput).not.toHaveBeenCalled();
      expect(result.accepted).toEqual([[]]);
      expect(result.failures).toHaveLength(1);
    }
  });
  it('uses the remaining run budget even when the nutrition timeout is longer', async () => {
    vi.useFakeTimers();
    const args = setup();
    args.generateStructuredOutput.mockReturnValue(new Promise(() => {}));
    const pending = checkIdentities({ ...args, deadlineAt: Date.now() + 100 });
    await vi.advanceTimersByTimeAsync(99);
    expect(
      args.generateStructuredOutput.mock.calls[0][0].abortSignal.aborted
    ).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending).failures).toHaveLength(1);
  });
});

describe('a meal with more parts than the check covers', () => {
  it('checks the first ones and leaves the rest on the reader numbers', async () => {
    const setupArgs = setup(
      Array.from({ length: MOST_IDENTITY_CHECKS + 5 }, (_, at) => `Food ${at}`)
    );
    const { accepted } = await checkIdentities(setupArgs);
    expect(setupArgs.generateStructuredOutput).toHaveBeenCalledTimes(
      MOST_IDENTITY_CHECKS
    );
    expect(accepted).toHaveLength(MOST_IDENTITY_CHECKS + 5);
    expect(accepted.at(-1)).toEqual([]);
  });

  it('does not count a part that has no rows to check', async () => {
    const setupArgs = setup(
      Array.from({ length: MOST_IDENTITY_CHECKS + 1 }, (_, at) => `Food ${at}`)
    );
    setupArgs.matches[0].candidates = [];
    const { accepted } = await checkIdentities(setupArgs);
    expect(accepted.at(-1)).toHaveLength(1);
  });
});
