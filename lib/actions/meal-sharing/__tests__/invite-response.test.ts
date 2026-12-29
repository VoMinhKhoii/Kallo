import { beforeEach, describe, expect, it, vi } from 'vitest';

// Push (Phase 4) rides on next/server's `after()`, which needs a request scope
// these unit suites don't have. The double runs the callback inline so the
// scheduling itself is assertable; what the push then does is covered by
// lib/domain/notifications/__tests__/push.test.ts.
const { mockAfter, mockSendNotificationPush, mockSendChatMessagePush } =
  vi.hoisted(() => ({
    mockAfter: vi.fn((task: () => unknown) => {
      void task();
    }),
    mockSendNotificationPush: vi.fn(async (): Promise<void> => undefined),
    mockSendChatMessagePush: vi.fn(async (): Promise<void> => undefined),
  }));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  after: mockAfter,
}));
vi.mock('@/lib/domain/notifications/push', () => ({
  sendNotificationPush: mockSendNotificationPush,
  sendChatMessagePush: mockSendChatMessagePush,
}));

// Notifications: this suite asserts WHO gets told; the helper's own upsert and
// retract semantics live in lib/domain/notifications/__tests__.
const { mockNotify, mockRetractActor, mockCloseAggregates } = vi.hoisted(
  () => ({
    mockNotify: vi.fn(async (..._args: unknown[]): Promise<string[]> => []),
    mockRetractActor: vi.fn(
      async (..._args: unknown[]): Promise<void> => undefined
    ),
    mockCloseAggregates: vi.fn(
      async (..._args: unknown[]): Promise<void> => undefined
    ),
  })
);
vi.mock('@/lib/domain/notifications/notify', () => ({
  notify: mockNotify,
  retractActor: mockRetractActor,
  closeAggregates: mockCloseAggregates,
}));

// Closing the aggregate is a domain helper with its own suite
// (lib/domain/notifications/__tests__/close-aggregates.test.ts). Here we only
// assert THAT every resolution path fires it, for whom, and on which key.

// ---------------------------------------------------------------------------
// Mocks — tx.* is the transaction handle both accept and dismiss open; the db
// singleton only opens it.
// ---------------------------------------------------------------------------

const { mockTxSelect, mockTxUpdate, mockTxInsert, mockTx } = vi.hoisted(() => {
  const optedIn = [{ autoShareToCircle: true, autoShareUpdatedAt: new Date() }];
  const mockTxSelect = vi.fn(() => ({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue(
        // Thenable + .for('update') — the share helper locks the row. The owner
        // has opted in to auto-share (the column default is off).
        Object.assign(Promise.resolve(optedIn), {
          for: vi.fn().mockResolvedValue(optedIn),
        })
      ),
    }),
  }));
  const mockTxUpdate = vi.fn();
  const mockTxInsert = vi.fn();
  return {
    mockTxSelect,
    mockTxUpdate,
    mockTxInsert,
    mockTx: {
      select: mockTxSelect,
      update: mockTxUpdate,
      insert: mockTxInsert,
    },
  };
});

// The accept side is deliberately UNGATED (see share-with-friends: a split has
// already halved the sender's meal). Mocked only so this suite can prove the
// throwing gate is never reached. Nutrition still uses a response-only gate.
const assertFeatureAccess = vi.hoisted(() => vi.fn());
const micronutrientGate = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ locked: false })
);
vi.mock('@/lib/domain/billing/feature-gate', () => ({
  assertFeatureAccess,
  checkFeatureGate: micronutrientGate,
}));

vi.mock('@/lib/infra/auth/session', async () => ({
  requireAuthAndProfile: vi.fn().mockResolvedValue({
    user: (await import('./share-doubles')).MOCK_USER,
    profile: {},
  }),
}));

vi.mock('@/lib/infra/db/client', () => ({
  db: {
    transaction: vi.fn((fn: (tx: typeof mockTx) => Promise<unknown>) =>
      fn(mockTx)
    ),
  },
}));

