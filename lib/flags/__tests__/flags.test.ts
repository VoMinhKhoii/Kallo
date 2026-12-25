import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppDb } from '@/lib/infra/db/client';
import {
  clearMealPipelineV3Cache,
  evaluateFeatureFlag,
  resolveMealPipelineV3,
} from '../flags';

const flag = {
  key: 'meal_pipeline_v3',
  enabled: true,
  rolloutPct: 50,
  allowUserIds: [],
  denyUserIds: [],
};
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('evaluateFeatureFlag', () => {
  it('uses a stable unsigned big-endian SHA-256 bucket and a strict cutoff', () => {
    expect(evaluateFeatureFlag({ ...flag, rolloutPct: 64 }, uuid(0))).toBe(
      false
    );
    expect(evaluateFeatureFlag({ ...flag, rolloutPct: 65 }, uuid(0))).toBe(
      true
    );
    const ids = Array.from({ length: 1000 }, (_, n) => uuid(n));
    const selected = ids.filter((id) => evaluateFeatureFlag(flag, id));
    expect(selected).toHaveLength(512);
    expect(ids.filter((id) => evaluateFeatureFlag(flag, id))).toEqual(selected);
    expect(
      selected.every((id) =>
        evaluateFeatureFlag({ ...flag, rolloutPct: 75 }, id)
      )
    ).toBe(true);
  });

  it.each([undefined, null, ''])('only enables anonymous %s at 100%%', (id) => {
    expect(evaluateFeatureFlag({ ...flag, rolloutPct: 99 }, id)).toBe(false);
    expect(evaluateFeatureFlag({ ...flag, rolloutPct: 100 }, id)).toBe(true);
  });

  it('applies master switch, deny and allow in order, even at the extremes', () => {
    const all = {
      ...flag,
      rolloutPct: 100,
      allowUserIds: [uuid(1), uuid(2)],
      denyUserIds: [uuid(2)],
    };
    expect(evaluateFeatureFlag({ ...all, enabled: false }, uuid(1))).toBe(
      false
    );
    expect(evaluateFeatureFlag({ ...all, enabled: false }, null)).toBe(false);
    expect(evaluateFeatureFlag(all, uuid(2))).toBe(false);
    expect(evaluateFeatureFlag(all, uuid(3))).toBe(true);
    expect(evaluateFeatureFlag({ ...all, rolloutPct: 0 }, uuid(1))).toBe(true);
    expect(evaluateFeatureFlag({ ...all, rolloutPct: 0 }, uuid(3))).toBe(false);
  });
});

describe('resolveMealPipelineV3', () => {
  const defaults = { model: 'opus', effort: 'low', cache: '1h' };
  const findFirst = vi.fn();
  const db = { query: { featureFlags: { findFirst } } } as unknown as AppDb;

  afterEach(() => {
    clearMealPipelineV3Cache(db);
    findFirst.mockReset();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    'false',
    '0',
    'off',
    'no',
    'disabled',
    'disable',
    ' OFF ',
  ])('honors %s before any query', async (value) => {
    expect(
      await resolveMealPipelineV3(db, uuid(1), {
        SINGLE_CALL_PIPELINE_ENABLED: value,
      })
    ).toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('shares the in-flight row across users and reloads at exactly 30 seconds', async () => {
    vi.useFakeTimers();
    findFirst
      .mockResolvedValueOnce(flag)
      .mockResolvedValueOnce({ ...flag, enabled: false });
    expect(
      await Promise.all(
        [0, 1].map((n) => resolveMealPipelineV3(db, uuid(n), {}))
      )
    ).toEqual([null, defaults]);
    vi.advanceTimersByTime(29_999);
    expect(await resolveMealPipelineV3(db, uuid(1), {})).toEqual(defaults);
    expect(
      await resolveMealPipelineV3(db, uuid(1), {
        SINGLE_CALL_PIPELINE_ENABLED: 'no',
      })
    ).toBeNull();
    expect(findFirst).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(
      await resolveMealPipelineV3(db, uuid(1), {
        SINGLE_CALL_PIPELINE_ENABLED: 'true',
      })
    ).toBeNull();
    expect(findFirst).toHaveBeenCalledTimes(2);
  });

  it('resolves settings only for enrolled users and defaults invalid settings', async () => {
    const readerConfig = { model: 'sonnet', effort: 'medium', cache: '5m' };
    findFirst.mockResolvedValueOnce({ ...flag, readerConfig });
    expect(await resolveMealPipelineV3(db, uuid(1), {})).toEqual(readerConfig);
    expect(await resolveMealPipelineV3(db, uuid(0), {})).toBeNull();
    clearMealPipelineV3Cache(db);
    findFirst.mockResolvedValueOnce({
      ...flag,
      readerConfig: { ...readerConfig, model: 'anything' },
    });
    expect(await resolveMealPipelineV3(db, uuid(1), {})).toEqual(defaults);
    expect(await resolveMealPipelineV3(db, uuid(0), {})).toBeNull();
  });

  it('respects a disabled rollout before the reader column exists', async () => {
    findFirst
      .mockRejectedValueOnce(
        new Error('missing column', { cause: { code: '42703' } })
      )
      .mockResolvedValueOnce({ ...flag, enabled: false });
    expect(await resolveMealPipelineV3(db, uuid(1), {})).toBeNull();
    expect(findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        columns: expect.objectContaining({ readerConfig: false }),
      })
    );
  });

  it('falls back quietly when the row is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    findFirst.mockResolvedValue(undefined);
    expect(await resolveMealPipelineV3(db, null, {})).toEqual(defaults);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once, backs off for 10s on failure, and resets warning after recovery', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    findFirst
      .mockRejectedValueOnce(
        new Error('query failed', { cause: { code: '42P01' } })
      )
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ...flag, enabled: false })
      .mockRejectedValueOnce(new Error('later outage'));

    expect(await resolveMealPipelineV3(db, uuid(0), {})).toEqual(defaults);
    vi.advanceTimersByTime(9_999);
    expect(await resolveMealPipelineV3(db, uuid(0), {})).toEqual(defaults);
    expect(findFirst).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    expect(await resolveMealPipelineV3(db, uuid(0), {})).toEqual(defaults);
    expect(findFirst).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(10_000);
    expect(await resolveMealPipelineV3(db, uuid(0), {})).toBeNull();
    expect(findFirst).toHaveBeenCalledTimes(3);

    vi.advanceTimersByTime(30_000);
    expect(await resolveMealPipelineV3(db, uuid(0), {})).toEqual(defaults);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('bounds stalled DB reads with a deadline and falls back to env', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    findFirst.mockReturnValueOnce(new Promise(() => {}));

    const pending = resolveMealPipelineV3(db, uuid(0), {});
    await vi.advanceTimersByTimeAsync(1_500);
    expect(await pending).toEqual(defaults);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
