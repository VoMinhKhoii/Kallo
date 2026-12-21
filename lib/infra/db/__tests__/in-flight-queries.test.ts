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

function fakeSql() {
  const sql = (strings: TemplateStringsArray) => new FakeQuery([...strings]);
  return Object.assign(sql, {
    unsafe: (text: string) => new FakeQuery([text]),
    begin: (callback: (tx: unknown) => unknown) => callback(fakeSql()),
    identifier: (name: string) => ({ name }),
    options: { max: 8 },
  });
}

const open: FakeQuery[] = [];
function run(query: FakeQuery) {
  query.handle();
  open.push(query);
  return query;
}

afterEach(() => {
  for (const query of open.splice(0)) query.resolve(undefined);
});

describe('trackInFlightQueries', () => {
  it('reports a query postgres.js took but never put on a connection', () => {
    const sql = trackInFlightQueries(fakeSql());
    run(sql.unsafe('select 1 from meals where user_id = $1'));

    const { stalled } = stalledQueries(0, Date.now() + 6000);
    expect(stalled).toEqual([
      expect.objectContaining({
        sentToConnection: false,
        awaitingReply: false,
        backendPid: null,
        inTransaction: false,
        sql: 'select 1 from meals where user_id = $1',
      }),
    ]);
  });

  it('reports the backend a sent query is waiting on', () => {
    const sql = trackInFlightQueries(fakeSql());
    const query = run(sql.unsafe('select 2'));
    query.state = { pid: 4242 };
    query.active = true;

    expect(stalledQueries(0).stalled[0]).toMatchObject({
      sentToConnection: true,
      awaitingReply: true,
      backendPid: 4242,
    });
  });

  it('forgets a query once it answers or fails, and still settles it', () => {
    const sql = trackInFlightQueries(fakeSql());
    const answered = run(sql.unsafe('select 3'));
    const failed = run(sql`select 4`);

    answered.resolve([]);
    failed.reject(new Error('gone'));

    expect(stalledQueries(0).inFlight).toBe(0);
    expect(answered.outcome).toBe('resolved');
    expect(failed.outcome).toBe('rejected');
  });

  it('marks queries run inside a transaction', () => {
    const sql = trackInFlightQueries(fakeSql());
    sql.begin((tx) => {
      run((tx as ReturnType<typeof fakeSql>).unsafe('select 5'));
    });

    expect(stalledQueries(0).stalled[0]?.inTransaction).toBe(true);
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

  it('passes helpers and options through untouched', () => {
    const sql = trackInFlightQueries(fakeSql());

    expect(sql.identifier('meals')).toEqual({ name: 'meals' });
    expect(sql.options).toEqual({ max: 8 });
    expect(stalledQueries(0).inFlight).toBe(0);
  });
});
