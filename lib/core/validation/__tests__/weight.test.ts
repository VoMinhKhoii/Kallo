import { describe, expect, it } from 'vitest';
import { weightLogSchema } from '@/lib/core/validation/weight';

describe('weightLogSchema', () => {
  it('rejects impossible calendar dates', () => {
    const result = weightLogSchema.safeParse({
      loggedDate: '2026-02-30',
      weightKg: 70.5,
    });

    expect(result.success).toBe(false);
  });
});
