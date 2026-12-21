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
  constructor(
    readonly strings: readonly string[],
    readonly handler: unknown
  ) {}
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

function fakeClient() {
  const root = () => {};
  const transaction = () => {};
  const client = {
    unsafe: (text: string) => new FakeQuery([text], root),
    tagged: (...strings: string[]) => new FakeQuery(strings, root),
    inTransaction: (text: string) => new FakeQuery([text], transaction),
  };
  trackInFlightQueries(client);
  return client;
}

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
    const client = fakeClient();
    run(client.unsafe('select 1 from meals where user_id = $1'));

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
    const client = fakeClient();
    const query = run(client.unsafe('select 2'));
    query.state = { pid: 4242 };
    query.active = true;

    expect(stalledQueries(0).stalled[0]).toMatchObject({
      sentToConnection: true,
      activeOnConnection: true,
      connectionPid: 4242,
    });
  });

  it('forgets a query once it answers or fails, and still settles it', () => {
    const client = fakeClient();
    const answered = run(client.unsafe('select 3'));
    const failed = run(client.tagged('select ', ''));

    answered.resolve([]);
    failed.reject(new Error('gone'));

    expect(stalledQueries(0).inFlight).toBe(0);
    expect(answered.outcome).toBe('resolved');
    expect(failed.outcome).toBe('rejected');
  });

  it('tells transaction statements from pool queries by their handler', () => {
    const client = fakeClient();
    run(client.unsafe('begin'));
    run(client.inTransaction('commit'));

    expect(
      stalledQueries(0).stalled.map(({ sql, inTransaction }) => ({
        sql,
        inTransaction,
      }))
    ).toEqual([
      { sql: 'begin', inTransaction: false },
      { sql: 'commit', inTransaction: true },
    ]);
  });

  it('leaves out queries younger than the threshold', () => {
    const client = fakeClient();
    run(client.unsafe('select 6'));

    expect(stalledQueries(5000)).toEqual({ inFlight: 1, stalled: [] });
  });

  it('counts a query once however often it is awaited or tracked', () => {
    const client = fakeClient();
    trackInFlightQueries(client);
    const query = run(client.unsafe('select 7'));
    query.handle();

    expect(stalledQueries(0).inFlight).toBe(1);
  });

  it('keeps request values out of the logged SQL', () => {
    const client = fakeClient();
    run(
      client.tagged(
        "select DATE(logged_at + (420::integer * INTERVAL '1 minute')) from meals where user_id = ",
        ' and x = 2.5'
      )
    );

    expect(stalledQueries(0).stalled[0]?.sql).toBe(
      'select DATE(logged_at + (?::integer * INTERVAL ?)) from meals where user_id = ? and x = ?'
    );
  });
});
