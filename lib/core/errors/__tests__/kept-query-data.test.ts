import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';
import { isAccessLoss, keptQueryData } from '@/lib/core/errors/kept-query-data';

const readout = (overrides: Partial<Parameters<typeof keptQueryData>[0]>) => ({
  data: undefined as string | undefined,
  error: null as unknown,
  isError: false,
  isFetching: false,
  errorUpdateCount: 0,
  ...overrides,
});

describe('keptQueryData', () => {
  it('keeps the last good answer through a failed refresh', () => {
    expect(
      keptQueryData(
        readout({ data: 'day', isError: true, error: new Error('offline') })
      )
    ).toEqual({ data: 'day', failed: false, retrying: false });
  });

  it.each([401, 403])('drops the kept answer on access loss (%i)', (status) => {
    expect(
      keptQueryData(
        readout({
          data: 'day',
          isError: true,
          error: new ApiError('FORBIDDEN', status, false),
        })
      )
    ).toEqual({ data: undefined, failed: true, retrying: false });
  });

  it('keeps a first-load failure busy while it is fetched again', () => {
    expect(
      keptQueryData(readout({ isFetching: true, errorUpdateCount: 1 }))
    ).toEqual({ data: undefined, failed: true, retrying: true });
  });

  it('reads a first fetch that never failed as plain loading', () => {
    expect(keptQueryData(readout({ isFetching: true }))).toEqual({
      data: undefined,
      failed: false,
      retrying: false,
    });
  });
});

describe('isAccessLoss', () => {
  it('only counts signed-out and forbidden answers', () => {
    expect(isAccessLoss(new ApiError('UNAUTHORIZED', 401, false))).toBe(true);
    expect(isAccessLoss(new ApiError('INTERNAL', 500, true))).toBe(false);
    expect(isAccessLoss(new Error('offline'))).toBe(false);
  });
});
