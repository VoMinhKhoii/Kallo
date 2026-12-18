import { describe, expect, it } from 'vitest';
import { countRegressions, namedRegressions } from '../regression-of.mjs';

const body = (section: string) =>
  `## Summary\n\nFixes the thing from #900.\n\n## Regression of\n\n<!-- The PR whose defect this fixes (#123), or "none". -->\n\n${section}\n\n## How to revert\n\nRevert #901.\n`;

describe('namedRegressions', () => {
  it('reads the PR a fix names', () => {
    expect(namedRegressions(body('#640'))).toEqual([640]);
  });

  it('reads every PR when a fix names two', () => {
    expect(namedRegressions(body('#640 and #648.'))).toEqual([640, 648]);
  });

  it.each([
    'none',
    'None.',
    'None. The original widgets in #553 and #648 only displayed intake.',
  ])('counts nothing for %s', (section) => {
    expect(namedRegressions(body(section))).toEqual([]);
  });

  it('ignores numbers outside the section and in the template comment', () => {
    expect(namedRegressions(body(''))).toEqual([]);
  });

  it('counts nothing when the body has no section', () => {
    expect(namedRegressions('## Summary\n\nFixes #640.')).toEqual([]);
    expect(namedRegressions(null)).toEqual([]);
  });
});

describe('countRegressions', () => {
  const now = Date.parse('2026-12-19T00:00:00Z');
  const pr = (number: number, mergedAt: string, section = 'none') => ({
    number,
    mergedAt,
    body: body(section),
  });

  it('counts a fix merged in the window for a PR merged within 14 days before it', () => {
    const result = countRegressions(
      [pr(10, '2026-12-01T00:00:00Z'), pr(11, '2026-12-10T00:00:00Z', '#10')],
      now
    );
    expect(result).toEqual({
      windowDays: 14,
      merged: 1,
      count: 1,
      fixes: [{ number: 11, regressionOf: [10] }],
    });
  });

  it('skips a fix for a PR merged more than 14 days before it', () => {
    const result = countRegressions(
      [pr(10, '2026-11-20T00:00:00Z'), pr(11, '2026-12-10T00:00:00Z', '#10')],
      now
    );
    expect(result.count).toBe(0);
  });

  it('skips a fix that was itself merged before the window', () => {
    const result = countRegressions(
      [pr(10, '2026-11-25T00:00:00Z'), pr(11, '2026-12-01T00:00:00Z', '#10')],
      now
    );
    expect(result).toMatchObject({ merged: 0, count: 0 });
  });

  it('skips a named PR that merged after the fix', () => {
    const result = countRegressions(
      [pr(12, '2026-12-17T00:00:00Z'), pr(11, '2026-12-16T00:00:00Z', '#12')],
      now
    );
    expect(result.count).toBe(0);
  });

  it('skips a named PR that is not in the list', () => {
    const result = countRegressions(
      [pr(11, '2026-12-10T00:00:00Z', '#9')],
      now
    );
    expect(result.count).toBe(0);
  });
});
