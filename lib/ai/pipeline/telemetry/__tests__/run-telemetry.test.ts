import { describe, expect, it } from 'vitest';
import {
  buildPipelineRunRow,
  hashUserId,
} from '@/lib/ai/pipeline/telemetry/run-telemetry';

describe('hashUserId', () => {
  it('returns HMAC-SHA256 hex of user id', () => {
    const h = hashUserId('user-123');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });
  it('is deterministic for the same pepper', () => {
    expect(hashUserId('u')).toBe(hashUserId('u'));
  });
  it('differs from raw SHA-256 (proves pepper is applied)', () => {
    // If hashUserId regressed to plain SHA-256, this would fail because the
    // unkeyed digest of 'user-123' is well-known.
    const sha256OfUser123 =
      '36b362ad259b88beb14e0e94f4f0fbb4d04eebe8e6cdce6df17e53cb7c2adf2c';
    expect(hashUserId('user-123')).not.toBe(sha256OfUser123);
  });
});

describe('buildPipelineRunRow', () => {
  it('captures every spec §0.4 column with safe defaults', () => {
    const row = buildPipelineRunRow({
      userId: 'u-1',
      requestId: 'req-1',
      modelCall1: 'gemini-2.5-flash-lite',
      modelCall2: 'gemini-2.5-flash-lite',
      timings: { total: 4500 },
      counts: { ingredient: 5, matched: 4, unmatched: 1 },
      anomalyTypes: [],
      macroInconsistentFires: 0,
      escalated: false,
      retryCount: 0,
      promptPersonalizationFields: ['countryOfOrigin', 'cookingHabits'],
    });
    expect(row.userIdHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.requestId).toBe('req-1');
    expect(row.pipelineVersion).toBe('v2');
    expect(row.totalMs).toBe(4500);
    expect(row.promptPersonalizationFields).not.toContain('goal');
  });

  it('rejects payload that includes goal/aggression/calorie target in promptPersonalizationFields', () => {
    expect(() =>
      buildPipelineRunRow({
        userId: 'u-1',
        requestId: 'req-1',
        modelCall1: 'gemini-2.5-flash-lite',
        modelCall2: 'gemini-2.5-flash-lite',
        timings: { total: 3 },
        counts: { ingredient: 1, matched: 1, unmatched: 0 },
        anomalyTypes: [],
        macroInconsistentFires: 0,
        escalated: false,
        retryCount: 0,
        promptPersonalizationFields: ['calorieTargetKcal'],
      })
    ).toThrow(/goal|aggression|calorieTarget/i);
  });

  it('passes anomaly types and per-run anomaly counters through to the row', () => {
    const row = buildPipelineRunRow({
      userId: 'u-1',
      requestId: 'req-1',
      modelCall1: 'gemini-2.5-flash-lite',
      modelCall2: 'gemini-2.5-flash-lite',
      timings: { total: 4500 },
      counts: { ingredient: 5, matched: 4, unmatched: 1 },
      anomalyTypes: ['macro_inconsistent'],
      macroInconsistentFires: 2,
      escalated: false,
      retryCount: 0,
      promptPersonalizationFields: ['countryOfOrigin', 'cookingHabits'],
    });

    expect(row.macroInconsistentFires).toBe(2);
    expect(row.anomalyTypes).toEqual(['macro_inconsistent']);
    expect(row.ambiguityFlagCounts).toEqual({});
    expect(row.cacheHitL4).toBe(false);
    expect(row.rrfSampled).toBe(false);
    expect(row.rrfDisagreementCount).toBeNull();
    expect(row.rrfIngredientsObserved).toBeNull();
    expect(row.rrfMeasurementLatencyMs).toBeNull();
  });
});
