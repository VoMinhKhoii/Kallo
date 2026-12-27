import { drizzle } from 'drizzle-orm/pg-proxy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const query = vi.hoisted(() => vi.fn());
vi.mock('@/lib/infra/db/client', () => ({ db: drizzle(query) }));

import { loadCandidates, loadDayMarks } from '@/lib/domain/reminders/load';
import type { PushPlatform } from '@/lib/infra/push/types';

describe('loadCandidates', () => {
  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [] });
  });

  it.each<[PushPlatform[], string]>([
    [['ios'], '"push_tokens"."platform" in ($1)'],
    [['android'], '"push_tokens"."platform" in ($1)'],
    [['ios', 'android'], '"push_tokens"."platform" in ($1, $2)'],
  ])('only reads devices on %s', async (platforms, predicate) => {
    await loadCandidates(platforms);

    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain(predicate);
    expect(params.slice(0, platforms.length)).toEqual(platforms);
  });

  it('finds nobody when no transport is configured', async () => {
    await loadCandidates([]);

    expect(query.mock.calls[0][0]).toContain('where (false and');
  });
});

describe('loadDayMarks', () => {
  it('reads confirmed and skipped days in one statement, for these people only', async () => {
    query.mockReset();
    query.mockResolvedValue({
      rows: [
        ['user-a', '2026-11-03', '2026-11-04T01:10:00Z'],
        ['user-b', '2026-11-03', '2026-11-04T01:20:00Z'],
      ],
    });

    const marks = await loadDayMarks(['user-a', 'user-b'], ['2026-11-03']);

    expect(marks.map((mark) => mark.userId)).toEqual(['user-a', 'user-b']);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0];
    const [confirmed, skipped] = sql.split('union all');
    expect(confirmed).toContain('from "day_completion_marks"');
    expect(skipped).toContain('from "day_skips"');
    expect(skipped).toContain('"day_skips"."user_id" in ($4, $5)');
    expect(params).toEqual([
      'user-a',
      'user-b',
      '2026-11-03',
      'user-a',
      'user-b',
      '2026-11-03',
    ]);
  });
});
