import { drizzle } from 'drizzle-orm/pg-proxy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const query = vi.hoisted(() => vi.fn());
vi.mock('@/lib/infra/db/client', () => ({ db: drizzle(query) }));

import { loadCandidates } from '@/lib/domain/reminders/load';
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
