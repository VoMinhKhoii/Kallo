import {
  type StalledQuery,
  stalledQueries,
} from '@/lib/infra/db/in-flight-queries';

export const STALL_REPORT_MS = 10_000;
export const STALLED_QUERY_MS = 5_000;

export function describeStall(
  route: string,
  waitedMs: number,
  pending: string[],
  queries: { inFlight: number; stalled: StalledQuery[] }
): string {
  return JSON.stringify({
    severity: 'WARNING',
    message: 'request-stalled',
    route,
    waitedMs,
    pending,
    inFlightQueries: queries.inFlight,
    stalledQueries: queries.stalled,
  });
}

export function watchStall(
  route: string,
  steps: Record<string, Promise<unknown>>,
  log: (line: string) => void = console.warn
): () => void {
  const startedAt = Date.now();
  const settled = new Set<string>();
  for (const [name, step] of Object.entries(steps)) {
    const markSettled = () => settled.add(name);
    step.then(markSettled, markSettled);
  }
  const timer = setTimeout(() => {
    const pending = Object.keys(steps).filter((name) => !settled.has(name));
    log(
      describeStall(
        route,
        Date.now() - startedAt,
        pending,
        stalledQueries(STALLED_QUERY_MS)
      )
    );
  }, STALL_REPORT_MS);
  timer.unref?.();
  return () => clearTimeout(timer);
}
