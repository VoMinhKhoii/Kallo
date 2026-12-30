import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockUser,
  mockProfile,
  mockDbSelect,
  mockDbInsert,
  mockDbUpdate,
  mockTxInsert,
  mockTxSelect,
  mockTxDelete,
  mockTxUpdate,
  mockTx,
} = vi.hoisted(() => {
  const mockDbSelect = vi.fn();
  const mockDbInsert = vi.fn();
  const mockDbUpdate = vi.fn();
  const mockTxInsert = vi.fn();
  const mockTxSelect = vi.fn();
  const mockTxDelete = vi.fn();
  const mockTxUpdate = vi.fn();
  const mockTx = {
    select: mockTxSelect,
    delete: mockTxDelete,
    insert: mockTxInsert,
    update: mockTxUpdate,
  };

  return {
    mockUser: { id: 'user-123', email: 'test@example.com' },
    mockProfile: {
      userId: 'user-123',
      weightKg: '70.0',
      goal: 'cutting',
      regionalProfile: 'mien_bac',
    },
    mockDbSelect,
    mockDbInsert,
    mockDbUpdate,
    mockTxInsert,
    mockTxSelect,
    mockTxDelete,
    mockTxUpdate,
    mockTx,
  };
});

vi.mock('@/lib/infra/auth/session', () => ({
  requireAuthAndProfile: vi.fn().mockResolvedValue({
    user: mockUser,
    profile: mockProfile,
  }),
}));

vi.mock('@/lib/infra/db/client', () => ({
  db: {
    transaction: vi.fn((fn: (tx: typeof mockTx) => Promise<unknown>) =>
      fn(mockTx)
    ),
    select: mockDbSelect,
    insert: mockDbInsert,
    update: mockDbUpdate,
  },
}));

vi.mock('@/lib/infra/db/schema', () => ({
  bodyWeightLog: {
    userId: 'bodyWeightLog.userId',
    loggedDate: 'bodyWeightLog.loggedDate',
    weightKg: 'bodyWeightLog.weightKg',
    createdAt: 'bodyWeightLog.createdAt',
  },
  userProfiles: {
    userId: 'userProfiles.userId',
    weightKg: 'userProfiles.weightKg',
    updatedAt: 'userProfiles.updatedAt',
    goal: 'userProfiles.goal',
  },
}));

import {
  deleteWeightLogAction,
  loadWeightSummaryAction,
  logWeightAction,
} from '@/lib/actions/tracking/weight';

describe('logWeightAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('upserts a weight log and refreshes the profile weight snapshot', async () => {
    mockTxInsert.mockReturnValue({
      values: vi.fn().mockReturnValue({
        onConflictDoUpdate: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([
            {
              loggedDate: '2026-04-14',
              weightKg: '71.2',
            },
          ]),
        }),
      }),
    });

    mockTxSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ weightKg: '71.2' }]),
          }),
        }),
      }),
    });

    mockTxUpdate.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    });

    const result = await logWeightAction({
      loggedDate: '2026-04-14',
      weightKg: 71.2,
    });

    expect(result).toEqual({
      success: true,
      loggedDate: '2026-04-14',
      weightKg: 71.2,
    });
    expect(mockDbInsert).not.toHaveBeenCalled();
    expect(mockTxInsert).toHaveBeenCalledTimes(1);
    expect(mockTxUpdate).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid weight input', async () => {
    await expect(
      logWeightAction({ loggedDate: 'bad-date', weightKg: 10 })
    ).rejects.toThrow();
  });
});

describe('deleteWeightLogAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes an existing weight log', async () => {
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ loggedDate: '2026-04-14' }]),
      }),
    });

    mockTxSelect.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ weightKg: '70.4' }]),
          }),
        }),
      }),
    });

    mockTxUpdate.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    });

    const result = await deleteWeightLogAction({ loggedDate: '2026-04-14' });

    expect(result).toEqual({
      success: true,
      loggedDate: '2026-04-14',
    });
  });

  it('throws when no log exists for the date', async () => {
    mockTxDelete.mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([]),
      }),
    });

    await expect(
      deleteWeightLogAction({ loggedDate: '2026-04-14' })
    ).rejects.toThrow('Không tìm thấy cân nặng');
  });
});

