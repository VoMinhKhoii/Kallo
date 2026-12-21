import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InFlightReport } from '@/lib/infra/db/in-flight-queries';
import {
  awaitWatched,
  STALL_REPORT_MS,
} from '@/lib/infra/telemetry/monitoring/request-stall';

const report = (): InFlightReport => ({
  inFlight: 9,
  stalled: [
    {
      ageMs: 9800,
      inTransaction: true,
      sentToConnection: false,
      activeOnConnection: false,
      connectionPid: null,
      sql: 'select ? from meals',
    },
  ],
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('awaitWatched', () => {
  it('returns each step under its own name', async () => {
    const log = vi.fn();
    await expect(
      awaitWatched(
        'GET /api/v1/dashboard',
        { profile: Promise.resolve('p'), day: Promise.resolve(2) },
        log,
        report
      )
    ).resolves.toEqual({ profile: 'p', day: 2 });
    await vi.advanceTimersByTimeAsync(STALL_REPORT_MS);
    expect(log).not.toHaveBeenCalled();
  });

  it('rejects as Promise.all would', async () => {
    const result = awaitWatched(
      'GET /api/v1/dashboard',
      { day: Promise.reject(new Error('failed')) },
      vi.fn(),
      report
    );
    await expect(result).rejects.toThrow('failed');
  });

  it('names the steps still waiting and the queries behind them', async () => {
    const log = vi.fn();
    void awaitWatched(
      'GET /api/v1/dashboard',
      {
        profile: Promise.resolve('done'),
        day: new Promise(() => {}),
        heatmap: new Promise(() => {}),
      },
      log,
      report
    );
    await vi.advanceTimersByTimeAsync(STALL_REPORT_MS);

    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      severity: 'WARNING',
      message: 'request-stalled',
      route: 'GET /api/v1/dashboard',
      waitedMs: STALL_REPORT_MS,
      pending: ['day', 'heatmap'],
      inFlightQueries: 9,
      stalledQueries: report().stalled,
    });
  });
});
