import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockUser,
  mockGetUser,
  mockTxExecute,
  mockTxSelect,
  mockTxInsert,
  mockTx,
} = vi.hoisted(() => {
  const mockTxExecute = vi.fn();
  const mockTxSelect = vi.fn();
  const mockTxInsert = vi.fn();
  return {
    mockUser: { id: 'user-123', email: 'test@example.com' },
    mockGetUser: vi.fn(),
    mockTxExecute,
    mockTxSelect,
    mockTxInsert,
    mockTx: {
      execute: mockTxExecute,
      select: mockTxSelect,
      insert: mockTxInsert,
    },
  };
});

vi.mock('@/lib/infra/supabase/server', () => ({
  createClient: vi.fn().mockResolvedValue({ auth: { getUser: mockGetUser } }),
}));

const { putObject, listObjects, assertUploadsAllowed } = vi.hoisted(() => ({
  putObject: vi.fn(),
  listObjects: vi.fn(),
  assertUploadsAllowed: vi.fn(),
}));

vi.mock('@/lib/infra/storage/object-storage', () => ({
  putObject,
  listObjects,
  assertUploadsAllowed,
}));

vi.mock('@/lib/infra/db/client', () => ({
  db: {
    transaction: vi.fn((fn: (tx: typeof mockTx) => Promise<unknown>) =>
      fn(mockTx)
    ),
  },
}));

vi.mock('@/lib/infra/db/schema', () => ({
  userFeedback: {
    id: 'userFeedback.id',
    userId: 'userFeedback.userId',
    createdAt: 'userFeedback.createdAt',
  },
}));

import {
  submitFeedbackAction,
  uploadFeedbackScreenshotAction,
} from '@/lib/actions/support/feedback';

function stubHourlyCount(count: number) {
  mockTxSelect.mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue([{ count }]),
    }),
  });
}

function stubInsertReturning(id: string | null) {
  const values = vi.fn().mockReturnValue({
    onConflictDoNothing: vi.fn().mockReturnValue({
      returning: vi.fn().mockResolvedValue(id ? [{ id }] : []),
    }),
  });
  mockTxInsert.mockReturnValue({ values });
  return values;
}

function stubSelects(...results: unknown[][]) {
  const where = vi.fn();
  for (const rows of results) where.mockResolvedValueOnce(rows);
  mockTxSelect.mockReturnValue({ from: vi.fn().mockReturnValue({ where }) });
  return where;
}

