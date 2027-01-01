import { beforeEach, describe, expect, it, vi } from 'vitest';

// ---------------------------------------------------------------------------
// Mocks — the profile actions read and write through the `db` singleton only.
// ---------------------------------------------------------------------------

const { mockDbSelect, mockDbInsert, mockDbUpdate } = vi.hoisted(() => ({
  mockDbSelect: vi.fn(),
  mockDbInsert: vi.fn(),
  mockDbUpdate: vi.fn(),
}));

vi.mock('@/lib/infra/db/client', () => ({
  db: {
    select: mockDbSelect,
    insert: mockDbInsert,
    update: mockDbUpdate,
  },
}));

vi.mock(
  '@/lib/infra/db/schema',
  async () => (await import('./circle-doubles')).schema
);

// ---------------------------------------------------------------------------
// Module under test — imported AFTER mocks
// ---------------------------------------------------------------------------

import {
  getMyPublicProfile,
  getOrCreateMyProfile,
  getProfileBySlug,
  renameMyProfile,
  upsertPublicProfile,
} from '@/lib/actions/groups/profile';
import { HOSTILE_AVATAR_URLS } from '@/lib/domain/social/identity/__tests__/hostile-avatar-urls';
import {
  ACTOR,
  INVITER,
  inviterProfile,
  inviterRow,
  selectRows,
  SLUG,
} from './circle-doubles';

// ---------------------------------------------------------------------------
// getProfileBySlug
// ---------------------------------------------------------------------------

describe('getProfileBySlug', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null for a malformed slug without querying', async () => {
    expect(await getProfileBySlug('!!')).toBeNull();
    expect(mockDbSelect).not.toHaveBeenCalled();
  });

  it('returns the matching profile', async () => {
    mockDbSelect.mockReturnValueOnce(selectRows([inviterRow]));
    expect(await getProfileBySlug(SLUG)).toEqual(inviterProfile);
  });

  it('returns null when no profile matches', async () => {
    mockDbSelect.mockReturnValueOnce(selectRows([]));
    expect(await getProfileBySlug(SLUG)).toBeNull();
  });

  // The anonymous invite preview shows this to anyone holding the link.
  it.each(Object.entries(HOSTILE_AVATAR_URLS))(
    'drops a stored OAuth picture with %s',
    async (_, url) => {
      mockDbSelect.mockReturnValueOnce(
        selectRows([{ ...inviterRow, avatarUrl: url }])
      );
      expect(await getProfileBySlug(SLUG)).toEqual(inviterProfile);
    }
  );
});

// ---------------------------------------------------------------------------
// getOrCreateMyProfile
// ---------------------------------------------------------------------------

describe('getOrCreateMyProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the existing profile without provisioning', async () => {
    mockDbSelect.mockReturnValueOnce(
      selectRows([{ ...inviterRow, userId: ACTOR }])
    );

    const result = await getOrCreateMyProfile(ACTOR);

    expect(result.userId).toBe(ACTOR);
    expect(mockDbInsert).not.toHaveBeenCalled();
  });

  it('provisions a generated link on first use', async () => {
    mockDbSelect.mockReturnValueOnce(selectRows([])); // none yet
    mockDbInsert.mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([
          {
            userId: ACTOR,
            handle: 'cafe1234',
            displayName: null,
            avatarSeed: 'cafe1234',
          },
        ]),
      }),
    });

    const result = await getOrCreateMyProfile(ACTOR);

    expect(result.userId).toBe(ACTOR);
    expect(result.handle).toBe('cafe1234');
    expect(mockDbInsert).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// upsertPublicProfile — tri-state displayName (omitted=keep, null=clear)
// ---------------------------------------------------------------------------

