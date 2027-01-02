// Profile service functions. SECURITY: the Drizzle db handle bypasses RLS —
// every query must carry an explicit actor predicate (see ./types.ts).

import { eq } from 'drizzle-orm';
import { inviteCodeSchema } from '@/lib/api/contracts/social/invites';
import { Errors } from '@/lib/core/errors/catalog';
import {
  handleSchema,
  renameProfileSchema,
  upsertPublicProfileSchema,
} from '@/lib/core/validation/social';
import { validateHandle } from '@/lib/domain/social/identity/handles';
import { generateInviteSlug } from '@/lib/domain/social/identity/invite-slug';
import {
  publicProfileColumns,
  toPublicIdentity,
} from '@/lib/domain/social/identity/public-identity';
import { assertAcceptableText } from '@/lib/domain/social/moderation/text-filter';
import { db as defaultDb } from '@/lib/infra/db/client';
import { publicProfiles } from '@/lib/infra/db/schema';
import { isUniqueViolation } from '@/lib/infra/db/unique-violation';
import type { Db, PublicProfile } from './types';

// ---------------------------------------------------------------------------
// upsertPublicProfile
// ---------------------------------------------------------------------------

export async function upsertPublicProfile(
  actorId: string,
  input: { handle: string; displayName?: string | null; avatarSeed?: string },
  db: Db = defaultDb
): Promise<PublicProfile> {
  const parsed = upsertPublicProfileSchema.parse(input);
  // Both are shown to other people: the handle is the invite link.
  assertAcceptableText(parsed.handle, parsed.displayName);

  // Reserved-handle blocklist (distinct rejection reason from shape validation).
  const checked = validateHandle(parsed.handle);
  if (!checked.valid) {
    throw Errors.validationFailed(
      checked.error === 'reserved'
        ? 'Handle này đã được giữ chỗ.'
        : 'Handle không hợp lệ.'
    );
  }
  const handle = checked.handle;

  // Reject if the handle is taken by someone else (case-insensitive — stored
  // lowercased). The unique index is the ultimate guard; this gives a clean error.
  const existing = await db
    .select({ userId: publicProfiles.userId })
    .from(publicProfiles)
    .where(eq(publicProfiles.handle, handle))
    .limit(1);
  if (existing[0] && existing[0].userId !== actorId) {
    throw Errors.conflict('Handle này đã được sử dụng.');
  }
  if (!existing[0] && inviteCodeSchema.safeParse(handle).success)
    throw Errors.validationFailed('Handle này đã được giữ chỗ.');

  // Seed the warm-palette avatar/swatch from the handle when the caller does
  // not supply one, so every claimed profile renders a stable, distinct color.
  const avatarSeed = parsed.avatarSeed ?? handle;

  // Tri-state update: an omitted field KEEPS the stored value (a slug-only
  // save must not wipe the display name or reset the avatar seed); an explicit
  // `displayName: null` clears it back to the handle fallback.
  const update: Partial<typeof publicProfiles.$inferInsert> = {
    handle,
    updatedAt: new Date(),
  };
  if (parsed.displayName !== undefined) {
    update.displayName = parsed.displayName;
  }
  if (parsed.avatarSeed !== undefined) {
    update.avatarSeed = parsed.avatarSeed;
  }

  try {
    const [row] = await db
      .insert(publicProfiles)
      .values({
        userId: actorId,
        handle,
        displayName: parsed.displayName ?? null,
        avatarSeed,
      })
      .onConflictDoUpdate({
        target: publicProfiles.userId,
        set: update,
      })
      .returning();

    return toPublicIdentity(row);
  } catch (error) {
    // The handle unique index is the ultimate guard: a concurrent claim of the
    // same handle by a different user (which the pre-check above can race past)
    // surfaces as a Postgres 23505 unique violation. So does a handle another
    // user gave up, which stays reserved for them (released_handles, refused by
    // the public_profiles_reserve_handle trigger). Map it to a clean 409
    // instead of leaking a raw 500.
    if (isUniqueViolation(error)) {
      throw Errors.conflict('Handle này đã được sử dụng.');
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// getMyPublicProfile — the actor's own profile (or null if not claimed yet)
// ---------------------------------------------------------------------------

export async function getMyPublicProfile(
  actorId: string,
  db: Db = defaultDb
): Promise<PublicProfile | null> {
  const rows = await db
    .select({
      userId: publicProfiles.userId,
      ...publicProfileColumns,
    })
    .from(publicProfiles)
    .where(eq(publicProfiles.userId, actorId))
    .limit(1);

  return rows[0] ? toPublicIdentity(rows[0]) : null;
}

// ---------------------------------------------------------------------------
// getOrCreateMyProfile — auto-provision a link profile on first use
// ---------------------------------------------------------------------------
// No "claim a username" gate: the user gets a shareable link immediately, with
// a generated slug they can edit later (upsertPublicProfile). The slug is the
// editable end of the invite link and doubles as the person's circle label.

export async function getOrCreateMyProfile(
  actorId: string,
  avatarUrl: string | null = null,
  db: Db = defaultDb
): Promise<PublicProfile> {
  // Raw row (not the projection): the refresh below must compare the STORED
  // OAuth URL — the projected avatarUrl prefers an uploaded photo, which
  // would make this update fire on every fetch for users with uploads.
  const rows = await db
    .select({
      userId: publicProfiles.userId,
      ...publicProfileColumns,
    })
    .from(publicProfiles)
    .where(eq(publicProfiles.userId, actorId))
    .limit(1);
  const existing = rows[0];
  if (existing) {
    // Refresh a changed Google picture (or backfill a null one) so friends see
    // the current avatar; never clobber a stored URL with null.
    if (avatarUrl && existing.avatarUrl !== avatarUrl) {
      await db
        .update(publicProfiles)
        .set({ avatarUrl, updatedAt: new Date() })
        .where(eq(publicProfiles.userId, actorId));
      return toPublicIdentity({ ...existing, avatarUrl });
    }
    return toPublicIdentity(existing);
  }

  // Provision with a generated slug; retry a few times on a uniqueness clash.
  for (let attempt = 0; attempt < 6; attempt++) {
    const handle = generateInviteSlug();
    try {
      const [row] = await db
        .insert(publicProfiles)
        .values({
          userId: actorId,
          handle,
          displayName: null,
          avatarSeed: handle,
          avatarUrl,
        })
        .returning();
      return toPublicIdentity(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        // Either a concurrent provision for this user, or a slug clash.
        const now = await getMyPublicProfile(actorId, db);
        if (now) return now;
        continue; // slug collision — retry with a fresh slug
      }
      throw error;
    }
  }
  throw Errors.conflict('Không thể tạo liên kết mời');
}

// ---------------------------------------------------------------------------
// getProfileBySlug — resolve an inviter from their link slug (exact match)
// ---------------------------------------------------------------------------
// Server-only: the public invite page calls this via the owner-role Drizzle db
// (which bypasses RLS). Exact match only — no search/prefix surface, so it is
// not enumerable.

export async function getProfileBySlug(
  slug: string,
  db: Db = defaultDb
): Promise<PublicProfile | null> {
  const parsed = handleSchema.safeParse(slug);
  if (!parsed.success) return null;

  const rows = await db
    .select({
      userId: publicProfiles.userId,
      ...publicProfileColumns,
    })
    .from(publicProfiles)
    .where(eq(publicProfiles.handle, parsed.data))
    .limit(1);

  return rows[0] ? toPublicIdentity(rows[0]) : null;
}

export async function renameMyProfile(
  actorId: string,
  displayName: string | null,
  db: Db = defaultDb
): Promise<PublicProfile> {
  const name = renameProfileSchema.parse({ displayName }).displayName;
  assertAcceptableText(name);
  await getOrCreateMyProfile(actorId, null, db);
  const [row] = await db
    .update(publicProfiles)
    .set({ displayName: name, updatedAt: new Date() })
    .where(eq(publicProfiles.userId, actorId))
    .returning();
  if (!row) throw Errors.internal(null, 'Profile disappeared mid-rename.');
  return toPublicIdentity(row);
}
