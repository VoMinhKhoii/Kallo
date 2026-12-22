import { describe, expect, it } from 'vitest';
import { readBooleanEnv } from '../feature-flags';

describe('readBooleanEnv', () => {
  it('falls back to default when the env var is empty', () => {
    expect(readBooleanEnv('SOME_FLAG', true, { SOME_FLAG: '' })).toBe(true);
    expect(readBooleanEnv('SOME_FLAG', false, { SOME_FLAG: '   ' })).toBe(
      false
    );
  });

  it.each([
    ['true', true],
    ['1', true],
    ['on', true],
    ['yes', true],
    ['enabled', true],
    ['enable', true],
    ['TRUE', true],
    ['  on  ', true],
  ])('parses %s as true', (input, expected) => {
    expect(readBooleanEnv('SOME_FLAG', false, { SOME_FLAG: input })).toBe(
      expected
    );
  });

  it.each([
    ['false', false],
    ['0', false],
    ['off', false],
    ['no', false],
    ['disabled', false],
    ['disable', false],
    ['FALSE', false],
    ['  off  ', false],
  ])('parses %s as false', (input, expected) => {
    expect(readBooleanEnv('SOME_FLAG', true, { SOME_FLAG: input })).toBe(
      expected
    );
  });

  it('falls back to default for unrecognized values rather than guessing', () => {
    expect(readBooleanEnv('SOME_FLAG', true, { SOME_FLAG: 'maybe' })).toBe(
      true
    );
    expect(readBooleanEnv('SOME_FLAG', false, { SOME_FLAG: 'sometimes' })).toBe(
      false
    );
  });
});
