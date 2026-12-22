import { describe, expect, it } from 'vitest';
import { orderedPair } from '@/lib/domain/social/friendship';

describe('orderedPair', () => {
  const a = '00000000-0000-0000-0000-000000000001';
  const b = '00000000-0000-0000-0000-000000000002';

  it('orders regardless of which argument is larger', () => {
    expect(orderedPair(b, a)).toEqual({ userLow: a, userHigh: b });
  });

  it('throws when both ids are identical', () => {
    expect(() => orderedPair(a, a)).toThrow();
  });
});
