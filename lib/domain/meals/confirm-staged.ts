import { and, eq } from 'drizzle-orm';
import { confirmAndSaveMealAction } from '@/lib/actions/meals/confirm-and-save';
import { loadOwnMeal } from '@/lib/actions/meals/persisted-meal-loader/persisted-meal-loader';
import { scopeMealResponseForViewer } from '@/lib/actions/meals/viewer-scope/viewer-scope';
import { AppError } from '@/lib/core/errors/app-error';
import { safeError } from '@/lib/core/errors/safe-error';
import { db } from '@/lib/infra/db/client';
import { pendingAnalyses } from '@/lib/infra/db/schema';

/**
 * Confirm the meal a one-shot log (`/api/v1/barcode/log`,
 * `/api/v1/nutrition-label/log`, the web scan dialog) has just staged.
 *
 * The staged row exists only for this confirm. When the confirm fails it is
 * thrown away — a retry stages its own — or it would sit in the feed as a
 * pending copy beside the meal the retry saves.
 */
export async function confirmStagedMeal(
  userId: string,
  analysisId: string,
  mealId: string | undefined
) {
  try {
    return await confirmAndSaveMealAction({ analysisId, mealId });
  } catch (error) {
    await discardStaged(userId, analysisId);
    const saved = await savedByAnOverlappingTry(userId, mealId, error);
    if (!saved) throw error;
    return scopeMealResponseForViewer(
      userId,
      Promise.resolve({ mealId: saved.id, meal: saved })
    );
  }
}

async function savedByAnOverlappingTry(
  userId: string,
  mealId: string | undefined,
  error: unknown
) {
  const lostTheInsert = error instanceof AppError && error.code === 'CONFLICT';
  if (!lostTheInsert || !mealId) return null;
  try {
    return await loadOwnMeal(db, userId, mealId);
  } catch (lookup) {
    console.error('Reading a retried meal failed:', safeError(lookup));
    return null;
  }
}

/** Best-effort: the row expires on its own, and must never mask the answer. */
async function discardStaged(userId: string, analysisId: string) {
  try {
    await db
      .delete(pendingAnalyses)
      .where(
        and(
          eq(pendingAnalyses.id, analysisId),
          eq(pendingAnalyses.userId, userId)
        )
      );
  } catch (cleanup) {
    console.error(
      'Discarding a retried staged meal failed:',
      safeError(cleanup)
    );
  }
}
