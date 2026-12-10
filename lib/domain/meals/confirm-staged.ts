import { and, eq } from 'drizzle-orm';
import { confirmAndSaveMealAction } from '@/lib/actions/meals/confirm-and-save';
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
    throw error;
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
