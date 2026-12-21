interface PostgresQuery {
  strings: readonly string[];
  executed: boolean;
  active: boolean;
  state: { pid: number | null } | null;
  handle: (...args: unknown[]) => unknown;
  resolve: (value: unknown) => unknown;
  reject: (error: unknown) => unknown;
}

interface TrackableSql {
  unsafe: (...args: unknown[]) => unknown;
  begin: (...args: unknown[]) => Promise<unknown>;
}

interface PendingQuery {
  query: PostgresQuery | null;
  sql: string;
  startedAt: number;
  inTransaction: boolean;
}

export interface StalledQuery {
  ageMs: number;
  inTransaction: boolean;
  sentToConnection: boolean | null;
  activeOnConnection: boolean | null;
  connectionPid: number | null;
  sql: string;
}

const MAX_SQL_CHARS = 160;
const TRANSACTION_END = 'COMMIT or ROLLBACK';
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

function redactedSql(strings: readonly string[]): string {
  return strings
    .join('?')
    .replace(/'(?:[^']|'')*'/g, '?')
    .replace(/(?<!\$)\b\d+(?:\.\d+)?\b/g, '?')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SQL_CHARS);
}

function remember(entry: PendingQuery): PendingQuery {
  pendingQueries().add(entry);
  return entry;
}

function rememberQuery(query: PostgresQuery, inTransaction: boolean) {
  const entry = remember({
    query,
    sql: redactedSql(query.strings),
    startedAt: Date.now(),
    inTransaction,
  });
  const { resolve, reject } = query;
  query.resolve = (value) => {
    pendingQueries().delete(entry);
    return resolve(value);
  };
  query.reject = (error) => {
    pendingQueries().delete(entry);
    return reject(error);
  };
}

function watchQuery<T>(query: T, inTransaction: boolean): T {
  if (!isQuery(query)) return query;
  const handle = query.handle;
  query.handle = function (this: PostgresQuery, ...args: unknown[]) {
    if (!this.executed) rememberQuery(this, inTransaction);
    return handle.apply(this, args);
  };
  return query;
}

function trackUnsafe(sql: TrackableSql, inTransaction: boolean) {
  const unsafe = sql.unsafe;
  sql.unsafe = (...args) => watchQuery(unsafe(...args), inTransaction);
}

export function trackInFlightQueries<T extends object>(client: T): T {
  const sql = client as unknown as TrackableSql;
  trackUnsafe(sql, false);
  const begin = sql.begin;
  sql.begin = (...args) => {
    const callback = args.at(-1);
    if (typeof callback !== 'function') return begin(...args);
    let ending: PendingQuery | null = null;
    const run = begin(...args.slice(0, -1), async (tx: TrackableSql) => {
      trackUnsafe(tx, true);
      try {
        const result = callback(tx);
        return await (Array.isArray(result) ? Promise.all(result) : result);
      } finally {
        ending = remember({
          query: null,
          sql: TRANSACTION_END,
          startedAt: Date.now(),
          inTransaction: true,
        });
      }
    });
    return run.finally(() => {
      if (ending) pendingQueries().delete(ending);
    });
  };
  return client;
}

export function stalledQueries(
  minAgeMs: number,
  now: number = Date.now()
): { inFlight: number; stalled: StalledQuery[] } {
  const pending = [...pendingQueries()];
  const stalled = pending
    .filter((entry) => now - entry.startedAt >= minAgeMs)
    .sort((a, b) => a.startedAt - b.startedAt)
    .map(({ query, sql, startedAt, inTransaction }) => ({
      ageMs: now - startedAt,
      inTransaction,
      sentToConnection: query ? query.state !== null : null,
      activeOnConnection: query ? query.active : null,
      connectionPid: query?.state?.pid ?? null,
      sql,
    }));
  return { inFlight: pending.length, stalled };
}
