import { drizzle } from 'drizzle-orm/pg-proxy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
vi.mock('@/lib/infra/db/client', () => ({ db: drizzle(query) }));

import { loadPushDevices } from '@/lib/domain/notifications/push-devices';

const OWNER = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

describe('loadPushDevices', () => {
  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [[OWNER, 'owner-pixel', 'android']] });
  });

  it('reads only devices on a platform push can reach', async () => {
    await expect(loadPushDevices([OWNER], ['android'])).resolves.toEqual([
      { userId: OWNER, token: 'owner-pixel', platform: 'android' },
    ]);

    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('"push_tokens"."platform" in ($2)');
    expect(params).toEqual([OWNER, 'android']);
  });

  it('reads nobody when no transport is configured', async () => {
    await loadPushDevices([OWNER], []);

    expect(query.mock.calls[0][0]).toMatch(/and false\)/);
  });
});
