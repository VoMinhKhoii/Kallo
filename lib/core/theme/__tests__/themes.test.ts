import { describe, expect, it } from 'vitest';
import { isThemeChoice } from '../themes';

describe('theme choices', () => {
  it.each([
    ['system', true],
    ['aurora', true],
    ['graphite', false],
    ['', false],
    [undefined, false],
  ])('isThemeChoice(%s) is %s', (value, expected) => {
    expect(isThemeChoice(value)).toBe(expected);
  });
});