describe('submitFeedbackAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: mockUser }, error: null });
    mockTxExecute.mockResolvedValue(undefined);
  });

  it('inserts with the session user id (never client input) and returns the new id', async () => {
    stubHourlyCount(0);
    const values = stubInsertReturning('fb-1');

    const result = await submitFeedbackAction({
      type: 'bug',
      message: 'The camera crashes on scan.',
      platform: 'ios',
      locale: 'vi',
    });

    expect(result).toEqual({ id: 'fb-1' });
    // The count-then-insert runs behind a per-user advisory lock.
    expect(mockTxExecute).toHaveBeenCalled();
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-123',
        type: 'bug',
        message: 'The camera crashes on scan.',
        platform: 'ios',
        locale: 'vi',
      })
    );
  });

  it('rate-limits after 10 submissions in the last hour', async () => {
    stubHourlyCount(10);
    stubInsertReturning('should-not-be-used');

    await expect(
      submitFeedbackAction({ type: 'idea', message: 'another one' })
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('rejects a screenshotPath that is not owned by the session user', async () => {
    stubHourlyCount(0);
    stubInsertReturning('fb-2');

    await expect(
      submitFeedbackAction({
        type: 'bug',
        message: 'x',
        // valid format, but the owner segment is someone else's id
        screenshotPath:
          '00000000-0000-0000-0000-000000000000/11111111-1111-1111-1111-111111111111.png',
      })
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED', status: 400 });
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('rejects when not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(
      submitFeedbackAction({ type: 'bug', message: 'x' })
    ).rejects.toMatchObject({ code: 'NOT_AUTHENTICATED', status: 401 });
    expect(mockTxSelect).not.toHaveBeenCalled();
  });
});

describe('submitFeedbackAction with a reportId', () => {
  const reportId = '0b7e1c52-6c1f-4d0e-9a43-0d8f2f5b7c11';
  const screenshotPath =
    'user-123/11111111-1111-1111-1111-111111111111.png' as const;
  const input = {
    reportId,
    type: 'bug',
    message: 'The yearly price is missing.',
    appVersion: '1.0.6',
    platform: 'ios',
    locale: 'vi',
    route: '/settings',
    metadata: { os: '26.1', screen: '390x844' },
  } as const;
  const stored = {
    type: 'bug',
    message: 'The yearly price is missing.',
    screenshotPath: null,
    appVersion: '1.0.6',
    platform: 'ios',
    locale: 'vi',
    route: '/settings',
    metadata: { screen: '390x844', os: '26.1' },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: mockUser }, error: null });
    mockTxExecute.mockResolvedValue(undefined);
  });

  it('stores a first attempt under the client id', async () => {
    stubSelects([], [{ count: 0 }]);
    const values = stubInsertReturning(reportId);

    await expect(submitFeedbackAction(input)).resolves.toEqual({
      id: reportId,
    });
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ id: reportId, userId: 'user-123' })
    );
  });

  it('acknowledges a repeat without a second row or a place in the hourly limit', async () => {
    const where = stubSelects([stored], [{ count: 10 }]);

    await expect(submitFeedbackAction(input)).resolves.toEqual({
      id: reportId,
    });
    expect(mockTxExecute).toHaveBeenCalledOnce();
    expect(where).toHaveBeenCalledOnce();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('looks the report up only among the caller’s own rows', async () => {
    const where = stubSelects([stored]);

    await submitFeedbackAction(input);

    const { params } = new PgDialect().sqlToQuery(
      where.mock.calls[0][0] as SQL
    );
    expect(params).toEqual(expect.arrayContaining([reportId, 'user-123']));
  });

  it.each([
    ['topic', { type: 'idea' }],
    ['message', { message: 'Something else.' }],
    ['screenshot', { screenshotPath }],
    ['app version', { appVersion: '1.0.5' }],
    ['platform', { platform: 'android' }],
    ['locale', { locale: 'en' }],
    ['route', { route: '/log' }],
    ['metadata', { metadata: { os: '26.0' } }],
  ])(
    'refuses the id for a report with a different %s',
    async (_field, difference) => {
      stubSelects([{ ...stored, ...difference }], [{ count: 0 }]);

      await expect(submitFeedbackAction(input)).rejects.toMatchObject({
        code: 'CONFLICT',
        status: 409,
      });
      expect(mockTxInsert).not.toHaveBeenCalled();
    }
  );

  it('gives the same refusal when the id belongs to someone else', async () => {
    stubSelects([], [{ count: 0 }]);
    stubInsertReturning(null);

    await expect(submitFeedbackAction(input)).rejects.toMatchObject({
      code: 'CONFLICT',
      status: 409,
      userMessage: 'This report id is already in use.',
    });
  });

  it('still applies the hourly limit to a new id', async () => {
    stubSelects([], [{ count: 10 }]);

    await expect(submitFeedbackAction(input)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
    expect(mockTxInsert).not.toHaveBeenCalled();
  });
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

function pngFile(bytes: Uint8Array = PNG, type = 'image/png', name = 'a.png') {
  return new File([bytes as BlobPart], name, { type });
}

describe('uploadFeedbackScreenshotAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: mockUser }, error: null });
    putObject.mockResolvedValue(undefined);
    listObjects.mockResolvedValue([]);
    assertUploadsAllowed.mockResolvedValue(undefined);
  });

  it('stops at the storage cap before the (billed) quota listing', async () => {
    const { Errors } = await import('@/lib/core/errors/catalog');
    assertUploadsAllowed.mockRejectedValue(Errors.storagePaused());

    await expect(
      uploadFeedbackScreenshotAction(pngFile())
    ).rejects.toMatchObject({ code: 'STORAGE_PAUSED', status: 503 });
    expect(listObjects).not.toHaveBeenCalled();
    expect(putObject).not.toHaveBeenCalled();
  });

  it('passes a cap refusal from the write through unchanged', async () => {
    const { Errors } = await import('@/lib/core/errors/catalog');
    putObject.mockRejectedValue(Errors.storagePaused());

    await expect(
      uploadFeedbackScreenshotAction(pngFile())
    ).rejects.toMatchObject({ code: 'STORAGE_PAUSED' });
  });

  it('stores the bytes under the session user prefix, ignoring the filename', async () => {
    const result = await uploadFeedbackScreenshotAction(
      pngFile(PNG, 'image/png', '../someone-else/x.png')
    );

    expect(result.path).toMatch(/^user-123\/[0-9a-f-]{36}\.png$/i);
    expect(listObjects).toHaveBeenCalledWith(
      'feedback-screenshots',
      'user-123/'
    );
    expect(putObject).toHaveBeenCalledWith(
      'feedback-screenshots',
      result.path,
      PNG,
      { contentType: 'image/png' }
    );
  });

  it('never stores bytes whose content does not match the type', async () => {
    const jpegClaim = pngFile(PNG, 'image/jpeg');

    await expect(
      uploadFeedbackScreenshotAction(jpegClaim)
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(putObject).not.toHaveBeenCalled();
  });

  it('rate-limits after 20 uploads in the last hour', async () => {
    const recent = new Date(Date.now() - 60_000);
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    listObjects.mockResolvedValue([
      ...Array.from({ length: 20 }, (_, i) => ({
        key: `user-123/${i}.png`,
        lastModified: recent,
      })),
      { key: 'user-123/old.png', lastModified: old },
    ]);

    await expect(
      uploadFeedbackScreenshotAction(pngFile())
    ).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(putObject).not.toHaveBeenCalled();
  });

  it('allows the upload when the quota listing fails (the submit cap is the hard one)', async () => {
    listObjects.mockRejectedValue(new Error('r2 down'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    await uploadFeedbackScreenshotAction(pngFile());

    expect(putObject).toHaveBeenCalled();
    log.mockRestore();
  });

  it('maps a storage failure to an internal error', async () => {
    putObject.mockRejectedValue(new Error('r2 down'));

    await expect(
      uploadFeedbackScreenshotAction(pngFile())
    ).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('rejects when not authenticated, before touching storage', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(
      uploadFeedbackScreenshotAction(pngFile())
    ).rejects.toMatchObject({ code: 'NOT_AUTHENTICATED' });
    expect(listObjects).not.toHaveBeenCalled();
    expect(putObject).not.toHaveBeenCalled();
  });
});