describe('loadWeightSummaryAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProfile.goal = 'cutting';
  });

  it('loads range rows and computes summary metadata', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const twoDaysAgo = new Date(`${today}T00:00:00.000Z`);
    twoDaysAgo.setUTCDate(twoDaysAgo.getUTCDate() - 2);
    const twoDaysAgoDate = twoDaysAgo.toISOString().slice(0, 10);

    const rangeRows = [
      { loggedDate: twoDaysAgoDate, weightKg: '72.4' },
      { loggedDate: today, weightKg: '71.8' },
    ];
    const latestRows = [{ loggedDate: today, weightKg: '71.8' }];

    mockDbSelect
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(rangeRows),
          }),
        }),
      })
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue(latestRows),
            }),
          }),
        }),
      });

    const result = await loadWeightSummaryAction({
      range: '30d',
      timezoneOffset: 0,
    });

    expect(result.range).toBe('30d');
    expect(result.weights).toEqual([72.4, 71.8]);
    expect(result.currentWeight).toBe(71.8);
    expect(result.todayWeight).toBe(71.8);
    expect(result.daysLogged).toBe(2);
    expect(result.goalDirection).toBe('down');
    expect(result.periodStartWeight).toBe(72.4);
    expect(result.periodElapsedDays).toBe(2);
    expect(result.expectedEndWeight).toBeLessThan(result.periodStartWeight);
  });

  it('marks goal direction as flat for maintenance goals', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const twoDaysAgo = new Date(`${today}T00:00:00.000Z`);
    twoDaysAgo.setUTCDate(twoDaysAgo.getUTCDate() - 2);
    const twoDaysAgoDate = twoDaysAgo.toISOString().slice(0, 10);

    const rangeRows = [
      { loggedDate: twoDaysAgoDate, weightKg: '72.0' },
      { loggedDate: today, weightKg: '72.0' },
    ];
    const latestRows = [{ loggedDate: today, weightKg: '72.0' }];

    mockProfile.goal = 'maintaining';

    mockDbSelect
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(rangeRows),
          }),
        }),
      })
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue(latestRows),
            }),
          }),
        }),
      });

    const result = await loadWeightSummaryAction({
      range: '30d',
      timezoneOffset: 0,
    });

    expect(result.goalDirection).toBe('flat');
    expect(result.periodElapsedDays).toBe(2);
    expect(result.expectedEndWeight).toBe(result.periodStartWeight);
  });
});

describe('loadWeightSummaryAction ranges', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T05:00:00.000Z'));
    mockProfile.goal = 'cutting';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const rows = [
    { loggedDate: '2026-12-01', weightKg: '71.3' },
    { loggedDate: '2026-12-09', weightKg: '70.9' },
    { loggedDate: '2026-12-20', weightKg: '70.2' },
  ];

  function mockRows(inRange = rows, latest = rows.slice(-1)) {
    const where = vi.fn().mockReturnValue({
      orderBy: vi.fn().mockResolvedValue(inRange),
    });
    mockDbSelect
      .mockReturnValueOnce({ from: vi.fn().mockReturnValue({ where }) })
      .mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue(latest),
            }),
          }),
        }),
      });
    return where;
  }

  function datesIn(value: unknown, found: string[] = []): string[] {
    if (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)) {
      found.push(value);
    } else if (value && typeof value === 'object') {
      for (const inner of Object.values(value)) datesIn(inner, found);
    }
    return found;
  }

  const answer = {
    weights: [71.3, 70.9, 70.2],
    weightDates: ['2026-12-01', '2026-12-09', '2026-12-20'],
    currentWeight: 70.2,
    currentWeightDate: '2026-12-20',
    todayWeight: null,
    weightPlaceholder: 70.2,
    daysLogged: 3,
    periodStartWeight: 71.3,
    goalDirection: 'down',
    periodElapsedDays: 19,
    canProject: true,
  };

  it.each([
    ['30d', '2026-11-26', 69.58, 69.56315789473685],
    ['90d', '2026-09-27', 66.14, 66.08947368421055],
  ] as const)(
    'answers %s as it always has',
    async (range, from, end, projected) => {
      const where = mockRows();
      const result = await loadWeightSummaryAction({
        range,
        timezoneOffset: 0,
      });
      expect(datesIn(where.mock.calls[0]?.[0])).toEqual([from, '2026-12-25']);
      expect(result).toStrictEqual({
        ...answer,
        range,
        expectedEndWeight: end,
        projectedEndWeight: projected,
      });
    }
  );

  it.each([null, '2025-01-17'])(
    'distinguishes a profile default from the last dated entry (%s)',
    async (date) => {
      mockRows([], date ? [{ loggedDate: date, weightKg: '70.0' }] : []);
      const result = await loadWeightSummaryAction({
        range: '90d',
        timezoneOffset: 0,
      });
      expect(result.currentWeightDate).toBe(date);
      expect(result.weightDates).toEqual([]);
    }
  );

  it('reaches back a year of weeks and forecasts over the same span', async () => {
    const where = mockRows();
    const result = await loadWeightSummaryAction({
      range: '371d',
      timezoneOffset: 0,
    });
    expect(datesIn(where.mock.calls[0]?.[0])).toEqual([
      '2025-12-20',
      '2026-12-25',
    ]);
    expect(result.range).toBe('371d');
    expect(result.expectedEndWeight).toBeCloseTo(71.3 - 0.4 * 53.2, 1);
    expect(result.projectedEndWeight).toBeCloseTo(
      70.2 - (1.1 / 19) * (371 - 19),
      5
    );
  });

  it.each(['372d', '0d', '-5d', '1.5d', 'year', '90', ''])(
    'refuses %j before reading anything',
    async (range) => {
      await expect(
        loadWeightSummaryAction({ range: range as '30d', timezoneOffset: 0 })
      ).rejects.toThrow();
      expect(mockDbSelect).not.toHaveBeenCalled();
    }
  );
});
