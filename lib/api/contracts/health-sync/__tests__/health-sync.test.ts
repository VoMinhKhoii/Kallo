import { describe, expect, it } from 'vitest';
import {
  healthMealsQuerySchema,
  healthWeightsQuerySchema,
  importWeightsSchema,
  recordStepsSchema,
} from '@/lib/api/contracts/health-sync/health-sync';

describe('health sync windows', () => {
  it('takes a month and refuses a longer or backwards one', () => {
    const from = '2026-12-01T17:00:00.000Z';
    const ok = (to: string) =>
      healthMealsQuerySchema.safeParse({ from, to }).success;
    expect(ok('2026-12-31T17:00:00.000Z')).toBe(true);
    expect(ok('2027-02-01T17:00:00.000Z')).toBe(false);
    expect(ok('2026-11-30T17:00:00.000Z')).toBe(false);
  });

  it('refuses a missing bound', () => {
    expect(
      healthWeightsQuerySchema.safeParse({ from: '2026-12-01', to: null })
        .success
    ).toBe(false);
  });
});

describe('health sync bodies', () => {
  it('refuses two readings for one day', () => {
    const reading = {
      loggedDate: '2026-12-01',
      weightKg: 70,
      healthReadingId: 'a',
      measuredAt: '2026-12-01T00:30:00.000Z',
    };
    expect(
      importWeightsSchema.safeParse({ readings: [reading, reading] }).success
    ).toBe(false);
    expect(importWeightsSchema.safeParse({ readings: [reading] }).success).toBe(
      true
    );
  });

  it('refuses two totals for one day and a negative total', () => {
    const day = { date: '2026-12-01', steps: 9000 };
    expect(recordStepsSchema.safeParse({ days: [day, day] }).success).toBe(
      false
    );
    expect(
      recordStepsSchema.safeParse({ days: [{ ...day, steps: -1 }] }).success
    ).toBe(false);
  });
});
