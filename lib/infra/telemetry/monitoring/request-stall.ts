import {
  type InFlightReport,
  stalledQueries,
} from '@/lib/infra/db/in-flight-queries';

export const STALL_REPORT_MS = 10_000;
export const STALLED_QUERY_MS = 5_000;

export async function awaitWatched<T extends Record<string, Promise<unknown>>>(
  route: string,
  steps: T,
  log: (line: string) => void = console.warn,
  report: () => InFlightReport = () => stalledQueries(STALLED_QUERY_MS)
): Promise<{ [K in keyof T]: Awaited<T[K]> }> {
  const startedAt = Date.now();
  const names = Object.keys(steps);
  const settled = new Set<string>();
  for (const name of names) {
    const markSettled = () => settled.add(name);
    steps[name].then(markSettled, markSettled);
  }
  const timer = setTimeout(() => {
    const queries = report();
    log(
      JSON.stringify({
        severity: 'WARNING',
        message: 'request-stalled',
        route,
        waitedMs: Date.now() - startedAt,
        pending: names.filter((name) => !settled.has(name)),
        inFlightQueries: queries.inFlight,
        stalledQueries: queries.stalled,
      })
    );
  }, STALL_REPORT_MS);
  timer.unref?.();
  try {
    const values = await Promise.all(names.map((name) => steps[name]));
    return Object.fromEntries(
      names.map((name, index) => [name, values[index]])
    ) as { [K in keyof T]: Awaited<T[K]> };
  } finally {
    clearTimeout(timer);
  }
}
