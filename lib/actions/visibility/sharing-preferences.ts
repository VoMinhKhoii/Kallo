'use server';

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireUserId } from '@/lib/api/auth';
import { sharingPreferencesSchema } from '@/lib/api/contracts/onboarding';
import { Errors } from '@/lib/core/errors/catalog';
import { db } from '@/lib/infra/db/client';
import { userProfiles } from '@/lib/infra/db/schema';

export async function setAutoShareToCircle(
  enabled: boolean,
  expectedUserId?: string
) {
  // Server Actions are network entry points — the TypeScript signature doesn't
  // validate what a direct caller actually sends.
  const { autoShareToCircle } = sharingPreferencesSchema.parse({
    autoShareToCircle: enabled,
  });

  const userId = await requireUserId();
  if (
    expectedUserId !== undefined &&
    z.uuid().parse(expectedUserId) !== userId
  ) {
    throw Errors.notAuthenticated();
  }

  const updated = await db
    .update(userProfiles)
    // autoShareUpdatedAt is the consent record: stamped each time the user sets
    // the preference, so an opt-in is always attributable to a moment.
    .set({ autoShareToCircle, autoShareUpdatedAt: new Date() })
    .where(eq(userProfiles.userId, userId))
    .returning({ userId: userProfiles.userId });

  if (updated.length === 0) {
    throw new Error('Profile not found');
  }
}

export async function readAutoShareToCircle(): Promise<{
  userId: string;
  autoShareToCircle: boolean;
}> {
  const userId = await requireUserId();

  const [row] = await db
    .select({ autoShareToCircle: userProfiles.autoShareToCircle })
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  if (!row) throw Errors.profileNotFound();

  return { userId, autoShareToCircle: row.autoShareToCircle };
}