describe('upsertPublicProfile', () => {
  // Capture the insert values and the ON CONFLICT update set.
  function captureUpsert() {
    const captured: {
      values?: Record<string, unknown>;
      set?: Record<string, unknown>;
    } = {};
    mockDbInsert.mockImplementation(() => ({
      values: vi.fn().mockImplementation((vals: Record<string, unknown>) => {
        captured.values = vals;
        return {
          onConflictDoUpdate: vi
            .fn()
            .mockImplementation((cfg: { set: Record<string, unknown> }) => {
              captured.set = cfg.set;
              return {
                returning: vi.fn().mockResolvedValue([
                  {
                    userId: ACTOR,
                    handle: SLUG,
                    displayName: 'Phở Fan',
                    avatarSeed: SLUG,
                  },
                ]),
              };
            }),
        };
      }),
    }));
    return captured;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    // Handle-taken pre-check: not taken.
    mockDbSelect.mockReturnValue(selectRows([]));
  });

  it('a slug-only save preserves the stored display name and avatar seed', async () => {
    const captured = captureUpsert();

    await upsertPublicProfile(ACTOR, { handle: SLUG });

    // The update set must NOT touch displayName/avatarSeed when omitted —
    // this is the regression where renaming your link wiped your name.
    expect(captured.set).not.toHaveProperty('displayName');
    expect(captured.set).not.toHaveProperty('avatarSeed');
    expect(captured.set).toHaveProperty('handle', SLUG);
  });

  it('an explicit null clears the display name', async () => {
    const captured = captureUpsert();

    await upsertPublicProfile(ACTOR, { handle: SLUG, displayName: null });

    expect(captured.set).toHaveProperty('displayName', null);
  });

  it('a provided display name is set on both insert and update', async () => {
    const captured = captureUpsert();

    await upsertPublicProfile(ACTOR, { handle: SLUG, displayName: 'Bún Chả' });

    expect(captured.values).toHaveProperty('displayName', 'Bún Chả');
    expect(captured.set).toHaveProperty('displayName', 'Bún Chả');
  });

  it('rejects an empty-string display name (clear is null, not "")', async () => {
    captureUpsert();

    await expect(
      upsertPublicProfile(ACTOR, { handle: SLUG, displayName: '' })
    ).rejects.toThrow();
  });

  it('rejects an objectionable display name or handle with a 422, before writing', async () => {
    captureUpsert();

    await expect(
      upsertPublicProfile(ACTOR, { handle: SLUG, displayName: 'Con đĩ' })
    ).rejects.toMatchObject({ code: 'objectionable_content', status: 422 });
    await expect(
      upsertPublicProfile(ACTOR, { handle: 'fuck_you' })
    ).rejects.toMatchObject({ code: 'objectionable_content' });
    expect(mockDbInsert).not.toHaveBeenCalled();
  });
});

describe('renameMyProfile', () => {
  const profile = {
    userId: ACTOR,
    handle: 'mine4821',
    displayName: 'Sample',
    avatarSeed: 'mine4821',
    avatarUrl: null,
    avatarPath: null,
  };
  const set = vi.fn();
  const returning = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockDbSelect.mockReturnValue(selectRows([profile]));
    mockDbUpdate.mockReturnValue({ set });
    set.mockReturnValue({ where: vi.fn().mockReturnValue({ returning }) });
  });

  it.each(['Đặng Thu Hà', 'Admin', null])(
    'leaves the link alone when saving %s',
    async (name) => {
      returning.mockResolvedValue([{ ...profile, displayName: name }]);
      const result = await renameMyProfile(ACTOR, name && `  ${name}  `);
      expect(set).toHaveBeenCalledExactlyOnceWith({
        displayName: name,
        updatedAt: expect.any(Date),
      });
      expect(result.handle).toBe(profile.handle);
      expect(result.displayName).toBe(name);
    }
  );

  it('reports an account removed during a rename', async () => {
    returning.mockResolvedValue([]);
    await expect(renameMyProfile(ACTOR, 'Sample')).rejects.toMatchObject({
      status: 500,
    });
  });

  it('rejects an empty name', async () => {
    await expect(renameMyProfile(ACTOR, '   ')).rejects.toThrow();
    expect(mockDbUpdate).not.toHaveBeenCalled();
  });

  it('rejects an objectionable name with a 422 before touching the profile', async () => {
    await expect(renameMyProfile(ACTOR, 'Kill yourself')).rejects.toMatchObject(
      { code: 'objectionable_content', status: 422 }
    );
    expect(mockDbSelect).not.toHaveBeenCalled();
    expect(mockDbUpdate).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// getMyPublicProfile — uploaded avatar_path wins over the OAuth avatar_url
// ---------------------------------------------------------------------------

describe('getMyPublicProfile avatar URL', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps a stored avatar path to the public bucket URL over the OAuth one', async () => {
    vi.stubEnv('NEXT_PUBLIC_AVATAR_BASE_URL', 'https://media.example.com/');
    mockDbSelect.mockReturnValueOnce(
      selectRows([
        {
          userId: ACTOR,
          handle: 'mine4821',
          displayName: 'Khoi',
          avatarSeed: 'mine4821',
          avatarUrl: 'https://lh3.googleusercontent.com/x',
          avatarPath: `${ACTOR}/abc.jpg`,
        },
      ])
    );

    const result = await getMyPublicProfile(ACTOR);

    expect(result?.avatarUrl).toBe(
      `https://media.example.com/${ACTOR}/abc.jpg`
    );
    vi.unstubAllEnvs();
  });

  it('falls back to the OAuth picture when no photo is uploaded', async () => {
    mockDbSelect.mockReturnValueOnce(
      selectRows([
        {
          ...inviterRow,
          avatarUrl: 'https://lh3.googleusercontent.com/x',
          avatarPath: null,
        },
      ])
    );
    const result = await getMyPublicProfile(INVITER);
    expect(result?.avatarUrl).toBe('https://lh3.googleusercontent.com/x');
  });
});
