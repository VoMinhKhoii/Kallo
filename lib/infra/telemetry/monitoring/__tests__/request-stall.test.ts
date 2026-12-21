import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STALL_REPORT_MS,
  watchStall,
} from '@/lib/infra/telemetry/monitoring/request-stall';

vi.mock('@/lib/infra/db/in-flight-queries', () => ({
  stalledQueries: () => ({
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
  }),
}));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('watchStall', () => {
  it('names the steps still waiting and the queries behind them', async () => {
    const log = vi.fn();
    watchStall(
      'GET /api/v1/dashboard',
      {
        profile: Promise.resolve('done'),
        day: new Promise(() => {}),
        heatmap: Promise.reject(new Error('failed')),
      },
      log
    );
    await vi.advanceTimersByTimeAsync(STALL_REPORT_MS);

    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      severity: 'WARNING',
      message: 'request-stalled',
      route: 'GET /api/v1/dashboard',
      waitedMs: STALL_REPORT_MS,
      pending: ['day'],
      inFlightQueries: 9,
      stalledQueries: [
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
  });

  it('stays quiet when the request finishes in time', async () => {
    const log = vi.fn();
    const stop = watchStall(
      'GET /api/v1/dashboard',
      { day: new Promise(() => {}) },
      log
    );
    await vi.advanceTimersByTimeAsync(STALL_REPORT_MS - 1);
    stop();
    await vi.advanceTimersByTimeAsync(STALL_REPORT_MS);

    expect(log).not.toHaveBeenCalled();
  });
});