vi.mock(
  '@/lib/infra/db/schema',
  async () => (await import('./share-doubles')).schema
);

// ---------------------------------------------------------------------------
// Module under test — imported AFTER mocks
// ---------------------------------------------------------------------------

import { claimPendingInvite } from '@/lib/actions/meal-sharing/invite-lifecycle';
import {
  acceptMealShareInviteAction,
  dismissMealShareInviteAction,
} from '@/lib/actions/meal-sharing/invite-response';
import {
  cheatSourceMeal,
  MOCK_USER as mockUser,
  routeInserts,
  sourceItem,
  sourceMeal,
  txQueues,
  UUID_FRIEND,
  UUID_INVITE,
  UUID_ITEM,
  UUID_MEAL,
  UUID_NEW,
} from './share-doubles';

const { queueLimitSelect, queueWhereSelect, installUpdate } = txQueues(
  mockTxSelect,
  mockTxUpdate
);

describe('acceptMealShareInviteAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects when the invite cannot be claimed (tenant safety / race)', async () => {
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal()]);
    installUpdate({ returning: [] }); // claim UPDATE matches zero rows
    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('Lời mời');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('refuses a cheat source BEFORE claiming, so the offer survives', async () => {
    // A cheat meal has no item rows to copy — taking it reopens the sender's
    // sliders through stageCheatInviteAction instead. A client on an old build
    // still routes here, and the refusal has to land before the claim or the
    // invite is burned on an action that can never work: the user would be left
    // with no meal, no offer, and no way to ask for it again.
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([cheatSourceMeal()]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });

    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('thanh trượt');

    // The claim is what proves "before": no UPDATE ran at all, so the invite
    // is still pending. Asserting only on the message would pass just as well
    // if the refusal had moved below the claim.
    expect(mockTxUpdate).not.toHaveBeenCalled();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('refuses an async source check instead of claiming behind its back', async () => {
    // `assertSource` is typed as returning TChecked, and an async callback
    // satisfies that — TChecked just infers as a Promise. Its throw would then
    // be an unawaited rejection, the claim would run anyway, and the invite
    // would be spent on a source the caller had already decided to refuse.
    // Reached through the shared helper directly: no caller writes an async
    // check today, and the guard exists so none ever can.
    const tx = {
      select: mockTxSelect,
      update: mockTxUpdate,
    } as unknown as Parameters<typeof claimPendingInvite>[0];
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal()]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });

    await expect(
      claimPendingInvite(tx, {
        inviteId: UUID_INVITE,
        userId: mockUser.id,
        assertSource: async () => 'too late',
      })
    ).rejects.toThrow('must be synchronous');

    // The claim never ran, so the offer is still takeable.
    expect(mockTxUpdate).not.toHaveBeenCalled();
  });

  it('rejects when the invite is not mine, not pending, or gone', async () => {
    // The discovery read is scoped to the actor and to `status = 'pending'`.
    // It returning nothing is the only thing standing between someone else's
    // invite id and their friend's meal, so it must refuse before the
    // cross-user source read below it ever runs.
    queueLimitSelect([]);

    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('Lời mời');

    // One select — the discovery. The source meal was never read.
    expect(mockTxSelect).toHaveBeenCalledTimes(1);
    expect(mockTxUpdate).not.toHaveBeenCalled();
  });

  it('rejects when the source meal was deleted after the offer was made', async () => {
    // The sender can delete the meal between the offer and my tap. Without
    // this the copy would be built from `undefined` and write a row of nulls.
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([]); // the locked source read finds nothing

    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('Bữa ăn không còn tồn tại');

    expect(mockTxUpdate).not.toHaveBeenCalled();
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('rejects when no longer an accepted friend of the sender', async () => {
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal()]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });
    queueLimitSelect([]); // friendship recheck finds nothing
    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('không còn là bạn bè');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'saves all invite nutrients and scopes my response (locked=%s)',
    async (locked) => {
      micronutrientGate.mockResolvedValueOnce({ locked });
      queueLimitSelect([
        { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
      ]);
      queueLimitSelect([
        sourceMeal({ portionFactor: 0.5, caloriesKcal: 100, sodiumMg: 120 }),
      ]); // the sender's split share, row-locked before claim
      installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });
      queueLimitSelect([{ id: 'friendship-1' }]); // still friends
      queueWhereSelect([
        sourceItem({ estimatedGrams: 200, caloriesKcal: 100, sodiumMg: 120 }),
      ]);

      const captured: Record<string, { vals: unknown }> = {};
      mockTxInsert.mockImplementation(routeInserts(captured));

      const result = await acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        newMealId: UUID_NEW,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      });

      // A brand-new meal owned by me, carrying the source's (already-portioned)
      // numbers verbatim and inheriting its portion factor.
      const mealVals = captured.meal.vals as Record<string, unknown>;
      expect(mealVals.userId).toBe(mockUser.id);
      expect(mealVals.caloriesKcal).toBe(100);
      expect(mealVals.portionFactor).toBe(0.5);
      const items = captured.items.vals as Array<Record<string, unknown>>;
      expect(items[0]?.estimatedGrams).toBe(200);
      expect(items[0]?.mealId).toBe(UUID_NEW);
      expect(items[0]?.id).not.toBe(UUID_ITEM); // fresh id

      expect(result.mealId).toBe(UUID_NEW);
      expect(mealVals.sodiumMg).toBe(120);
      expect(items[0].sodiumMg).toBe(120);
      expect(result.meal.nutrition.sodiumMg).toBe(locked ? null : 120);
      expect(result.meal.mealItemGroups[0].nutrition.sodiumMg).toBe(
        locked ? null : 120
      );
      expect(
        result.meal.mealItemGroups[0].ingredients[0].nutrition.sodiumMg
      ).toBe(locked ? null : 120);
      expect(micronutrientGate).toHaveBeenCalledExactlyOnceWith(
        { userId: mockUser.id },
        'micronutrients'
      );
      expect(result.meal.portionFactor).toBe(0.5);
      expect(result.meal.share).toEqual({
        shareId: 'share-1',
        visibility: 'circle',
      });
    }
  );

  it('stamps the copy with the source meal, not the moment I accepted', async () => {
    // The bug this guards: the copy used to take its DAY from `loggedDate` and
    // its CLOCK from `new Date()`, then re-infer the slot from that instant —
    // so accepting a friend's breakfast in the evening filed it as dinner.
    const breakfast = new Date('2026-04-05T00:30:00.000Z');
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([
      sourceMeal({
        loggedAt: breakfast,
        mealSlot: 'breakfast',
        isBackfilled: true,
      }),
    ]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });
    queueLimitSelect([{ id: 'friendship-1' }]);
    queueWhereSelect([sourceItem()]);

    const captured: Record<string, { vals: unknown }> = {};
    mockTxInsert.mockImplementation(routeInserts(captured));

    const result = await acceptMealShareInviteAction({
      inviteId: UUID_INVITE,
      newMealId: UUID_NEW,
      // Deliberately a DIFFERENT day from the source's, and the value both
      // clients hardcode. It must not move the copy off the source's instant.
      loggedDate: '2026-06-24',
      timezoneOffset: -420,
    });

    const mealVals = captured.meal.vals as Record<string, unknown>;
    expect(mealVals.loggedAt).toEqual(breakfast);
    expect(mealVals.mealSlot).toBe('breakfast');
    // The source was logged for a past day, and so is my copy of it.
    expect(mealVals.isBackfilled).toBe(true);
    // The returned card has to agree with the row, or the optimistic feed
    // reconciles onto a meal that sits somewhere else in the day.
    expect(result.meal.loggedAt).toBe(breakfast.toISOString());
    expect(result.meal.mealSlot).toBe('breakfast');
  });

  it('scales the copy by copy_factor on an uneven split', async () => {
    // The sender kept 13 of 20 parts and offered me 7, so their meal was
    // already scaled to 0.65 and my run is 7/13 of what they are holding.
    // Copying verbatim here would hand me THEIR portion, not mine.
    queueLimitSelect([{ sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND }]);
    queueLimitSelect([sourceMeal({ portionFactor: 0.65, caloriesKcal: 650 })]);
    installUpdate({
      returning: [{ id: UUID_INVITE, copyFactor: 7 / 13 }],
    });
    queueLimitSelect([{ id: 'friendship-1' }]);
    queueWhereSelect([sourceItem({ estimatedGrams: 130, caloriesKcal: 650 })]);

    const captured: Record<string, { vals: unknown }> = {};
    mockTxInsert.mockImplementation(routeInserts(captured));

    const result = await acceptMealShareInviteAction({
      inviteId: UUID_INVITE,
      newMealId: UUID_NEW,
      loggedDate: '2026-04-05',
      timezoneOffset: -420,
    });

    const mealVals = captured.meal.vals as Record<string, unknown>;
    // 650 kcal of the sender's remaining 13 parts, scaled to my 7: 350.
    expect(mealVals.caloriesKcal).toBeCloseTo(350, 6);
    // And my share of the ORIGINAL dish is 7/20 = 0.35, which is what the
    // portion factor has to end up at for the card to label it honestly.
    expect(mealVals.portionFactor).toBeCloseTo(0.35, 6);
    const items = captured.items.vals as Array<Record<string, unknown>>;
    expect(items[0]?.estimatedGrams).toBeCloseTo(70, 6);
    expect(result.meal.portionFactor).toBeCloseTo(0.35, 6);
  });

  it('refuses rather than writing NaN when the factor is not usable', async () => {
    // Only reachable on schema drift (the column is NOT NULL with a > 0
    // check), but the failure mode is silent diary corruption, so it throws.
    queueLimitSelect([{ sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND }]);
    queueLimitSelect([sourceMeal({ portionFactor: 0.5, caloriesKcal: 100 })]);
    installUpdate({
      returning: [{ id: UUID_INVITE, copyFactor: Number.NaN }],
    });
    queueLimitSelect([{ id: 'friendship-1' }]);
    queueWhereSelect([sourceItem({ estimatedGrams: 200, caloriesKcal: 100 })]);

    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('không hợp lệ');
    expect(mockTxInsert).not.toHaveBeenCalled();
  });

  it('schedules the sender push once the accept commits', async () => {
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal()]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });
    queueLimitSelect([{ id: 'friendship-1' }]);
    queueWhereSelect([sourceItem()]);
    mockTxInsert.mockImplementation(routeInserts({}));
    mockNotify.mockResolvedValueOnce([UUID_FRIEND]);

    await acceptMealShareInviteAction({
      inviteId: UUID_INVITE,
      newMealId: UUID_NEW,
      loggedDate: '2026-04-05',
      timezoneOffset: -420,
    });

    expect(mockAfter).toHaveBeenCalledTimes(1);
    expect(mockSendNotificationPush).toHaveBeenCalledWith([UUID_FRIEND], {
      type: 'share.invite_accepted',
      actor: { id: mockUser.id },
      objectType: 'invite',
      objectId: UUID_INVITE,
      groupKey: `share.invite_accepted:${UUID_INVITE}`,
    });
  });

  it('rejects an invalid inviteId', async () => {
    await expect(
      acceptMealShareInviteAction({
        inviteId: 'bad',
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow();
  });
});

describe('dismissMealShareInviteAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('throws when the invite is not mine or already handled', async () => {
    installUpdate({ returning: [] });
    await expect(
      dismissMealShareInviteAction({ inviteId: UUID_INVITE })
    ).rejects.toThrow('Lời mời');
    expect(mockCloseAggregates).not.toHaveBeenCalled();
  });

  it('succeeds when a pending invite is dismissed', async () => {
    installUpdate({
      returning: [{ id: UUID_INVITE, sourceMealId: UUID_MEAL }],
    });
    const result = await dismissMealShareInviteAction({
      inviteId: UUID_INVITE,
    });
    expect(result).toEqual({ success: true });
  });

  it('rejects an invalid inviteId', async () => {
    await expect(
      dismissMealShareInviteAction({ inviteId: 'bad' })
    ).rejects.toThrow();
  });
});

