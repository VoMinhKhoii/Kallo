import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { firstMeal, insertValues, insertInto, onConflict } = vi.hoisted(() => ({
  firstMeal: vi.fn(),
  insertValues: vi.fn(),
  insertInto: vi.fn(),
  onConflict: vi.fn(),
}));
vi.mock('@/lib/infra/db/client', () => ({
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: firstMeal }) }),
    }),
    insert: (table: unknown) => {
      insertInto(table);
      return {
        values: (values: unknown) => {
          insertValues(values);
          return { onConflictDoNothing: onConflict };
        },
      };
    },
  },
}));

import { closeDay, skipDay } from '@/lib/domain/meals/day-completion';
import { dayCompletionMarks, daySkips } from '@/lib/infra/db/schema';

const USER = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const NOW = new Date('2026-11-04T14:00:00Z');
const TODAY = {
  date: '2026-11-04',
  dayStart: new Date('2026-11-03T17:00:00Z'),
  dayEnd: new Date('2026-11-04T17:00:00Z'),
};

describe('closeDay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firstMeal.mockResolvedValue([{ id: 'meal-1' }]);
    onConflict.mockResolvedValue(undefined);
  });

  it('closes today — the reminder\'s "That was everything" while the day is still running', async () => {
    await closeDay({ userId: USER, ...TODAY, now: NOW });
    expect(insertInto).toHaveBeenCalledWith(dayCompletionMarks);
    expect(insertValues).toHaveBeenCalledWith({
      userId: USER,
      localDate: '2026-11-04',
    });
  });

  it('refuses a day that has not started', async () => {
    await expect(
      closeDay({
        userId: USER,
        date: '2026-11-05',
        dayStart: new Date('2026-11-04T17:00:00Z'),
        dayEnd: new Date('2026-11-05T17:00:00Z'),
        now: NOW,
      })
    ).rejects.toMatchObject({ status: 400 });
    expect(insertValues).not.toHaveBeenCalled();
  });

  it('refuses an empty day', async () => {
    firstMeal.mockResolvedValue([]);
    await expect(
      closeDay({ userId: USER, ...TODAY, now: NOW })
    ).rejects.toMatchObject({ status: 400 });
    expect(insertValues).not.toHaveBeenCalled();
  });
});

describe('skipDay', () => {
  const YESTERDAY = {
    date: '2026-11-03',
    dayStart: new Date('2026-11-02T17:00:00Z'),
    dayEnd: new Date('2026-11-03T17:00:00Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    firstMeal.mockResolvedValue([{ id: 'meal-1' }]);
    onConflict.mockResolvedValue(undefined);
  });

  it('stores a past day apart from the confirmed ones, and a second tap is harmless', async () => {
    await skipDay({ userId: USER, ...YESTERDAY, now: NOW });

    expect(insertInto).toHaveBeenCalledTimes(1);
    expect(insertInto).toHaveBeenCalledWith(daySkips);
    expect(insertValues).toHaveBeenCalledWith({
      userId: USER,
      localDate: '2026-11-03',
    });
    expect(onConflict).toHaveBeenCalledWith({
      target: [daySkips.userId, daySkips.localDate],
    });
  });

  it('takes a day the moment it ends, and refuses it a millisecond before', async () => {
    await skipDay({ userId: USER, ...YESTERDAY, now: YESTERDAY.dayEnd });
    expect(insertValues).toHaveBeenCalledTimes(1);

    await expect(
      skipDay({
        userId: USER,
        ...YESTERDAY,
        now: new Date(YESTERDAY.dayEnd.getTime() - 1),
      })
    ).rejects.toMatchObject({ status: 400 });
    expect(insertValues).toHaveBeenCalledTimes(1);
  });

  it('refuses an empty day', async () => {
    firstMeal.mockResolvedValue([]);
    await expect(
      skipDay({ userId: USER, ...YESTERDAY, now: NOW })
    ).rejects.toMatchObject({ status: 400 });
    expect(insertValues).not.toHaveBeenCalled();
  });
});
