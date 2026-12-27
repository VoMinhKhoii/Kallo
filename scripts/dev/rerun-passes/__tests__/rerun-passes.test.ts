import { describe, expect, it } from 'vitest';
import {
  countRerunPasses,
  failedLines,
  failedSteps,
} from '../rerun-passes.mjs';

const ESC = String.fromCharCode(27);

describe('failedSteps', () => {
  it('names the failed step and reads every shard as one step', () => {
    const jobs = [
      {
        id: 1,
        name: 'Unit Test (7/10)',
        conclusion: 'failure',
        steps: [
          { name: 'Set up job', conclusion: 'success' },
          { name: 'Run bun run test -- --shard=7/10', conclusion: 'failure' },
        ],
      },
      { id: 2, name: 'Lint (Biome)', conclusion: 'success', steps: [] },
    ];
    expect(failedSteps('CI', jobs)).toEqual([
      {
        jobId: 1,
        step: 'CI / Unit Test (N/M) / Run bun run test -- --shard=N/M',
      },
    ]);
  });

  it('skips the job that only reports the other jobs', () => {
    const jobs = [
      {
        id: 3,
        name: 'CI passed',
        conclusion: 'failure',
        steps: [
          {
            name: 'Run node scripts/ci/affected/verify.mjs',
            conclusion: 'failure',
          },
        ],
      },
    ];
    expect(failedSteps('CI', jobs)).toEqual([]);
  });

  it('skips a cancelled job, which a newer push also produces', () => {
    const jobs = [
      {
        id: 4,
        name: 'E2E (Playwright)',
        conclusion: 'cancelled',
        steps: [{ name: 'Install browsers', conclusion: 'cancelled' }],
      },
    ];
    expect(failedSteps('CI', jobs)).toEqual([]);
  });

  it('keeps a job that failed before any step did', () => {
    const jobs = [{ id: 5, name: 'tour (en)', conclusion: 'failure' }];
    expect(failedSteps('iOS Duo simulator', jobs)).toEqual([
      { jobId: 5, step: 'iOS Duo simulator / tour (en) / no step reported' },
    ]);
  });
});

