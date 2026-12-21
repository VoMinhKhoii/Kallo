interface PostgresQuery {
  strings: readonly string[];
  executed: boolean;
  active: boolean;
  state: { pid: number | null } | null;
  handle: (...args: unknown[]) => unknown;
  resolve: (value: unknown) => unknown;
  reject: (error: unknown) => unknown;
}

interface PendingQuery {
  query: PostgresQuery;
  startedAt: number;
  inTransaction: boolean;
}

export interface StalledQuery {
  ageMs: number;
  inTransaction: boolean;
  sentToConnection: boolean;
  awaitingReply: boolean;
  backendPid: number | null;
  sql: string;
}

const MAX_REPORTED = 10;
const MAX_SQL_CHARS = 160;
const PENDING_KEY = Symbol.for('kallo.db.pendingQueries');

function pendingQueries(): Set<PendingQuery> {
  const store = globalThis as typeof globalThis & {
    [PENDING_KEY]?: Set<PendingQuery>;
  };
  store[PENDING_KEY] ??= new Set();
  return store[PENDING_KEY];
}

function isQuery(value: unknown): value is PostgresQuery {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as PostgresQuery).handle === 'function' &&
    Array.isArray((value as PostgresQuery).strings)
  );
}

function remember(query: PostgresQuery, inTransaction: boolean) {
  const entry: PendingQuery = { query, startedAt: Date.now(), inTransaction };
  const pending = pendingQueries();
  pending.add(entry);
  const { resolve, reject } = query;
  query.resolve = (value) => {
    pending.delete(entry);
    return resolve(value);
  };
  query.reject = (error) => {
    pending.delete(entry);
    return reject(error);
  };
}

function watchQuery<T>(query: T, inTransaction: boolean): T {
  if (!isQuery(query)) return query;
  const handle = query.handle;
  query.handle = function (this: PostgresQuery, ...args: unknown[]) {
    if (!this.executed) remember(this, inTransaction);
    return handle.apply(this, args);
  };
  return query;
}

export function trackInFlightQueries<T extends object>(
  sql: T,
  inTransaction = false
): T {
  return new Proxy(sql, {
    apply(target, thisArg, args) {
      return watchQuery(
        Reflect.apply(target as (...a: unknown[]) => unknown, thisArg, args),
        inTransaction
      );
    },
    get(target, prop) {
      const value = Reflect.get(target, prop);
      if (typeof value !== 'function') return value;
      if (prop === 'unsafe') {
        return (...args: unknown[]) =>
          watchQuery(Reflect.apply(value, target, args), inTransaction);
      }
      if (prop === 'begin') {
        return (...args: unknown[]) => {
          const callback = args.at(-1);
          if (typeof callback !== 'function') {
            return Reflect.apply(value, target, args);
          }
          const tracked = (tx: object) =>
            callback(trackInFlightQueries(tx, true));
          return Reflect.apply(value, target, [...args.slice(0, -1), tracked]);
        };
      }
      return value;
    },
  });
}

export function stalledQueries(
  minAgeMs: number,
  now: number = Date.now()
): { inFlight: number; stalled: StalledQuery[] } {
  const pending = [...pendingQueries()];
  const stalled = pending
    .filter((entry) => now - entry.startedAt >= minAgeMs)
    .sort((a, b) => a.startedAt - b.startedAt)
    .slice(0, MAX_REPORTED)
    .map(({ query, startedAt, inTransaction }) => ({
      ageMs: now - startedAt,
      inTransaction,
      sentToConnection: query.state !== null,
      awaitingReply: query.active,
      backendPid: query.state?.pid ?? null,
      sql: query.strings
        .join('?')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_SQL_CHARS),
    }));
  return { inFlight: pending.length, stalled };
}
