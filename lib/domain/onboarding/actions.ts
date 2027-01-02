'use server';

import { eq, getTableColumns, sql } from 'drizzle-orm';
import {
  onboardingStepSchema,
  profileSettingsSchema,
} from '@/lib/api/contracts/onboarding';
import { Errors } from '@/lib/core/errors/catalog';
import { weekStartOverride } from '@/lib/core/regional/regional';
import {
  buildScreenUpdate,
  type ScreenUpdateOptions,
} from '@/lib/domain/onboarding/screen-update';
import { floorSubmittedTarget } from '@/lib/domain/onboarding/tdee';
import { hasCircleOptIn } from '@/lib/domain/social/shares/auto-share';
import { currentProfileWeight } from '@/lib/domain/weight/current-weight';
import { typedWeight } from '@/lib/domain/weight/typed-weight';
import { getRequestUser } from '@/lib/infra/auth/session';
import { db } from '@/lib/infra/db/client';
import { meals, userProfiles } from '@/lib/infra/db/schema';

async function getAuthUser() {
  const user = await getRequestUser();
  if (!user) throw Errors.notAuthenticated();
  return user;
}

export async function getOnboardingProfile() {
  const user = await getAuthUser();
  const [row] = await db
    .select({
      ...getTableColumns(userProfiles),
      weightKg: currentProfileWeight,
      hasMeals: sql<boolean>`exists (select 1 from ${meals} where ${meals.userId} = ${user.id})`,
    })
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);
  if (!row) return null;
  const { hasMeals, ...profile } = row;
  return {
    ...profile,
    autoShareToCircle: hasCircleOptIn(profile),
    shouldAskAutoShare: profile.autoShareUpdatedAt === null && !hasMeals,
  };
}

export async function saveOnboardingScreen(
  step: number,
  data: Record<string, unknown>,
  options: ScreenUpdateOptions = { advance: true }
) {
  const user = await getAuthUser();

  const parsed = onboardingStepSchema.parse({ step, data });
  step = parsed.step;
  data = parsed.data;

  const [existing] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  const updateObj = buildScreenUpdate(existing, step, data, options);
  // A Settings edit of an empty step has nothing to write.
  if (Object.keys(updateObj).length === 0) return { success: true };

  await db
    .update(userProfiles)
    .set(updateObj)
    .where(eq(userProfiles.userId, user.id));

  return { success: true };
}

export async function saveProfileSettings(data: Record<string, unknown>) {
  const user = await getAuthUser();
  data = profileSettingsSchema.parse(data);
  const floored = floorSubmittedTarget(data);

  const updateObj = {
    ...(data.weightKg !== undefined && typedWeight(data.weightKg as number)),
    heightCm: data.heightCm as number,
    age: data.age as number,
    biologicalSex: data.biologicalSex as string,
    activityLevel: data.activityLevel as string,
    tdeeKcal: data.tdeeKcal as number,
    goal: data.goal as string,
    aggression:
      data.aggression != null
        ? String(data.aggression)
        : (null as string | null),
    carbSplit: data.carbSplit as string,
    calorieTarget: floored.calorieTarget,
    proteinTargetG: floored.macros?.proteinG ?? (data.proteinTargetG as number),
    carbsTargetG: floored.macros?.carbsG ?? (data.carbsTargetG as number),
    fatTargetG: floored.macros?.fatG ?? (data.fatTargetG as number),
    countryOfOrigin: (data.countryOfOrigin as string) ?? null,
    countryOfResidence: (data.countryOfResidence as string) ?? null,
    // Only an explicit language is stored. It is the language pushes are
    // written in, so a weight or goal save that omits it keeps the stored
    // one instead of turning the account English.
    ...(data.preferredLocale !== undefined && {
      preferredLocale: data.preferredLocale as string,
    }),
    ...(data.weekStartsOn !== undefined && {
      weekStartsOn: weekStartOverride(
        data.countryOfResidence as string | null,
        data.weekStartsOn as number | null
      ),
    }),
    oilUsage: data.oilUsage as string,
    defaultRicePortion: data.defaultRicePortion as string,
    defaultProteinPortion: data.defaultProteinPortion as string,
    brothConsumption: data.brothConsumption as string,
  };

  // Does NOT touch onboardingStep or onboardingCompletedAt
  await db
    .update(userProfiles)
    .set(updateObj)
    .where(eq(userProfiles.userId, user.id));

  return { success: true };
}

/**
 * Minimize the onboarding nudge to its compact pill form. Records the
 * timestamp on the user's profile so the choice survives reloads and
 * cross-device sessions. Idempotent: setting again just refreshes the ts.
 */
export async function minimizeOnboardingNudge() {
  const user = await getAuthUser();
  const updated = await db
    .update(userProfiles)
    .set({ onboardingMinimizedAt: new Date() })
    .where(eq(userProfiles.userId, user.id))
    .returning({ userId: userProfiles.userId });
  if (updated.length === 0) {
    throw new Error('Profile not found');
  }
  return { success: true };
}

/**
 * Restore the onboarding nudge to its full form (clears the minimized
 * timestamp). Called when the user clicks the pill to resume — the parent
 * shows the wizard immediately, and the next reload will show the full
 * card again if the wizard was dismissed without progress.
 */
export async function restoreOnboardingNudge() {
  const user = await getAuthUser();
  const updated = await db
    .update(userProfiles)
    .set({ onboardingMinimizedAt: null })
    .where(eq(userProfiles.userId, user.id))
    .returning({ userId: userProfiles.userId });
  if (updated.length === 0) {
    throw new Error('Profile not found');
  }
  return { success: true };
}
