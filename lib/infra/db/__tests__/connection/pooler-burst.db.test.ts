import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db, warmDbPool } from '@/lib/infra/db/client';
import { stalledQueries } from '@/lib/infra/db/in-flight-queries';

process.env.DB_POOL_MAX = '4';

type Row = { x: number };

const withoutParameters = async (x: number) => {
  const rows = await db.execute<Row>(sql.raw(`select ${x} as x`));
  return rows[0]?.x;
};
const withParameters = async (x: number) => {
  const rows = await db.execute<Row>(sql`select ${x}::int as x`);
  return rows[0]?.x;
};
const inTransaction = (x: number) =>
  db.transaction(async (tx) => {
    const rows = await tx.execute<Row>(sql`select ${x}::int as x`);
    return rows[0]?.x;
  });

describe.skipIf(!process.env.DATABASE_URL)(
  'a burst larger than the pool',
  () => {
    it('is answered in full, one query at a time per connection', async () => {
      await warmDbPool();

      const expected = Array.from({ length: 30 }, (_, x) => x);
      const answers = Promise.all(
        expected.map((x) => {
          if (x % 10 === 0) return withoutParameters(x);
          return x % 10 === 5 ? inTransaction(x) : withParameters(x);
        })
      );
      await new Promise((resolve) => setImmediate(resolve));
      const queuedBehindAnother = stalledQueries(0).stalled.filter(
        (query) => query.sentToConnection && !query.activeOnConnection
      );

      expect(queuedBehindAnother).toEqual([]);
      await expect(answers).resolves.toEqual(expected);
    }, 15_000);
  }
);
