import { describe, expect, it } from 'vitest';
import { graphemePrefix } from '@/lib/core/text/grapheme-prefix';

describe('graphemePrefix', () => {
  it.each([
    ['', 1, ''],
    ['a', 0, ''],
    ['abc', 2, 'ab'],
    ['bo\u0300', 2, 'b'],
    ['a🍜', 2, 'a'],
    ['a👍🏽', 3, 'a'],
    ['👩‍🍳', 3, ''],
    ['a🍜!', 3, 'a🍜'],
    ['a🍜', 3, 'a🍜'],
  ] as const)(
    'keeps whole characters in %s within %i UTF-16 units',
    (text, limit, expected) => {
      expect(graphemePrefix(text, limit)).toBe(expected);
    }
  );
});
