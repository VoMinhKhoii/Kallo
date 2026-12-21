import { afterEach, describe, expect, it } from 'vitest';
import {
  stalledQueries,
  trackInFlightQueries,
} from '@/lib/infra/db/in-flight-queries';

class FakeQuery {
  executed = false;
  active = false;
  state: { pid: number | null } | null = null;
  outcome: 'resolved' | 'rejected' | null = null;
  constructor(readonly strings: readonly string[]) {}
  handle() {
    this.executed = true;
  }
  resolve = (_value: unknown) => {
    this.outcome = 'resolved';
  };
  reject = (_error: unknown) => {
    this.outcome = 'rejected';
  };
}

const open: FakeQuery[] = [];
function run(query: unknown) {
  const sent = query as FakeQuery;
  sent.handle();
  open.push(sent);
  return sent;
}

interface FakeSql {
  unsafe: (text: string) => unknown;
  begin: (callback: (tx: FakeSql) => unknown) => Promise<unknown>;
}

function fakeSql(beginGate?: Promise<void>, commitGate?: Promise<void>) {
  const sql: FakeSql = {
    unsafe: (text: string) => new FakeQuery([text]),
    begin: async (callback) => {
      const begin = run(sql.unsafe('begin'));
      await beginGate;
      begin.resolve([]);
      const result = await callback(fakeSql());
      await commitGate;
      return result;
    },
  };
  return sql;
}

function gate() {
  let open = () => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

afterEach(() => {
  for (const query of open.splice(0)) query.resolve(undefined);
});

describe('trackInFlightQueries', () => {
  it('reports a query postgres.js took but never put on a connection', () => {
    const sql = trackInFlightQueries(fakeSql());
    run(sql.unsafe('select 1 from meals where user_id = $1'));

    expect(stalledQueries(0).stalled).toEqual([
      expect.objectContaining({
        sentToConnection: false,
        activeOnConnection: false,
        connectionPid: null,
        inTransaction: false,
        sql: 'select ? from meals where user_id = $1',
      }),
    ]);
  });

  it('reports the connection a sent query is waiting on', () => {
    const sql = trackInFlightQueries(fakeSql());
    const query = run(sql.unsafe('select 2'));
    query.state = { pid: 4242 };
    query.active = true;

    expect(stalledQueries(0).stalled[0]).toMatchObject({
      sentToConnection: true,
      activeOnConnection: true,
      connectionPid: 4242,
    });
  });

  it('forgets a query once it answers or fails, and still settles it', () => {
    const sql = trackInFlightQueries(fakeSql());
    const answered = run(sql.unsafe('select 3'));
    const failed = run(sql.unsafe('select 4'));

    answered.resolve([]);
    failed.reject(new Error('gone'));

    expect(stalledQueries(0).inFlight).toBe(0);
    expect(answered.outcome).toBe('resolved');
    expect(failed.outcome).toBe('rejected');
  });

  it('reports the BEGIN that postgres.js sends itself', async () => {
    const beginGate = gate();
    const sql = trackInFlightQueries(fakeSql(beginGate.promise));
    const transaction = sql.begin(async () => 'done');

    expect(stalledQueries(0).stalled).toEqual([
      expect.objectContaining({ sql: 'begin', sentToConnection: false }),
    ]);
    beginGate.open();
    await transaction;
    expect(stalledQueries(0).inFlight).toBe(0);
  });

  it('marks queries inside a transaction and reports its end until it settles', async () => {
    const commitGate = gate();
    const sql = trackInFlightQueries(fakeSql(undefined, commitGate.promise));
    let inside: ReturnType<typeof stalledQueries> | null = null;
    const transaction = sql.begin(async (tx) => {
      const query = run(tx.unsafe('select 5'));
      inside = stalledQueries(0);
      query.resolve([]);
      return 'done';
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(inside).toMatchObject({
      stalled: [{ sql: 'select ?', inTransaction: true }],
    });
    expect(stalledQueries(0).stalled).toEqual([
      expect.objectContaining({
        sql: 'COMMIT or ROLLBACK',
        inTransaction: true,
        sentToConnection: null,
      }),
    ]);
    commitGate.open();
    await expect(transaction).resolves.toBe('done');
    expect(stalledQueries(0).inFlight).toBe(0);
  });

  it('leaves out queries younger than the threshold', () => {
    const sql = trackInFlightQueries(fakeSql());
    run(sql.unsafe('select 6'));

    expect(stalledQueries(5000)).toEqual({ inFlight: 1, stalled: [] });
  });

  it('counts a query once however often it is awaited', () => {
    const sql = trackInFlightQueries(fakeSql());
    const query = run(sql.unsafe('select 7'));
    query.handle();

    expect(stalledQueries(0).inFlight).toBe(1);
  });

  it('keeps request values out of the logged SQL', () => {
    const sql = trackInFlightQueries(fakeSql());
    run(
      sql.unsafe(
        "select DATE(logged_at + (420::integer * INTERVAL '1 minute')) from meals where user_id = $1 and x = 2.5"
      )
    );

    expect(stalledQueries(0).stalled[0]?.sql).toBe(
      'select DATE(logged_at + (?::integer * INTERVAL ?)) from meals where user_id = $1 and x = ?'
    );
  });
});