describe('failedLines', () => {
  it('reads the failing Flutter test without the runner path', () => {
    const log = [
      '2026-11-08T10:00:00.0000000Z ##[group]✅ /home/runner/work/Kallo/Kallo/apps/mobile-flutter/test/a_test.dart: passes',
      '2026-11-08T10:00:01.0000000Z ##[group]❌ /home/runner/work/Kallo/Kallo/apps/mobile-flutter/test/features/dashboard/dashboard_cache_test.dart: each fetch replaces the saved copy (failed)',
      '2026-11-08T10:00:01.1000000Z Expected: <71>',
      '2026-11-08T10:00:02.0000000Z ##[error]202 tests passed, 1 failed.',
      '2026-11-08T10:00:02.1000000Z ##[error]Process completed with exit code 1.',
    ].join('\n');
    expect(failedLines(log)).toEqual([
      '❌ apps/mobile-flutter/test/features/dashboard/dashboard_cache_test.dart: each fetch replaces the saved copy (failed)',
    ]);
  });

  it('reads the failing Vitest test once, without the colour codes', () => {
    const fail = `2026-12-13T10:08:23.3905397Z ${ESC}[41m${ESC}[1m FAIL ${ESC}[22m${ESC}[49m ${ESC}[30m${ESC}[45m dom ${ESC}[49m${ESC}[39m components/settings/privacy/__tests__/ai-consent-row.test.tsx${ESC}[2m > ${ESC}[22mAiConsentRow${ESC}[2m > ${ESC}[22mshows a consent`;
    const log = [
      fail,
      fail,
      '2026-12-13T10:08:23.4020989Z ##[error]Error: expect(element).not.toBeChecked()',
    ].join('\n');
    expect(failedLines(log)).toEqual([
      'FAIL dom components/settings/privacy/__tests__/ai-consent-row.test.tsx > AiConsentRow > shows a consent',
    ]);
  });

  it('reads the failing Bun test, not the error above it', () => {
    const log = [
      '2026-12-27T08:00:00.0000000Z error: expect(received).toBe(expected)',
      '2026-12-27T08:00:00.0000001Z Expected: 3',
      '2026-12-27T08:00:00.0000002Z (fail) dashboard cache > keeps the saved copy [1.37ms]',
      '2026-12-27T08:00:00.0000003Z Ran 2 tests across 2 files. [221.00ms]',
      '2026-12-27T08:00:00.0000004Z error: script "test" exited with code 1',
      '2026-12-27T08:00:00.0000005Z ##[error]Process completed with exit code 1.',
    ].join('\n');
    expect(failedLines(log)).toEqual([
      '(fail) dashboard cache > keeps the saved copy [1.37ms]',
    ]);
  });

  it('falls back to the two lines above a bare exit code', () => {
    const log = [
      '2026-12-22T04:22:10.0000000Z Starting containers',
      '2026-12-22T04:22:19.1363261Z failed to bind host port 0.0.0.0:54322/tcp: address already in use',
      '2026-12-22T04:22:19.1380000Z Try rerunning the command with --debug to troubleshoot the error.',
      '2026-12-22T04:22:19.1389809Z ##[error]Process completed with exit code 1.',
    ].join('\n');
    expect(failedLines(log)).toEqual([
      'failed to bind host port 0.0.0.0:54322/tcp: address already in use',
      'Try rerunning the command with --debug to troubleshoot the error.',
    ]);
  });

  it('reads an error the runner annotated', () => {
    const log =
      '2026-12-24T09:00:00.0000000Z ##[error]Gradle task assembleRelease failed with exit code 1';
    expect(failedLines(log)).toEqual([
      'Gradle task assembleRelease failed with exit code 1',
    ]);
  });

  it('reads nothing from a log that is missing', () => {
    expect(failedLines('')).toEqual([]);
  });
});

describe('countRerunPasses', () => {
  const unit = 'CI / Unit Test (N/M) / Run bun run test -- --shard=N/M';
  const migrations = 'CI / Validate Migrations / Start local Supabase';
  const rerun = (date: string, steps: string[]) => ({
    url: `https://github.com/o/r/actions/runs/${date}`,
    branch: 'feat/x',
    date,
    failures: steps.map((step) => ({ step, lines: [`FAIL ${step}`] })),
  });

  it('is over the limit when one step passed on a rerun in two runs', () => {
    const result = countRerunPasses([
      rerun('2026-12-13', [unit]),
      rerun('2026-12-19', [unit]),
      rerun('2026-12-22', [migrations]),
    ]);
    expect(result).toMatchObject({
      windowDays: 14,
      limit: 2,
      reruns: 3,
      repeated: [unit],
      overLimit: true,
    });
    expect(result.steps.map(({ step, count }) => [step, count])).toEqual([
      [unit, 2],
      [migrations, 1],
    ]);
    expect(result.steps[0].runs[1]).toEqual({
      url: 'https://github.com/o/r/actions/runs/2026-12-19',
      branch: 'feat/x',
      date: '2026-12-19',
      lines: [`FAIL ${unit}`],
    });
  });

  it('counts a step once for a run where two shards failed', () => {
    const result = countRerunPasses([rerun('2026-12-13', [unit, unit])]);
    expect(result.steps).toHaveLength(1);
    expect(result.steps[0].count).toBe(1);
    expect(result.steps[0].runs[0].lines).toHaveLength(2);
    expect(result.overLimit).toBe(false);
  });

  it('leaves out a rerun whose earlier attempt had no failed job', () => {
    const result = countRerunPasses([rerun('2026-12-13', [])]);
    expect(result).toMatchObject({ reruns: 0, steps: [], overLimit: false });
  });
});
