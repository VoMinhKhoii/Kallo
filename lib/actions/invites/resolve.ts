import { eq, sql } from 'drizzle-orm';
import { getProfileBySlug } from '@/lib/actions/groups/profile';
import type { PublicProfile } from '@/lib/actions/groups/types';
import { inviteCodeSchema } from '@/lib/api/contracts/social/invites';
import {
  publicProfileColumns,
  toPublicIdentity,
} from '@/lib/domain/social/identity/public-identity';
import {
  type AppDb,
  type AppTransaction,
  db as defaultDb,
} from '@/lib/infra/db/client';
import {
  chatGroups,
  inviteLinks,
  publicProfiles,
  userProfiles,
} from '@/lib/infra/db/schema';

export interface ResolvedInvite {
  inviter: PublicProfile;
  live: boolean;
  group: { id: string; name: string } | null;
}

export async function resolveInvite(
  ref: string,
  db: AppDb | AppTransaction = defaultDb
): Promise<ResolvedInvite | null> {
  const code = inviteCodeSchema.safeParse(ref);
  if (code.success) {
    const [row] = await db
      .select({
        userId: publicProfiles.userId,
        ...publicProfileColumns,
        live: sql<boolean>`${inviteLinks.expiresAt} > clock_timestamp()`,
        groupId: inviteLinks.groupId,
        groupName: chatGroups.name,
      })
      .from(inviteLinks)
      .innerJoin(publicProfiles, eq(publicProfiles.userId, inviteLinks.ownerId))
      .leftJoin(chatGroups, eq(chatGroups.id, inviteLinks.groupId))
      .where(eq(inviteLinks.code, code.data))
      .limit(1);
    if (row)
      return {
        inviter: toPublicIdentity(row),
        live: row.live,
        group: row.groupId
          ? { id: row.groupId, name: row.groupName ?? '' }
          : null,
      };
  }
  const inviter = await getProfileBySlug(ref, db as AppDb);
  return inviter && { inviter, live: true, group: null };
}

export async function resolveFriendInviter(
  ref: string,
  db: AppDb = defaultDb
): Promise<PublicProfile | null> {
  const invite = await resolveInvite(ref, db);
  return invite?.live && !invite.group ? invite.inviter : null;
}

export async function inviterLocale(
  ref: string,
  db: AppDb = defaultDb
): Promise<string | null> {
  const invite = await resolveInvite(ref, db);
  if (!invite) return null;
  const [row] = await db
    .select({ locale: userProfiles.preferredLocale })
    .from(userProfiles)
    .where(eq(userProfiles.userId, invite.inviter.userId))
    .limit(1);
  return row?.locale ?? null;
}