// A dismiss resolves the offer just as finally as an accept, and both can
// happen from Circle or another device — so the aggregate has to close in the
// action itself, not in whichever card happened to be on screen. Without it
// `read_at` stays null forever and a later re-offer rewrites this row instead
// of inserting fresh history beside it.
describe('every resolution closes the invite notification server-side', () => {
  beforeEach(() => vi.clearAllMocks());

  it('closes the recipient aggregate inside the accept transaction', async () => {
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal()]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });
    queueLimitSelect([{ id: 'friendship-1' }]);
    queueWhereSelect([sourceItem()]);
    mockTxInsert.mockImplementation(routeInserts({}));

    await acceptMealShareInviteAction({
      inviteId: UUID_INVITE,
      newMealId: UUID_NEW,
      loggedDate: '2026-04-05',
      timezoneOffset: -420,
    });

    expect(mockCloseAggregates).toHaveBeenCalledTimes(1);
    expect(mockCloseAggregates).toHaveBeenCalledWith(mockTx, {
      recipientIds: [mockUser.id],
      // Keyed by the SOURCE meal, which is what share.invite aggregates on.
      groupKey: `share.invite:${UUID_MEAL}`,
    });
  });

  it('closes the recipient aggregate inside the dismiss transaction', async () => {
    installUpdate({
      returning: [{ id: UUID_INVITE, sourceMealId: UUID_MEAL }],
    });

    await dismissMealShareInviteAction({ inviteId: UUID_INVITE });

    expect(mockCloseAggregates).toHaveBeenCalledTimes(1);
    expect(mockCloseAggregates).toHaveBeenCalledWith(mockTx, {
      recipientIds: [mockUser.id],
      groupKey: `share.invite:${UUID_MEAL}`,
    });
  });

  it('does not close anything when the accept loses the claim race', async () => {
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal()]);
    installUpdate({ returning: [] }); // claim matched zero rows

    await expect(
      acceptMealShareInviteAction({
        inviteId: UUID_INVITE,
        loggedDate: '2026-04-05',
        timezoneOffset: -420,
      })
    ).rejects.toThrow('Lời mời');
    expect(mockCloseAggregates).not.toHaveBeenCalled();
  });
});

