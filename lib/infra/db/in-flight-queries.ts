interface PostgresQuery {
  strings: readonly string[];
  handler: unknown;
  executed: boolean;
  active: boolean;
  state: { pid: number | null } | null;
  handle(...args: unknown[]): unknown;
  resolve(value: unknown): unknown;
  reject(error: unknown): unknown;
}

interface QuerySource {
  unsafe(query: string): unknown;
}

export interface StalledQuery {
  ageMs: number;
  inTransaction: boolean;
  sentToConnection: boolean;
  activeOnConnection: boolean;
  connectionPid: number | null;
  sql: string;
}

export interface InFlightReport {
  inFlight: number;
  stalled: StalledQuery[];
}

interface Tracker {
  pending: Map<PostgresQuery, number>;
  rootHandler: unknown;
}

const MAX_SQL_CHARS = 160;
const TRACKER_KEY = Symbol.for('kallo.db.inFlightQueries');
const PATCHED_KEY = Symbol.for('kallo.db.inFlightQueries.patched');

function tracker(): Tracker {
  const store = globalThis as typeof globalThis & { [TRACKER_KEY]?: Tracker };
  store[TRACKER_KEY] ??= { pending: new Map(), rootHandler: null };
  return store[TRACKER_KEY];
}

function remember(query: PostgresQuery) {
  const { pending } = tracker();
  pending.set(query, Date.now());
  const { resolve, reject } = query;
  query.resolve = (value) => {
    pending.delete(query);
    return resolve(value);
  };
  query.reject = (error) => {
    pending.delete(query);
    return reject(error);
  };
}

export function trackInFlightQueries(sql: QuerySource): void {
  const probe = sql.unsafe('') as PostgresQuery;
  tracker().rootHandler = probe.handler;
  const prototype = Object.getPrototypeOf(probe) as PostgresQuery & {
    [PATCHED_KEY]?: true;
  };
  if (prototype[PATCHED_KEY]) return;
  prototype[PATCHED_KEY] = true;
  const handle = prototype.handle;
  prototype.handle = function (this: PostgresQuery, ...args: unknown[]) {
    if (!this.executed) remember(this);
    return handle.apply(this, args);
  };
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

export function stalledQueries(
  minAgeMs: number,
  now: number = Date.now()
): InFlightReport {
  const { pending, rootHandler } = tracker();
  const stalled = [...pending]
    .filter(([, startedAt]) => now - startedAt >= minAgeMs)
    .sort((a, b) => a[1] - b[1])
    .map(([query, startedAt]) => ({
      ageMs: now - startedAt,
      inTransaction: query.handler !== rootHandler,
      sentToConnection: query.state !== null,
      activeOnConnection: query.active,
      connectionPid: query.state?.pid ?? null,
      sql: redactedSql(query.strings),
    }));
  return { inFlight: pending.size, stalled };
}
