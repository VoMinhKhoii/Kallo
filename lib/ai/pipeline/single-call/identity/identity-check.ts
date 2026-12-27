import { z } from 'zod';
import type {
  IngredientV2MatchResult,
  V2MatchCandidate,
} from '@/lib/ai/matching/candidate';
import { NUTRITION_TIMEOUT_MS } from '@/lib/ai/pipeline/config/stage-timeouts';
import type { MealDecompositionV2 } from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import type { GeminiClient, StreamOptions } from '@/lib/ai/provider/provider';
import { fetchWithTimeout } from '@/lib/core/async/fetch-with-timeout';
import { mapWithConcurrency } from '@/lib/core/async/map-with-concurrency';
import { safeError } from '@/lib/core/errors/safe-error';
import { withinBand } from '../rows';
import type { DishEstimate, PartEstimate } from '../shape';
import { IDENTITY_SYSTEM_PROMPT, identityUserMessage } from './prompt';

export const IDENTITY_MODEL = 'claude-haiku-5-5';
export const IDENTITY_CONCURRENCY = 8;
export const MOST_IDENTITY_CHECKS = 40;
const verdict = z.enum(['yes', 'no', 'absent']);
export const identitySchema = z.object({
  r1: verdict,
  r2: verdict,
  r3: verdict,
  r4: verdict,
  r5: verdict,
});

export function rankedCandidates(
  candidates: V2MatchCandidate[],
  part: PartEstimate
): V2MatchCandidate[] {
  return candidates
    .slice(0, 10)
    .flatMap((row) => {
      const energy = row.nutrition?.caloriesKcal;
      if (energy == null) return [];
      const kcal = (energy * part.grams) / 100;
      return withinBand(kcal, part.kcal, 2, 10) ? [{ row, kcal }] : [];
    })
    .map(({ row, kcal }, index) => {
      const penalty =
        Math.abs(kcal - part.kcal) <= 10 || kcal <= 0 || part.kcal <= 0
          ? 0
          : 8 *
            Math.max(
              0,
              (Math.abs(Math.log(kcal / part.kcal)) - Math.log(1.2)) /
                Math.log(2)
            );
      return { row, score: index + penalty };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, 5)
    .map(({ row }) => row);
}

export interface IdentityFailure {
  ingredientIndex: number;
  error: string;
}

export async function checkIdentities(args: {
  client: GeminiClient;
  mealText: string;
  decomposition: MealDecompositionV2;
  estimates: DishEstimate[];
  matches: IngredientV2MatchResult[];
  onAttemptComplete?: StreamOptions['onAttemptComplete'];
  signal?: AbortSignal;
  deadlineAt?: number;
}): Promise<{ accepted: V2MatchCandidate[][]; failures: IdentityFailure[] }> {
  const jobs = args.decomposition.mealItems
    .flatMap((dish, at) =>
      dish.ingredients.map((part, index) => ({
        dish,
        part,
        estimate: args.estimates[at].parts[index],
      }))
    )
    .map((job, flat) => ({ ...job, flat }));
  let checks = 0;
  const settled = await mapWithConcurrency(
    jobs,
    async ({ dish, part, estimate, flat }) => {
      const candidates = rankedCandidates(
        args.matches[flat]?.candidates ?? [],
        estimate
      );
      if (candidates.length === 0 || ++checks > MOST_IDENTITY_CHECKS)
        return { accepted: [] };
      try {
        args.signal?.throwIfAborted();
        if (args.deadlineAt !== undefined && Date.now() >= args.deadlineAt)
          throw new Error('Identity check deadline exceeded');
        const result = await fetchWithTimeout(
          (signal) =>
            args.client.generateStructuredOutput(
              {
                schema: identitySchema,
                systemPrompt: IDENTITY_SYSTEM_PROMPT,
                userMessage: identityUserMessage(
                  args.mealText,
                  part,
                  dish,
                  candidates
                ),
                model: IDENTITY_MODEL,
                temperature: 0,
                abortSignal: args.signal
                  ? AbortSignal.any([signal, args.signal])
                  : signal,
              },
              { onAttemptComplete: args.onAttemptComplete }
            ),
          Math.max(
            0,
            Math.min(
              NUTRITION_TIMEOUT_MS,
              (args.deadlineAt ?? Infinity) - Date.now()
            )
          ),
          'single-call-identity'
        );
        const checked = identitySchema.parse(result);
        const answers = [
          checked.r1,
          checked.r2,
          checked.r3,
          checked.r4,
          checked.r5,
        ];
        return {
          accepted: candidates.filter((_, at) => answers[at] === 'yes'),
        };
      } catch (error) {
        return {
          accepted: [],
          failure: { ingredientIndex: flat, error: String(safeError(error)) },
        };
      }
    },
    IDENTITY_CONCURRENCY
  );
  const results = settled.map((job) =>
    job.status === 'fulfilled' ? job.value : { accepted: [] }
  );
  return {
    accepted: results.map((result) => result.accepted),
    failures: results.flatMap((result) =>
      result.failure ? [result.failure] : []
    ),
  };
}