describe('the recipient side stays free', () => {
  // The INITIATOR pays. A gated accept would strand a premium sender: a split
  // has ALREADY halved their meal by the time the invite exists, so a 402 here
  // would silently eat the other half against an offer nobody can take. Do not
  // "fix" this by adding a gate.
  beforeEach(() => vi.clearAllMocks());

  it('completes a full accept without ever consulting the feature gate', async () => {
    queueLimitSelect([
      { sourceMealId: UUID_MEAL, fromUserId: UUID_FRIEND, copyFactor: 1 },
    ]);
    queueLimitSelect([sourceMeal({ portionFactor: 0.5, caloriesKcal: 100 })]);
    installUpdate({ returning: [{ id: UUID_INVITE, copyFactor: 1 }] });
    queueLimitSelect([{ id: 'friendship-1' }]);
    queueWhereSelect([sourceItem({ estimatedGrams: 200, caloriesKcal: 100 })]);
    mockTxInsert.mockImplementation(routeInserts({}));

    await acceptMealShareInviteAction({
      inviteId: UUID_INVITE,
      newMealId: UUID_NEW,
      loggedDate: '2026-04-05',
      timezoneOffset: -420,
    });

    expect(assertFeatureAccess).not.toHaveBeenCalled();
  });

  it('dismisses an invite without ever consulting the feature gate', async () => {
    installUpdate({
      returning: [{ id: UUID_INVITE, sourceMealId: UUID_MEAL }],
    });

    await expect(
      dismissMealShareInviteAction({ inviteId: UUID_INVITE })
    ).resolves.toEqual({ success: true });

    expect(assertFeatureAccess).not.toHaveBeenCalled();
  });
});
