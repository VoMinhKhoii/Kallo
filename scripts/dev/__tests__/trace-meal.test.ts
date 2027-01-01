import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  NULL_BOUNDED_NUTRITION,
  NULL_NUTRITION_VALUES,
} from '@/lib/ai/__fixtures__/test-helpers';
import type { V2PipelineDiagnostics } from '@/lib/ai/pipeline/grounded/orchestrator';
import {
  groundedAccepted,
  matchResultWithCandidate,
  v2Decomp,
} from '@/lib/ai/pipeline/resolve/__tests__/bridge-fixtures';
import type { PipelineResult } from '@/lib/ai/types/result';
import { mealsSchema, traceMeals } from '../trace-meal';

const meal = { id: 'thigh', text: 'đùi gà nướng', locale: 'vi' } as const;
let out: string;
const read = (file: string) => readFileSync(join(out, file), 'utf8');

function result(caloriesKcal: number | null): PipelineResult {
  const nutrition = {
    displayedNutrition: { ...NULL_NUTRITION_VALUES, caloriesKcal },
    boundedNutrition: NULL_BOUNDED_NUTRITION,
  };
  return {
    ...nutrition,
    confidenceOverall: 'high',
    mealSlot: 'lunch',
    unmatchedIngredients: [],
    mealItems: [
      {
        ...nutrition,
        name: meal.text,
        ingredients: [
          {
            ...nutrition,
            ingredientName: 'đùi gà',
            foodCompositionId: 'fc-thigh',
            estimatedGrams: 120,
            rawEquivalentGrams: 120,
            cookingMethod: null,
            userFacingUnit: null,
            matchConfidence: null,
          },
        ],
      },
    ],
  };
}

function matches(): V2PipelineDiagnostics {
  return {
    decomposition: v2Decomp(),
    matchResults: matchResultWithCandidate(),
    portionResolutions: [],
    verdicts: [],
    plausibility: [],
  };
}

describe('trace-meal', () => {
  beforeEach(() => {
    out = mkdtempSync(join(tmpdir(), 'kallo-trace-'));
  });
  afterEach(() => {
    rmSync(out, { recursive: true, force: true });
  });

  it('rejects unsafe or duplicate filenames and invalid meals before analysis', () => {
    for (const invalid of [
      { id: '../out' },
      { id: 'a/b' },
      { text: ' ' },
      { locale: 'ja' },
      { id: 'THIGH' },
    ]) {
      expect(
        mealsSchema.safeParse([meal, { ...meal, ...invalid }]).success
      ).toBe(false);
    }
  });

  it('preserves the gross estimate and the final held grams when the resolver defers', async () => {
    const ok = await traceMeals(
      [meal],
      out,
      async ({ rawInput, userContext, onDiagnostics }) => {
        expect(rawInput).toBe(meal.text);
        expect(userContext.countryOfOrigin).toBe('VN');
        const diagnostics = matches();
        diagnostics.portionResolutions.push({
          grams: null,
          massBasis: null,
          confidence: 'none',
          provenance: 'llm_range',
          note: 'deferred',
        });
        diagnostics.verdicts.push({
          mealItemIdx: 0,
          ingredientIdx: 0,
          verdict: 'accepted',
          selectedCandidateIdx: 0,
          rejectReason: null,
          grounded: groundedAccepted().mealItems[0].ingredients[0],
        });
        onDiagnostics?.(diagnostics);
        const data = result(264);
        return {
          response: { success: true, data },
          hold: {
            result: data,
            outcome: 'held',
            appKcal: 330,
            readKcal: 240,
            factor: 0.8,
            gramsFactor: 0.8,
          },
        };
      }
    );
    expect(ok).toBe(true);
    const summary = read('summary.md');
    expect(summary).toContain('150 g gross (llm_range)');
    expect(summary).toContain('đùi gà | 120 | 264 | fc-thigh');
    expect(summary).toContain('Đùi gà (fc-thigh, 220)');
    const trace = JSON.parse(read('thigh.json'));
    expect(trace.hold.gramsFactor).toBe(0.8);
    expect(trace.diagnostics.verdicts[0].grounded.grossG).toBe(150);
    expect(trace.totalKcal).toBe(264);
  });

  it('keeps single-call rows without guessing a source for typed weights or missing kcal', async () => {
    const typed = { ...meal, text: '120 g đùi gà nướng' };
    await traceMeals([typed], out, async ({ onDiagnostics }) => {
      const diagnostics = matches();
      diagnostics.decomposition.mealItems[0].ingredients[0].explicitMass = {
        grams: 120,
        basis: 'unknown',
      };
      const row = diagnostics.matchResults[0].candidates[0];
      row.info.matchedName = 'A|B';
      row.nutrition = null;
      onDiagnostics?.(diagnostics);
      return { response: { success: true, data: result(0) }, hold: null };
    });
    const summary = read('summary.md');
    expect(summary).toContain('Total: 0 kcal');
    expect(summary).toContain('120 | 0 | fc-thigh');
    expect(summary).toContain('| not reported | see final rows |');
    expect(summary).toContain('A\\|B (fc-thigh, ?)');
  });

  it('keeps tracing after a failure and never presents partial totals as complete', async () => {
    const ok = await traceMeals(
      [meal, { id: 'rice', locale: 'en', text: 'rice' }],
      out,
      async ({ rawInput }) => {
        if (rawInput === meal.text) throw new Error('offline');
        return {
          response: {
            success: true,
            data: result(100),
            unresolved: {
              mealItemName: 'rice',
              ingredientName: 'rice',
              reason: 'processing_incomplete',
              unresolvedCount: 1,
            },
          },
          hold: null,
        };
      }
    );
    expect(ok).toBe(false);
    expect(JSON.parse(read('thigh.json')).response.success).toBe(false);
    expect(JSON.parse(read('rice.json')).totalKcal).toBeNull();
    expect(read('summary.md')).toContain('Unresolved: processing_incomplete');
    expect(read('summary.md')).not.toContain('Total:');
  });
});
