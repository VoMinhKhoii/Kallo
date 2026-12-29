import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { buildAiRequestContext } from '@/lib/ai/adapters/user-context';
import type { V2PipelineDiagnostics } from '@/lib/ai/pipeline/grounded/orchestrator';
import { summarizeHold } from '@/lib/ai/pipeline/plain-read/hold';
import type { runPreciseAnalysis } from '@/lib/ai/pipeline/precise-analysis';
import { safeError } from '@/lib/core/errors/safe-error';
import { mealTextSchema } from '@/lib/core/validation/meal';
import { NEUTRAL_COOKING_DEFAULTS } from '@/lib/domain/onboarding/constants';
import { isMainModule } from '../_lib/runtime';

export const mealsSchema = z
  .array(
    z.object({
      id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/),
      text: mealTextSchema,
      locale: z.enum(['en', 'vi']),
    })
  )
  .min(1)
  .refine(
    (meals) =>
      new Set(meals.map((meal) => meal.id.toLowerCase())).size === meals.length,
    'Use a unique filename for each meal.'
  );

type Meal = z.infer<typeof mealsSchema>[number];
type Analyze = (
  args: Omit<Parameters<typeof runPreciseAnalysis>[0], 'db' | 'gemini'>
) => ReturnType<typeof runPreciseAnalysis>;

function cell(value: string) {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('|', '\\|')
    .replace(/\s+/g, ' ');
}

function kcal(value: number | null | undefined) {
  return value == null ? '?' : Math.round(value);
}

function candidates(d: V2PipelineDiagnostics) {
  const lines = [
    '### Pipeline candidates',
    '',
    '| Ingredient | Portion source | Selected row or verdict | Top candidates (kcal/100 g) |',
    '|---|---|---|---|',
  ];
  let flat = 0;
  d.decomposition.mealItems.forEach((item, mi) => {
    item.ingredients.forEach((ingredient, ii) => {
      const verdict = d.verdicts.find(
        (v) => v.mealItemIdx === mi && v.ingredientIdx === ii
      );
      const rows =
        d.matchResults.find((m) => m.ingredientIndex === flat)?.candidates ??
        [];
      const portion = d.portionResolutions[flat++];
      const selected = verdict?.selectedCandidateIdx;
      const choice = selected == null ? undefined : rows[selected]?.info;
      const source = portion?.provenance ?? 'not reported';
      const estimate = verdict?.grounded;
      const amount = portion?.grams
        ? `${portion.grams.mid} g (${source})`
        : estimate
          ? `${estimate.grossG} g gross (${source})`
          : source;
      const chosen = choice
        ? `${choice.matchedName} (${choice.foodCompositionId})`
        : (verdict?.verdict ?? 'see final rows');
      const top = rows
        .slice(0, 3)
        .map(
          (c) =>
            `${c.info.matchedName} (${c.info.foodCompositionId}, ${kcal(c.nutrition?.caloriesKcal)})`
        )
        .join('; ');
      lines.push(
        `| ${cell(item.name)} › ${cell(ingredient.rawName)} | ${amount} | ${cell(chosen)} | ${cell(top)} |`
      );
    });
  });
  return lines;
}

export async function traceMeals(
  meals: Meal[],
  outDir: string,
  analyze: Analyze
) {
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const summary = ['# Meal traces', ''];
  let failed = false;
  for (const meal of meals) {
    const country = meal.locale === 'vi' ? 'VN' : 'US';
    const userContext = buildAiRequestContext(
      {
        goal: 'maintaining',
        aggression: 0,
        countryOfOrigin: country,
        countryOfResidence: country,
        cookingHabits: NEUTRAL_COOKING_DEFAULTS,
      },
      { mealText: meal.text, requestLocale: meal.locale }
    );
    let diagnostics: V2PipelineDiagnostics | null = null;
    const started = Date.now();
    const { response, hold } = await analyze({
      rawInput: meal.text,
      userContext,
      signal: new AbortController().signal,
      onDiagnostics: (d) => {
        diagnostics = d;
      },
    }).catch((error: unknown) => {
      console.error(`Analysis failed for ${meal.id}`, safeError(error));
      return {
        response: {
          success: false as const,
          error: { message: 'Analysis failed' },
        },
        hold: null,
      };
    });
    const durationMs = Date.now() - started;
    const data =
      response.success && !response.unresolved ? response.data : null;
    const totalKcal = data?.displayedNutrition.caloriesKcal ?? null;
    const trace = {
      ...meal,
      configuredProfile: process.env.PIPELINE_MODEL_PROFILE ?? 'stable',
      tracedAt: new Date(started).toISOString(),
      durationMs,
      userContext,
      totalKcal,
      response,
      hold: hold && summarizeHold(hold),
      diagnostics,
    };
    writeFileSync(
      join(outDir, `${meal.id}.json`),
      JSON.stringify(trace, null, 2) + '\n',
      { mode: 0o600 }
    );
    summary.push(`## ${meal.id}`, '', `> ${cell(meal.text)}`, '');
    if (data) {
      summary.push(
        `Total: ${kcal(totalKcal)} kcal`,
        '',
        '| Final ingredient | Grams | kcal | Food row |',
        '|---|---|---|---|'
      );
      for (const item of data.mealItems) {
        for (const part of item.ingredients) {
          summary.push(
            `| ${cell(item.name)} › ${cell(part.ingredientName)} | ${part.estimatedGrams} | ${kcal(part.displayedNutrition.caloriesKcal)} | ${cell(part.foodCompositionId ?? 'unmatched')} |`
          );
        }
      }
    } else {
      failed = true;
      summary.push(
        response.success
          ? `Unresolved: ${response.unresolved?.reason}`
          : `Failed: ${cell(response.error.message)}`
      );
    }
    if (diagnostics) summary.push('', ...candidates(diagnostics));
    summary.push('');
    console.log(
      `${meal.id} ${data ? kcal(totalKcal) + ' kcal' : 'incomplete'} (${durationMs} ms)`
    );
  }
  writeFileSync(join(outDir, 'summary.md'), summary.join('\n'), {
    mode: 0o600,
  });
  return !failed;
}

if (isMainModule(import.meta)) {
  const [inputPath, outDir] = process.argv.slice(2);
  if (!inputPath || !outDir)
    throw new Error('usage: trace-meal.ts <meals.json> <out-dir>');
  const meals = mealsSchema.parse(JSON.parse(readFileSync(inputPath, 'utf8')));
  const [{ runPreciseAnalysis }, provider, { db }, { CLAUDE_FALLBACK_MODEL }] =
    await Promise.all([
      import('@/lib/ai/pipeline/precise-analysis'),
      import('@/lib/ai/provider/provider'),
      import('@/lib/infra/db/client'),
      import('@/lib/ai/pipeline/config/model-profile'),
    ]);
  const gemini = provider.createPipelineLlm(provider.resolveGeminiProvider(), {
    fallbackModel: CLAUDE_FALLBACK_MODEL,
  });
  const complete = await traceMeals(meals, outDir, (args) =>
    runPreciseAnalysis({ ...args, db, gemini })
  );
  process.exit(complete ? 0 : 1);
}
